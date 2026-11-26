<script setup lang="ts">
const props = withDefaults(defineProps<{ shippingFee?: number; shippingEstimate?: string; shippingQuoteReady?: boolean }>(), { shippingQuoteReady: true });
const { cart, isCartMutating } = useCart();
const parseMoney = (value: unknown): number => Number(String(value ?? '').replace(/[^0-9.-]/g, '')) || 0;
const formatMoney = (value: number): string => new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(value);
const effectiveShipping = computed(() => props.shippingFee ?? parseMoney(cart.value?.shippingTotal));
const effectiveTotal = computed(() => props.shippingFee !== undefined ? parseMoney(cart.value?.rawTotal ?? cart.value?.subtotal) + props.shippingFee : parseMoney(cart.value?.total));
</script>

<template>
  <aside v-if="cart" class="order-summary bg-white rounded-lg mb-8 w-full min-h-70 p-4 sm:p-8 relative shadow-md outline-gray-950/10 outline">
    <h2 class="mb-6 text-xl font-semibold leading-none">{{ $t('shop.orderSummary') }}</h2>

    <ul class="flex flex-col gap-4 overflow-y-auto">
      <CartCard v-for="item in cart.contents?.nodes ?? []" :key="item.key" :item />
    </ul>

    <div class="grid gap-1 text-sm font-semibold text-gray-500">
      <div class="flex justify-between">
        <span>{{ $t('shop.subtotal') }}</span>
        <span class="text-gray-800 tabular-nums" v-html="cart.subtotal"></span>
      </div>
      <div class="flex justify-between">
        <span>{{ $t('general.shipping') }}</span>
        <span class="text-gray-800 tabular-nums">{{ shippingQuoteReady ? formatMoney(effectiveShipping) : 'Enter delivery details' }}</span>
      </div>
      <div class="flex justify-between mt-4 pt-2 border-t border-gray-200">
        <span class="text-base">{{ $t('shop.total') }}</span>
        <span class="text-xl font-bold text-gray-900 tabular-nums">{{ shippingQuoteReady ? formatMoney(effectiveTotal) : formatMoney(parseMoney(cart.rawTotal ?? cart.subtotal)) }}</span>
      </div>
    </div>

    <slot></slot>

    <div v-if="isCartMutating" class="absolute inset-0 flex items-center justify-center bg-white/50">
      <LoadingIcon />
    </div>
  </aside>
</template>

<style scoped>
@reference "#tailwind";

@container (min-width: 64rem) {
  .order-summary {
    @apply max-w-md sticky top-32;
  }
}
</style>
