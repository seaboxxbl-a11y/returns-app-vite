# Supplier Payment — Architecture & Business Rules

Documentation only (Phase 1 shell).  
**Do not treat this file as executable logic.**

---

## Purpose

Supplier Payment is the production accounts-payable module for Seaboxx.

The central question for users:

**What do we owe our suppliers?**

---

## Navigation

- **One** top-level Seaboxx nav item: **Supplier Payment** → `/supplier-payment`
- Internal sections (not separate top-level nav items):
  - Overview
  - Suppliers (primary working view)
  - Invoices (global view across suppliers)
  - Payments (global payment history)
  - Documents
    - Remittance Advice
    - Statement of Account

---

## Data hierarchy (supplier-centric)

```
SUPPLIER
  ↓
INVOICES
  ↓
PAYMENTS (separate transaction records)
```

- A supplier has many invoices.
- An invoice belongs to one supplier.
- An invoice can have many payment transactions (partial payments supported).
- **Do not** store payment history only as a `paid` field on the invoice.
- Invoice payment status is **derived**, never manually selected:
  - `NOT_PAID` — paid total = 0
  - `PARTIALLY_PAID` — paid > 0 and remaining > 0
  - `PAID` — remaining = 0
- Supplier outstanding balance = sum of outstanding invoice balances.

Documents (remittance advice, statements) are views/actions over the same data — not separate systems.

---

## Firestore collections (future phases)

All production data uses the `sp_` prefix:

| Constant | Collection |
|----------|------------|
| `sp_suppliers` | Supplier master |
| `sp_invoices` | Supplier invoices |
| `sp_payments` | Payment transactions |
| `sp_allocations` | Payment ↔ invoice allocations |
| `sp_documents` | Generated/uploaded documents |

**Do not reuse:**

- `payments` — customer ops collections
- `suppliers`, `supplierLedger*` — legacy prototype
- `ax_*` — Analytics sales data
- `cc_*` — Credit Control receivables

See `src/supplier-payment/services/collections.ts`.

---

## Permissions

- Module access: `platformPermissions.supplierPayment === true`
- Route guard: `RequirePlatformPermission permission="supplierPayment"`
- No email allowlist (unlike legacy Supplier Ledger prototype)

---

## Legacy Supplier Ledger

`src/pages/supplier-ledger/` and `src/components/supplier-ledger/` remain until this module is feature-complete. Do not mix prototype code with Supplier Payment.

---

## Phase 1 scope

Shell only: routes, internal nav, permission integration, placeholder pages. No Firestore writes, no financial logic, no PDF/upload flows.
