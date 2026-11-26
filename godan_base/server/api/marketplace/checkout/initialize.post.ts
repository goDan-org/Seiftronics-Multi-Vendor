import {
  checkoutFingerprint,
  checkoutPaymentReference,
  cleanCommerceText,
  createCommerceSupabase,
  paystackRequest,
  PaystackProviderError,
  requireCheckoutIdempotencyKey,
  requireCommerceUser,
  resumeCheckout,
} from '../../../utils/commerce';

type CheckoutLine = { productId: string; quantity: number };
type Address = { fullName?: string; phone?: string; address?: string; city?: string; county?: string; notes?: string };
type PaystackInit = { authorization_url?: string; access_code?: string; reference?: string };
const deliveryMethods = ['standard', 'express', 'same_day', 'pickup', 'special'];

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const supabase = createCommerceSupabase(config);
  if (!config.paystackSecretKey) throw createError({ statusCode: 503, statusMessage: 'Payments are not configured on the server.' });
  const user = await requireCommerceUser(event, supabase);
  if (!user.email) throw createError({ statusCode: 422, statusMessage: 'Your account needs an email address to pay.' });
  const idempotencyKey = requireCheckoutIdempotencyKey(event);

  const body = await readBody<{ items: CheckoutLine[]; shippingAddress: Address; customerNote?: string; shippingRateId?: string; shippingMethod?: string }>(event);
  if (!Array.isArray(body?.items) || !body.items.length || body.items.length > 50) {
    throw createError({ statusCode: 400, statusMessage: 'Your cart is empty or too large.' });
  }
  const rawAddress = body?.shippingAddress || {};
  const address: Address = {
    fullName: cleanCommerceText(rawAddress.fullName), phone: cleanCommerceText(rawAddress.phone),
    address: cleanCommerceText(rawAddress.address), city: cleanCommerceText(rawAddress.city),
    county: cleanCommerceText(rawAddress.county), notes: cleanCommerceText(rawAddress.notes),
  };
  if (!address.fullName || !address.phone || !address.address || !address.city || !address.county) {
    throw createError({ statusCode: 400, statusMessage: 'Enter your name, phone, street address, town and county.' });
  }
  if (body?.customerNote !== undefined && typeof body.customerNote !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Order note must be text.' });
  }
  for (const item of body.items) {
    if (!item || typeof item.productId !== 'string' || !/^[0-9a-f-]{36}$/i.test(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) {
      throw createError({ statusCode: 400, statusMessage: 'Your cart contains an invalid item or quantity.' });
    }
  }
  if (!body.shippingRateId || !/^[0-9a-f-]{36}$/i.test(body.shippingRateId) || !deliveryMethods.includes(String(body.shippingMethod))) {
    throw createError({ statusCode: 400, statusMessage: 'Calculate delivery and select a valid method before proceeding to payment.' });
  }
  const { data: shippingRate, error: rateError } = await supabase.from('shipping_rates')
    .select('id,county,town,delivery_method,fee,estimated_days')
    .eq('id', body.shippingRateId).eq('active', true).eq('delivery_method', body.shippingMethod)
    .ilike('county', address.county).ilike('town', address.city).maybeSingle();
  if (rateError || !shippingRate) throw createError({ statusCode: 409, statusMessage: 'Delivery rate changed. Recalculate shipping before paying.' });

  const note = cleanCommerceText(body.customerNote).slice(0, 1000);
  const sortedItems = [...body.items].sort((a, b) => a.productId.localeCompare(b.productId));
  const fingerprint = checkoutFingerprint({ items: sortedItems, shippingAddress: address, shippingRateId: body.shippingRateId, shippingMethod: body.shippingMethod, note });
  const reference = checkoutPaymentReference(user.id, idempotencyKey);
  const resumed = await resumeCheckout(config, supabase, user.id, reference, fingerprint);
  if (resumed) return resumed;

  const orderResult = await supabase.rpc('create_marketplace_order_with_shipping', {
    p_user_id: user.id,
    p_items: body.items,
    p_shipping_address: address,
    p_billing_address: address,
    p_customer_note: note || null,
    p_shipping_rate_id: body.shippingRateId,
  });
  if (orderResult.error || !orderResult.data?.[0]) {
    console.error('[marketplace checkout] Order creation rejected', { userId: user.id, error: orderResult.error?.message });
    throw createError({ statusCode: 409, statusMessage: 'Could not create your order. Check product availability and delivery details.' });
  }

  const order = orderResult.data[0];
  const amountMinor = Math.round(Number(order.total) * 100);
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    const { error: releaseError } = await supabase.rpc('release_marketplace_order', { p_order_id: order.order_id });
    if (releaseError) console.error('[marketplace checkout] Stock release failed for invalid total', { orderId: order.order_id, releaseError });
    throw createError({ statusCode: 409, statusMessage: 'Order total is invalid. Contact support with order ID ' + order.order_id });
  }
  const paymentMetadata = { initialized_by: user.id, shipping_rate_id: body.shippingRateId, shipping_method: body.shippingMethod, checkout_type: 'marketplace', idempotency_key: idempotencyKey, checkout_fingerprint: fingerprint };
  const { error: paymentInsertError } = await supabase.from('payments').insert({
    order_id: order.order_id, provider: 'paystack', provider_reference: reference, status: 'pending',
    amount: order.total, currency: order.currency, metadata: paymentMetadata,
  });
  if (paymentInsertError) {
    const { error: releaseError } = await supabase.rpc('release_marketplace_order', { p_order_id: order.order_id });
    if (releaseError) {
      console.error('[marketplace checkout] Stock release failed after payment record error', { orderId: order.order_id, releaseError });
      throw createError({ statusCode: 500, statusMessage: 'Payment record failed and stock release needs recovery. Contact support with order ID ' + order.order_id + ' and reference ' + reference });
    }
    const racedPayment = await resumeCheckout(config, supabase, user.id, reference, fingerprint);
    if (racedPayment) return racedPayment;
    throw createError({ statusCode: 500, statusMessage: 'Could not record payment. Your stock reservation was released; you may retry.' });
  }

  const configuredSiteUrl = String(config.public.SITE_URL || 'https://godan.co.ke');
  const siteUrl = configuredSiteUrl.endsWith('/') ? configuredSiteUrl.slice(0, -1) : configuredSiteUrl;
  try {
    const paystack = await paystackRequest<PaystackInit>(config, 'transaction/initialize', {
      method: 'POST',
      body: JSON.stringify({
        email: user.email, amount: amountMinor, currency: order.currency, reference,
        callback_url: `${siteUrl}/marketplace/checkout/verify`,
        metadata: { order_id: order.order_id, user_id: user.id, checkout_type: 'marketplace' },
      }),
    });
    if (!paystack.data.authorization_url) throw new PaystackProviderError('Paystack returned an incomplete checkout response.', false);
    const authorizationUrl = paystack.data.authorization_url;
    const { error: metadataError } = await supabase.from('payments').update({
      metadata: { ...paymentMetadata, authorization_url: authorizationUrl },
      updated_at: new Date().toISOString(),
    }).eq('provider_reference', reference).eq('status', 'pending');
    if (metadataError) console.error('[marketplace checkout] Could not persist authorization URL for retry', { reference, metadataError });
    return { authorizationUrl, reference, orderId: order.order_id };
  } catch (error) {
    // Network/malformed responses are ambiguous; pending state remains for safe resume/reconciliation.
    console.error('[marketplace checkout] Initialization outcome is ambiguous', { reference, error });
    if (error instanceof PaystackProviderError && error.definitive) {
      const { error: releaseError } = await supabase.rpc('release_marketplace_order', { p_order_id: order.order_id });
      if (releaseError) {
        console.error('[marketplace checkout] Release after provider rejection failed', { reference, releaseError });
        throw createError({ statusCode: 500, statusMessage: `Checkout failed and stock release needs retry. Contact support with reference: ${reference}` });
      }
      const { error: paymentUpdateError } = await supabase.from('payments').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('provider_reference', reference).eq('status', 'pending');
      if (paymentUpdateError) {
        console.error('[marketplace checkout] Payment status update after release failed', { reference, paymentUpdateError });
        throw createError({ statusCode: 500, statusMessage: `Checkout failed; payment status reconciliation is required. Contact support with reference: ${reference}` });
      }
      throw createError({ statusCode: 502, statusMessage: 'Paystack rejected checkout. Your reservation was released; you may retry.' });
    }
    throw createError({ statusCode: 502, statusMessage: `Payment initiation could not be confirmed. Do not retry immediately. Contact support with reference: ${reference}` });
  }
});
