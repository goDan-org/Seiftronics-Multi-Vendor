import { createCommerceSupabase, paystackRequest, requireCommerceUser } from '../../utils/commerce';

type PaystackTransaction = { status?: string; reference?: string; amount?: number; currency?: string };

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const supabase = createCommerceSupabase(config);
  const user = await requireCommerceUser(event, supabase);
  const orderId = String(getQuery(event).orderId || '').trim();
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) throw createError({ statusCode: 400, statusMessage: 'Invalid order ID.' });

  const { data: order, error: orderError } = await supabase.from('orders')
    .select('id,user_id,status,total,currency').eq('id', orderId).maybeSingle();
  if (orderError || !order || order.user_id !== user.id) throw createError({ statusCode: 404, statusMessage: 'Order not found.' });

  const { data: payment, error: paymentError } = await supabase.from('payments')
    .select('id,order_id,provider_reference,status,amount,currency')
    .eq('order_id', orderId).eq('provider', 'paystack').maybeSingle();
  if (paymentError || !payment) throw createError({ statusCode: 404, statusMessage: 'Payment record not found for this order.' });
  if (payment.status === 'success' && order.status === 'paid') return { success: true, paymentStatus: 'success', orderId, message: 'Payment already confirmed.' };
  if (payment.status !== 'pending' || order.status !== 'pending') return { success: false, paymentStatus: 'failed', orderId, message: 'This order is no longer pending payment.' };

  let verified: Awaited<ReturnType<typeof paystackRequest<PaystackTransaction>>>;
  try {
    verified = await paystackRequest<PaystackTransaction>(config, `transaction/verify/${encodeURIComponent(payment.provider_reference)}`);
  } catch (error) {
    console.error('[payment verification] Provider verification unavailable', { reference: payment.provider_reference, error });
    throw createError({ statusCode: 502, statusMessage: 'Could not verify payment with Paystack. Please retry shortly.' });
  }
  const transaction = verified.data;
  const expectedAmount = Math.round(Number(payment.amount) * 100);
  if (transaction.reference !== payment.provider_reference || transaction.currency !== payment.currency ||
      !Number.isSafeInteger(transaction.amount) || Number(transaction.amount) !== expectedAmount) {
    throw createError({ statusCode: 409, statusMessage: 'Verified payment details did not match this order.' });
  }

  if (transaction.status !== 'success') {
    if (['pending', 'ongoing', 'processing'].includes(String(transaction.status))) {
      return { success: false, paymentStatus: 'pending', orderId, message: 'Your payment is still processing.' };
    }
    const { error: releaseError } = await supabase.rpc('release_marketplace_order', { p_order_id: orderId });
    if (releaseError) throw createError({ statusCode: 500, statusMessage: 'Payment failed, but stock release needs retry. Contact support.' });
    const { error: updateError } = await supabase.from('payments').update({ status: 'failed', updated_at: new Date().toISOString() })
      .eq('id', payment.id).eq('status', 'pending');
    if (updateError) throw createError({ statusCode: 500, statusMessage: 'Payment status update needs retry. Contact support.' });
    return { success: false, paymentStatus: 'failed', orderId, message: 'Payment was not successful. The reservation was released.' };
  }

  const { error: completeError } = await supabase.rpc('complete_marketplace_payment', { p_provider_reference: payment.provider_reference });
  if (completeError) throw createError({ statusCode: 500, statusMessage: 'Payment received but order confirmation needs retry. Contact support with your payment reference.' });
  return { success: true, paymentStatus: 'success', orderId, message: 'Payment confirmed.' };
});
