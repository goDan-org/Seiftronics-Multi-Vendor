<script setup lang="ts">
import type { Order } from '#types/gql';

const route = useRoute();
const { params, name } = route;
const { formatDate, getErrorMessage } = useHelpers();
const { t } = useI18n();
const { refreshCart } = useCart();
const supabase = useSupabase();
const { getProductsByIds } = useStorefrontData();

const order = ref<Order | null>(null);
const isLoaded = ref<boolean>(false);
const errorMessage = ref('');

const isSummaryPage = computed<boolean>(() => name === 'order-summary');
const isCheckoutPage = computed<boolean>(() => name === 'order-received');
const orderIsNotCompleted = computed<boolean>(() => order.value?.status !== 'PAID');
const hasDiscount = computed<boolean>(() => false);
const downloadableItems = computed(() => []);
let orderRefreshTimer: ReturnType<typeof setTimeout> | null = null;
let orderRefreshAttempts = 0;

onMounted(async () => {
  if (isCheckoutPage.value) await verifyPaymentStatus();
  await getOrder();
  if (order.value?.status === 'PAID') await refreshCart();
  else scheduleOrderRefresh();
});

onBeforeUnmount(() => {
  if (orderRefreshTimer) clearTimeout(orderRefreshTimer);
});

function scheduleOrderRefresh(): void {
  if (!isCheckoutPage.value || order.value?.status !== 'PENDING' || orderRefreshAttempts >= 60) return;
  orderRefreshTimer = setTimeout(() => void refreshPaymentStatus(), 5000);
}

async function refreshPaymentStatus(): Promise<void> {
  orderRefreshAttempts += 1;
  const { data, error } = await supabase.from('orders').select('status').eq('id', String(params.orderId)).maybeSingle();
  if (error) {
    console.error('[order] Could not refresh payment status:', error);
    scheduleOrderRefresh();
    return;
  }
  if (data?.status === 'pending') {
    if (orderRefreshAttempts % 6 === 0) await verifyPaymentStatus();
    scheduleOrderRefresh();
    return;
  }
  await getOrder();
  if (data?.status === 'paid') await refreshCart();
}

async function getOrder() {
  try {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) throw new Error('Sign in to view this order.');
    const { data: orderRow, error: orderError } = await supabase
      .from('orders')
      .select('id,status,total,subtotal,shipping,currency,created_at')
      .eq('id', String(params.orderId))
      .eq('user_id', userData.user.id)
      .maybeSingle();
    if (orderError) throw new Error(orderError.message);
    if (!orderRow) throw new Error('Could not find order.');
    if (import.meta.client && ['paid', 'cancelled', 'canceled', 'failed'].includes(String(orderRow.status).toLowerCase())) {
      try { sessionStorage.removeItem('godan.classic.checkout.idempotency'); } catch { /* ignore storage errors */ }
    }

    const { data: itemRows, error: itemsError } = await supabase
      .from('order_items')
      .select('id,product_id,name,unit_price,quantity')
      .eq('order_id', String(params.orderId));
    if (itemsError) throw new Error(itemsError.message);
    const productIds = (itemRows ?? []).map((item) => String(item.product_id));
    const products = await getProductsByIds(productIds);
    const productsById = new Map(products.map((product) => [product.id, product]));
    const formattedMoney = (value: number) =>
      new Intl.NumberFormat('en-KE', { style: 'currency', currency: orderRow.currency }).format(value);
    const total = Number(orderRow.total);
    const subtotal = Number(orderRow.subtotal);
    order.value = {
      id: orderRow.id,
      databaseId: orderRow.id,
      status: String(orderRow.status).toUpperCase(),
      total: formattedMoney(total),
      rawTotal: String(total),
      subtotal: formattedMoney(subtotal),
      totalTax: formattedMoney(0),
      shippingTotal: formattedMoney(Number(orderRow.shipping)),
      discountTotal: formattedMoney(0),
      date: orderRow.created_at,
      paymentMethodTitle: 'Paystack',
      lineItems: {
        nodes: (itemRows ?? []).map((item) => ({
          id: String(item.id),
          quantity: Number(item.quantity),
          total: formattedMoney(Number(item.unit_price) * Number(item.quantity)),
          product: {
            node: productsById.get(String(item.product_id)) ?? {
              id: String(item.product_id),
              databaseId: String(item.product_id),
              name: item.name,
              slug: '',
            },
          },
        })),
      },
    } as Order;
    errorMessage.value = '';
  } catch (err: unknown) {
    if (!order.value) errorMessage.value = getErrorMessage(err) || 'Could not find order';
  }
  isLoaded.value = true;
}

const verifyPaymentStatus = async (): Promise<void> => {
  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session?.access_token) return;
    await $fetch('/api/checkout/verify', {
      query: { orderId: String(params.orderId) },
      headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
    });
  } catch (error) {
    // Webhook/reconciliation remains the backup when callback verification is temporarily unavailable.
    console.warn('[order] Callback payment verification did not complete', error);
  }
};


const refreshOrder = async () => {
  if (orderRefreshTimer) clearTimeout(orderRefreshTimer);
  isLoaded.value = false;
  if (isCheckoutPage.value) await verifyPaymentStatus();
  await getOrder();
  if (order.value?.status === 'PAID') await refreshCart();
  else {
    orderRefreshAttempts = 0;
    scheduleOrderRefresh();
  }
};

