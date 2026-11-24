<script setup lang="ts">
const { items, subtotal, count, initialize, setQuantity, remove, clear } = useMarketplaceCart();
const formatPrice = (price:number) => new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(price);
onMounted(initialize);
useSeoMeta({ title: 'Marketplace Cart | goDan', description: 'Review your goDan Marketplace cart.' });
</script>

<template>
  <main class="container mx-auto my-10 px-4">
    <h1 class="mb-8 text-3xl font-bold">Marketplace cart</h1>
    <div v-if="items.value.length" class="grid gap-8 lg:grid-cols-[1fr_320px]">
      <section class="space-y-4">
        <article v-for="item in cart.items" :key="item.productId" class="flex gap-4 rounded-xl border p-4">
          <NuxtLink :to="'/marketplace/'+item.slug" class="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-gray-100">
            <img v-if="item.image" :src="item.image" :alt="item.name" class="h-full w-full object-cover" />
            <div v-else class="flex h-full items-center justify-center text-xs text-gray-400">No image</div>
          </NuxtLink>
          <div class="min-w-0 flex-1">
            <NuxtLink :to="'/marketplace/'+item.slug" class="font-semibold hover:text-primary">{{ item.name }}</NuxtLink>
            <p class="mt-1">{{ formatPrice(item.price) }}</p>
            <div class="mt-3 flex flex-wrap items-center gap-2">
              <label class="text-sm" :for="'qty-'+item.productId">Qty</label>
              <input :id="'qty-'+item.productId" type="number" min="1" max="100" :value="item.quantity" @change="setQuantity(item.productId, Number(($event.target as HTMLInputElement).value)" class="w-20 rounded-md border px-2 py-1" />
              <button type="button" class="text-sm text-red-600 underline" @click="remove(item.productId)">Remove</button>
            </div>
          </div>
          <p class="font-semibold">{{ formatPrice(item.price * item.quantity) }}</p>
        </article>
        <button type="button" class="text-sm text-gray-500 underline" @click="clear()">Clear cart</button>
      </section>
      <aside class="h-fit rounded-xl border p-6">
        <h2 class="text-lg font-semibold">Order summary</h2>
        <div class="mt-4 flex justify-between"><span>Items ({{ count.value }})</span><span>{{ formatPrice(subtotal.value) }}</span></div>
        <div class="mt-3 flex justify-between border-t pt-4 text-lg font-bold"><span>Subtotal</span><span>{{ formatPrice(cart.subtotal.value) }}</span></div>
        <p class="mt-2 text-sm text-gray-500">Shipping and final stock confirmation will be calculated at checkout.</p>
        <NuxtLink to="/marketplace/checkout" class="mt-5 block rounded-lg bg-primary px-4 py-3 text-center font-semibold text-white">Continue to checkout</NuxtLink>
        <NuxtLink to="/marketplace" class="mt-3 block text-center text-sm underline">Continue shopping</NuxtLink>
      </aside>
    </div>
    <section v-else class="rounded-xl border border-dashed p-12 text-center">
      <h2 class="text-xl font-semibold">Your marketplace cart is empty</h2>
      <p class="mt-2 text-gray-500">Explore the marketplace and add products you like.</p>
      <NuxtLink to="/marketplace" class="mt-5 inline-block rounded-lg bg-primary px-5 py-3 font-semibold text-white">Browse marketplace</NuxtLink>
    </section>
  </main>
</template>
