/**
 * Customer Comparison loader — multi-customer / segment analysis from existing facts.
 * Uses calculation engine metrics only; no Firestore or formula changes.
 */

import {
  buildExecutiveDemoFacts,
  extractFilterOptions,
  resolveExecutiveComparison,
  type ExecutiveDashboardFilters,
} from "../executiveDashboardService";
import {
  applyDateFilters,
  applyDimensionalFilters,
} from "../query/filterEngine";
import { groupRows } from "../query/groupEngine";
import {
  aggregateMetrics,
  accumulateRow,
  createAccumulator,
  finalizeMetrics,
} from "../query/metricCalculator";
import { loadAnalyticsFacts } from "../query/queryExecutor";
import { parseIsoDate } from "../query/queryHelpers";
import type { AnalyticsFactRow, AnalyticsFilter } from "../query/queryTypes";
import { pctChange } from "./customerInsightEngine";
import { buildComparisonInsights } from "./customerComparisonInsightEngine";
import type {
  CustomerComparisonBehaviour,
  CustomerComparisonBundle,
  CustomerComparisonCard,
  CustomerComparisonCollectionRow,
  CustomerComparisonOpportunity,
  CustomerComparisonProductRow,
  CustomerComparisonSelection,
} from "./customerComparisonTypes";

const METRICS = [
  "netRevenue",
  "margin",
  "marginPercent",
  "tickets",
  "averageTicket",
  "quantity",
] as const;

const CHART_COLORS = ["#22d3ee", "#a78bfa", "#fb923c", "#4ade80", "#f472b6", "#facc15"];

function salesRows(rows: AnalyticsFactRow[]): AnalyticsFactRow[] {
  return rows.filter(
    (r) =>
      r.source === "sales" ||
      r.documentKind === "sale" ||
      r.documentKind === "creditNote"
  );
}

function productKey(row: AnalyticsFactRow): string {
  return row.productCode || row.productName || "unknown";
}

function productLabel(row: AnalyticsFactRow): string {
  return row.productName || row.productCode || "Unknown";
}

type EntitySpec = {
  id: string;
  label: string;
  isPrimary: boolean;
  isSegment: boolean;
  filter: AnalyticsFilter;
};

function buildEntities(
  selection: CustomerComparisonSelection,
  baseDims: AnalyticsFilter
): EntitySpec[] {
  const entities: EntitySpec[] = [
    {
      id: "a",
      label: selection.customerA,
      isPrimary: true,
      isSegment: false,
      filter: { ...baseDims, customers: [selection.customerA] },
    },
  ];

  if (selection.mode === "segment" && selection.segmentType) {
    entities.push({
      id: "segment",
      label: `${selection.segmentType} (segment)`,
      isPrimary: false,
      isSegment: true,
      filter: {
        ...baseDims,
        customers: undefined,
        customerTypes: [selection.segmentType],
      },
    });
    return entities;
  }

  selection.compareCustomers
    .filter((c) => c && c !== selection.customerA)
    .slice(0, 5)
    .forEach((name, idx) => {
      entities.push({
        id: `c${idx}`,
        label: name,
        isPrimary: false,
        isSegment: false,
        filter: { ...baseDims, customers: [name] },
      });
    });

  return entities;
}

function rowsForEntity(
  facts: AnalyticsFactRow[],
  entity: EntitySpec,
  dateFrom: string | null,
  dateTo: string | null
): AnalyticsFactRow[] {
  const dim = applyDimensionalFilters(facts, entity.filter);
  return applyDateFilters(dim, dateFrom, dateTo);
}

function profileDates(rows: AnalyticsFactRow[]): {
  first: string | null;
  last: string | null;
} {
  let first: string | null = null;
  let last: string | null = null;
  for (const row of salesRows(rows)) {
    if (!row.date) continue;
    if (!first || row.date < first) first = row.date;
    if (!last || row.date > last) last = row.date;
  }
  return { first, last };
}

