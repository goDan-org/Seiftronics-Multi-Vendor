import { createClient } from '@supabase/supabase-js';

type CheckoutLine = { productId: string; quantity: number };
type Address = { fullName: string; phone: string; address: string; city: string; county?: string; notes?: string };

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  if (!config.supabaseServiceRoleKey || !config.paystackSecretKey || !config.public.supabase.url) {
    throw createError({ statusCode: 503, statusMessage: 'Checkout is not configured on the server.' });
  }

  const authHeader = getHeader(event, 'authorization') || '';
  const token = authHeader.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw createError({ statusCode: 401, statusMessage: 'Sign in to checkout.' });

  const supabase = createClient(config.public.supabase.url, config.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) throw createError({ statusCode: 401, statusMessage: 'Your session is invalid. Please sign in again.' });

  const body = await readBody<{ items: CheckoutLine[]; shippingAddress: Address; customerNote?: string; shippingRateId?: string }>(event);
  if (!Array.isArray(body?.items) || !body.items.length || body.items.length > 50) {
    throw createError({ statusCode: 400, statusMessage: 'Your cart is empty or too large.' });
  }
  const address = body.shippingAddress;
  if (!address || !address.fullName?.trim() || !address.phone?.trim() || !address.address?.trim() || !address.city?.trim()) {
    throw createError({ statusCode: 400, statusMessage: 'Enter your name, phone, street address and city.' });
  }
  for (const item of body.items) {
    if (!item || typeof item.productId !== 'string' || !/^[0-9a-f-]{36}$/i.test(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) {
      throw createError({ statusCode: 400, statusMessage: 'Your cart contains an invalid item or quantity.' });
    }
  }

  if (!body.shippingRateId || !/^[0-9a-f-]{36}$/i.test(body.shippingRateId)) throw createError({ statusCode: 400, statusMessage: 'Calculate delivery before proceeding to payment.' });

  const orderResult = await supabase.rpc('create_marketplace_order_with_shipping', {
    p_user_id: authData.user.id,
    p_items: body.items,
    p_shipping_address: address,
    p_billing_address: address,
    p_customer_note: body.customerNote?.slice(0, 1000) || null,
    p_shipping_rate_id: body.shippingRateId,
  });
  if (orderResult.error || !orderResult.data?.[0]) {
    throw createError({ statusCode: 409, statusMessage: orderResult.error?.message || 'Could not create your order. Check product availability.' });
  }
  const order = orderResult.data[0];
  const reference = `godan_${order.order_id.replace(/-/g, '')}_${Date.now()}`;
  const amountMinor = Math.round(Number(order.total) * 100);
  const { error: paymentInsertError } = await supabase.from('payments').insert({
    order_id: order.order_id,
    provider: 'paystack',
    provider_reference: reference,
    status: 'pending',
    amount: order.total,
    currency: order.currency,
  });
  if (paymentInsertError) {
    await supabase.rpc('release_marketplace_order', { p_order_id: order.order_id });
    throw createError({ statusCode: 500, statusMessage: 'Could not record payment. Please try again.' });
  }

  const siteUrl = String(config.public.SITE_URL || '').replace(/\/$/, '');
  let response: Response;
  try {
    response = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.paystackSecretKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: authData.user.email,
      amount: amountMinor,
      currency: order.currency,
      reference,
      callback_url: `${siteUrl}/marketplace/checkout/verify`,
      metadata: { order_id: order.order_id, user_id: authData.user.id },
    }),
    });
  } catch (error) {
    // The request may have reached Paystack even if this server did not receive the response.
    // Keep the order/payment pending for verification; do not release reserved stock.
    console.error('[marketplace checkout] Initialization outcome is ambiguous', { reference, error });
    throw createError({ statusCode: 502, statusMessage: 'Payment initiation could not be confirmed. Do not retry immediately; contact support with your payment reference.' });
  }
  const paystack = await response.json().catch(() => null);
  if (!response.ok || !paystack?.status || !paystack?.data?.authorization_url) {
    await supabase.from('payments').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('provider_reference', reference);
    await supabase.rpc('release_marketplace_order', { p_order_id: order.order_id });
    throw createError({ statusCode: 502, statusMessage: 'Paystack could not start checkout. Your stock reservation has been released.' });
  }

  return { authorizationUrl: paystack.data.authorization_url, reference, orderId: order.order_id };
});
