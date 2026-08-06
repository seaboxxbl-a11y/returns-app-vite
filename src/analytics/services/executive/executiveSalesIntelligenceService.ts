/**
 * Executive Sales Intelligence — aggregates existing Analytics facts.
 * Business rules only; no Firestore or formula changes.
 */

import {
  buildExecutiveDemoFacts,
  extractFilterOptions,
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
import { parseIsoDate, toIsoDate } from "../query/queryHelpers";
import type { AnalyticsFactRow, AnalyticsFilter } from "../query/queryTypes";
import { pctChange } from "../customer/customerInsightEngine";
import type {
  CollectionPerformanceCard,
  CustomerDeclineRow,
  CustomerGrowthRow,
  CustomerVisitRow,
  ExecutiveOpportunity,
  ExecutiveSalesIntelligenceBundle,
  ExecutiveScoreboardKpi,
  ExecutiveTimelineEvent,
  HeatmapCell,
  ProductMovementCard,
  TrendTone,
  VisitPriority,
} from "./executiveSalesIntelligenceTypes";

const CORE_METRICS = [
  "netRevenue",
  "margin",
  "marginPercent",
  "tickets",
  "averageTicket",
  "clients",
] as const;

function salesRows(rows: AnalyticsFactRow[]): AnalyticsFactRow[] {
  return rows.filter(
    (r) =>
      r.source === "sales" ||
      r.documentKind === "sale" ||
      r.documentKind === "creditNote"
  );
}

function dimFilters(ui: ExecutiveDashboardFilters): AnalyticsFilter {
  return {
    suppliers: ui.suppliers,
    brands: ui.brands,
    collections: ui.collections,
    customers: ui.customers,
    customerTypes: ui.customerTypes,
    salesChannels: ui.salesChannels,
    salespersons: ui.salespersons,
    products: ui.products,
    productGroups: ui.productGroups,
    searchText: ui.searchText,
  };
}

function toneFromGrowth(g: number | null): TrendTone {
  if (g == null || Math.abs(g) < 3) return "flat";
  return g > 0 ? "up" : "down";
}

function sparkFromRows(rows: AnalyticsFactRow[], days = 7): number[] {
  const now = new Date();
  const start = new Date(now);
  start.setDate(start.getDate() - (days - 1));
  const slice = applyDateFilters(
    rows,
    toIsoDate(start),
    toIsoDate(now)
  );
  const { series } = groupRows(slice, ["day"], ["netRevenue"]);
  const points = series[0]?.points ?? [];
  const vals = points.map((p) => p.values.netRevenue ?? 0);
  while (vals.length < days) vals.unshift(0);
  return vals.slice(-days);
}

function scoreKpi(
  id: string,
  label: string,
  current: number,
  previous: number,
  format: ExecutiveScoreboardKpi["format"],
  sparkline: number[]
): ExecutiveScoreboardKpi {
  const growthPercent = pctChange(current, previous);
  return {
    id,
    label,
    value: current,
    previousValue: previous,
    growthPercent,
    tone: toneFromGrowth(growthPercent),
    format,
    sparkline,
  };
}

function customerKey(row: AnalyticsFactRow): string {
  return row.customerCode || row.customerName || "unknown";
}

function customerLabel(row: AnalyticsFactRow): string {
  return row.customerName || row.customerCode || "Unknown";
}

function productKey(row: AnalyticsFactRow): string {
  return row.productCode || row.productName || "unknown";
}

function productLabel(row: AnalyticsFactRow): string {
  return row.productName || row.productCode || "Unknown";
}

function collectionBucket(name: string | null): string {
  const n = (name || "").toLowerCase();
  if (/champagne|sparkling|brut/.test(n)) return "Champagne";
  if (/wine|vin|rosé|rose|red blend|white/.test(n)) return "Wine";
  if (/whisky|whiskey|scotch|bourbon/.test(n)) return "Whisky";
  if (/rum|rhum/.test(n)) return "Rum";
  if (/beer|bière|biere|lager|ale/.test(n)) return "Beer";
  return "Others";
}

function metricsFor(rows: AnalyticsFactRow[]) {
  return aggregateMetrics(rows, [...CORE_METRICS, "quantity"]);
}

function customersInPeriod(rows: AnalyticsFactRow[]): Set<string> {
  const set = new Set<string>();
  for (const r of salesRows(rows)) {
    const k = customerKey(r);
    if (k !== "unknown") set.add(k);
  }
  return set;
}

function firstPurchaseMap(allRows: AnalyticsFactRow[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const r of salesRows(allRows)) {
    const k = customerKey(r);
    if (!r.date || k === "unknown") continue;
    const prev = map.get(k);
    if (!prev || r.date < prev) map.set(k, r.date);
  }
  return map;
}

function lastPurchaseMap(allRows: AnalyticsFactRow[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const r of salesRows(allRows)) {
    const k = customerKey(r);
    if (!r.date || k === "unknown") continue;
    const prev = map.get(k);
    if (!prev || r.date > prev) map.set(k, r.date);
  }
  return map;
}

function buildScoreboard(
  dimRows: AnalyticsFactRow[]
): ExecutiveScoreboardKpi[] {
  const now = new Date();
  const today = toIsoDate(now);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yStr = toIsoDate(yesterday);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
  const lastMonthStart = new Date(
    lastMonthEnd.getFullYear(),
    lastMonthEnd.getMonth(),
    1
  );

  const todayRows = applyDateFilters(dimRows, today, today);
  const yRows = applyDateFilters(dimRows, yStr, yStr);
  const monthRows = applyDateFilters(dimRows, toIsoDate(monthStart), today);
  const prevMonthRows = applyDateFilters(
    dimRows,
    toIsoDate(lastMonthStart),
    toIsoDate(lastMonthEnd)
  );

  const todayM = metricsFor(todayRows);
  const yM = metricsFor(yRows);
  const monthM = metricsFor(monthRows);
  const prevMonthM = metricsFor(prevMonthRows);

  const activeNow = customersInPeriod(monthRows).size;
  const activePrev = customersInPeriod(prevMonthRows).size;

  const firstPurch = firstPurchaseMap(dimRows);
  const monthStartStr = toIsoDate(monthStart);
  let newCustomers = 0;
  for (const d of firstPurch.values()) {
    if (d >= monthStartStr) newCustomers++;
  }

  const recentCutoff = new Date(now);
  recentCutoff.setDate(recentCutoff.getDate() - 60);
  const recentStr = toIsoDate(recentCutoff);
  const lastPurch = lastPurchaseMap(dimRows);
  let lostCustomers = 0;
  for (const [k, last] of lastPurch) {
    if (last < recentStr) {
      const hadBefore = [...firstPurch.entries()].some(
        ([ck, fd]) => ck === k && fd < recentStr
      );
      if (hadBefore) lostCustomers++;
    }
  }

  const kpis = [
    scoreKpi(
      "todayRevenue",
      "Today's Revenue",
      todayM.netRevenue ?? 0,
      yM.netRevenue ?? 0,
      "currency",
      sparkFromRows(dimRows, 7)
    ),
    scoreKpi(
      "monthRevenue",
      "This Month Revenue",
      monthM.netRevenue ?? 0,
      prevMonthM.netRevenue ?? 0,
      "currency",
      sparkFromRows(monthRows, 7)
    ),
    scoreKpi(
      "marginPct",
      "Margin %",
      monthM.marginPercent ?? 0,
      prevMonthM.marginPercent ?? 0,
      "percent",
      sparkFromRows(monthRows, 7)
    ),
    scoreKpi(
      "avgOrder",
      "Average Order",
      monthM.averageTicket ?? 0,
      prevMonthM.averageTicket ?? 0,
      "currency",
      sparkFromRows(monthRows, 7)
    ),
    scoreKpi(
      "orders",
      "Orders",
      monthM.tickets ?? 0,
      prevMonthM.tickets ?? 0,
      "integer",
      sparkFromRows(monthRows, 7)
    ),
    scoreKpi(
      "activeCustomers",
      "Active Customers",
      activeNow,
      activePrev,
      "integer",
      sparkFromRows(monthRows, 7)
    ),
    scoreKpi(
      "newCustomers",
      "New Customers",
      newCustomers,
      0,
      "integer",
      sparkFromRows(monthRows, 7)
    ),
    scoreKpi(
      "customersLost",
      "Customers Lost",
      lostCustomers,
      0,
      "integer",
      sparkFromRows(monthRows, 7)
    ),
  ];

  const lost = kpis.find((k) => k.id === "customersLost");
  if (lost && lost.value > 0) {
    lost.tone = "down";
    lost.growthPercent = lost.value > 0 ? 100 : null;
  }

  return kpis;
}

function customerRevenueMap(
  rows: AnalyticsFactRow[]
): Map<string, { label: string; revenue: number }> {
  const map = new Map<
    string,
    { label: string; acc: ReturnType<typeof createAccumulator> }
  >();
  for (const r of salesRows(rows)) {
    const k = customerKey(r);
    let b = map.get(k);
    if (!b) b = { label: customerLabel(r), acc: createAccumulator() };
    accumulateRow(b.acc, r);
    map.set(k, b);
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

function buildGrowersDeclines(
  monthRows: AnalyticsFactRow[],
  prevMonthRows: AnalyticsFactRow[],
  lastPurch: Map<string, string>
): { growers: CustomerGrowthRow[]; declines: CustomerDeclineRow[] } {
  const cur = customerRevenueMap(monthRows);
  const prev = customerRevenueMap(prevMonthRows);
  const keys = new Set([...cur.keys(), ...prev.keys()]);

  const growers: CustomerGrowthRow[] = [];
  const declines: CustomerDeclineRow[] = [];

  for (const key of keys) {
    if (key === "unknown") continue;
    const cRev = cur.get(key)?.revenue ?? 0;
    const pRev = prev.get(key)?.revenue ?? 0;
    const growth = pctChange(cRev, pRev);
    const label = cur.get(key)?.label ?? prev.get(key)?.label ?? key;

    if (growth != null && growth > 0 && cRev > pRev) {
      growers.push({
        key,
        customer: label,
        growthPercent: growth,
        revenueGained: cRev - pRev,
        currentRevenue: cRev,
        trend: "up",
      });
    }
    if (pRev > 0 && cRev < pRev) {
      const lostPct = pRev > 0 ? ((pRev - cRev) / pRev) * 100 : 0;
      declines.push({
        key,
        customer: label,
        lostPercent: lostPct,
        revenueDecrease: pRev - cRev,
        lastPurchase: lastPurch.get(key) ?? null,
      });
    }
  }

  return {
    growers: growers.sort((a, b) => b.growthPercent - a.growthPercent).slice(0, 10),
    declines: declines.sort((a, b) => b.revenueDecrease - a.revenueDecrease).slice(0, 10),
  };
}

function buildProductMovement(
  monthRows: AnalyticsFactRow[],
  prevMonthRows: AnalyticsFactRow[]
): ProductMovementCard[] {
  const cur = new Map<string, { label: string; rev: number }>();
  const prev = new Map<string, { label: string; rev: number }>();

  for (const r of salesRows(monthRows)) {
    const k = productKey(r);
    const rev = r.amount ?? 0;
    const b = cur.get(k) ?? { label: productLabel(r), rev: 0 };
    b.rev += rev;
    cur.set(k, b);
  }
  for (const r of salesRows(prevMonthRows)) {
    const k = productKey(r);
    const rev = r.amount ?? 0;
    const b = prev.get(k) ?? { label: productLabel(r), rev: 0 };
    b.rev += rev;
    prev.set(k, b);
  }

  const cards: ProductMovementCard[] = [];
  const keys = new Set([...cur.keys(), ...prev.keys()]);

  const changes: { key: string; label: string; pct: number; delta: number }[] = [];
  for (const key of keys) {
    if (key === "unknown") continue;
    const c = cur.get(key)?.rev ?? 0;
    const p = prev.get(key)?.rev ?? 0;
    changes.push({
      key,
      label: cur.get(key)?.label ?? prev.get(key)?.label ?? key,
      pct: pctChange(c, p) ?? 0,
      delta: c - p,
    });
  }

  for (const x of [...changes].sort((a, b) => b.pct - a.pct).slice(0, 3)) {
    cards.push({
      id: `grow-${x.key}`,
      kind: "growing",
      product: x.label,
      key: x.key,
      detail: `+${x.pct.toFixed(1)}% vs last month`,
      value: x.delta,
    });
  }
  for (const x of [...changes].sort((a, b) => a.pct - b.pct).slice(0, 3)) {
    if (x.pct >= 0) continue;
    cards.push({
      id: `decl-${x.key}`,
      kind: "declining",
      product: x.label,
      key: x.key,
      detail: `${x.pct.toFixed(1)}% vs last month`,
      value: x.delta,
    });
  }
  for (const [key, b] of cur) {
    if (!prev.has(key) && b.rev > 0) {
      cards.push({
        id: `new-${key}`,
        kind: "new",
        product: b.label,
        key,
        detail: "First sales this month",
        value: b.rev,
      });
    }
  }
  for (const [key, b] of prev) {
    if (!cur.has(key) && b.rev > 0) {
      cards.push({
        id: `gone-${key}`,
        kind: "disappearing",
        product: b.label,
        key,
        detail: "No sales this month",
        value: b.rev,
      });
    }
  }

  return cards.slice(0, 12);
}

function buildCollections(
  monthRows: AnalyticsFactRow[],
  prevMonthRows: AnalyticsFactRow[]
): CollectionPerformanceCard[] {
  const buckets = [
    "Champagne",
    "Wine",
    "Whisky",
    "Rum",
    "Beer",
    "Others",
  ] as const;
  const cur = new Map<string, ReturnType<typeof createAccumulator>>();
  const prev = new Map<string, ReturnType<typeof createAccumulator>>();

  for (const r of salesRows(monthRows)) {
    const b = collectionBucket(r.collection);
    let acc = cur.get(b);
    if (!acc) acc = createAccumulator();
    accumulateRow(acc, r);
    cur.set(b, acc);
  }
  for (const r of salesRows(prevMonthRows)) {
    const b = collectionBucket(r.collection);
    let acc = prev.get(b);
    if (!acc) acc = createAccumulator();
    accumulateRow(acc, r);
    prev.set(b, acc);
  }

  const totalRev = [...cur.values()].reduce(
    (s, acc) => s + (finalizeMetrics(acc, ["netRevenue"]).netRevenue ?? 0),
    0
  );

  return buckets.map((label) => {
    const c = finalizeMetrics(cur.get(label) ?? createAccumulator(), [
      "netRevenue",
      "margin",
    ]);
    const p = finalizeMetrics(prev.get(label) ?? createAccumulator(), [
      "netRevenue",
    ]);
    const rev = c.netRevenue ?? 0;
    const growth = pctChange(rev, p.netRevenue ?? 0);
    return {
      id: label.toLowerCase(),
      label,
      revenue: rev,
      margin: c.margin ?? 0,
      growthPercent: growth,
      marketSharePercent: totalRev > 0 ? (rev / totalRev) * 100 : 0,
      tone: toneFromGrowth(growth),
    };
  });
}

function buildVisits(
  monthRows: AnalyticsFactRow[],
  prevMonthRows: AnalyticsFactRow[],
  lastPurch: Map<string, string>
): CustomerVisitRow[] {
  const now = new Date();
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - 45);
  const cutoffStr = toIsoDate(cutoff);

  const cur = customerRevenueMap(monthRows);
  const prev = customerRevenueMap(prevMonthRows);
  const visits: CustomerVisitRow[] = [];

  const collectionCount = (rows: AnalyticsFactRow[], key: string) => {
    const set = new Set<string>();
    for (const r of salesRows(rows)) {
      if (customerKey(r) !== key) continue;
      if (r.collection) set.add(r.collection);
    }
    return set.size;
  };

  for (const [key, v] of cur) {
    const label = v.label;
    const last = lastPurch.get(key) ?? null;
    const cRev = cur.get(key)?.revenue ?? 0;
    const pRev = prev.get(key)?.revenue ?? 0;
    const g = pctChange(cRev, pRev);

    if (last && last < cutoffStr) {
      visits.push({
        key,
        customer: label,
        reason: "No recent purchases (45+ days)",
        priority: "high",
        lastPurchase: last,
        revenueChangePercent: g,
      });
      continue;
    }

    if (g != null && g < -20) {
      visits.push({
        key,
        customer: label,
        reason: "Revenue falling vs last month",
        priority: g < -35 ? "high" : "medium",
        lastPurchase: last,
        revenueChangePercent: g,
      });
      continue;
    }

    const curCols = collectionCount(monthRows, key);
    const prevCols = collectionCount(prevMonthRows, key);
    if (prevCols > 0 && curCols < prevCols) {
      visits.push({
        key,
        customer: label,
        reason: "Buying fewer collections",
        priority: "low",
        lastPurchase: last,
        revenueChangePercent: g,
      });
    }
  }

  for (const [key, p] of prev) {
    if (cur.has(key)) continue;
    if ((p.revenue ?? 0) <= 0) continue;
    visits.push({
      key,
      customer: p.label,
      reason: "No purchases this month",
      priority: "high",
      lastPurchase: lastPurch.get(key) ?? null,
      revenueChangePercent: -100,
    });
  }

  const order: Record<VisitPriority, number> = { high: 0, medium: 1, low: 2 };
  return visits
    .sort((a, b) => order[a.priority] - order[b.priority])
    .slice(0, 20);
}

function buildOpportunities(
  monthRows: AnalyticsFactRow[],
  prevMonthRows: AnalyticsFactRow[],
  dimRows: AnalyticsFactRow[]
): ExecutiveOpportunity[] {
  const opps: ExecutiveOpportunity[] = [];
  const productBuyers = new Map<string, Set<string>>();
  const productLabels = new Map<string, string>();

  for (const r of salesRows(monthRows)) {
    const pk = productKey(r);
    const ck = customerKey(r);
    productLabels.set(pk, productLabel(r));
    let set = productBuyers.get(pk);
    if (!set) {
      set = new Set();
      productBuyers.set(pk, set);
    }
    set.add(ck);
  }

  const allCustomers = customersInPeriod(dimRows);
  const popular = [...productBuyers.entries()]
    .map(([k, buyers]) => ({ k, count: buyers.size, label: productLabels.get(k)! }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  for (const p of popular) {
    const missing = [...allCustomers].filter((c) => !productBuyers.get(p.k)?.has(c));
    if (missing.length > 0) {
      opps.push({
        id: `prod-${p.k}`,
        kind: "product",
        title: p.label,
        detail: `${missing.length} active customers not buying this top product`,
      });
    }
  }

  const collShare = buildCollections(monthRows, prevMonthRows);
  const under = collShare.filter((c) => c.marketSharePercent < 8 && c.revenue > 0);
  for (const c of under.slice(0, 3)) {
    opps.push({
      id: `coll-${c.id}`,
      kind: "collection",
      title: c.label,
      detail: `Underrepresented collection (${c.marketSharePercent.toFixed(1)}% share)`,
    });
  }

  return opps.slice(0, 12);
}

function buildTimeline(
  monthRows: AnalyticsFactRow[],
  prevMonthRows: AnalyticsFactRow[],
  lastPurch: Map<string, string>,
  firstPurch: Map<string, string>
): ExecutiveTimelineEvent[] {
  const events: ExecutiveTimelineEvent[] = [];
  const cur = customerRevenueMap(monthRows);
  const prev = customerRevenueMap(prevMonthRows);
  const monthStart = toIsoDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1));

  for (const [key, c] of cur) {
    if (c.revenue >= 50000) {
      events.push({
        id: `large-${key}`,
        kind: "large_customer",
        date: lastPurch.get(key) ?? monthStart,
        title: c.label,
        detail: "Large customer activity this month",
        amount: c.revenue,
      });
    }
    const pRev = prev.get(key)?.revenue ?? 0;
    const g = pctChange(c.revenue, pRev);
    if (g != null && g > 15) {
      events.push({
        id: `up-${key}`,
        kind: "revenue_increase",
        date: lastPurch.get(key) ?? monthStart,
        title: c.label,
        detail: `Revenue up ${g.toFixed(1)}% vs last month`,
        amount: c.revenue - pRev,
      });
    }
    if (pRev > 0 && g != null && g < -15) {
      events.push({
        id: `down-${key}`,
        kind: "revenue_drop",
        date: lastPurch.get(key) ?? monthStart,
        title: c.label,
        detail: `Revenue down ${Math.abs(g).toFixed(1)}% vs last month`,
        amount: pRev - c.revenue,
      });
    }
  }

  for (const [key, d] of firstPurch) {
    if (d >= monthStart) {
      const label = cur.get(key)?.label ?? key;
      events.push({
        id: `first-${key}`,
        kind: "first_purchase",
        date: d,
        title: label,
        detail: "First purchase recorded",
      });
    }
  }

  const recentCutoff = toIsoDate(new Date(Date.now() - 60 * 86400000));
  for (const [key, d] of lastPurch) {
    if (d >= recentCutoff && !cur.has(key)) {
      events.push({
        id: `last-${key}`,
        kind: "last_purchase",
        date: d,
        title: prev.get(key)?.label ?? key,
        detail: "Last purchase — now inactive",
      });
    }
    if (d < recentCutoff && firstPurch.get(key)! < recentCutoff) {
      events.push({
        id: `lost-${key}`,
        kind: "lost_customer",
        date: d,
        title: prev.get(key)?.label ?? cur.get(key)?.label ?? key,
        detail: "Customer lost (60+ days inactive)",
      });
    }
  }

  for (const [key, c] of cur) {
    const last = lastPurch.get(key);
    if (last && last < recentCutoff && (c.revenue ?? 0) > 0) {
      events.push({
        id: `rec-${key}`,
        kind: "recovered_customer",
        date: last,
        title: c.label,
        detail: "Customer returned after inactivity",
        amount: c.revenue,
      });
    }
  }

  return events
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 30);
}

function buildHeatmap(dimRows: AnalyticsFactRow[]): ExecutiveSalesIntelligenceBundle["heatmap"] {
  const now = new Date();
  const months: { key: string; label: string }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleString("en", { month: "short", year: "2-digit" }),
    });
  }

  const monthStart = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const slice = applyDateFilters(dimRows, toIsoDate(monthStart), toIsoDate(now));

  const byCustomerMonth = new Map<string, Map<string, number>>();
  const customerLabels = new Map<string, string>();
  let customerTotals = new Map<string, number>();

  for (const r of salesRows(slice)) {
    const ck = customerKey(r);
    const d = r.date ? parseIsoDate(r.date) : null;
    if (!d || ck === "unknown") continue;
    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    customerLabels.set(ck, customerLabel(r));
    let cm = byCustomerMonth.get(ck);
    if (!cm) cm = new Map();
    cm.set(mk, (cm.get(mk) ?? 0) + (r.amount ?? 0));
    byCustomerMonth.set(ck, cm);
    customerTotals.set(ck, (customerTotals.get(ck) ?? 0) + (r.amount ?? 0));
  }

  const topCustomers = [...customerTotals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([k]) => k);

  const cells: HeatmapCell[] = [];
  for (const ck of topCustomers) {
    const cm = byCustomerMonth.get(ck) ?? new Map();
    let prevRev = 0;
    for (const m of months) {
      const rev = cm.get(m.key) ?? 0;
      const g = pctChange(rev, prevRev);
      cells.push({
        customer: customerLabels.get(ck) ?? ck,
        key: ck,
        month: m.key,
        monthLabel: m.label,
        revenue: rev,
        tone: toneFromGrowth(g),
      });
      prevRev = rev;
    }
  }

  return {
    customers: topCustomers.map((k) => customerLabels.get(k) ?? k),
    months: months.map((m) => m.key),
    monthLabels: months.map((m) => m.label),
    cells,
  };
}

