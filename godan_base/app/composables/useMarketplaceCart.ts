export type MarketplaceCartItem = {
  productId: string;
  slug: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
};

const STORAGE_KEY = 'godan-marketplace-cart';

export const useMarketplaceCart = () => {
  const items = useState<MarketplaceCartItem[]>('marketplaceCart', () => []);
  const initialized = useState<boolean>('marketplaceCartInitialized', () => false);

  const subtotal = computed(() => items.value.reduce((sum, item) => sum + item.price * item.quantity, 0));
  const count = computed(() => items.value.reduce((sum, item) => sum + item.quantity, 0));

  const save = () => {
    if (import.meta.client) localStorage.setItem(STORAGE_KEY, JSON.stringify(items.value));
  };

  const initialize = () => {
    if (!import.meta.client || initialized.value) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        items.value = parsed.filter((item: any) =>
          item && typeof item.productId === 'string' && typeof item.name === 'string' &&
          Number.isFinite(Number(item.price)) && Number(item.price) >= 0 &&
          Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0
        ).map((item: any) => ({ ...item, price: Number(item.price), quantity: Math.min(100, Number(item.quantity)) }));
      }
    } catch {
      items.value = [];
    }
    initialized.value = true;
  };

  const add = (product: Omit<MarketplaceCartItem, 'quantity'>, quantity = 1) => {
    initialize();
    if (!Number.isInteger(quantity) || quantity < 1) return;
    const existing = items.value.find(item => item.productId === product.productId);
    if (existing) existing.quantity = Math.min(100, existing.quantity + quantity);
    else items.value.push({ ...product, quantity: Math.min(100, quantity) });
    save();
  };

  const setQuantity = (productId: string, quantity: number) => {
    if (!Number.isInteger(quantity) || quantity < 1) return remove(productId);
    const item = items.value.find(item => item.productId === productId);
    if (item) item.quantity = Math.min(100, quantity);
    save();
  };

  const remove = (productId: string) => {
    items.value = items.value.filter(item => item.productId !== productId);
    save();
  };

  const clear = () => { items.value = []; save(); };

  return { items, subtotal, count, initialize, add, setQuantity, remove, clear };
};
