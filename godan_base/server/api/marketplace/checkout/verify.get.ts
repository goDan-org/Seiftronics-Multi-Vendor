import { createCommerceSupabase, paystackRequest, requireCommerceUser } from '../../../utils/commerce';

type PaystackTransaction = { status?: string; reference?: string; amount?: number; currency?: string };

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const supabase = createCommerceSupabase(config);
  const user = await requireCommerceUser(event, supabase);

  const reference = String(getQuery(event).reference || '').trim();
  if (!reference || reference.length > 120 || !/^[a-zA-Z0-9_-]+$/.test(reference)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid payment reference.' });
  }

  const { data: payment, error: paymentError } = await supabase.from('payments')
    .select('id,order_id,provider_reference,status,amount,currency')
    .eq('provider_reference', reference).eq('provider', 'paystack').maybeSingle();
  if (paymentError || !payment) throw createError({ statusCode: 404, statusMessage: 'Payment reference not found.' });

  const { data: order, error: orderError } = await supabase.from('orders')
    .select('id,user_id,status,total,currency').eq('id', payment.order_id).maybeSingle();
  if (orderError || !order || order.user_id !== user.id) throw createError({ statusCode: 403, statusMessage: 'This order does not belong to your account.' });
  if (payment.status === 'success' && order.status === 'paid') {
    return { success: true, orderId: order.id, message: 'Payment already confirmed.' };
  }
  if (payment.status !== 'pending') {
    return { success: false, paymentStatus: 'failed', orderId: order.id, message: 'This payment is no longer pending. Start a new checkout if you still wish to order.' };
  }

  const verified = await paystackRequest<PaystackTransaction>(config, `transaction/verify/${encodeURIComponent(reference)}`);
  const transaction = verified.data;
  const expectedAmount = Math.round(Number(payment.amount) * 100);
  if (transaction.reference !== reference || transaction.currency !== payment.currency ||
      !Number.isSafeInteger(transaction.amount) || Number(transaction.amount) !== expectedAmount) {
    throw createError({ statusCode: 409, statusMessage: 'Payment details did not match this order.' });
  }

  if (transaction.status !== 'success') {
    if (['pending', 'ongoing', 'processing'].includes(String(transaction.status))) {
      return { success: false, paymentStatus: 'pending', orderId: order.id, message: 'Your payment is still processing. Please wait a moment and refresh this page.' };
    }
    const { error: releaseError } = await supabase.rpc('release_marketplace_order', { p_order_id: order.id });
    if (releaseError) throw createError({ statusCode: 500, statusMessage: 'Payment failed, but inventory release needs retry. Contact support.' });
    const { error: updateError } = await supabase.from('payments')
      .update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', payment.id).eq('status', 'pending');
    if (updateError) throw createError({ statusCode: 500, statusMessage: 'Payment status could not be updated. Please contact support.' });
    return { success: false, paymentStatus: 'failed', orderId: order.id, message: 'Payment was not successful. Your order reservation was released.' };
  }

  const { error: completeError } = await supabase.rpc('complete_marketplace_payment', { p_provider_reference: reference });
  if (completeError) throw createError({ statusCode: 500, statusMessage: 'Payment was received but order confirmation needs retry. Contact support with your payment reference.' });
  return { success: true, orderId: order.id, message: 'Payment confirmed.' };
});
