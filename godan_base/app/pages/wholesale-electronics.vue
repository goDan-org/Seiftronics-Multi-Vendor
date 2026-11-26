<script setup lang="ts">
const title = 'Wholesale and bulk electronics sourcing in North Eastern Kenya | SeifTronics';
const description = 'SeifTronics helps retailers, resellers, shops and organizations in Garissa, Wajir and Mandera explore electronics for restocking and bulk sourcing. Quantities, prices and delivery are confirmed per order.';
useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  twitterCard: 'summary',
});
useHead({
  script: [{
    type: 'application/ld+json',
    innerHTML: JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      about: { '@type': 'Thing', name: 'Wholesale electronics and business restocking' },
    }),
  }],
});
</script>

<template>
  <main class="container py-10 md:py-16">
    <nav class="mb-6 text-sm text-gray-500" aria-label="Breadcrumb">
      <NuxtLink to="/" class="hover:text-primary">Home</NuxtLink><span class="mx-2">/</span><span>Trade and bulk buying</span>
    </nav>
    <header class="rounded-2xl bg-gradient-to-br from-blue-50 to-white p-7 md:p-12">
      <p class="font-semibold uppercase tracking-wider text-primary">Built for business buyers</p>
      <h1 class="mt-3 max-w-3xl text-3xl font-bold leading-tight md:text-5xl">Wholesale electronics sourcing for retailers and resellers.</h1>
      <p class="mt-5 max-w-3xl text-lg leading-relaxed text-gray-700">SeifTronics is headquartered in Wajir and focused on making electronics restocking more convenient for shops, resellers, wholesalers and organizations across Garissa, Wajir and Mandera.</p>
      <div class="mt-7 flex flex-wrap gap-3">
        <NuxtLink to="/products" class="rounded-xl bg-primary px-6 py-3 font-semibold text-white">Browse stock online</NuxtLink>
        <NuxtLink to="/categories" class="rounded-xl border border-primary px-6 py-3 font-semibold text-primary">Explore categories</NuxtLink>
      </div>
    </header>

    <section class="my-12 grid gap-6 md:grid-cols-3">
      <article class="rounded-xl border bg-white p-6">
        <h2 class="text-xl font-semibold">Restock with a plan</h2>
        <p class="mt-3 text-gray-700">Use the online catalog to review currently listed items and plan the quantities your business needs, before arranging the order.</p>
      </article>
      <article class="rounded-xl border bg-white p-6">
        <h2 class="text-xl font-semibold">Serve regional customers</h2>
        <p class="mt-3 text-gray-700">The regional focus is on buyers in Garissa, Wajir and Mandera—helping local businesses keep attention on their customers instead of unnecessary sourcing travel.</p>
      </article>
      <article class="rounded-xl border bg-white p-6">
        <h2 class="text-xl font-semibold">Clear order expectations</h2>
        <p class="mt-3 text-gray-700">Bulk quantities, final prices, stock and delivery arrangements are confirmed individually. We don't promise availability or routes before they are checked.</p>
      </article>
    </section>

    <section class="my-12 rounded-2xl border p-7 md:p-10">
      <h2 class="text-2xl font-bold">Who can use the trade catalog?</h2>
      <ul class="mt-5 grid gap-3 md:grid-cols-2">
        <li class="rounded-lg bg-gray-50 p-4">Retail shop owners planning their next restock</li>
        <li class="rounded-lg bg-gray-50 p-4">Electronics resellers and independent traders</li>
        <li class="rounded-lg bg-gray-50 p-4">Wholesalers and buyers ordering multiple units</li>
        <li class="rounded-lg bg-gray-50 p-4">Offices, institutions and organizations sourcing electronics</li>
      </ul>
      <p class="mt-5 text-gray-700">Start with products currently listed online. For quantities beyond visible stock or special sourcing, availability and a quotation must be confirmed before payment.</p>
      <NuxtLink to="/products" class="mt-6 inline-flex rounded-lg bg-gray-900 px-6 py-3 font-semibold text-white">Start your stock review</NuxtLink>
    </section>

    <section class="my-12">
      <h2 class="text-2xl font-bold">Regional supply pages</h2>
      <div class="mt-5 grid gap-4 md:grid-cols-3">
        <NuxtLink to="/electronics/garissa" class="rounded-xl border p-5 hover:border-primary"><h3 class="font-semibold">Garissa County</h3><p class="mt-2 text-sm text-gray-600">Browse electronics supply options for Garissa buyers.</p></NuxtLink>
        <NuxtLink to="/electronics/wajir" class="rounded-xl border p-5 hover:border-primary"><h3 class="font-semibold">Wajir County</h3><p class="mt-2 text-sm text-gray-600">Shop with SeifTronics, headquartered in Wajir Town.</p></NuxtLink>
        <NuxtLink to="/electronics/mandera" class="rounded-xl border p-5 hover:border-primary"><h3 class="font-semibold">Mandera County</h3><p class="mt-2 text-sm text-gray-600">Explore online electronics for Mandera buyers.</p></NuxtLink>
      </div>
    </section>
  </main>
</template>