function buildCard(
  entity: EntitySpec,
  periodRows: AnalyticsFactRow[],
  profileRows: AnalyticsFactRow[]
): CustomerComparisonCard {
  const metrics = aggregateMetrics(periodRows, [...METRICS]);
  const dates = profileDates(profileRows);
  return {
    id: entity.id,
    label: entity.label,
    isPrimary: entity.isPrimary,
    isSegment: entity.isSegment,
    revenue: metrics.netRevenue ?? 0,
    margin: metrics.margin ?? 0,
    marginPercent: metrics.marginPercent ?? 0,
    orders: metrics.tickets ?? 0,
    averageOrder: metrics.averageTicket ?? 0,
    firstPurchase: dates.first,
    lastPurchase: dates.last,
  };
}

function productQuantities(
  rows: AnalyticsFactRow[]
): Map<string, { label: string; qty: number }> {
  const map = new Map<string, { label: string; acc: ReturnType<typeof createAccumulator> }>();
  for (const row of salesRows(rows)) {
    const key = productKey(row);
    let b = map.get(key);
    if (!b) b = { label: productLabel(row), acc: createAccumulator() };
    accumulateRow(b.acc, row);
    map.set(key, b);
  }
  const out = new Map<string, { label: string; qty: number }>();
  for (const [k, b] of map) {
    out.set(k, {
      label: b.label,
      qty: finalizeMetrics(b.acc, ["quantity"]).quantity ?? 0,
    });
  }
  return out;
}

function collectionRevenues(
  rows: AnalyticsFactRow[]
): Map<string, { label: string; revenue: number }> {
  const map = new Map<string, { label: string; acc: ReturnType<typeof createAccumulator> }>();
  for (const row of salesRows(rows)) {
    const key = row.collection || "Unknown";
    let b = map.get(key);
    if (!b) b = { label: row.collection || "Unknown", acc: createAccumulator() };
    accumulateRow(b.acc, row);
    map.set(key, b);
  }
  const out = new Map<string, { label: string; revenue: number }>();
  for (const [k, b] of map) {
    out.set(k, {
      label: b.label,
      revenue: finalizeMetrics(b.acc, ["netRevenue"]).netRevenue ?? 0,
    });
  }
  return out;
}

function invoiceTotals(rows: AnalyticsFactRow[]): number[] {
  const byInv = new Map<string, number>();
  for (const row of salesRows(rows)) {
    const inv = row.invoiceNumber || row.date || "—";
    byInv.set(inv, (byInv.get(inv) ?? 0) + (row.amount ?? 0));
  }
  return [...byInv.values()].filter((v) => v > 0);
}

function buildBehaviour(
  entity: EntitySpec,
  periodRows: AnalyticsFactRow[],
  profileRows: AnalyticsFactRow[],
  dateFrom: string | null,
  dateTo: string | null
): CustomerComparisonBehaviour {
  const metrics = aggregateMetrics(periodRows, [...METRICS]);
  const invoices = invoiceTotals(periodRows);
  const dates = profileDates(profileRows);
  const tickets = metrics.tickets ?? 0;

  let months = 1;
  if (dateFrom && dateTo) {
    const s = parseIsoDate(dateFrom);
    const e = parseIsoDate(dateTo);
    if (s && e) {
      months = Math.max(
        1,
        (e.getFullYear() - s.getFullYear()) * 12 +
          (e.getMonth() - s.getMonth()) +
          1
      );
    }
  }

  let intervalDays: number | null = null;
  if (dates.first && dates.last && tickets > 1) {
    const s = parseIsoDate(dates.first);
    const e = parseIsoDate(dates.last);
    if (s && e) {
      const span = Math.max(
        1,
        Math.round((e.getTime() - s.getTime()) / 86400000)
      );
      intervalDays = Math.round(span / (tickets - 1));
    }
  }

  return {
    id: entity.id,
    label: entity.label,
    isPrimary: entity.isPrimary,
    isSegment: entity.isSegment,
    averageOrderIntervalDays: intervalDays,
    ordersPerMonth: tickets / months,
    averageBasket: metrics.averageTicket ?? 0,
    averageMarginPercent: metrics.marginPercent ?? 0,
    largestInvoice: invoices.length ? Math.max(...invoices) : 0,
    smallestInvoice: invoices.length ? Math.min(...invoices) : 0,
  };
}

