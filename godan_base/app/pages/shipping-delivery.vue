<script setup lang="ts">
const title = 'Delivery Information | SeifTronics Electronics Kenya';
const description = 'Delivery guidance for SeifTronics orders. Routes, fees and timing depend on product, destination and current availability, especially across Garissa, Wajir and Mandera.';
useSeoMeta({ title, description, ogTitle: title, ogDescription: description });
</script>
<template>
  <main class="container max-w-4xl py-10 md:py-16">
    <h1 class="text-3xl font-bold md:text-5xl">Shipping and delivery information</h1>
    <p class="mt-5 text-lg leading-relaxed text-gray-700">SeifTronics is headquartered in Wajir and focuses on serving customers in Garissa, Wajir and Mandera. Delivery depends on the item, destination and available route; this page does not promise a route or delivery date for every location.</p>
    <section class="mt-10 space-y-6 rounded-xl border bg-white p-6">
      <div><h2 class="text-xl font-semibold">Before placing an order</h2><ul class="mt-3 list-disc space-y-2 pl-6 text-gray-700"><li>Check the product listing and current stock information.</li><li>Confirm that a delivery option and cost are available for your destination before paying.</li><li>For bulk orders, confirm quantity, price, route and timing before the order is finalized.</li></ul></div>
      <div><h2 class="text-xl font-semibold">Delivery costs and timing</h2><p class="mt-3 text-gray-700">Delivery rates and timing are route-specific and may change. If checkout does not show an available delivery option for your destination, do not assume delivery is available; it needs confirmation first.</p></div>
      <div><h2 class="text-xl font-semibold">Regional coverage</h2><p class="mt-3 text-gray-700">Our regional focus includes Garissa County, Wajir County and Mandera County. We do not claim physical branches in Garissa or Mandera.</p></div>
    </section>
    <NuxtLink to="/products" class="mt-8 inline-flex rounded-lg bg-primary px-5 py-3 font-semibold text-white">Browse products</NuxtLink>
  </main>
</template>
