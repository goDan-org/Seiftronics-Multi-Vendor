import { createClient } from '@supabase/supabase-js';

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  if (!config.supabaseServiceRoleKey || !config.paystackSecretKey || !config.public.supabase.url) {
    throw createError({ statusCode: 503, statusMessage: 'Payment verification is not configured.' });
  }
  const reference = String(getQuery(event).reference || '').trim();
  if (!reference || reference.length > 120) throw createError({ statusCode: 400, statusMessage: 'Invalid payment reference.' });

  const token = (getHeader(event, 'authorization') || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw createError({ statusCode: 401, statusMessage: 'Sign in to verify this payment.' });

  const supabase = createClient(config.public.supabase.url, config.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) throw createError({ statusCode: 401, statusMessage: 'Your session is invalid.' });

  const { data: payment, error: paymentError } = await supabase.from('payments')
    .select('id,order_id,provider_reference,status,amount,currency')
    .eq('provider_reference', reference).eq('provider', 'paystack').maybeSingle();
  if (paymentError || !payment) throw createError({ statusCode: 404, statusMessage: 'Payment reference not found.' });
  const { data: order, error: orderError } = await supabase.from('orders')
    .select('id,user_id,status,total,currency').eq('id', payment.order_id).maybeSingle();
  if (orderError || !order || order.user_id !== authData.user.id) throw createError({ statusCode: 403, statusMessage: 'This order does not belong to your account.' });
  if (payment.status === 'success' && order.status === 'paid') return { success: true, orderId: order.id, message: 'Payment already confirmed.' };

  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${config.paystackSecretKey}` },
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.status) throw createError({ statusCode: 502, statusMessage: 'Could not verify payment with Paystack. Try again.' });
  const transaction = result.data;
  const expectedAmount = Math.round(Number(payment.amount) * 100);
  if (transaction.reference !== reference || transaction.currency !== payment.currency || Number(transaction.amount) !== expectedAmount) {
    throw createError({ statusCode: 409, statusMessage: 'Payment details did not match this order.' });
  }
  if (transaction.status !== 'success') {
    if (transaction.status === 'pending' || transaction.status === 'ongoing' || transaction.status === 'processing') {
      return { success: false, paymentStatus: 'pending', orderId: order.id, message: 'Your payment is still processing. Please wait a moment and refresh this page.' };
    }
    await supabase.from('payments').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', payment.id).eq('status', 'pending');
    await supabase.rpc('release_marketplace_order', { p_order_id: order.id });
    return { success: false, paymentStatus: 'failed', orderId: order.id, message: 'Payment was not successful. Your order reservation was released.' };
  }
  const { error: completeError } = await supabase.rpc('complete_marketplace_payment', { p_provider_reference: reference });
  if (completeError) throw createError({ statusCode: 500, statusMessage: 'Payment was received but order confirmation needs retry. Contact support with your payment reference.' });
  return { success: true, orderId: order.id, message: 'Payment confirmed.' };
});
