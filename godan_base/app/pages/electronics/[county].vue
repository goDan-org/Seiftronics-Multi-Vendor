<script setup lang="ts">
const route = useRoute();
const countySlug = computed(() => String(route.params.county || '').toLowerCase());
const countyPages: Record<string, { county: string; title: string; description: string; intro: string; buying: string; faq: Array<{ question: string; answer: string }> }> = {
  garissa: {
    county: 'Garissa County',
    title: 'Electronics supply for Garissa County',
    description: 'Shop electronics online with SeifTronics, a regional supply business headquartered in Wajir serving buyers in Garissa County. Stock and delivery depend on product and route availability.',
    intro: 'Garissa households, shops and businesses can browse electronics online and check product details before arranging an order. SeifTronics is headquartered in Wajir and is building a practical regional supply option for customers who want to avoid unnecessary sourcing trips to Nairobi.',
    buying: 'Retailers and resellers can review listed products, plan replenishment quantities and ask about larger sourcing needs. Product stock, delivery options, cost and timing are confirmed for each order rather than assumed.',
    faq: [
      { question: 'Can SeifTronics deliver electronics to Garissa County?', answer: 'Delivery options depend on the item, destination and current route. Check the available delivery options during checkout or confirm before placing a large order.' },
      { question: 'Can Garissa retailers order stock for resale?', answer: 'Retailers and resellers are welcome to browse listed products and plan quantities. Larger or special sourcing requests require confirmation of stock, price and delivery.' },
      { question: 'Do I have to travel to Nairobi to buy?', answer: 'The online catalog is designed to make product discovery and ordering easier without making a sourcing trip your first step. Delivery availability is confirmed for each order.' },
    ],
  },
  wajir: {
    county: 'Wajir County',
    title: 'Electronics shopping and supply in Wajir',
    description: 'Shop electronics online with SeifTronics, headquartered in Wajir Town. Browse products for home, shops and business, with regional delivery subject to availability.',
    intro: 'SeifTronics is headquartered in Wajir Town. The storefront is built for households, retailers, resellers and organizations looking to browse electronics, compare options and order from a regional business rather than making a sourcing trip by default.',
    buying: 'Use the product catalog to check current listings and stock information. Business buyers who need several units can plan quantities; final pricing, stock and delivery arrangements are confirmed before an order is committed.',
    faq: [
      { question: 'Where is SeifTronics based?', answer: 'SeifTronics is headquartered in Wajir Town, Wajir County, Kenya.' },
      { question: 'Can I order electronics for my shop?', answer: 'Yes. Shop owners and resellers can browse the catalog and order available products. Larger quantities and sourcing requests are subject to confirmation.' },
      { question: 'What electronics can I buy?', answer: 'Browse the live catalog for currently listed electronics. Products and stock change, so the catalog is the source for current availability.' },
    ],
  },
  mandera: {
    county: 'Mandera County',
    title: 'Electronics supply for Mandera County',
    description: 'Explore SeifTronics electronics online for households, retailers and businesses in Mandera County. SeifTronics is based in Wajir; delivery is subject to product and route availability.',
    intro: 'Customers and businesses in Mandera County can explore the SeifTronics catalog online, review products and plan orders before spending time on long-distance sourcing. SeifTronics is headquartered in Wajir and serves the wider North Eastern region subject to delivery availability.',
    buying: 'For shop replenishment, compare listed products and quantities, then confirm the current stock and delivery arrangement. Larger sourcing requests should be confirmed individually so that prices and delivery expectations stay clear.',
    faq: [
      { question: 'Does SeifTronics have a shop in Mandera?', answer: 'SeifTronics is headquartered in Wajir. This page describes regional supply; it does not claim a physical branch in Mandera.' },
      { question: 'Can Mandera customers order online?', answer: 'Customers can browse the online catalog and start an order. Delivery options and timing depend on the item and destination and are confirmed for each order.' },
      { question: 'Can I order electronics for resale?', answer: 'Retailers and resellers can explore available products and larger quantities. Trade sourcing, pricing and delivery require confirmation before purchase.' },
    ],
  },
};
const page = computed(() => {
  const found = countyPages[countySlug.value];
  if (!found) throw createError({ statusCode: 404, statusMessage: 'County page not found' });
  return found;
});
const county = computed(() => page.value.county);
const title = computed(() => `${page.value.title} | SeifTronics`);
const description = computed(() => page.value.description);
useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  twitterCard: 'summary',
});
useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: computed(() => JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: title.value,
        description: description.value,
        about: { '@type': 'Thing', name: 'Electronics supply in ' + county.value },
      })),
    },
    {
      type: 'application/ld+json',
      innerHTML: computed(() => JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: page.value.faq.map(item => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      })),
    },
  ],
});
</script>

