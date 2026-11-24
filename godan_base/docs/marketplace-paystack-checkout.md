# Marketplace checkout / Paystack setup

Required deployment variables:
- `NUXT_PUBLIC_SUPABASE_URL`
- `NUXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only)
- `PAYSTACK_SECRET_KEY` (server-only)
- `NUXT_PUBLIC_SITE_URL` (canonical public site URL)

Never put the service-role key or Paystack secret in client-side code or a `NUXT_PUBLIC_` variable.

## Checkout flow
1. Browser sends product IDs and quantities plus delivery details with the signed-in user's Supabase access token.
2. Server verifies the access token using Supabase Auth.
3. The database RPC `create_marketplace_order` rechecks active products, locks product rows, validates stock and calculates the amount from database prices, reserves stock, and creates order items.
4. Server stores a pending Paystack payment record and initializes Paystack using the trusted order total in KES minor units.
5. Paystack returns the customer to `/marketplace/checkout/verify`; that route calls the server verify endpoint.
6. Server verifies the transaction with Paystack, compares reference/currency/amount to the stored payment, and calls the database completion RPC.

## Deployment
Configure the environment variables in the deployment host. Use Paystack test keys first. Confirm the public site URL is correct so the callback URL is built correctly. Paystack webhook reconciliation is also implemented at `POST /api/webhooks/paystack`. Configure that URL in Paystack dashboard. The webhook validates the HMAC-SHA512 signature, then independently verifies the transaction with Paystack and checks reference, currency and amount before confirming the order.
