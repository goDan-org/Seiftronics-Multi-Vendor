# Marketplace commission and seller earnings ledger

## Initial commission policy
- Initial platform commission: **10%** of each order-item line subtotal.
- Rate is stored in `marketplace_commission_settings`; changing it requires a trusted administrative database operation.
- Commission is calculated and stored at payment confirmation, so later rate changes do not alter historical earnings.
- Earnings start as `pending` and become `available` when that seller marks their order fulfillment as delivered.
- This feature does not send payouts or move money. Seller payouts are a later milestone.

## Ledger
Each order item produces one ledger row, uniquely keyed by `order_item_id`:
- `gross_amount`: item price × quantity
- `commission_amount`: rounded to 2 decimal places
- `seller_net_amount`: gross less commission
- `status`: pending, available, paid (paid is reserved for the future payout flow)

The payment completion RPC writes rows within its transaction. Duplicate webhook processing is safe because the ledger has a unique order-item key and uses `ON CONFLICT DO NOTHING`. A repeat of an already-successful payment can backfill missing rows.

## Access and security
- Sellers can read only ledger rows belonging to their own seller ID.
- Clients cannot insert/update/delete ledger rows; writes occur through trusted SQL functions.
- Service-role access is intended for server-side operations only. Never expose the Supabase service-role key in client runtime config.

## Deployment
Apply the migration after the existing marketplace foundation and seller fulfillment/customer tracking migrations. Do not apply directly to production until the migrations and checkout/payment flow have been reviewed and tested in Supabase staging.