<template>
  <main class="container py-10 md:py-16">
    <nav class="mb-6 text-sm text-gray-500" aria-label="Breadcrumb">
      <NuxtLink to="/" class="hover:text-primary">Home</NuxtLink>
      <span class="mx-2">/</span>
      <NuxtLink to="/products" class="hover:text-primary">Electronics</NuxtLink>
      <span class="mx-2">/</span>
      <span>{{ county }}</span>
    </nav>
    <header class="rounded-2xl bg-gradient-to-br from-blue-50 to-white p-7 md:p-12">
      <p class="font-semibold uppercase tracking-wider text-primary">Regional electronics supply · Kenya</p>
      <h1 class="mt-3 max-w-3xl text-3xl font-bold leading-tight md:text-5xl">{{ page.title }}</h1>
      <p class="mt-5 max-w-3xl text-lg leading-relaxed text-gray-700">{{ page.intro }}</p>
      <div class="mt-7 flex flex-wrap gap-3">
        <NuxtLink to="/products" class="rounded-xl bg-primary px-6 py-3 font-semibold text-white">Browse electronics</NuxtLink>
        <NuxtLink to="/wholesale-electronics" class="rounded-xl border border-primary px-6 py-3 font-semibold text-primary">Business and bulk orders</NuxtLink>
      </div>
    </header>

    <section class="my-12 grid gap-8 md:grid-cols-2">
      <div class="rounded-xl border bg-white p-6">
        <h2 class="text-xl font-semibold">Shop before making a sourcing trip</h2>
        <p class="mt-3 leading-relaxed text-gray-700">Browse current products, check the details and use the online order flow. SeifTronics is focused on making electronics sourcing more convenient for North Eastern Kenya.</p>
        <NuxtLink to="/products" class="mt-5 inline-flex font-semibold text-primary">View the product catalog →</NuxtLink>
      </div>
      <div class="rounded-xl border bg-white p-6">
        <h2 class="text-xl font-semibold">For shops, resellers and bulk buyers</h2>
        <p class="mt-3 leading-relaxed text-gray-700">{{ page.buying }}</p>
        <NuxtLink to="/wholesale-electronics" class="mt-5 inline-flex font-semibold text-primary">Explore trade buying →</NuxtLink>
      </div>
    </section>

    <section class="my-12">
      <h2 class="text-2xl font-bold">Electronics for home and business</h2>
      <p class="mt-3 max-w-3xl text-gray-700">Explore the live catalog for electronics and accessories currently listed. Product categories and stock can change; the catalog is the source of current product availability.</p>
      <div class="mt-5 flex flex-wrap gap-3">
        <NuxtLink to="/categories" class="rounded-lg border px-5 py-3 font-medium hover:border-primary">Shop by category</NuxtLink>
        <NuxtLink to="/products" class="rounded-lg border px-5 py-3 font-medium hover:border-primary">See all products</NuxtLink>
      </div>
    </section>

    <section class="my-12">
      <h2 class="text-2xl font-bold">Questions about ordering in {{ county }}?</h2>
      <div class="mt-5 space-y-4">
        <article v-for="faq in page.faq" :key="faq.question" class="rounded-xl border bg-white p-5">
          <h3 class="font-semibold">{{ faq.question }}</h3>
          <p class="mt-2 text-gray-700">{{ faq.answer }}</p>
        </article>
      </div>
    </section>
    <section class="rounded-2xl bg-gray-900 p-7 text-white md:p-10">
      <h2 class="text-2xl font-bold">Make your next stock order easier.</h2>
      <p class="mt-3 max-w-2xl text-gray-200">Check products online and confirm delivery options for your destination before committing to a purchase.</p>
      <NuxtLink to="/products" class="mt-6 inline-flex rounded-lg bg-white px-6 py-3 font-semibold text-gray-900">Shop SeifTronics</NuxtLink>
    </section>
  </main>
</template>
