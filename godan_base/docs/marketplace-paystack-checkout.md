# Marketplace checkout / Paystack setup

## Production API

- Storefront: `https://godan.co.ke`
- API: `https://api.godan.co.ke`
- Health check: `GET https://api.godan.co.ke/api/health`
- Initialize checkout: `POST https://api.godan.co.ke/api/payments/paystack/initialize`
- Paystack webhook: `POST https://api.godan.co.ke/api/payments/paystack/webhook`

The storefront checkout composable sends the authenticated Supabase access token to the API, plus product IDs, quantities, and customer address/note data. The API verifies the user and calculates order totals from database product prices before initializing Paystack. The public API base is configurable with `NUXT_PUBLIC_API_BASE`; Nuxt defaults it to the production API URL if the variable is not supplied.

## Storefront environment variables

Configure these for the Cloudflare Pages project (Production and Preview as appropriate):

- `NUXT_PUBLIC_SUPABASE_URL`
- `NUXT_PUBLIC_SUPABASE_ANON_KEY`
- `NUXT_PUBLIC_SITE_URL=https://godan.co.ke`
- `NUXT_PUBLIC_API_BASE=https://api.godan.co.ke`

Only Supabase URL and anon key are public. Do not expose service-role or Paystack secret keys in `NUXT_PUBLIC_` variables.

## API Worker secrets and variables

Configure these on the `godan-api` Cloudflare Worker:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (secret)
- `PAYSTACK_SECRET_KEY` (secret; use the test key first)
- `PAYSTACK_CALLBACK_URL=https://godan.co.ke`
- `WORKER_ALLOWED_ORIGIN=https://godan.co.ke`

Never commit secret values to Git.

## Checkout flow

1. Customer signs in and submits the checkout form.
2. Storefront sends product IDs, quantities, billing/shipping address and note to the API with the user's Supabase bearer token.
3. API validates the session and calls the database order-creation RPC. Product prices and stock are server/database authoritative.
4. API stores a pending payment and initializes Paystack with the order total in KES minor units.
5. Customer is redirected to Paystack's authorization URL and then returned to `/checkout/order-received/:orderId`.
6. Paystack webhook is sent to the API. The Worker validates its signature and checks amount/currency against the pending payment record before completing the payment RPC.
7. Order-received page polls Supabase order status while payment remains pending.

## Webhook setup

In Paystack dashboard, configure the webhook URL:

`https://api.godan.co.ke/api/payments/paystack/webhook`

Use Paystack test keys and test payments first. Confirm the order is marked paid only after a valid webhook is processed. Do not manually mark orders paid to simulate a successful payment.

## Shipping integration status

Shipping-rate administration and shipment/tracking records are present in the database/admin workflow. Checkout currently sends delivery addresses but does not yet send a selected database shipping-rate ID to the Worker. Do not treat shipping fee collection as complete until that server-authoritative rate selection is integrated and verified end to end.
