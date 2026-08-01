/**
 * Built-in command definitions (Sprint A11).
 */

import type { SearchCommand } from "../models/SearchTypes";

export const SEARCH_COMMANDS: SearchCommand[] = [
  {
    id: "cmd-sales-today",
    label: "Sales Today",
    aliases: ["sales today", "today sales"],
    href: "/analytics/executive",
    description: "Open Executive Dashboard for today’s sales view",
    group: "commands",
  },
  {
    id: "cmd-top-customers",
    label: "Top Customers",
    aliases: ["top customers", "best customers"],
    href: "/analytics/reports",
    description: "Open Report Builder · Top Customers",
    group: "commands",
  },
  {
    id: "cmd-overdue",
    label: "Overdue",
    aliases: ["overdue", "past due"],
    href: "/credit-control",
    description: "Open Credit Control overdue worklist",
    group: "commands",
  },
  {
    id: "cmd-outstanding",
    label: "Outstanding",
    aliases: ["outstanding", "balances"],
    href: "/credit-control/workbench",
    description: "Open Accountant workbench outstanding",
    group: "commands",
  },
  {
    id: "cmd-returns-today",
    label: "Returns Today",
    aliases: ["returns today", "today returns"],
    href: "/dashboard",
    description: "Open returns dashboard",
    group: "commands",
  },
  {
    id: "cmd-payments-today",
    label: "Payments Today",
    aliases: ["payments today", "today payments"],
    href: "/credit-control/workbench",
    description: "Open payments workbench",
    group: "commands",
  },
  {
    id: "cmd-open-reports",
    label: "Open Reports",
    aliases: ["open reports", "reports"],
    href: "/analytics/reports",
    description: "Open Analytics Report Builder",
    group: "commands",
  },
  {
    id: "cmd-analytics",
    label: "Analytics",
    aliases: ["analytics", "open analytics"],
    href: "/analytics",
    description: "Open Analytics home",
    group: "commands",
  },
  {
    id: "cmd-insights",
    label: "Insights",
    aliases: ["insights", "ask insights"],
    href: "/analytics/insights",
    description: "Open Seaboxx Insights",
    group: "commands",
  },
  {
    id: "cmd-comparison",
    label: "Comparison Studio",
    aliases: ["comparison", "compare"],
    href: "/analytics/comparison-studio",
    description: "Open Comparison Studio",
    group: "commands",
  },
  {
    id: "cmd-deliveries",
    label: "Deliveries",
    aliases: ["deliveries", "open deliveries"],
    href: "/deliveries-v3",
    description: "Open Deliveries",
    group: "commands",
  },
  {
    id: "cmd-search-centre",
    label: "Search Centre",
    aliases: ["search centre", "command center", "command centre"],
    href: "/search",
    description: "Open Universal Search page",
    group: "commands",
  },
];
