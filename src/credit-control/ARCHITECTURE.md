# Credit Control — Architecture & Business Rules

Documentation only (pre–Sprint 3).  
**Do not treat this file as executable logic.** Matching, imports, and Firestore writes belong in later sprints.

---

## Three information sources

### 1. Canal de Vente → `ReferenceCustomer` (`cc_referenceCustomers`)

**Purpose:** Reference database only.

**Stores:**

- Client Code
- Salesperson
- Category
- Customer Name
- Prenom

**Rules:**

- A customer may exist here with **zero** outstanding balance and must remain available for future trading.
- Canal de Vente **NEVER** creates the active debtor list.
- Canal de Vente is **not** the outstanding statement and **not** the working customer list.

### 2. Relevé de Compte → `ActiveCustomer` + `Invoice` (`cc_activeCustomers`, `cc_invoices`)

**Purpose:** Creates the **active debtor workspace**.

**Rules:**

- Contains **only** customers with unpaid invoices.
- If an invoice disappears from the latest statement, it is treated as paid and leaves the working list.
- Paid / historical invoices are out of scope for the operational workspace.

### 3. Credit Control operational data

Collections / models such as:

- Comments
- Timeline
- Promises to Pay
- Management Requests
- Notifications
- Watch List

**Rules:**

- Belong **ONLY** to **active customers** (`ActiveCustomer.id`).
- **Never** attach operational records to Canal-only reference customers (`ReferenceCustomer` with no active debtor row).
- These records must **never** be overwritten by Canal or Relevé imports.

---

## Official matching hierarchy (Sprint 3 Invoice Matching Engine)

The matching engine **MUST** always follow this order.  
**Never guess.** Manual review is always preferable to an incorrect match.

### LEVEL 1 — Highest confidence (Invoice Number)

Match by **Invoice Number**.

If the same invoice exists in both Canal de Vente and Relevé de Compte, use that invoice to establish the **permanent** relationship between:

- Client Code
- Customer Name
- Prenom

This creates the **trusted customer identity**.

Durable links are intended to live in `InvoiceClientLink` / `cc_invoiceClientLinks` (see types).  
Level 1 is the only path that should create a new trusted identity from raw imports.

### LEVEL 2 — Inherit Client Code (Name + Prenom after trust exists)

Once a trusted relationship has been created (Level 1):

- Future invoices belonging to the **same Customer Name + Prenom** may **automatically inherit** the same Client Code.
- This avoids waiting for the next Canal de Vente import.

Level 2 must **not** run unless a Level 1 (or equivalent trusted) link already exists for that identity.

### LEVEL 3 — Leave unmatched

If neither Level 1 nor Level 2 succeeds:

- Leave the customer **unmatched**
- **Salesperson** = blank
- **Category** = blank
- **Client Code** = `null`

**Forbidden automatic matches:**

- Never match on **Customer Name alone**
- Never match on **Prenom alone**

---

## Relationship summary (for implementers)

| Concept | Points to |
|--------|-----------|
| Active workspace customer | `ActiveCustomer` |
| Permanent sales reference | `ReferenceCustomer` (via Client Code / `referenceCustomerId` when matched) |
| Unpaid statement lines | `Invoice.customerId` → `ActiveCustomer.id` |
| Trusted invoice → Client Code map | `InvoiceClientLink` (matching engine; not CC comments/timeline) |
| Temporary no-Canal placeholder | `PendingCustomer` → `cc_pendingCustomers` only (never Customer List) |
| Comments / timeline / promises / etc. | `customerId` → **`ActiveCustomer.id` only** |

---

## Pending Customers (Sprint 3.5 / 3.5.1)

### Purpose

When a Relevé invoice cannot be matched via `cc_invoiceClientLinks` and is not a known Canal customer, Credit Control may create a **Pending Customer** so import can continue.

### Collection

- `cc_pendingCustomers`

### Shape (customer-centric)

One document **per customer name** (exact Relevé Nom). Multiple invoices append to `invoices[]`.

```
{
  customerName: "MRS LUDMILA",
  status: "pending",
  referenceSource: "Relevé Compte",
  pendingReason: "Missing from Canal de Vente",
  createdDate: "...",
  lastUpdated: "...",
  invoices: [
    { invoiceNumber, documentType, dueDate, amount, importDate },
    ...
  ],
  clientCode: null,
  salesperson: null,
  category: null,
  mergedReferenceCustomerId: null,
  mergedAt: null
}
```

### Rules

