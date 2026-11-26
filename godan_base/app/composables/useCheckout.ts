import type { PaymentGateway } from '#types/gql';

export function useCheckout() {
  const { customer, viewer } = useAuth();
  const { cart, refreshCart, isUpdatingCart } = useCart();
  const supabase = useSupabase();
  const orderInput = useState<{
    customerNote: string;
    paymentMethod: string | PaymentGateway;
    shipToDifferentAddress: boolean;
  }>('orderInput', () => ({
    customerNote: '',
    paymentMethod: 'paystack',
    shipToDifferentAddress: false,
  }));
  const isProcessingOrder = useState<boolean>('isProcessingOrder', () => false);
  const checkoutError = ref<string | null>(null);
  const checkoutIdempotencyKey = useState<string>('classicCheckoutIdempotencyKey', () => '');
  const checkoutIdempotencyStorageKey = 'godan.classic.checkout.idempotency';
  const clientCheckoutFingerprint = () => {
    const raw = JSON.stringify({
      items: cart.value?.contents?.nodes?.map(item => `${item?.product?.node?.id ?? ''}:${item?.quantity ?? 0}`).sort() ?? [],
      billing: customer.value?.billing ?? {}, shipping: customer.value?.shipping ?? {},
      shipToDifferentAddress: orderInput.value.shipToDifferentAddress, note: orderInput.value.customerNote,
    });
    let hash = 2166136261;
    for (let index = 0; index < raw.length; index += 1) hash = Math.imul(hash ^ raw.charCodeAt(index), 16777619);
    return (hash >>> 0).toString(36);
  };
  const resetCheckoutIdempotencyKey = () => {
    checkoutIdempotencyKey.value = '';
    if (import.meta.client) { try { sessionStorage.removeItem(checkoutIdempotencyStorageKey); } catch { /* storage may be unavailable */ } }
  };
  const getCheckoutIdempotencyKey = () => {
    if (checkoutIdempotencyKey.value) return checkoutIdempotencyKey.value;
    if (import.meta.client) {
      try {
        const saved = JSON.parse(sessionStorage.getItem(checkoutIdempotencyStorageKey) || 'null') as { key?: string; fingerprint?: string } | null;
        if (saved?.fingerprint === clientCheckoutFingerprint() && typeof saved.key === 'string' && /^[0-9a-f-]{36}$/i.test(saved.key)) {
          checkoutIdempotencyKey.value = saved.key;
          return saved.key;
        }
      } catch { /* ignore corrupt session storage */ }
    }
    checkoutIdempotencyKey.value = crypto.randomUUID();
    if (import.meta.client) { try { sessionStorage.setItem(checkoutIdempotencyStorageKey, JSON.stringify({ key: checkoutIdempotencyKey.value, fingerprint: clientCheckoutFingerprint() })); } catch { /* in-memory key still protects retries within this page */ } }
    return checkoutIdempotencyKey.value;
  };
  watch(() => {
    const address = orderInput.value.shipToDifferentAddress ? customer.value.shipping : customer.value.billing;
    const items = cart.value?.contents?.nodes?.map(item => `${item?.product?.node?.id ?? ''}:${item?.quantity ?? 0}`).join('|') ?? '';
    return [items, address?.state, address?.city, address?.address1, address?.address2, address?.phone, address?.country, orderInput.value.customerNote];
  }, () => { if (checkoutIdempotencyKey.value) resetCheckoutIdempotencyKey(); });

  const resolvePaymentMethodId = (paymentMethod: unknown): string => {
    if (typeof paymentMethod === 'string') return paymentMethod;
    if (paymentMethod && typeof paymentMethod === 'object' && 'id' in paymentMethod) return String(paymentMethod.id ?? '');
    return '';
  };

  const updateShippingLocation = async (): Promise<void> => {
    if (!viewer.value?.id) return;
    isUpdatingCart.value = true;
    try {
      await useAuth().updateProfile({
        billing: customer.value.billing ?? {},
        shipping: customer.value.shipping ?? customer.value.billing ?? {},
      });
      await refreshCart();
    } finally {
      isUpdatingCart.value = false;
    }
  };

  const processCheckout = async (): Promise<void> => {
    isProcessingOrder.value = true;
    checkoutError.value = null;
    try {
      if (!viewer.value?.id) throw new Error('Sign in before placing your order.');
      if (!cart.value || cart.value.isEmpty || !cart.value.contents?.nodes?.length) throw new Error('Your cart is empty.');
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session?.access_token) throw new Error('Your sign-in session has expired. Sign in again to continue.');
      // Proactively refresh before contacting the payment API, reducing stale-token 401s.
      let checkoutAccessToken = sessionData.session.access_token;
      try {
        const { data: refreshedSession, error: refreshError } = await supabase.auth.refreshSession();
        if (!refreshError && refreshedSession.session?.access_token) checkoutAccessToken = refreshedSession.session.access_token;
      } catch (refreshError) {
        console.warn('[checkout] Proactive session refresh unavailable; will try the current session', refreshError);
      }

      const items = cart.value.contents.nodes.map((item) => ({
        productId: String(item?.product?.node?.id ?? ''),
        quantity: Number(item?.quantity ?? 0),
      }));
      const shippingAddress = orderInput.value.shipToDifferentAddress ? customer.value.shipping : customer.value.billing;
      const checkoutPayload = {
        items,
        shippingAddress: shippingAddress ?? {},
        billingAddress: customer.value.billing ?? {},
        customerNote: orderInput.value.customerNote,
      };
      const initializePayment = (accessToken: string) =>
        $fetch<{ orderId: string; authorizationUrl?: string; paid?: boolean }>('/api/checkout/initialize', {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Idempotency-Key': getCheckoutIdempotencyKey() },
          body: checkoutPayload,
        });

      let response: { orderId: string; authorizationUrl?: string; paid?: boolean };
      try {
        response = await initializePayment(checkoutAccessToken);
      } catch (initialError: unknown) {
        const statusCode = (initialError as { statusCode?: number; status?: number }).statusCode
          ?? (initialError as { status?: number }).status;
        if (statusCode !== 401) throw initialError;

        // Refresh once on an expired access token; never loop or retry other errors.
        const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
        if (refreshError || !refreshed.session?.access_token) {
          throw new Error('Your session expired. Please sign in again before paying.');
        }
        response = await initializePayment(refreshed.session.access_token);
      }

      if (!response.orderId) throw new Error('Payment provider returned an incomplete checkout response.');
      if (response.paid) {
        window.location.assign(`/checkout/order-received/${response.orderId}`);
        return;
      }
      if (!response.authorizationUrl) throw new Error('Payment provider returned an incomplete checkout response.');
      window.location.assign(response.authorizationUrl);
    } catch (error) {
      console.error('[checkout] Could not start payment:', error);
      const apiError = error as { data?: { error?: string; message?: string }; statusMessage?: string; message?: string };
      checkoutError.value = apiError.data?.error || apiError.data?.message || apiError.statusMessage || apiError.message || 'Could not start checkout. Please try again.';
    } finally {
      isProcessingOrder.value = false;
    }
  };

  return {
    orderInput,
    isProcessingOrder,
    checkoutError,
    processCheckout,
    updateShippingLocation,
    resolvePaymentMethodId,
  };
}
