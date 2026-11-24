import { createClient } from '@supabase/supabase-js';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  PAYSTACK_SECRET_KEY: string;
  PAYSTACK_CALLBACK_URL: string;
  WORKER_ALLOWED_ORIGIN?: string;
}

interface CheckoutBody {
  items: Array<{ productId: string; quantity: number }>;
  shippingAddress?: Record<string, unknown>;
  billingAddress?: Record<string, unknown>;
  customerNote?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

const json = (body: unknown, status = 200, origin = 'https://godan.co.ke') =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      Vary: 'Origin',
    },
  });

const timingSafeEqual = (left: string, right: string) => {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
};

const verifyWebhook = async (secret: string, body: string, signature: string) => {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const signed = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
  const actual = Array.from(new Uint8Array(signed), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return timingSafeEqual(actual, signature);
};

const isCheckoutBody = (body: unknown): body is CheckoutBody => {
  if (!isRecord(body) || !Array.isArray(body.items)) return false;
  return (
    body.items.length > 0 &&
    body.items.length <= 100 &&
    (body.shippingAddress === undefined || isRecord(body.shippingAddress)) &&
    (body.billingAddress === undefined || isRecord(body.billingAddress)) &&
    (body.customerNote === undefined || (typeof body.customerNote === 'string' && body.customerNote.length <= 1000)) &&
    body.items.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof item.productId === 'string' &&
        item.productId.length <= 64 &&
        Number.isSafeInteger(item.quantity) &&
        item.quantity > 0 &&
        item.quantity <= 100,
    )
  );
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const configuredOrigin = env.WORKER_ALLOWED_ORIGIN || 'https://godan.co.ke';
    const requestOrigin = request.headers.get('Origin');
    const responseOrigin = requestOrigin === configuredOrigin ? configuredOrigin : 'null';

    if (request.method === 'OPTIONS') return json({}, 204, responseOrigin);
    if (url.pathname === '/api/health') return json({ ok: true, service: 'godan-api' }, 200, responseOrigin);

    const adminClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

    if (url.pathname === '/api/payments/paystack/webhook' && request.method === 'POST') {
      const body = await request.text();
      const signature = request.headers.get('x-paystack-signature') || '';
      if (!env.PAYSTACK_SECRET_KEY || !(await verifyWebhook(env.PAYSTACK_SECRET_KEY, body, signature))) {
        return json({ error: 'Invalid webhook signature' }, 401, responseOrigin);
      }

      let event: {
        event?: string;
        data?: { reference?: string; status?: string; amount?: number; currency?: string };
      };
      try {
        event = JSON.parse(body) as typeof event;
      } catch {
        return json({ error: 'Webhook body must be valid JSON' }, 400, responseOrigin);
      }
      const reference = event.data?.reference;
      if (!reference) return json({ received: true }, 200, responseOrigin);

      const { data: payment, error: paymentLookupError } = await adminClient
        .from('payments')
        .select('order_id,status,amount,currency')
        .eq('provider_reference', reference)
        .maybeSingle();
      if (paymentLookupError) return json({ error: 'Could not load payment record' }, 500, responseOrigin);
      if (!payment) return json({ error: 'Payment reference not found' }, 404, responseOrigin);
      if (payment.status !== 'pending') return json({ received: true }, 200, responseOrigin);

      if (event.event === 'charge.success') {
        const paidAmount = Number(event.data?.amount);
        if (
          !Number.isSafeInteger(paidAmount) ||
          paidAmount !== Math.round(Number(payment.amount) * 100) ||
          event.data?.currency !== payment.currency
        ) {
          return json({ error: 'Payment amount or currency does not match the order' }, 400, responseOrigin);
        }

        const { error: completionError } = await adminClient.rpc('complete_marketplace_payment', { p_provider_reference: reference });
        if (completionError) return json({ error: 'Could not complete the order payment' }, 500, responseOrigin);
      } else if (event.event === 'charge.failed') {
        const { error: releaseError } = await adminClient.rpc('release_marketplace_order', { p_order_id: payment.order_id });
        if (releaseError) return json({ error: 'Could not release failed order inventory' }, 500, responseOrigin);
        const { error: paymentUpdateError } = await adminClient
          .from('payments')
          .update({ status: 'failed', updated_at: new Date().toISOString() })
          .eq('provider_reference', reference)
          .eq('status', 'pending');
        if (paymentUpdateError) return json({ error: 'Could not update payment status' }, 500, responseOrigin);
      }

      return json({ received: true }, 200, responseOrigin);
    }

    if (url.pathname === '/api/payments/paystack/initialize' && request.method === 'POST') {
      if (!env.PAYSTACK_SECRET_KEY || !env.PAYSTACK_CALLBACK_URL) {
        return json({ error: 'Paystack payment configuration is incomplete' }, 503, responseOrigin);
      }
      let callbackOrigin: string;
      try {
        const configuredCallback = new URL(env.PAYSTACK_CALLBACK_URL);
        if (configuredCallback.protocol !== 'https:' && configuredCallback.hostname !== 'localhost') {
          return json({ error: 'PAYSTACK_CALLBACK_URL must use HTTPS' }, 500, responseOrigin);
        }
        callbackOrigin = configuredCallback.origin;
      } catch {
        return json({ error: 'PAYSTACK_CALLBACK_URL must be a valid storefront origin' }, 500, responseOrigin);
      }

      const authorization = request.headers.get('authorization');
      if (!authorization?.startsWith('Bearer ')) return json({ error: 'Authentication required' }, 401, responseOrigin);

      const userClient = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
        global: { headers: { Authorization: authorization } },
      });
      const {
        data: { user },
        error: authError,
      } = await userClient.auth.getUser();
      if (authError || !user?.email) return json({ error: 'A valid signed-in account is required to check out' }, 401, responseOrigin);

      let rawBody: unknown;
      try {
        rawBody = await request.json();
      } catch {
        return json({ error: 'Request body must be valid JSON' }, 400, responseOrigin);
      }
      if (!isCheckoutBody(rawBody)) return json({ error: 'A valid non-empty cart is required' }, 400, responseOrigin);

      const { data: orderRows, error: orderError } = await adminClient.rpc('create_marketplace_order', {
        p_user_id: user.id,
        p_items: rawBody.items,
        p_shipping_address: rawBody.shippingAddress ?? {},
        p_billing_address: rawBody.billingAddress ?? {},
        p_customer_note: rawBody.customerNote ?? null,
      });
      if (orderError) return json({ error: orderError.message }, 400, responseOrigin);
      const order = Array.isArray(orderRows) ? orderRows[0] : null;
      if (!order?.order_id || !Number.isFinite(Number(order.total))) return json({ error: 'Could not create order' }, 500, responseOrigin);

      const reference = `godan_${crypto.randomUUID()}`;
      const { error: paymentError } = await adminClient.from('payments').insert({
        order_id: order.order_id,
        provider: 'paystack',
        provider_reference: reference,
        status: 'pending',
        amount: order.total,
        currency: order.currency,
        metadata: { initialized_by: user.id },
      });
      if (paymentError) {
        const { error: releaseError } = await adminClient.rpc('release_marketplace_order', { p_order_id: order.order_id });
        if (releaseError) console.error('[paystack] Could not release order after payment record failure:', releaseError);
        return json({ error: 'Could not record payment' }, 500, responseOrigin);
      }

      const callbackUrl = new URL(`/checkout/order-received/${order.order_id}`, callbackOrigin).toString();

      let paystackResponse: Response;
      let paystack: { status?: boolean; message?: string; data?: { authorization_url?: string; access_code?: string } };
      try {
        paystackResponse = await fetch('https://api.paystack.co/transaction/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: user.email,
            amount: Math.round(Number(order.total) * 100),
            currency: order.currency,
            reference,
            callback_url: callbackUrl,
            metadata: { order_id: order.order_id, user_id: user.id },
          }),
        });
        paystack = (await paystackResponse.json()) as {
          status?: boolean;
          message?: string;
          data?: { authorization_url?: string; access_code?: string };
        };
      } catch (error) {
        const { error: releaseError } = await adminClient.rpc('release_marketplace_order', { p_order_id: order.order_id });
        if (releaseError) console.error('[paystack] Could not release order after transaction initialization failed:', releaseError);
        const { error: statusError } = await adminClient
          .from('payments')
          .update({ status: 'failed', updated_at: new Date().toISOString() })
          .eq('provider_reference', reference);
        if (statusError) console.error('[paystack] Could not mark payment as failed:', statusError);
        console.error('[paystack] Could not initialize transaction:', error);
        return json({ error: 'Could not initialize payment' }, 502, responseOrigin);
      }
      if (!paystackResponse.ok || !paystack.status || !paystack.data?.authorization_url) {
        const { error: releaseError } = await adminClient.rpc('release_marketplace_order', { p_order_id: order.order_id });
        if (releaseError) console.error('[paystack] Could not release order after Paystack rejected initialization:', releaseError);
        const { error: statusError } = await adminClient
          .from('payments')
          .update({ status: 'failed', updated_at: new Date().toISOString() })
          .eq('provider_reference', reference);
        if (statusError) console.error('[paystack] Could not mark payment as failed:', statusError);
        return json({ error: paystack.message || 'Could not initialize payment' }, 502, responseOrigin);
      }

      return json(
        {
          orderId: order.order_id,
          reference,
          authorizationUrl: paystack.data.authorization_url,
          accessCode: paystack.data.access_code,
        },
        200,
        responseOrigin,
      );
    }

    return json({ error: 'Not found' }, 404, responseOrigin);
  },
};