export async function loadExecutiveSalesIntelligence(
  uiFilters: ExecutiveDashboardFilters
): Promise<ExecutiveSalesIntelligenceBundle> {
  const live = await loadAnalyticsFacts({});
  const usingDemoData = live.length === 0;
  const facts = usingDemoData ? buildExecutiveDemoFacts() : live;
  const filterOptions = extractFilterOptions(facts);
  const dimRows = applyDimensionalFilters(facts, dimFilters(uiFilters));

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
  const lastMonthStart = new Date(
    lastMonthEnd.getFullYear(),
    lastMonthEnd.getMonth(),
    1
  );

  const monthRows = applyDateFilters(
    dimRows,
    toIsoDate(monthStart),
    toIsoDate(now)
  );
  const prevMonthRows = applyDateFilters(
    dimRows,
    toIsoDate(lastMonthStart),
    toIsoDate(lastMonthEnd)
  );

  const lastPurch = lastPurchaseMap(dimRows);
  const firstPurch = firstPurchaseMap(dimRows);

  const { growers, declines } = buildGrowersDeclines(
    monthRows,
    prevMonthRows,
    lastPurch
  );

  return {
    scoreboard: buildScoreboard(dimRows),
    growers,
    declines,
    productMovement: buildProductMovement(monthRows, prevMonthRows),
    collections: buildCollections(monthRows, prevMonthRows),
    visits: buildVisits(monthRows, prevMonthRows, lastPurch),
    opportunities: buildOpportunities(monthRows, prevMonthRows, dimRows),
    timeline: buildTimeline(
      monthRows,
      prevMonthRows,
      lastPurch,
      firstPurch
    ),
    heatmap: buildHeatmap(dimRows),
    filterOptions,
    usingDemoData,
  };
}
