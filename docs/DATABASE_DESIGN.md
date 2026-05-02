# Database Design — Grocery Booking System

## 1. Design Thinking & Approach

### Requirements Analysis
From the assessment, we have **two roles** (Admin, User) and need to support:
- **Admin**: CRUD grocery items + manage inventory
- **User**: View available items + book multiple items in one order

### Entity Identification
| Entity | Why |
|---|---|
| `users` | Both admins and regular users need accounts to be authenticated |
| `grocery_items` | Core product catalog managed by admins |
| `orders` | A user places an order (the "booking") |
| `order_items` | Join table: one order can have multiple grocery items with quantities |

### Why This Design?

1. **Separate `order_items` table (normalization)**
   - A user can book *multiple* grocery items in a *single* order.
   - Instead of storing an array/JSON of items inside the order (anti-pattern), we use a proper junction table.
   - This allows querying "top-selling items", "revenue per item", etc. easily.

2. **`inventory` as a column on `grocery_items` (not a separate table)**
   - The requirement says "manage inventory levels", not "track inventory history".
   - A simple `inventory` integer column is sufficient and avoids over-engineering.
   - If audit/history is needed later, an `inventory_logs` table can be added without breaking anything.

3. **Soft deletes (`deleted_at`)**
   - Grocery items should not be hard-deleted because existing orders reference them.
   - Soft delete preserves referential integrity and historical data.

4. **`role` as an enum on `users`**
   - Only two roles (admin/user), so a simple enum is cleaner than a separate `roles` table.
   - If RBAC with permissions is needed later, a `roles` + `permissions` table can be introduced.

5. **`status` on orders**
   - Orders go through a lifecycle: `pending → confirmed → delivered → cancelled`.
   - Enables filtering, reporting, and future workflow extensions.

---

## 2. Entity Relationship Diagram (ERD)

```
┌──────────────┐       ┌──────────────────┐
│    users      │       │   grocery_items   │
├──────────────┤       ├──────────────────┤
│ id (PK)      │       │ id (PK)          │
│ name         │       │ name             │
│ email (UQ)   │       │ category         │
│ password     │       │ price            │
│ role (enum)  │       │ inventory        │
│ created_at   │       │ deleted_at       │
│ updated_at   │       │ created_at       │
└──────┬───────┘       │ updated_at       │
       │               └────────┬─────────┘
       │ 1:N                    │ 1:N
       ▼                        ▼
┌──────────────┐       ┌──────────────────┐
│    orders     │       │   order_items     │
├──────────────┤       ├──────────────────┤
│ id (PK)      │◄──────│ id (PK)          │
│ user_id (FK) │  1:N  │ order_id (FK)    │
│ status       │       │ grocery_item_id  │
│ total_price  │       │ quantity         │
│ created_at   │       │ unit_price       │
│ updated_at   │       │ created_at       │
└──────────────┘       └──────────────────┘
```

---

## 3. Indexing Strategy

| Table | Index | Type | Reason |
|---|---|---|---|
| `users` | `email` | UNIQUE | Login lookups, prevent duplicates |
| `users` | `role` | B-TREE | Filter admins vs users |
| `grocery_items` | `category` | B-TREE | Filter/search by category |
| `grocery_items` | `deleted_at` | PARTIAL (`WHERE deleted_at IS NULL`) | Fast query of active items only |
| `grocery_items` | `name` | B-TREE | Search by name |
| `orders` | `user_id` | B-TREE | "My orders" query |
| `orders` | `status` | B-TREE | Filter by order status |
| `orders` | `created_at` | B-TREE | Sort/filter by date |
| `order_items` | `order_id` | B-TREE | Fetch items for an order |
| `order_items` | `grocery_item_id` | B-TREE | "Which orders contain this item?" |
| `order_items` | `(order_id, grocery_item_id)` | UNIQUE COMPOSITE | Prevent duplicate item in same order |

---

## 4. Scalability Considerations

- **Decimal for price**: Uses `decimal(10,2)` to avoid floating-point errors.
- **`unit_price` on `order_items`**: Captures price at time of purchase (price may change later).
- **Soft delete**: Preserves data integrity for historical orders.
- **Enum for status/role**: Enforced at DB level, easy to extend.
- **Timestamps everywhere**: Audit trail for all records.
- **Partial index on `deleted_at`**: Only indexes active items — smaller, faster index.
