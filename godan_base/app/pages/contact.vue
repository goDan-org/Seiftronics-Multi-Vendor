<script setup lang="ts">
const title = 'Contact and Order Support | Electronics Supply';
const description = 'Order and support information for SeifTronics electronics shoppers, retailers and regional buyers in Garissa, Wajir and Mandera.';
useSeoMeta({ title, description, ogTitle: title, ogDescription: description });
</script>
<template>
  <main class="container max-w-4xl py-10 md:py-16">
    <header class="mb-10 rounded-2xl bg-gradient-to-br from-blue-50 to-white p-7 md:p-12">
      <p class="font-semibold uppercase tracking-wider text-primary">Customer information</p>
      <h1 class="mt-3 text-3xl font-bold md:text-5xl">Contact and order support</h1>
      <p class="mt-5 max-w-3xl text-lg leading-relaxed text-gray-700">SeifTronics is headquartered in Wajir Town and focuses on electronics supply for households, shops and businesses across Garissa, Wajir and Mandera. We are building a reliable regional ordering experience with clear product and delivery information.</p>
    </header>
    <div class="grid gap-6 md:grid-cols-2">
      <section class="rounded-xl border bg-white p-6">
        <h2 class="text-xl font-semibold">Shopping and existing orders</h2>
        <p class="mt-3 text-gray-700">For currently listed products, start with the online catalog, check the product details and follow the checkout flow. Keep your order and payment references for your records.</p>
        <NuxtLink to="/products" class="mt-5 inline-flex rounded-lg bg-primary px-5 py-3 font-semibold text-white">Browse products</NuxtLink>
      </section>
      <section class="rounded-xl border bg-white p-6">
        <h2 class="text-xl font-semibold">Retailers and bulk buyers</h2>
        <p class="mt-3 text-gray-700">For replenishment or quantities beyond the listing, stock, price, delivery route and timing must be confirmed before an order is accepted.</p>
        <NuxtLink to="/wholesale-electronics" class="mt-5 inline-flex rounded-lg border px-5 py-3 font-semibold">Trade and bulk buying</NuxtLink>
      </section>
    </div>
    <section class="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-6">
      <h2 class="text-lg font-semibold">Verified contact channels</h2>
      <p class="mt-2 text-gray-700">Direct customer-support phone and email details have not yet been published on this website. We will add verified channels here rather than publish unconfirmed contact information.</p>
    </section>
    <section class="mt-10">
      <h2 class="text-2xl font-bold">Order and delivery information</h2>
      <div class="mt-5 flex flex-wrap gap-3">
        <NuxtLink to="/faq" class="rounded-lg border px-5 py-3 font-medium hover:border-primary">Frequently asked questions</NuxtLink>
        <NuxtLink to="/shipping-delivery" class="rounded-lg border px-5 py-3 font-medium hover:border-primary">Shipping and delivery</NuxtLink>
        <NuxtLink to="/electronics/wajir" class="rounded-lg border px-5 py-3 font-medium hover:border-primary">Wajir regional page</NuxtLink>
      </div>
    </section>
  </main>
</template>
