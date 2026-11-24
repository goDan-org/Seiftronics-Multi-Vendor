# Seller Payout Requests

This milestone adds a seller-initiated payout request queue. It does **not** transfer funds.

## Schema
- `marketplace_payout_requests`: request amount, currency, seller, payout method, destination summary, seller note, workflow status, administrator note/payment reference and timestamps.
- Sellers can read their own request rows. Direct client insert/update/delete access is denied.
- Statuses: requested, approved, processing, paid, rejected, cancelled.

## RPCs
- `request_seller_payout`: authenticated seller-only request. Locks the seller's profile row to serialize request submissions, checks seller approval, validates amount/destination, and rejects requests exceeding available ledger earnings minus active/paid request reservations.
- `cancel_seller_payout_request`: sellers can cancel only their own requests while status is `requested`.

## Seller UI
Route: `/seller/payouts`. Displays available ledger balance, existing reservations, free balance, a request form, and request history. The earnings page links to payouts.

## Important limitations / next steps
- No payout transfer integration is enabled. Administrators must review requests through a future protected admin workflow.
- Destination summary is stored as entered and visible to the seller and authorized administrators. Sellers should not enter PINs, passwords, card credentials, or other secrets.
- Paid request amounts remain reserved in calculations until a future payout processing workflow reconciles them against ledger entries.
- Currency-specific balances are kept separate. UI currently shows one currency at a time based on the first available entry/request; sellers with multiple currencies need a dedicated selector.
- Before production, review this migration against the deployed schema, add admin-only transitions and payout processing audit logs, and test RPC locking/RLS and cancellation/request races in Supabase.
- No database migration, Nuxt build, or automated tests were run as part of this PR.
