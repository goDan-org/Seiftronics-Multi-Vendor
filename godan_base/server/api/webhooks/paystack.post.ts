import { createHmac, timingSafeEqual } from 'node:crypto';
import { createCommerceSupabase, paystackRequest } from '../../utils/commerce';

type PaystackTransaction = { status?: string; reference?: string; amount?: number; currency?: string; id?: string | number };
type WebhookPayload = { event?: string; data?: { reference?: string; id?: string | number; status?: string; transaction?: string | number; amount?: number; currency?: string } };

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  if (!config.paystackSecretKey) throw createError({ statusCode: 503, statusMessage: 'Webhook is not configured.' });
  const supabase = createCommerceSupabase(config);

  const rawBody = await readRawBody(event);
  const signature = getHeader(event, 'x-paystack-signature');
  if (!rawBody || !signature || !/^[a-f0-9]{128}$/i.test(signature)) {
    throw createError({ statusCode: 400, statusMessage: 'Missing or invalid webhook payload/signature.' });
  }
  const expected = createHmac('sha512', config.paystackSecretKey).update(rawBody).digest('hex');
  const suppliedBuffer = Buffer.from(signature, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  if (suppliedBuffer.length !== expectedBuffer.length || !timingSafeEqual(suppliedBuffer, expectedBuffer)) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid webhook signature.' });
  }

  let payload: WebhookPayload;
  try { payload = JSON.parse(rawBody); } catch { throw createError({ statusCode: 400, statusMessage: 'Invalid JSON payload.' }); }
  const reference = payload.data?.reference;
  if (!reference || reference.length > 120) return { received: true };

  const refundEventMap: Record<string, string> = {
    'refund.pending': 'pending',
    'refund.processing': 'processing',
    'refund.needs-attention': 'needs_attention',
    'refund.failed': 'failed',
    'refund.processed': 'processed',
  };
  const refundStatus = payload.event ? refundEventMap[payload.event] : undefined;
  if (refundStatus) {
    const { error } = await supabase.rpc('admin_update_refund_provider_status', {
      p_reference: reference,
      p_status: refundStatus,
      p_provider_refund_id: payload.data?.id ? String(payload.data.id) : null,
      p_provider_status: payload.data?.status || refundStatus,
      p_provider_response: payload.data,
    });
    if (error) throw createError({ statusCode: 500, statusMessage: 'Refund webhook update failed.' });
    return { received: true };
  }
  if (!['charge.success', 'charge.failed'].includes(String(payload.event))) return { received: true };

  const { data: payment, error: paymentError } = await supabase.from('payments')
    .select('id,order_id,provider_reference,status,amount,currency')
    .eq('provider_reference', reference).eq('provider', 'paystack').maybeSingle();
  if (paymentError) throw createError({ statusCode: 500, statusMessage: 'Could not load payment record.' });
  if (!payment || payment.status !== 'pending') return { received: true };

  let verified: Awaited<ReturnType<typeof paystackRequest<PaystackTransaction>>>;
  try {
    verified = await paystackRequest<PaystackTransaction>(config, `transaction/verify/${encodeURIComponent(reference)}`);
  } catch (error) {
    console.error('[paystack webhook] Provider verification unavailable; request will retry', { reference, error });
    throw createError({ statusCode: 502, statusMessage: 'Paystack transaction verification unavailable.' });
  }
  const transaction = verified.data;
  const expectedAmount = Math.round(Number(payment.amount) * 100);
  if (transaction.reference !== reference || transaction.currency !== payment.currency ||
      !Number.isSafeInteger(transaction.amount) || Number(transaction.amount) !== expectedAmount) {
    throw createError({ statusCode: 400, statusMessage: 'Verified payment details do not match the order.' });
  }

  if (payload.event === 'charge.success') {
    if (transaction.status !== 'success') return { received: true };
    const { error } = await supabase.rpc('complete_marketplace_payment', { p_provider_reference: reference });
    if (error) throw createError({ statusCode: 500, statusMessage: 'Payment confirmation update failed.' });
    return { received: true };
  }

  // A failed event is not trusted by itself; verify provider state before releasing reserved stock.
  if (transaction.status !== 'failed') return { received: true };
  const { error: releaseError } = await supabase.rpc('release_marketplace_order', { p_order_id: payment.order_id });
  if (releaseError) throw createError({ statusCode: 500, statusMessage: 'Could not release failed order inventory.' });
  const { error: updateError } = await supabase.from('payments')
    .update({ status: 'failed', updated_at: new Date().toISOString() })
    .eq('provider_reference', reference).eq('status', 'pending');
  if (updateError) throw createError({ statusCode: 500, statusMessage: 'Could not update failed payment record.' });
  return { received: true };
});
