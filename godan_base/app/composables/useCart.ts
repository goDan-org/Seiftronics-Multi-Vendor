import type { AddToCartInput, Cart, PaymentGateways, Product, ProductDetail, Variation } from '#types/gql';
import { createEmptyCart } from '#constants';

type StoredGuestItem = { productId: string; quantity: number };
type CartRow = { id: string; product_id: string; quantity: number };

const GUEST_CART_KEY = 'godan:guest-cart';
const PAYSTACK_GATEWAYS: PaymentGateways = {
  nodes: [{ id: 'paystack', title: 'Pay with Paystack', description: 'Card, bank transfer, or mobile money' }],
};

const formatMoney = (value: number): string =>
  new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 2 }).format(value);

export function useCart() {
  const { storeSettings } = useAppConfig();
  const supabase = useSupabase();
  const { getProductsByIds } = useStorefrontData();
  const cart = useState<Cart | null>('cart', () => createEmptyCart() as Cart);
  const isShowingCart = useState<boolean>('isShowingCart', () => false);
  const isUpdatingCart = useState<boolean>('isUpdatingCart', () => false);
  const isAddingToCart = useState<boolean>('isAddingToCart', () => false);
  const cartItemCount = useState<number>('cartItemCount', () => 0);
  const selectedShippingMethod = useState<string | null>('selectedShippingMethod', () => null);
  const guestCartMergeTask = useState<Promise<void> | null>('guestCartMergeTask', () => null);
  const isOptimisticCartMode = computed(() => (storeSettings.cartMode ?? 'optimistic') === 'optimistic');
  const paymentGateways = useState<PaymentGateways | null>('paymentGateways', () => PAYSTACK_GATEWAYS);

  const readGuestCart = (): StoredGuestItem[] => {
    if (!import.meta.client) return [];
    const stored = localStorage.getItem(GUEST_CART_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) throw new Error('Stored guest cart has an invalid format.');
    return parsed.filter(
      (item): item is StoredGuestItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof item.productId === 'string' &&
        Number.isSafeInteger(item.quantity) &&
        item.quantity > 0,
    );
  };

  const writeGuestCart = (items: StoredGuestItem[]): void => {
    if (import.meta.client) localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  };

  const getCurrentUserId = async (): Promise<string | null> => {
    const { data, error } = await supabase.auth.getUser();
    if (error && error.name !== 'AuthSessionMissingError') throw new Error(`Could not check the current session: ${error.message}`);
    return data.user?.id ?? null;
  };

  const buildCart = (items: Array<{ key: string; quantity: number; product: Product }>): Cart => {
    const nodes = items.map(({ key, quantity, product }) => {
      const unitPrice = Number(product.rawSalePrice ?? product.rawRegularPrice ?? product.rawPrice ?? 0);
      return {
        key,
        quantity,
        total: formatMoney(unitPrice * quantity),
        product: { node: product, image: product.image },
      };
    });
    const rawTotal = nodes.reduce((total, item) => total + Number(item.product.node?.rawSalePrice ?? item.product.node?.rawRegularPrice ?? 0) * item.quantity, 0);
    const itemCount = nodes.reduce((total, item) => total + item.quantity, 0);
    return {
      ...createEmptyCart(),
      contents: { nodes, itemCount, productCount: nodes.length },
      subtotal: formatMoney(rawTotal),
      total: formatMoney(rawTotal),
      rawTotal: String(rawTotal),
      isEmpty: nodes.length === 0,
      needsShippingAddress: nodes.length > 0,
      availableShippingMethods: [],
      chosenShippingMethods: selectedShippingMethod.value ? [selectedShippingMethod.value] : [],
    };
  };

  const updateCart = (payload?: Cart | null): void => {
    cart.value = payload ?? (createEmptyCart() as Cart);
    cartItemCount.value = payload?.contents?.itemCount ?? 0;
  };

  const refreshCart = async (): Promise<boolean> => {
    isUpdatingCart.value = true;
    try {
      const userId = await getCurrentUserId();
      let items: Array<{ key: string; productId: string; quantity: number }>;
      if (userId) {
        const { data, error } = await supabase.from('cart_items').select('id,product_id,quantity').eq('user_id', userId);
        if (error) throw new Error(`Could not load cart: ${error.message}`);
        items = ((data ?? []) as CartRow[]).map((item) => ({ key: item.id, productId: item.product_id, quantity: item.quantity }));
      } else {
        items = readGuestCart().map((item) => ({ key: `guest:${item.productId}`, ...item }));
      }

      const products = await getProductsByIds(items.map((item) => item.productId));
      const productsById = new Map(products.map((product) => [product.id, product]));
      const availableItems = items.flatMap((item) => {
        const product = productsById.get(item.productId);
        return product ? [{ key: item.key, quantity: item.quantity, product }] : [];
      });
      updateCart(buildCart(availableItems));
      return true;
    } catch (error) {
      console.error('[cart] Failed to refresh cart:', error);
      return false;
    } finally {
      isUpdatingCart.value = false;
    }
  };

  const refreshCartSummary = refreshCart;
  const refreshCartIfNeeded = (): void => {
    if (!cart.value || isUpdatingCart.value) void refreshCart();
  };

  const toggleCart = (state?: boolean): void => {
    isShowingCart.value = state ?? !isShowingCart.value;
    if (isShowingCart.value) refreshCartIfNeeded();
  };

  const addToCart = async (input: AddToCartInput, optimistic?: { product: ProductDetail; variation?: Variation | null }): Promise<void> => {
    const productId = String(input.productId || optimistic?.product.id || '');
    const quantity = Number(input.quantity);
    if (!productId || !Number.isSafeInteger(quantity) || quantity <= 0) throw new Error('A valid product and quantity are required.');

    isAddingToCart.value = true;
    try {
      const userId = await getCurrentUserId();
      if (userId) {
        const { data: existing, error: existingError } = await supabase
          .from('cart_items')
          .select('id,quantity')
          .eq('user_id', userId)
          .eq('product_id', productId)
          .maybeSingle();
        if (existingError) throw new Error(`Could not update cart: ${existingError.message}`);

        const current = existing as { id: string; quantity: number } | null;
        const { error } = await supabase.from('cart_items').upsert(
          { user_id: userId, product_id: productId, quantity: (current?.quantity ?? 0) + quantity },
          { onConflict: 'user_id,product_id' },
        );
        if (error) throw new Error(`Could not update cart: ${error.message}`);
      } else {
        const items = readGuestCart();
        const existing = items.find((item) => item.productId === productId);
        if (existing) existing.quantity += quantity;
        else items.push({ productId, quantity });
        writeGuestCart(items);
      }
      await refreshCart();
      if (storeSettings.autoOpenCart) toggleCart(true);
    } finally {
      isAddingToCart.value = false;
    }
  };

  const mergeGuestCart = async (): Promise<void> => {
    if (!import.meta.client) return;
    if (guestCartMergeTask.value) return guestCartMergeTask.value;

    const task = (async () => {
      const userId = await getCurrentUserId();
      if (!userId) return;
      const guestItems = readGuestCart();
      if (!guestItems.length) return;

      const { data: existingItems, error: existingError } = await supabase.from('cart_items').select('product_id,quantity').eq('user_id', userId);
      if (existingError) throw new Error(`Could not merge guest cart: ${existingError.message}`);
      const quantities = new Map(((existingItems ?? []) as Array<{ product_id: string; quantity: number }>).map((item) => [item.product_id, item.quantity]));
      for (const item of guestItems) quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
      const mergedItems = [...quantities].map(([product_id, quantity]) => ({ user_id: userId, product_id, quantity }));
      const { error } = await supabase.from('cart_items').upsert(mergedItems, { onConflict: 'user_id,product_id' });
      if (error) throw new Error(`Could not merge guest cart: ${error.message}`);

      writeGuestCart([]);
    })();
    guestCartMergeTask.value = task;
    try {
      await task;
    } finally {
      if (guestCartMergeTask.value === task) guestCartMergeTask.value = null;
    }
  };

  const updateItemQuantity = async (key: string, quantity: number): Promise<void> => {
    if (!Number.isSafeInteger(quantity) || quantity < 0) throw new Error('Quantity must be zero or a positive whole number.');
    isUpdatingCart.value = true;
    try {
      const userId = await getCurrentUserId();
      if (userId) {
        const query = supabase.from('cart_items').delete().eq('user_id', userId);
        const result =
          quantity === 0
            ? await query.eq('id', key)
            : await supabase.from('cart_items').update({ quantity }).eq('user_id', userId).eq('id', key);
        if (result.error) throw new Error(`Could not update cart: ${result.error.message}`);
      } else {
        const productId = key.replace(/^guest:/, '');
        const items = readGuestCart().filter((item) => item.productId !== productId || quantity > 0);
        if (quantity > 0) {
          const item = items.find((entry) => entry.productId === productId);
          if (item) item.quantity = quantity;
        }
        writeGuestCart(items);
      }
      await refreshCart();
    } finally {
      isUpdatingCart.value = false;
    }
  };

  const removeItem = (key: string): Promise<void> => updateItemQuantity(key, 0);

  const emptyCart = async (): Promise<void> => {
    const userId = await getCurrentUserId();
    if (userId) {
      const { error } = await supabase.from('cart_items').delete().eq('user_id', userId);
      if (error) throw new Error(`Could not empty cart: ${error.message}`);
    } else {
      writeGuestCart([]);
    }
    updateCart(createEmptyCart() as Cart);
  };

  const updateShippingMethod = async (method: string): Promise<void> => {
    selectedShippingMethod.value = method;
    await refreshCart();
  };

  const isCartMutating = computed(() => isUpdatingCart.value || isAddingToCart.value);
  const allProductsAreVirtual = computed(() => false);
  const isBillingAddressEnabled = computed(() => (storeSettings.hideBillingAddressForVirtualProducts ? !allProductsAreVirtual.value : true));

  return {
    cart,
    isShowingCart,
    isUpdatingCart,
    isCartMutating,
    isAddingToCart,
    optimisticPendingMutations: computed(() => 0),
    cartItemCount,
    paymentGateways,
    isBillingAddressEnabled,
    isOptimisticCartMode,
    updateCart,
    refreshCartSummary,
    refreshCart,
    refreshCartIfNeeded,
    toggleCart,
    addToCart,
    mergeGuestCart,
    removeItem,
    updateItemQuantity,
    emptyCart,
    updateShippingMethod,
  };
}
