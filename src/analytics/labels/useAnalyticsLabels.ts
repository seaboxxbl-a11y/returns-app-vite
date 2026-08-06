/**
 * Analytics UI labels — driven by the global i18n system.
 */

import { useMemo } from "react";
import { useTranslation } from "../../i18n/LanguageProvider";

export function useAnalyticsLabels() {
  const { t } = useTranslation();

  return useMemo(
    () => ({
      moduleName: t("analytics.moduleName"),
      backToDashboard: t("analytics.backToDashboard"),
      filters: t("analytics.filters"),
      filtersTitle: t("analytics.filtersTitle"),
      showFilters: t("analytics.showFilters"),
      hideFilters: t("analytics.hideFilters"),
      applyFilters: t("analytics.applyFilters"),
      clearFilters: t("analytics.clearFilters"),
      close: t("analytics.close"),
      sections: {
        kpis: t("analytics.sections.kpis"),
        charts: t("analytics.sections.charts"),
        tables: t("analytics.sections.tables"),
      },
      pages: {
        executive: {
          title: t("analytics.pages.executive.title"),
          subtitle: t("analytics.pages.executive.subtitle"),
        },
        customers: {
          title: t("analytics.pages.customers.title"),
          subtitle: t("analytics.pages.customers.subtitle"),
        },
        customerDetail: {
          title: t("analytics.pages.customerDetail.title"),
          backToCustomers: t("analytics.pages.customerDetail.backToCustomers"),
        },
        products: {
          title: t("analytics.pages.products.title"),
          subtitle: t("analytics.pages.products.subtitle"),
        },
        dataQuality: {
          title: t("analytics.pages.dataQuality.title"),
          subtitle: t("analytics.pages.dataQuality.subtitle"),
        },
        importCentre: {
          title: t("analytics.pages.importCentre.title"),
          subtitle: t("analytics.pages.importCentre.subtitle"),
        },
        comparison: {
          title: t("analytics.pages.comparison.title"),
          subtitle: t("analytics.pages.comparison.subtitle"),
        },
        reports: {
          title: t("analytics.pages.reports.title"),
          subtitle: t("analytics.pages.reports.subtitle"),
        },
        insights: {
          title: t("analytics.pages.insights.title"),
          subtitle: t("analytics.pages.insights.subtitle"),
        },
        customerComparison: {
          title: t("analytics.pages.customerComparison.title"),
          subtitle: t("analytics.pages.customerComparison.subtitle"),
        },
        executiveSales: {
          title: t("analytics.pages.executiveSales.title"),
          subtitle: t("analytics.pages.executiveSales.subtitle"),
        },
      },
      customerDetail: {
        overview: {
          customerName: t("analytics.customerDetail.overview.customerName"),
          customerCode: t("analytics.customerDetail.overview.customerCode"),
          customerType: t("analytics.customerDetail.overview.customerType"),
          salesRep: t("analytics.customerDetail.overview.salesRep"),
          firstPurchase: t("analytics.customerDetail.overview.firstPurchase"),
          lastPurchase: t("analytics.customerDetail.overview.lastPurchase"),
          totalPurchases: t("analytics.customerDetail.overview.totalPurchases"),
          totalRevenue: t("analytics.customerDetail.overview.totalRevenue"),
          totalMargin: t("analytics.customerDetail.overview.totalMargin"),
          avgMargin: t("analytics.customerDetail.overview.avgMargin"),
          avgOrder: t("analytics.customerDetail.overview.avgOrder"),
          avgMonthly: t("analytics.customerDetail.overview.avgMonthly"),
        },
        trend: {
          granularity: t("analytics.customerDetail.trend.granularity"),
          monthly: t("analytics.customerDetail.trend.monthly"),
          weekly: t("analytics.customerDetail.trend.weekly"),
          yearly: t("analytics.customerDetail.trend.yearly"),
          revenue: t("analytics.customerDetail.trend.revenue"),
          empty: t("analytics.customerDetail.trend.empty"),
        },
        sections: {
          overview: t("analytics.customerDetail.sections.overview"),
          purchaseTrend: t("analytics.customerDetail.sections.purchaseTrend"),
          yearComparison: t("analytics.customerDetail.sections.yearComparison"),
          products: t("analytics.customerDetail.sections.products"),
          collections: t("analytics.customerDetail.sections.collections"),
          lostProducts: t("analytics.customerDetail.sections.lostProducts"),
          activity: t("analytics.customerDetail.sections.activity"),
          insights: t("analytics.customerDetail.sections.insights"),
        },
        products: {
          product: t("analytics.customerDetail.products.product"),
          revenue: t("analytics.customerDetail.products.revenue"),
          quantity: t("analytics.customerDetail.products.quantity"),
          margin: t("analytics.customerDetail.products.margin"),
          trend: t("analytics.customerDetail.products.trend"),
          empty: t("analytics.customerDetail.products.empty"),
        },
        collections: {
          collection: t("analytics.customerDetail.collections.collection"),
          revenue: t("analytics.customerDetail.collections.revenue"),
          share: t("analytics.customerDetail.collections.share"),
          trend: t("analytics.customerDetail.collections.trend"),
          empty: t("analytics.customerDetail.collections.empty"),
        },
        lostProducts: {
          product: t("analytics.customerDetail.lostProducts.product"),
          lastPurchase: t("analytics.customerDetail.lostProducts.lastPurchase"),
          revenueLost: t("analytics.customerDetail.lostProducts.revenueLost"),
          qtyPrevious: t("analytics.customerDetail.lostProducts.qtyPrevious"),
          empty: t("analytics.customerDetail.lostProducts.empty"),
        },
        activity: {
          empty: t("analytics.customerDetail.activity.empty"),
        },
      },
      customerComparison: {
        selector: {
          customerA: t("analytics.customerComparison.selector.customerA"),
          pickCustomer: t("analytics.customerComparison.selector.pickCustomer"),
          compareWith: t("analytics.customerComparison.selector.compareWith"),
          modeCustomers: t("analytics.customerComparison.selector.modeCustomers"),
          modeSegment: t("analytics.customerComparison.selector.modeSegment"),
          compareCustomers: t(
            "analytics.customerComparison.selector.compareCustomers"
          ),
          multiHint: t("analytics.customerComparison.selector.multiHint"),
          segment: t("analytics.customerComparison.selector.segment"),
          pickSegment: t("analytics.customerComparison.selector.pickSegment"),
          compare: t("analytics.customerComparison.selector.compare"),
          comparing: t("analytics.customerComparison.selector.comparing"),
        },
        sections: {
          cards: t("analytics.customerComparison.sections.cards"),
          chart: t("analytics.customerComparison.sections.chart"),
          products: t("analytics.customerComparison.sections.products"),
          collections: t("analytics.customerComparison.sections.collections"),
          behaviour: t("analytics.customerComparison.sections.behaviour"),
          opportunities: t("analytics.customerComparison.sections.opportunities"),
          insights: t("analytics.customerComparison.sections.insights"),
        },
        cards: {
          revenue: t("analytics.customerComparison.cards.revenue"),
          margin: t("analytics.customerComparison.cards.margin"),
          marginPct: t("analytics.customerComparison.cards.marginPct"),
          orders: t("analytics.customerComparison.cards.orders"),
          avgOrder: t("analytics.customerComparison.cards.avgOrder"),
          firstPurchase: t("analytics.customerComparison.cards.firstPurchase"),
          lastPurchase: t("analytics.customerComparison.cards.lastPurchase"),
          segment: t("analytics.customerComparison.cards.segment"),
          empty: t("analytics.customerComparison.cards.empty"),
        },
        chart: {
          empty: t("analytics.customerComparison.chart.empty"),
        },
        products: {
          product: t("analytics.customerComparison.products.product"),
          qty: t("analytics.customerComparison.products.qty"),
          difference: t("analytics.customerComparison.products.difference"),
          empty: t("analytics.customerComparison.products.empty"),
        },
        collections: {
          collection: t("analytics.customerComparison.collections.collection"),
          difference: t("analytics.customerComparison.collections.difference"),
          empty: t("analytics.customerComparison.collections.empty"),
        },
        behaviour: {
          interval: t("analytics.customerComparison.behaviour.interval"),
          ordersPerMonth: t("analytics.customerComparison.behaviour.ordersPerMonth"),
          avgBasket: t("analytics.customerComparison.behaviour.avgBasket"),
          avgMargin: t("analytics.customerComparison.behaviour.avgMargin"),
          largestInvoice: t("analytics.customerComparison.behaviour.largestInvoice"),
          smallestInvoice: t(
            "analytics.customerComparison.behaviour.smallestInvoice"
          ),
          empty: t("analytics.customerComparison.behaviour.empty"),
        },
        opportunities: {
          alsoBuys: t("analytics.customerComparison.opportunities.alsoBuys"),
          doesNotBuy: t("analytics.customerComparison.opportunities.doesNotBuy"),
          empty: t("analytics.customerComparison.opportunities.empty"),
        },
      },
      executiveSales: {
        sections: {
          scoreboard: t("analytics.executiveSales.sections.scoreboard"),
          growers: t("analytics.executiveSales.sections.growers"),
          declines: t("analytics.executiveSales.sections.declines"),
          productMovement: t("analytics.executiveSales.sections.productMovement"),
          collections: t("analytics.executiveSales.sections.collections"),
          visits: t("analytics.executiveSales.sections.visits"),
          opportunities: t("analytics.executiveSales.sections.opportunities"),
          timeline: t("analytics.executiveSales.sections.timeline"),
          heatmap: t("analytics.executiveSales.sections.heatmap"),
        },
      },
    }),
    [t]
  );
}

export type AnalyticsLabels = ReturnType<typeof useAnalyticsLabels>;