- A Pending Customer is **not** an Active Customer and **not** a Reference Customer.
- **Never invent** Client Code, Salesperson, Category, BRN, VAT, credit terms, or address.
- Creating pending for the same customer name **must not** create a second document — append the invoice instead.
- Pending customers must **never** appear in Customer List, Customer Search, Customer Dashboard, or Customer Statistics.
- Canal de Vente remains the **only** master source for official customer identity.

### Future Canal de Vente merge (NOT implemented yet)

Later sprint design:

1. Canal import upserts official rows into `cc_referenceCustomers` (Client Code, Salesperson, Category, credit terms, etc.).
2. Find the **one** `cc_pendingCustomers` doc for that customer name (`status === "pending"`).
3. Create / confirm the official `ReferenceCustomer` from Canal data only.
4. Attach **every** invoice in `invoices[]` to the new customer / invoice links.
5. Mark the pending document `completed` or `merged` (`markPendingCustomerMerged` stub; do not wire into Canal import yet).

---

## Relevé synchronization (Sprint 4)

Invoice Number is the unique key in `cc_invoices` (doc id = safe invoice number).

| Situation | Action |
|-----------|--------|
| Invoice not in Firestore (matched / manual) | Create with status `Outstanding` |
| Invoice not in Firestore (pending customer) | Create with status `Pending Customer` |
| Invoice exists (`Outstanding` / `Pending Customer`) | Skip — never duplicate |
| Invoice exists (`Settled`) and appears in Relevé | Reopen (same record; status Outstanding or Pending Customer) |
| Firestore open invoice missing from latest Relevé | Mark `Settled` — never delete |

Statuses allowed: **Outstanding**, **Settled**, **Pending Customer** only.

History is written to `cc_importHistory` only when at least one invoice create/settle/reopen occurs. Re-importing an identical Relevé is idempotent (no writes, no history row).

---

## Customer Collection Status Engine (Sprint 7)

Live, **read-only** classification of each reference customer. Status is **never written** to Firestore.

### Priority (highest wins — one status only)

1. **Pending Customer** — name matches an open `cc_pendingCustomers` document (exact name, case-insensitive)
2. **Critical** — has Outstanding invoice(s); oldest overdue ≥ 90 days
3. **Overdue** — has Outstanding invoice(s); at least one overdue; oldest overdue &lt; 90 days
4. **Due Soon** — Outstanding invoices; none overdue; earliest due date in `[today, today+14]`
5. **Current** — no overdue; nothing due within 14 days

### Inputs

- `cc_referenceCustomers` (identity)
- `cc_invoices` (Outstanding amounts / due dates)
- `cc_pendingCustomers` (Priority 1)

### Outputs (in memory)

`status`, `statusColor`, `oldestOverdueDays`, `outstandingInvoices`, `totalOutstanding`, `nextDueDate`

### Future compatibility

Reminder Engine and Accountant Workbench should **consume** this engine (or the same priority rules) without inventing parallel statuses. Do not persist status until a later sprint explicitly requires it.

---

## Customer Reminder Engine (Sprint 8.0)

Foundation only: stores per-customer reminder **settings** and computes live reminder **tasks**. Does **not** send email, WhatsApp, or notifications. Does **not** modify invoices.

### Collection

`cc_customerReminderSettings` — document id = **Client Code**.

Fields: `enabled`, `beforeDueDays`, `before60Days`, `before90Days`, `createdAt`, `updatedAt`.

Virtual defaults when no document exists (never auto-created): `enabled=true`, `beforeDueDays=7`, `before60Days=10`, `before90Days=15`. Day values validated `0–120`.

### Live engine (read-only results)

Reads: `cc_referenceCustomers`, `cc_invoices`, `cc_customerReminderSettings`.  
Writes: **only** `cc_customerReminderSettings` (via Save / Restore Defaults on Customer Profile).

Reminder results are **never** written to Firestore.

### Reminder types & priority

1 Pending Customer · 2 Critical · 3 Overdue · 4 90 Day Reminder · 5 60 Day Reminder · 6 Due Soon · 7 Current

### Dashboard

One KPI only: **Reminders Today** — count of Outstanding invoices whose settings-driven trigger date is today.

---

## Accountant Workbench (Sprint 9.0)

Read-only daily workspace at `/credit-control/workbench`.

### Behaviour

- Aggregates existing data from `cc_referenceCustomers`, `cc_invoices`, `cc_pendingCustomers`, `cc_customerReminderSettings`, `cc_importHistory`.
- Consumes **Reminder Engine** (`computeReminders`) and **Collection Status Engine** (`buildCustomerStatusIndex`) without modifying them.
- **Never writes** to Firestore (no add/update/delete/batch).
- Display priority (invoice rows): Pending Customer → Reminder Today → Critical (90+) → Overdue → Due Today → Due Soon → Current.
- Navigation: Dashboard ↔ Accountant Workbench ↔ Customers.