function monthlyRevenueByEntity(
  entities: EntitySpec[],
  facts: AnalyticsFactRow[],
  dateFrom: string | null,
  dateTo: string | null
): { chart: Record<string, string | number>[]; growth: Record<string, number | null> } {
  const monthSets = new Map<string, Map<string, number>>();

  for (const entity of entities) {
    const rows = rowsForEntity(facts, entity, dateFrom, dateTo);
    const { series } = groupRows(rows, ["month"], ["netRevenue"]);
    const points = series[0]?.points ?? [];
    for (const p of points) {
      let bucket = monthSets.get(p.key);
      if (!bucket) bucket = new Map();
      bucket.set(entity.id, p.values.netRevenue ?? 0);
      monthSets.set(p.key, bucket);
    }
  }

  const sortedKeys = [...monthSets.keys()].sort();
  const chart = sortedKeys.map((key) => {
    const row: Record<string, string | number> = {
      month: key,
      label: key,
    };
    const vals = monthSets.get(key)!;
    for (const entity of entities) {
      row[entity.id] = vals.get(entity.id) ?? 0;
    }
    return row;
  });

  const growth: Record<string, number | null> = {};
  for (const entity of entities) {
    const pts = chart.map((r) => Number(r[entity.id] ?? 0));
    if (pts.length >= 2) {
      const recent = pts.slice(-3).reduce((s, v) => s + v, 0) / Math.min(3, pts.length);
      const prior = pts.slice(-6, -3);
      const priorAvg = prior.length
        ? prior.reduce((s, v) => s + v, 0) / prior.length
        : 0;
      growth[entity.id] = pctChange(recent, priorAvg);
    } else {
      growth[entity.id] = null;
    }
  }

  return { chart, growth };
}

