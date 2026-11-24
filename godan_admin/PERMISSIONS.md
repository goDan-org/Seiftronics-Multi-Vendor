# Admin permissions foundation

This migration adds capability helpers without changing existing admin RLS policies. Existing policies still use their prior broad admin checks, so this helper is **not a complete enforcement rollout** yet.

## Permission keys

| Permission | Roles |
| --- | --- |
| catalog.read / catalog.write | super_admin, admin, product_manager |
| inventory.read / inventory.write | super_admin, admin, inventory_manager |
| orders.read / orders.write | super_admin, admin, operations_admin (legacy operations), support (read only) |
| sellers.read / sellers.write | super_admin, admin, operations_admin (legacy operations), support (read only) |
| customers.read | super_admin, admin, operations_admin, support |
| finance.read / finance.write | super_admin, admin, finance_admin (legacy finance) |
| payments.read / payments.write | super_admin, admin, finance_admin (legacy finance) |
| refunds.read / refunds.write | super_admin, admin, finance_admin (legacy finance) |

## RPCs

- `has_admin_permission(permission_key)`: returns true/false for the authenticated user.
- `get_my_admin_permissions()`: returns the current user's permitted capability keys.

## Next enforcement phase

Replace broad admin policies with permission-specific policies, using `has_admin_permission` on the relevant table/operation. Do this in focused migrations after reviewing table semantics; do not assume read/write on a table equals permission to execute a financial action.