### Non-goals

No email/WhatsApp/notifications. No reminder settings UI changes. No import/sync/matching/ledger/status-engine/dashboard-calculation changes.

---

## Collection Activity Timeline (Sprint 10.0)

Permanent collection history per customer in `cc_collectionActivities` (auto document ids).

### Document fields

`activityId`, `clientCode`, `invoiceNumber` (optional), `activityType`, `createdAt`, `createdBy`, `note`, `metadata`, plus soft-delete fields `deleted` / `deletedAt` / `deletedBy`.

### Rules

- Manual notes editable for **24 hours** only; system events are never editable.
- Soft delete only for manual notes (never hard delete).
- System events (Pending created/resolved, Imported, Reminder threshold) are ensured idempotently when the Timeline tab loads — **writes only** to `cc_collectionActivities`.
- Customer Profile tabs: Profile · Ledger · Reminder Settings · Timeline.
- Workbench shows read-only **Last Activity** and **Last Contact Date** (no KPI/filter logic changes).

### Local Firestore rules

`cc_collectionActivities`: `read: isSignedIn()`, `write: isOps()` — **not deployed** in this sprint.

---

## Promise To Pay (Sprint 11.0)

Independent collection `cc_paymentPromises` (auto IDs). Never modifies invoices.

### Stored status

`Active` · `Fulfilled` · `Broken` · `Cancelled` — soft-delete only.

### Live display

If stored `Active` and `promiseDate < today`, UI shows **Broken** without writing Firestore.

### Surfaces

- Customer Profile tab **Promises** + promise KPIs
- Dashboard promise KPI cards → Accountant Workbench `?promise=`
- Workbench filters + priority: Pending → Reminder Today → Promise Today → Broken Promise → Critical → Overdue → Due Today → Due Soon → Current

### Local Firestore rules

`cc_paymentPromises`: `read: isSignedIn()`, `write: isOps()` — **not deployed**.

---

## Management Reports & Analytics (Sprint 12.0)

Read-only page at `/credit-control/reports`.

### Behaviour

- Aggregates statistics from existing collections only (no new collection, no writes).
- Report cards: Outstanding Summary, Ageing, Critical Customers (Top 20), Promise Summary, Reminder Summary, Collection Activity.
- Charts via **recharts**: age buckets, promise pie, activity bars, top customers.
- Filters: date range, customer, client code, outstanding / critical / pending / broken promises.
- Export current filtered view: PDF, Excel, CSV (client-side; no email/automation).

### Navigation

Dashboard · Customers · Workbench · Reports

---

## Productivity UX (Sprint 13.0)

Global Search (Ctrl+K), Saved Views, Favourites, Recent customers, Quick Filter chips.

### Collections (new)

- `cc_savedViews` — auto ids; owner-scoped filters / default view
- `cc_favouriteCustomers` — doc id `ownerUid_ClientCode`; owner-scoped stars

### Behaviour

- Search indexes customers / invoices / promises / pending / notes / reminder settings (lazy, debounced 250ms).
- Recent customers: last 20 in **localStorage** only.
- Favourites sync to Firestore; appear first on Customers list; star on Profile / List / Search.
- Saved views store filter snapshots; optional Default loads on Credit Control Dashboard.
- Quick filters: All · Outstanding · Critical · Reminder Today · Broken Promise · Promise Today · Pending · Favourite · Recent.
- Search available on Dashboard, Customers, Workbench, Reports, Customer Profile.
- Deep links: `?tab=ledger|reminders|timeline|promises` and `?invoice=`.

### Local Firestore rules

Owner-only read/write for `cc_savedViews` and `cc_favouriteCustomers` — **not deployed**.

---

## Production Polish (Sprint 14.0)

Presentation-only UX: shared `credit-control.css` tokens, `CcUi` shells/skeletons/empty/error, sticky tables/headers/filters, search highlight + recent searches (localStorage), lazy Workbench/Reports/Profile routes, print/export polish. **No** calculation, schema, or Firestore write changes.

---

## Explicit non-goals of this document

- No import engine
- No matching implementation
- No Firestore reads/writes
- No UI changes
- No changes to interface shapes, services, or collection path strings in code

Sprint 3 should implement behaviour **consistent with the hierarchy above**, without inventing weaker matching rules.
