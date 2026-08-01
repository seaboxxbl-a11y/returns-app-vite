# Seaboxx Analytics — Architecture Foundation

> Sprint A1 — foundation only. No imports, dashboards, charts, KPIs, or Firestore I/O.

## Philosophy

Seaboxx Analytics is a **read-oriented intelligence layer** built on four authoritative data domains. It does not replace Credit Control, Returns, Deliveries, or operational workflows. Those systems remain the systems of record for collection actions, reminders, promises, and day-to-day ops.

Analytics exists to answer:

- What sold, to whom, through which channel?
- What is owed, paid, and credited?
- What stock is available, where?

Every future report, comparison, and dashboard must compose from these domains — never invent parallel business entities.

## One source of truth

| Concern | Domain | Rule |
|--------|--------|------|
| Who the customer is | Customer Master | Single customer identity; no shadow customer lists |
| What was sold | Journal de Vente | Sales facts only; historical + incremental |
| What is financial | Relevé de Compte | Outstanding, payments, credit notes, balances |
| What is in stock | Live Stock Goodlands | Warehouse availability; multi-warehouse ready |

**No duplicate business entities.** A Customer in Analytics is the same conceptual customer as elsewhere. An Invoice Number is unique. Product identity follows the unique-key strategy. Analytics must not create a second “customer master” or a second invoice ledger for convenience.

Credit Control continues to own collection behaviour (reminders, timeline, promises, workbench). Analytics must not fork those engines.

## The four data domains

### 1. Customer Master

**Purpose:** Single source of truth for customer information.

Holds identity and commercial attributes (code, name, salesperson, category, brand/collection links as applicable). Downstream domains reference customers by **Customer Code**, never by ambiguous name-only matching in foundation design.

### 2. Journal de Vente

**Purpose:** Sales transactions — historical and incremental.

Records line-level or document-level sales activity. Supports initial load and later incremental refreshes. Does not replace Relevé for balances; it answers “what sold.”

### 3. Relevé de Compte

**Purpose:** Financial information.

Outstanding amounts, payments, credit notes, and balances. Complements Journal de Vente: sales activity vs financial position. Unique invoice identity is **Invoice Number**.

### 4. Live Stock Goodlands

**Purpose:** Warehouse availability.

Starts with Goodlands; MFD and future warehouses are first-class in the model. Snapshots describe quantity and location at a point in time — not transactional stock movements in this foundation sprint.

## Incremental imports

Three architectural modes (configuration only in A1):

1. **Initial Import** — first full load of a domain.
2. **Incremental Import** — append/update using unique keys; no unnecessary full wipe.
3. **Rebuild Import** — controlled full rebuild when integrity requires it.

Implementation, parsing, and Firestore persistence belong to later sprints. A1 defines modes and unique-key strategy only.

## Unique key strategy (summary)

| Entity | Primary unique key |
|--------|-------------------|
| Customer | Customer Code |
| Invoice | Invoice Number |
| Product | Product Code if available; else configurable unique product key |
| Supplier | Supplier Name |
| Collection | Collection Name |

See `config/uniqueKeys.ts` for the centralised strategy document-as-code.

## Future Analytics Engine

Later sprints will introduce:

- Import pipelines per domain
- Metric and dimension registries (constants already reserved)
- Dashboards (Executive, Sales, Credit, Inventory, Studio)
- Charts, comparisons, and widgets

All of those must consume the models and config in this module. They must not redefine domains or invent parallel entity stores.

## Module layout

```
src/analytics/
  components/     # Shared UI (Coming Soon shells)
  pages/          # Placeholder route targets (not wired in A1)
  services/       # Reserved — no I/O in A1
  hooks/          # Reserved — no data hooks in A1
  types/          # Domain and shared type aliases
  models/         # Strongly typed entity models
  utils/          # Reserved helpers
  config/         # Domains, keys, import modes, constants
  ANALYTICS_ARCHITECTURE.md
```

## Explicit non-goals of Sprint A1

- No dashboards, reports, charts, KPIs, widgets, or comparisons
- No Firestore reads, writes, collections, or rules changes
- No import processing
- No changes to Credit Control, Auth, or existing navigation
- Placeholder pages are files only; they are not registered in the app router in A1

---

## Import Centre & Import Engine (Sprint A2)

All future Analytics data enters through the **Analytics Import Centre** (`/analytics/import-centre`).

### Engine stages (generic)

File selection → workbook load → worksheet detection → column mapping → validation → duplicate detection → preview → summary → history

Excel parsing and domain persistence are **not** implemented in A2. The UI runs a **placeholder workflow** only. History is in-memory.

### Four import cards

Customer Master · Journal de Vente · Relevé de Compte · Live Stock Goodlands

Credit Control Import Centre is unchanged and separate.

---

## Excel Parser (Sprint A3)

Real Excel/CSV parsing for the four Analytics import types.

- Smart alias-based column mapping (EN/FR headers)
- Automatic worksheet + header-row detection
- In-memory dataset + preview (first 100 rows) + statistics
- Web Worker parsing with main-thread fallback
- **No Firestore writes. No report/KPI calculations.**

---

## Safe Import Persistence (Sprint A4)

Workflow: Parse → Validate → Duplicate detection → Dry run → User confirm → Batched writes → History.

### New collections (`ax_*` only)

- `ax_customers`, `ax_suppliers`, `ax_products`, `ax_invoices`, `ax_payments`
- `ax_salesTransactions`, `ax_stockSnapshots`, `ax_salespersons`
- `ax_importHistory`, `ax_importJobs`

Credit Control `cc_*` collections are never written by Analytics.

### Duplicate keys

Invoice Number · Customer Code · Product Code · Supplier Name · Payment Reference · Stock (Date+Warehouse+Product)

Updates merge changed fields only. Journal de Vente reuses existing customer/product/supplier/salesperson docs.

Rebuild mode remains architecture-only.

---

## Universal Query Engine (Sprint A5)

`src/analytics/services/query/` is the **single source of truth** for Analytics metrics.

### Credit note rule (central)

- Invoices starting with **V** → sales (positive)
- Invoices starting with **R** → credit notes / returns (**negative**)

Applied automatically to revenue, margin, quantity, cases, bottles, and related measures via `creditNoteEngine.ts`. Dashboards must not re-check prefixes.

### Capabilities

Filters · Group By · Metrics · Comparisons · KPIs · Chart-ready · Table-ready · Query cache

No UI / dashboards in A5 — engine only.

---

## Executive Dashboard V1 (Sprint A6)

Routes: `/analytics` and `/analytics/executive`.

UI consumes **`runAnalyticsQuery()` only** via `executiveDashboardService` + `useExecutiveDashboard`.

Demo facts (when `ax_*` empty) are passed as `facts` into the Query Engine — never hardcoded in chart/KPI components.
