<script setup lang="ts">
const title = 'Wajir County Shipping & Delivery | SeifTronics';
const description = 'Free delivery within Wajir Town. Delivery to other listed towns in Wajir County is charged at 20% of order value.';
useSeoMeta({ title, description, ogTitle: title, ogDescription: description });
const wajirTowns = ['Habaswein', 'Griftu (Giriftu)', 'Eldas', 'Tarbaj', 'Bute', 'Buna', 'Hadado', 'Diff (Dif)', 'Wajir Bor'];
</script>
<template>
  <main class="container max-w-4xl py-10 md:py-16">
    <h1 class="text-3xl font-bold md:text-5xl">Shipping and delivery information</h1>
    <p class="mt-5 text-lg leading-relaxed text-gray-700">SeifTronics is based in Wajir Town, Wajir County, Kenya. We offer free delivery within Wajir Town and delivery to selected other towns in Wajir County.</p>
    <section class="mt-8 space-y-6 rounded-xl border bg-white p-6">
      <div class="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
        <h2 class="text-xl font-semibold text-emerald-900">Free delivery — Wajir Town</h2>
        <p class="mt-2 text-emerald-800">Delivery within Wajir Town is free (0% delivery fee).</p>
      </div>
      <div class="rounded-xl border border-blue-200 bg-blue-50 p-4">
        <h2 class="text-xl font-semibold text-blue-900">Delivery to other Wajir County towns</h2>
        <p class="mt-2 text-blue-800">Delivery to the towns listed below is charged at 20% of your product order subtotal.</p>
        <ul class="mt-3 grid list-disc gap-1 pl-5 text-blue-900 sm:grid-cols-2">
          <li v-for="town in wajirTowns" :key="town">{{ town }}</li>
        </ul>
      </div>
      <div><h2 class="text-xl font-semibold">Delivery calculation</h2><p class="mt-3 text-gray-700">The delivery fee is calculated automatically at checkout based on your destination town and order subtotal. The shipping charge will be shown before you proceed to payment.</p></div>
      <div><h2 class="text-xl font-semibold">Delivery timing</h2><p class="mt-3 text-gray-700">Delivery timing depends on the route, product availability and transport arrangements. Checkout availability does not guarantee a specific arrival time; timing may be confirmed where necessary.</p></div>
      <div><h2 class="text-xl font-semibold">Address accuracy</h2><p class="mt-3 text-gray-700">Please provide your correct town, street or area, phone number and delivery instructions so we can coordinate delivery.</p></div>
    </section>
    <NuxtLink to="/products" class="mt-8 inline-flex rounded-lg bg-primary px-5 py-3 font-semibold text-white">Browse products</NuxtLink>
  </main>
</template>
