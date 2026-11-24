import { createHmac, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  if (!config.supabaseServiceRoleKey || !config.paystackSecretKey || !config.public.supabase.url) {
    throw createError({ statusCode: 503, statusMessage: 'Webhook is not configured.' });
  }
  const rawBody = await readRawBody(event);
  const signature = getHeader(event, 'x-paystack-signature');
  if (!rawBody || !signature) throw createError({ statusCode: 400, statusMessage: 'Missing webhook payload or signature.' });
  const expected = createHmac('sha512', config.paystackSecretKey).update(rawBody).digest('hex');
  const suppliedBuffer = Buffer.from(signature, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  if (suppliedBuffer.length !== expectedBuffer.length || !timingSafeEqual(suppliedBuffer, expectedBuffer)) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid webhook signature.' });
  }

  let payload: { event?: string; data?: { reference?: string } };
  try { payload = JSON.parse(rawBody); } catch { throw createError({ statusCode: 400, statusMessage: 'Invalid JSON payload.' }); }
  if (payload.event !== 'charge.success' || !payload.data?.reference) return { received: true };

  const reference = payload.data.reference;
  const supabase = createClient(config.public.supabase.url, config.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: payment, error: paymentError } = await supabase.from('payments')
    .select('id,order_id,provider_reference,status,amount,currency')
    .eq('provider_reference', reference).eq('provider', 'paystack').maybeSingle();
  if (paymentError || !payment) return { received: true };

  const verification = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${config.paystackSecretKey}` },
  });
  const result = await verification.json().catch(() => null);
  if (!verification.ok || !result?.status) throw createError({ statusCode: 502, statusMessage: 'Paystack verification failed.' });
  const transaction = result.data;
  if (transaction.status !== 'success' || transaction.reference !== reference || transaction.currency !== payment.currency || Number(transaction.amount) !== Math.round(Number(payment.amount) * 100)) {
    return { received: true };
  }
  const { error } = await supabase.rpc('complete_marketplace_payment', { p_provider_reference: reference });
  if (error) throw createError({ statusCode: 500, statusMessage: 'Payment confirmation update failed.' });
  return { received: true };
});
