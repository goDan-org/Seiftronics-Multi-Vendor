import { createClient } from '@supabase/supabase-js';

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  PAYSTACK_SECRET_KEY: string;
  PAYSTACK_CALLBACK_URL: string;
  WORKER_ALLOWED_ORIGIN?: string;
}

interface InitializeBody {
  orderId: string;
  email: string;
  callbackUrl?: string;
}

const json = (body: unknown, status = 200, origin = '*') =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    },
  });

const timingSafeEqual = (left: string, right: string) => {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
};

const verifyWebhook = async (secret: string, body: string, signature: string) => {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const signed = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
  const actual = Array.from(new Uint8Array(signed), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return timingSafeEqual(actual, signature);
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const allowedOrigin = env.WORKER_ALLOWED_ORIGIN || '*';

    if (request.method === 'OPTIONS') {
      return json({}, 204, allowedOrigin);
    }

    if (url.pathname === '/api/health') {
      return json({ ok: true, service: 'godan-api' }, 200, allowedOrigin);
    }

    if (url.pathname === '/api/payments/paystack/webhook' && request.method === 'POST') {
      const body = await request.text();
      const signature = request.headers.get('x-paystack-signature') || '';

      if (!env.PAYSTACK_SECRET_KEY || !(await verifyWebhook(env.PAYSTACK_SECRET_KEY, body, signature))) {
        return json({ error: 'Invalid webhook signature' }, 401, allowedOrigin);
      }

      const event = JSON.parse(body) as {
        event?: string;
        data?: { reference?: string; status?: string };
      };

      if (event.event === 'charge.success' && event.data?.reference) {
        const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
        const { data: payment } = await supabase.from('payments').select('order_id').eq('provider_reference', event.data.reference).maybeSingle();

        await supabase.from('payments').update({ status: 'success', updated_at: new Date().toISOString() }).eq('provider_reference', event.data.reference);

        if (payment?.order_id) {
          await supabase.from('orders').update({ status: 'paid', updated_at: new Date().toISOString() }).eq('id', payment.order_id);
        }
      }

      return json({ received: true }, 200, allowedOrigin);
    }

    if (url.pathname === '/api/payments/paystack/initialize' && request.method === 'POST') {
      const authorization = request.headers.get('authorization');
      if (!authorization?.startsWith('Bearer ')) {
        return json({ error: 'Authentication required' }, 401, allowedOrigin);
      }

      const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
        global: { headers: { Authorization: authorization } },
      });
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        return json({ error: 'Invalid session' }, 401, allowedOrigin);
      }

      const body = (await request.json()) as InitializeBody;
      if (!body.orderId || !body.email) {
        return json({ error: 'orderId and email are required' }, 400, allowedOrigin);
      }

      const { data: order, error: orderError } = await supabase.from('orders').select('id,user_id,total,currency,status').eq('id', body.orderId).single();

      if (orderError || !order || order.user_id !== user.id || order.status !== 'pending') {
        return json({ error: 'Order is unavailable' }, 404, allowedOrigin);
      }

      const reference = `godan_${crypto.randomUUID()}`;
      const paystackResponse = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: body.email,
          amount: Math.round(Number(order.total) * 100),
          currency: order.currency,
          reference,
          callback_url: body.callbackUrl || env.PAYSTACK_CALLBACK_URL,
          metadata: { order_id: order.id, user_id: user.id },
        }),
      });

      const paystack = (await paystackResponse.json()) as {
        status?: boolean;
        message?: string;
        data?: { authorization_url?: string; access_code?: string };
      };

      if (!paystackResponse.ok || !paystack.status || !paystack.data) {
        return json({ error: paystack.message || 'Could not initialize payment' }, 502, allowedOrigin);
      }

      const { error: paymentError } = await supabase.from('payments').upsert({
        order_id: order.id,
        provider: 'paystack',
        provider_reference: reference,
        status: 'pending',
        amount: order.total,
        currency: order.currency,
        metadata: { initialized_by: user.id },
      });

      if (paymentError) {
        return json({ error: 'Could not record payment' }, 500, allowedOrigin);
      }

      return json(
        {
          reference,
          authorizationUrl: paystack.data.authorization_url,
          accessCode: paystack.data.access_code,
        },
        200,
        allowedOrigin,
      );
    }

    return json({ error: 'Not found' }, 404, allowedOrigin);
  },
};
