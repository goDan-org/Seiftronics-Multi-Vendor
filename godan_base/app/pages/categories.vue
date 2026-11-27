<script lang="ts" setup>
const { getCategories } = useStorefrontData();
const { data: productCategories, error } = await useAsyncData('categories', getCategories);
const categories = computed(() => productCategories.value || []);

const title = 'Shop Electronics Categories | SeifTronics Kenya';
const description = 'Explore phone accessories, mobile batteries, charging cables, audio, computer accessories, lighting and electrical essentials at SeifTronics. Shop retail or plan wholesale and bulk restocking for your business.';

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: 'https://seiftronics.co.ke/categories',
  twitterCard: 'summary',
  keywords: 'electronics Kenya, phone accessories Kenya, mobile phone batteries, charging cables, headphones, LED bulbs, computer accessories, wholesale electronics Kenya, bulk electronics, reseller stock',
});
useHead({
  link: [{ rel: 'canonical', href: 'https://seiftronics.co.ke/categories' }],
  script: [{
    type: 'application/ld+json',
    innerHTML: computed(() => JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: title,
      description,
      url: 'https://seiftronics.co.ke/categories',
      isPartOf: { '@type': 'WebSite', name: 'SeifTronics', url: 'https://seiftronics.co.ke' },
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: categories.value.map((category: any, index: number) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: category.name,
          url: `https://seiftronics.co.ke/product-category/${encodeURIComponent(category.slug)}`,
        })),
      },
    })),
  }],
});
</script>

<template>
  <main class="container py-6 md:py-10">
    <nav class="mb-5 text-sm text-gray-500" aria-label="Breadcrumb">
      <NuxtLink to="/" class="hover:text-primary">Home</NuxtLink><span class="mx-2">/</span><span aria-current="page">Shop categories</span>
    </nav>

    <header class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 px-5 py-8 text-white md:px-10 md:py-12">
      <div class="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl"></div>
      <div class="relative max-w-3xl">
        <p class="text-sm font-bold uppercase tracking-[0.18em] text-amber-300">Shop smart · Stock your business</p>
        <h1 class="mt-3 text-3xl font-extrabold leading-tight md:text-5xl">Find what you need.<br class="hidden sm:block"/>Build what you sell.</h1>
        <p class="mt-4 max-w-2xl text-base leading-relaxed text-white/80 md:text-lg">From everyday phone essentials to electronics and electrical supplies, browse clear categories to find products for home, work, repairs, and your next restock.</p>
        <div class="mt-6 flex flex-wrap gap-3">
          <NuxtLink to="/products" class="rounded-lg bg-amber-400 px-5 py-3 font-bold text-slate-950 transition hover:bg-amber-300">Shop available products</NuxtLink>
          <NuxtLink to="/wholesale-electronics" class="rounded-lg border border-white/30 px-5 py-3 font-semibold text-white hover:bg-white/10">Buy in bulk ↗</NuxtLink>
        </div>
      </div>
    </header>

    <section class="my-7 grid gap-3 sm:grid-cols-3" aria-label="Shopping benefits">
      <article class="rounded-xl border bg-white p-4">
        <h2 class="font-bold">Everyday essentials</h2>
        <p class="mt-1 text-sm text-gray-600">Browse practical accessories and replacements people use daily.</p>
      </article>
      <article class="rounded-xl border bg-white p-4">
        <h2 class="font-bold">Compare before you buy</h2>
        <p class="mt-1 text-sm text-gray-600">Review products, prices and available stock before deciding.</p>
      </article>
      <article class="rounded-xl border bg-white p-4">
        <h2 class="font-bold">Shop for resale</h2>
        <p class="mt-1 text-sm text-gray-600">Plan quantities and explore bulk options for your shop or trade.</p>
      </article>
    </section>

    <section aria-labelledby="category-list-heading" class="my-8">
      <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="category-list-heading" class="text-2xl font-bold md:text-3xl">Shop by category</h2>
          <p class="mt-1 text-sm text-gray-600">Pick a category and go straight to the products that matter.</p>
        </div>
        <NuxtLink to="/products" class="text-sm font-semibold text-primary hover:underline">All products →</NuxtLink>
      </div>
      <div v-if="categories.length" class="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        <CategoryCard v-for="(category, i) in categories" :key="category.slug || i" :node="category" :image-loading="i < 4 ? 'eager' : 'lazy'" />
      </div>
      <div v-else-if="error" class="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">Categories are temporarily unavailable. Browse all products while we reconnect: <NuxtLink to="/products" class="font-semibold underline">Shop products</NuxtLink>.</div>
      <div v-else class="my-6 text-center text-gray-500">Categories are loading…</div>
    </section>

    <section class="my-10 overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-white to-orange-50 p-5 md:p-8">
      <div class="grid gap-6 md:grid-cols-[1.2fr_0.8fr] md:items-center">
        <div>
          <p class="text-sm font-bold uppercase tracking-wider text-amber-800">For shop owners · resellers · bulk buyers</p>
          <h2 class="mt-2 text-2xl font-extrabold leading-tight md:text-3xl">Turn your next restock into a business move.</h2>
          <p class="mt-3 max-w-2xl text-gray-700">Buying for resale? Explore wholesale-enabled products, plan quantities and request bulk sourcing. Focus on products your customers already ask for and keep your capital moving through stock that sells.</p>
          <div class="mt-5 flex flex-wrap gap-3">
            <NuxtLink to="/wholesale-electronics" class="rounded-lg bg-gray-950 px-5 py-3 font-semibold text-white hover:bg-gray-800">Explore wholesale & bulk buying</NuxtLink>
            <NuxtLink to="/reseller" class="rounded-lg border border-gray-300 px-5 py-3 font-semibold hover:bg-white">Reseller portal</NuxtLink>
          </div>
        </div>
        <div class="rounded-xl bg-white/80 p-5 shadow-sm">
          <h3 class="font-bold">Buying for your business?</h3>
          <ul class="mt-3 space-y-2 text-sm text-gray-700">
            <li>• Browse wholesale-enabled stock</li>
            <li>• Compare quantities and reseller prices where listed</li>
            <li>• Request sourcing for larger orders</li>
            <li>• Confirm stock, quotation and delivery before payment</li>
          </ul>
        </div>
      </div>
    </section>
    <footer class="mb-8 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
      Product availability, pricing and delivery options can change. Check each product listing and confirm bulk orders before payment.
    </footer>
  </main>
</template>