export async function loadCustomerComparison(
  selection: CustomerComparisonSelection,
  uiFilters: ExecutiveDashboardFilters
): Promise<CustomerComparisonBundle> {
  const live = await loadAnalyticsFacts({});
  const usingDemoData = live.length === 0;
  const facts = usingDemoData ? buildExecutiveDemoFacts() : live;
  const filterOptions = extractFilterOptions(facts);
  const customerTypes = filterOptions.customerTypes.filter(Boolean);

  if (!selection.customerA) {
    return {
      cards: [],
      revenueChart: [],
      chartSeries: [],
      products: [],
      collections: [],
      behaviour: [],
      opportunities: [],
      insights: [],
      filterOptions,
      usingDemoData,
      customerTypes,
    };
  }

  const resolved = resolveExecutiveComparison(uiFilters);
  const dateFrom = resolved.filters.dateFrom ?? null;
  const dateTo = resolved.filters.dateTo ?? null;
  const baseDims: AnalyticsFilter = {
    suppliers: uiFilters.suppliers,
    brands: uiFilters.brands,
    collections: uiFilters.collections,
    customerTypes: uiFilters.customerTypes,
    salesChannels: uiFilters.salesChannels,
    salespersons: uiFilters.salespersons,
    products: uiFilters.products,
    productGroups: uiFilters.productGroups,
    searchText: uiFilters.searchText,
  };

  const entities = buildEntities(selection, baseDims);
  const hasComparison = entities.length > 1;

  const cards: CustomerComparisonCard[] = [];
  const behaviour: CustomerComparisonBehaviour[] = [];
  const entityProductMaps = new Map<string, Map<string, { label: string; qty: number }>>();
  const entityCollectionMaps = new Map<
    string,
    Map<string, { label: string; revenue: number }>
  >();

  for (const entity of entities) {
    const periodRows = rowsForEntity(facts, entity, dateFrom, dateTo);
    const profileRows = rowsForEntity(facts, entity, null, null);
    cards.push(buildCard(entity, periodRows, profileRows));
    behaviour.push(
      buildBehaviour(entity, periodRows, profileRows, dateFrom, dateTo)
    );
    entityProductMaps.set(entity.id, productQuantities(periodRows));
    entityCollectionMaps.set(entity.id, collectionRevenues(periodRows));
  }

  const { chart, growth } = monthlyRevenueByEntity(
    entities,
    facts,
    dateFrom,
    dateTo
  );

  const chartSeries = entities.map((e, i) => ({
    id: e.id,
    label: e.label,
    color: CHART_COLORS[i % CHART_COLORS.length],
  }));

  const productKeys = new Set<string>();
  for (const m of entityProductMaps.values()) {
    for (const k of m.keys()) productKeys.add(k);
  }

  const products: CustomerComparisonProductRow[] = [...productKeys]
    .map((key) => {
      const quantities: Record<string, number> = {};
      let label = key;
      for (const entity of entities) {
        const p = entityProductMaps.get(entity.id)?.get(key);
        quantities[entity.id] = p?.qty ?? 0;
        if (p?.label) label = p.label;
      }
      const vals = Object.values(quantities);
      const maxQty = Math.max(...vals, 0);
      const minQty = Math.min(...vals, 0);
      const difference = maxQty - minQty;
      return {
        product: label,
        key,
        quantities,
        maxQty,
        minQty,
        difference,
        highlight: false,
      };
    })
    .sort((a, b) => b.difference - a.difference);

  const topDiff = products[0]?.difference ?? 0;
  for (const p of products) {
    p.highlight = topDiff > 0 && p.difference === topDiff;
  }

  const collectionKeys = new Set<string>();
  for (const m of entityCollectionMaps.values()) {
    for (const k of m.keys()) collectionKeys.add(k);
  }

  const collections: CustomerComparisonCollectionRow[] = [...collectionKeys]
    .map((key) => {
      const revenues: Record<string, number> = {};
      const shares: Record<string, number> = {};
      let label = key;
      let totalAll = 0;
      for (const entity of entities) {
        const rev = entityCollectionMaps.get(entity.id)?.get(key)?.revenue ?? 0;
        revenues[entity.id] = rev;
        totalAll += rev;
        const entityTotal = cards.find((c) => c.id === entity.id)?.revenue ?? 0;
        shares[entity.id] =
          entityTotal > 0 ? (rev / entityTotal) * 100 : 0;
        const colLabel =
          entityCollectionMaps.get(entity.id)?.get(key)?.label;
        if (colLabel) label = colLabel;
      }
      const revVals = Object.values(revenues);
      const difference = Math.max(...revVals, 0) - Math.min(...revVals, 0);
      return {
        collection: label,
        key,
        revenues,
        shares,
        difference,
        highlight: false,
      };
    })
    .sort((a, b) => b.difference - a.difference);

  const topColDiff = collections[0]?.difference ?? 0;
  for (const c of collections) {
    c.highlight = topColDiff > 0 && c.difference === topColDiff;
  }

  const primaryId = "a";
  const primaryProducts = entityProductMaps.get(primaryId) ?? new Map();
  const opportunities: CustomerComparisonOpportunity[] = [];

  if (hasComparison) {
    const peerIds = entities.filter((e) => !e.isPrimary).map((e) => e.id);
    const oppMap = new Map<string, CustomerComparisonOpportunity>();

    for (const peerId of peerIds) {
      const peerLabel = entities.find((e) => e.id === peerId)?.label ?? peerId;
      const peerProducts = entityProductMaps.get(peerId) ?? new Map();
      for (const [key, p] of peerProducts) {
        if ((p.qty ?? 0) <= 0) continue;
        if (primaryProducts.has(key) && (primaryProducts.get(key)?.qty ?? 0) > 0)
          continue;
        let opp = oppMap.get(key);
        if (!opp) {
          opp = {
            product: p.label,
            key,
            boughtBy: [],
            customerAHas: false,
          };
          oppMap.set(key, opp);
        }
        if (!opp.boughtBy.includes(peerLabel)) opp.boughtBy.push(peerLabel);
      }
    }

    opportunities.push(
      ...[...oppMap.values()].sort(
        (a, b) => b.boughtBy.length - a.boughtBy.length
      )
    );
  }

  const insights = buildComparisonInsights({
    cards,
    behaviour,
    products: products.slice(0, 15),
    opportunities: opportunities.slice(0, 10),
    monthlyGrowth: growth,
  });

  return {
    cards,
    revenueChart: chart,
    chartSeries,
    products: products.slice(0, 30),
    collections: collections.slice(0, 20),
    behaviour,
    opportunities: opportunities.slice(0, 25),
    insights,
    filterOptions,
    usingDemoData,
    customerTypes,
  };
}