useSeoMeta({
  title() {
    return isSummaryPage.value ? t('shop.orderSummary') : t('shop.orderReceived');
  },
});
</script>

<template>
  <div
    class="w-full min-h-150 flex items-center p-4 text-gray-800 md:bg-white md:rounded-xl md:mx-auto md:shadow-lg md:my-24 md:mt-8 md:max-w-3xl md:p-16 flex-col">
    <LoadingIcon v-if="!isLoaded" class="flex-1" />
    <template v-else>
      <div v-if="order" class="w-full">
        <template v-if="isSummaryPage">
          <div class="flex items-center gap-4">
            <NuxtLink
              to="/my-account?tab=orders"
              class="inline-flex items-center justify-center p-2 border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
              title="Back to orders"
              aria-label="Back to orders">
              <Icon name="ion:chevron-back-outline" />
            </NuxtLink>
            <h1 class="text-xl font-semibold text-gray-900">{{ $t('shop.orderSummary') }}</h1>
          </div>
        </template>
        <template v-else-if="isCheckoutPage">
          <div class="flex items-center justify-between w-full mb-2">
            <h1 class="text-xl font-semibold text-gray-900">{{ $t('shop.orderReceived') }}</h1>
            <button
              v-if="orderIsNotCompleted"
              type="button"
              class="inline-flex items-center justify-center p-2 bg-white border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
              title="Refresh order"
              aria-label="Refresh order"
              @click="refreshOrder">
              <Icon name="ion:refresh-outline" />
            </button>
          </div>
          <p class="text-gray-600">{{ $t('shop.orderThanks') }}</p>
        </template>
        <hr class="my-8 border-gray-200" />
      </div>
      <div v-if="order" class="flex-1 w-full">
        <div class="flex items-start justify-between">
          <div class="w-[21%]">
            <div class="mb-2 text-xs text-gray-400 uppercase">{{ $t('shop.order') }}</div>
            <div class="leading-none text-gray-900">#{{ order.databaseId! }}</div>
          </div>
          <div class="w-[21%]">
            <div class="mb-2 text-xs text-gray-400 uppercase">{{ $t('general.date') }}</div>
            <div class="leading-none text-gray-900">{{ formatDate(order.date) }}</div>
          </div>
          <div class="w-[21%]">
            <div class="mb-2 text-xs text-gray-400 uppercase">{{ $t('general.status') }}</div>
            <OrderStatusLabel v-if="order.status" :order="order" />
          </div>
          <div class="w-[21%]">
            <div class="mb-2 text-xs text-gray-400 uppercase">{{ $t('general.paymentMethod') }}</div>
            <div class="leading-none text-gray-900">{{ order.paymentMethodTitle }}</div>
          </div>
        </div>

        <template v-if="order.lineItems">
          <hr class="my-8 border-gray-200" />

          <div class="grid gap-2">
            <div v-for="item in order.lineItems.nodes" :key="item.id" class="flex items-center justify-between gap-8">
              <NuxtLink v-if="item.product?.node" :to="`/product/${item.product.node.slug}`">
                <NuxtPicture
                  :src="item.variation?.node?.image?.sourceUrl || item.product.node?.image?.sourceUrl || '/images/placeholder.png'"
                  :alt="item.variation?.node?.image?.altText || item.product.node?.image?.altText || 'Product image'"
                  :title="item.variation?.node?.image?.title || item.product.node?.image?.title || 'Product image'"
                  width="64"
                  height="64"
                  loading="lazy"
                  :img-attrs="{ class: 'w-16 h-16 rounded-xl' }" />
              </NuxtLink>
              <div class="flex-1 leading-tight text-gray-900">
                {{ item.variation ? item.variation?.node?.name : item.product?.node.name! }}
              </div>
              <div class="text-sm text-gray-600">Qty. {{ item.quantity }}</div>
              <span class="text-sm font-semibold text-gray-900" v-html="item.total || ''"></span>
            </div>
          </div>
        </template>

        <hr class="my-8 border-gray-200" />

        <div v-if="downloadableItems.length && !orderIsNotCompleted">
          <DownloadableItems :downloadable-items="downloadableItems" />
          <hr class="my-8 border-gray-200" />
        </div>

        <div class="text-gray-800">
          <div class="flex justify-between">
            <span>{{ $t('shop.subtotal') }}</span>
            <span v-html="order.subtotal"></span>
          </div>
          <div class="flex justify-between">
            <span>{{ $t('general.tax') }}</span>
            <span v-html="order.totalTax"></span>
          </div>
          <div class="flex justify-between">
            <span>{{ $t('general.shipping') }}</span>
            <span v-html="order.shippingTotal"></span>
          </div>
          <div v-if="hasDiscount" class="flex justify-between text-primary">
            <span>{{ $t('shop.discount') }}</span>
            <span>- <span v-html="order.discountTotal"></span></span>
          </div>
          <hr class="my-8 border-gray-200" />
          <div class="flex justify-between text-gray-900">
            <span>{{ $t('shop.total') }}</span>
            <span class="font-semibold" v-html="order.total"></span>
          </div>
        </div>
      </div>
      <div v-else-if="errorMessage" class="flex flex-col items-center justify-center flex-1 w-full gap-4 text-center">
        <Icon name="ion:sad-outline" size="96" class="text-gray-700" />
        <h1 class="text-xl font-semibold text-gray-900">Error</h1>
        <div v-if="errorMessage" class="text-sm text-red-500" v-html="errorMessage"></div>
      </div>
    </template>
  </div>
</template>
