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
} from '../../utils/commerce';

type CheckoutLine = { productId: string; quantity: number };
type CustomerAddress = {
  firstName?: string; lastName?: string; fullName?: string; phone?: string;
  address1?: string; address2?: string; address?: string;
  city?: string; town?: string; state?: string; county?: string;
  country?: string; postcode?: string; notes?: string;
};
type PaystackInit = { authorization_url?: string; access_code?: string; reference?: string };

const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const normalizedAddress = (address: CustomerAddress) => {
  const fullName = text(address.fullName) || [text(address.firstName), text(address.lastName)].filter(Boolean).join(' ');
  const street = text(address.address) || [text(address.address1), text(address.address2)].filter(Boolean).join(', ');
  const county = text(address.county) || text(address.state);
  const town = text(address.town) || text(address.city);
  return { fullName, phone: text(address.phone), address: street, city: town, county, country: text(address.country), postcode: text(address.postcode), notes: text(address.notes) };
};

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const supabase = createCommerceSupabase(config);
  if (!config.paystackSecretKey) throw createError({ statusCode: 503, statusMessage: 'Payments are not configured on the server.' });
  const user = await requireCommerceUser(event, supabase);
  if (!user.email) throw createError({ statusCode: 422, statusMessage: 'Your account needs an email address to pay.' });
  const idempotencyKey = requireCheckoutIdempotencyKey(event);

  const body = await readBody<{ items: CheckoutLine[]; shippingAddress: CustomerAddress; billingAddress?: CustomerAddress; customerNote?: string }>(event);
  if (!Array.isArray(body?.items) || !body.items.length || body.items.length > 50) {
    throw createError({ statusCode: 400, statusMessage: 'Your cart is empty or too large.' });
  }
  for (const item of body.items) {
    if (!item || typeof item.productId !== 'string' || !/^[0-9a-f-]{36}$/i.test(item.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) {
      throw createError({ statusCode: 400, statusMessage: 'Your cart contains an invalid item or quantity.' });
    }
  }

  const shipping = normalizedAddress(body.shippingAddress || {});
  if (!shipping.fullName || !shipping.phone || !shipping.address || !shipping.city || !shipping.county) {
    throw createError({ statusCode: 422, statusMessage: 'Complete your delivery name, phone, street address, town and county/state.' });
  }
  if (!['KE', 'KEN', 'Kenya'].includes(shipping.country)) {
    throw createError({ statusCode: 422, statusMessage: 'Select Kenya as your delivery country. Delivery is currently available in Kenya only.' });
  }
  const billing = normalizedAddress(body.billingAddress || body.shippingAddress || {});
  const note = text(body.customerNote).slice(0, 1000);
  const sortedItems = [...body.items].sort((a, b) => a.productId.localeCompare(b.productId));
  const fingerprint = checkoutFingerprint({ items: sortedItems, shipping, billing, shippingMethod: 'standard', note });
  const reference = checkoutPaymentReference(user.id, idempotencyKey);
  const resumed = await resumeCheckout(config, supabase, user.id, reference, fingerprint);
  if (resumed) return resumed;

  const { data: rate, error: rateError } = await supabase.from('shipping_rates')
    .select('id,fee,estimated_days')
    .eq('active', true).eq('delivery_method', 'standard')
    .ilike('county', shipping.county).ilike('town', shipping.city).maybeSingle();
  if (rateError) throw createError({ statusCode: 503, statusMessage: 'Could not validate delivery pricing. Try again.' });
  if (!rate) throw createError({ statusCode: 422, statusMessage: 'Delivery is not available for this county and town yet.' });

  const orderResult = await supabase.rpc('create_marketplace_order_with_shipping', {
    p_user_id: user.id,
    p_items: body.items,
    p_shipping_address: shipping,
    p_billing_address: billing,
    p_customer_note: note || null,
    p_shipping_rate_id: rate.id,
  });
  if (orderResult.error || !orderResult.data?.[0]) {
    console.error('[classic checkout] Order creation rejected', { userId: user.id, error: orderResult.error?.message });
    throw createError({ statusCode: 409, statusMessage: 'Could not create your order. Check product availability and delivery details.' });
  }

  const order = orderResult.data[0];
  const amountMinor = Math.round(Number(order.total) * 100);
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    const { error: releaseError } = await supabase.rpc('release_marketplace_order', { p_order_id: order.order_id });
    if (releaseError) console.error('[classic checkout] Stock release failed for invalid total', { orderId: order.order_id, releaseError });
    throw createError({ statusCode: 409, statusMessage: 'Order total is invalid. Contact support with order ID ' + order.order_id });
  }
  const { error: paymentInsertError } = await supabase.from('payments').insert({
    order_id: order.order_id, provider: 'paystack', provider_reference: reference, status: 'pending',
    amount: order.total, currency: order.currency,
    metadata: { initialized_by: user.id, shipping_rate_id: rate.id, checkout_type: 'classic', idempotency_key: idempotencyKey, checkout_fingerprint: fingerprint },
  });
  if (paymentInsertError) {
    const { error: releaseError } = await supabase.rpc('release_marketplace_order', { p_order_id: order.order_id });
    if (releaseError) {
      console.error('[classic checkout] Stock release failed after payment record error', { orderId: order.order_id, releaseError });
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
        callback_url: `${siteUrl}/checkout/order-received/${order.order_id}`,
        metadata: { order_id: order.order_id, user_id: user.id, checkout_type: 'classic' },
      }),
    });
    if (!paystack.data.authorization_url) throw new PaystackProviderError('Paystack returned an incomplete checkout response.', false);
    const authorizationUrl = paystack.data.authorization_url;
    const { error: metadataError } = await supabase.from('payments').update({
      metadata: { initialized_by: user.id, shipping_rate_id: rate.id, checkout_type: 'classic', idempotency_key: idempotencyKey, checkout_fingerprint: fingerprint, authorization_url: authorizationUrl },
      updated_at: new Date().toISOString(),
    }).eq('provider_reference', reference).eq('status', 'pending');
    if (metadataError) console.error('[classic checkout] Could not persist authorization URL for retry', { reference, metadataError });
    return { orderId: order.order_id, reference, authorizationUrl };
  } catch (error) {
    console.error('[classic checkout] Paystack initialization failed', { reference, error });
    if (error instanceof PaystackProviderError && error.definitive) {
      const { error: releaseError } = await supabase.rpc('release_marketplace_order', { p_order_id: order.order_id });
      if (releaseError) throw createError({ statusCode: 500, statusMessage: `Checkout was rejected and stock release needs retry. Contact support with reference: ${reference}` });
      const { error: updateError } = await supabase.from('payments').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('provider_reference', reference).eq('status', 'pending');
      if (updateError) throw createError({ statusCode: 500, statusMessage: `Checkout was rejected; payment status reconciliation is required. Contact support with reference: ${reference}` });
      throw createError({ statusCode: 502, statusMessage: 'Paystack rejected checkout. Your reservation was released; you may retry.' });
    }
    throw createError({ statusCode: 502, statusMessage: `Payment initiation could not be confirmed. Do not retry immediately. Contact support with reference: ${reference}` });
  }
});
