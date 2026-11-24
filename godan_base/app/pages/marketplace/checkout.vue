<script setup lang="ts">
const { items, subtotal, count, initialize, setQuantity, remove, clear } = useMarketplaceCart();
const formatPrice = (price:number) => new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(price);
onMounted(initialize);
useSeoMeta({ title: 'Marketplace Checkout | goDan', description: 'Review your marketplace order before payment.' });
</script>

<template>
  <main class="container mx-auto my-10 max-w-3xl px-4">
    <h1 class="mb-6 text-3xl font-bold">Marketplace checkout</h1>
    <div v-if="!items.value.length" class="rounded-xl border p-8 text-center">
      <p>Your cart is empty.</p><NuxtLink to="/marketplace" class="mt-4 inline-block underline">Browse marketplace</NuxtLink>
    </div>
    <div v-else class="space-y-6">
      <section class="rounded-xl border p-5">
        <h2 class="text-lg font-semibold">Order review</h2>
        <ul class="mt-4 divide-y">
          <li v-for="item in cart.items" :key="item.productId" class="flex justify-between gap-3 py-3">
            <span>{{ item.name }} × {{ item.quantity }}</span><strong>{{ formatPrice(item.price * item.quantity) }}</strong>
          </li>
        </ul>
        <div class="mt-4 flex justify-between border-t pt-4 text-xl font-bold"><span>Subtotal</span><span>{{ formatPrice(subtotal.value) }}</span></div>
        <p class="mt-2 text-sm text-gray-500">Shipping will be confirmed before payment.</p>
      </section>
      <section class="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-900">
        <h2 class="font-semibold">Payments are not enabled yet</h2>
        <p class="mt-2 text-sm">This checkout review is ready, but orders are not submitted and no payment is collected here. Paystack integration and server-side stock/order validation are the next steps.</p>
      </section>
      <NuxtLink to="/marketplace/cart" class="inline-block text-sm underline">Back to cart</NuxtLink>
    </div>
  </main>
</template>
