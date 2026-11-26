import type { PaymentGateway } from '#types/gql';

export function useCheckout() {
  const { customer, viewer } = useAuth();
  const { cart, refreshCart, isUpdatingCart } = useCart();
  const supabase = useSupabase();
  const runtimeConfig = useRuntimeConfig();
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

      const apiBase = runtimeConfig.public.apiBase?.replace(/\/$/, '');
      if (!apiBase) throw new Error('Payment API is not configured. Set NUXT_PUBLIC_API_BASE before checking out.');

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
        $fetch<{ orderId: string; authorizationUrl: string }>(`${apiBase}/api/payments/paystack/initialize`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
          body: checkoutPayload,
        });

      let response: { orderId: string; authorizationUrl: string };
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

      if (!response.authorizationUrl || !response.orderId) throw new Error('Payment provider returned an incomplete checkout response.');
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
