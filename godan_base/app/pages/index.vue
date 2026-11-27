<script lang="ts" setup>
const { siteName, description, shortDescription, siteImage } = useAppConfig();
const { getCategories, getProducts } = useStorefrontData();
const blogSupabase = useNuxtApp().$supabase as any;
const { data: editorialPosts } = await useAsyncData('home-editorial-posts', async () => {
  const { data, error } = await blogSupabase.from('blog_posts').select('id,title,slug,excerpt,category,cover_image_url,published_at').eq('status','published').order('published_at',{ascending:false}).limit(3);
  if (error) { console.warn('Home editorial feed unavailable', error); return []; }
  return data || [];
});

const [{ data: categoriesData }, { data: productsData }] = await Promise.all([
  useAsyncData('home-categories', () => getCategories()),
  useAsyncData('home-products', () => getProducts()),
]);

const productCategories = computed(() => categoriesData.value?.slice(0, 6) ?? []);
const popularProducts = computed(() => productsData.value?.slice(0, 5) ?? []);
const regionalPages = [
  { county: 'Garissa', path: '/electronics/garissa' },
  { county: 'Wajir', path: '/electronics/wajir' },
  { county: 'Mandera', path: '/electronics/mandera' },
];

useSeoMeta({
  title: 'Electronics for North Eastern Kenya',
  ogTitle: siteName,
  description,
  ogDescription: shortDescription,
  ogImage: siteImage,
  twitterCard: 'summary_large_image',
});
</script>

<template>
  <main>
    <HeroBanner />

    <section class="container my-12 rounded-2xl border border-blue-100 bg-blue-50 p-6 md:p-10">
      <div class="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div class="max-w-2xl">
          <p class="text-sm font-semibold uppercase tracking-wide text-primary">SeifTronics · Regional electronics supply</p>
          <h2 class="mt-2 text-2xl font-bold md:text-3xl">Stock your business without the long sourcing trip.</h2>
          <p class="mt-3 text-gray-700">Order electronics from Wajir for your shop, resale business, office or home. We are building convenient supply and delivery coverage for Garissa, Wajir and Mandera.</p>
        </div>
        <NuxtLink to="/products" class="inline-flex shrink-0 rounded-lg bg-primary px-6 py-3 font-semibold text-white">Shop electronics</NuxtLink>
      </div>
    </section>

    <section class="container my-16">
      <div class="flex items-end justify-between">
        <h2 class="text-lg font-semibold md:text-2xl">{{ $t('shop.shopByCategory') }}</h2>
        <NuxtLink class="text-primary-dark" to="/categories">{{ $t('general.viewAll') }}</NuxtLink>
      </div>
      <div class="grid justify-center grid-cols-2 gap-4 mt-8 md:grid-cols-3 lg:grid-cols-6">
        <CategoryCard v-for="(category, i) in productCategories" :key="i" class="w-full" :node="category" />
      </div>
    </section>

    <section class="container grid gap-4 my-16 md:grid-cols-2 lg:grid-cols-4">
      <div class="flex items-center gap-6 p-6 bg-white rounded-lg border">
        <img src="/icons/box.svg" width="52" height="52" alt="Regional delivery" loading="lazy" />
        <div><h3 class="text-lg font-semibold">Regional supply</h3><p class="text-sm text-gray-600">Delivery options for supported destinations.</p></div>
      </div>
      <div class="flex items-center gap-6 p-6 bg-white rounded-lg border">
        <img src="/icons/moneyback.svg" width="52" height="52" alt="Competitive pricing" loading="lazy" />
        <div><h3 class="text-lg font-semibold">Competitive prices</h3><p class="text-sm text-gray-600">Shop value for home or business.</p></div>
      </div>
      <div class="flex items-center gap-6 p-6 bg-white rounded-lg border">
        <img src="/icons/secure.svg" width="52" height="52" alt="Secure payment" loading="lazy" />
        <div><h3 class="text-lg font-semibold">Secure checkout</h3><p class="text-sm text-gray-600">Payments handled through our checkout provider.</p></div>
      </div>
      <div class="flex items-center gap-6 p-6 bg-white rounded-lg border">
        <img src="/icons/support.svg" width="52" height="52" alt="Customer support" loading="lazy" />
        <div><h3 class="text-lg font-semibold">Local support</h3><p class="text-sm text-gray-600">A regional business, here to help.</p></div>
      </div>
    </section>

    <section class="container my-16 rounded-2xl border bg-white p-6 md:p-10">
      <div class="grid gap-8 md:grid-cols-3">
        <div class="md:col-span-2">
          <p class="text-sm font-semibold uppercase tracking-wide text-primary">For trade buyers</p>
          <h2 class="mt-2 text-2xl font-bold md:text-3xl">Retailers, resellers and bulk buyers are welcome.</h2>
          <p class="mt-3 text-gray-600">Need several units or want to replenish your shop? Talk to SeifTronics about bulk sourcing and trade orders. Trade pricing and quotations can be confirmed based on quantity and stock availability.</p>
        </div>
        <div class="flex items-center"><NuxtLink to="/contact" class="inline-flex rounded-lg border border-primary px-6 py-3 font-semibold text-primary">Ask about a trade order</NuxtLink></div>
      </div>
    </section>


    <section class="container my-12">
      <div class="mb-6">
        <h2 class="text-2xl font-bold">Electronics supply across North Eastern Kenya</h2>
        <p class="mt-2 max-w-3xl text-gray-600">Explore regional ordering information for Garissa, Wajir and Mandera. Stock and delivery options are confirmed for each product and destination.</p>
      </div>
      <div class="grid gap-4 md:grid-cols-3">
        <NuxtLink v-for="region in regionalPages" :key="region.county" :to="region.path" class="rounded-xl border bg-white p-5 hover:border-primary">
          <h3 class="font-semibold text-lg">{{ region.county }} County</h3>
          <p class="mt-2 text-sm text-gray-600">Explore electronics supply options in {{ region.county }}.</p>
          <span class="mt-4 inline-flex text-sm font-semibold text-primary">Explore county page →</span>
        </NuxtLink>
      </div>
      <NuxtLink to="/wholesale-electronics" class="mt-5 inline-flex font-semibold text-primary">Wholesale and bulk electronics sourcing →</NuxtLink>
    </section>

    <section v-if="editorialPosts?.length" class="container my-16">
      <header class="mb-6 flex items-end justify-between gap-3">
        <div><p class="text-sm font-semibold uppercase tracking-wide text-primary">SeifTronics Journal</p><h2 class="mt-1 text-2xl font-bold">Learn before you buy</h2><p class="mt-2 text-gray-600">Useful electronics advice, buying guides and business insights.</p></div>
        <NuxtLink to="/blog" class="shrink-0 font-semibold text-primary">All articles →</NuxtLink>
      </header>
      <div class="grid gap-4 md:grid-cols-3">
        <article v-for="article in editorialPosts" :key="article.id" class="overflow-hidden rounded-xl border bg-white transition hover:-translate-y-1 hover:shadow-md">
          <NuxtLink :to="`/blog/${article.slug}`" class="block h-full">
            <img v-if="article.cover_image_url" :src="article.cover_image_url" :alt="article.title" loading="lazy" class="h-48 w-full object-cover" />
            <div class="p-4"><p class="text-xs font-semibold uppercase tracking-wide text-amber-700">{{ article.category }}</p><h3 class="mt-2 font-bold leading-snug">{{ article.title }}</h3><p v-if="article.excerpt" class="mt-2 line-clamp-3 text-sm text-gray-600">{{ article.excerpt }}</p><span class="mt-4 inline-block text-sm font-semibold text-primary">Read article →</span></div>
          </NuxtLink>
        </article>
      </div>
      <div class="mt-5 flex flex-wrap gap-3"><NuxtLink to="/blog" class="rounded-lg border px-4 py-2 font-semibold">Explore tech guides</NuxtLink><NuxtLink to="/wholesale-electronics" class="rounded-lg bg-primary px-4 py-2 font-semibold text-white">Business & wholesale tips</NuxtLink></div>
    </section>


    <section v-if="popularProducts" class="container my-16">
      <div class="flex items-end justify-between">
        <h2 class="text-lg font-semibold md:text-2xl">{{ $t('shop.popularProducts') }}</h2>
        <NuxtLink class="font-medium text-primary-dark" to="/products">{{ $t('general.viewAll') }}</NuxtLink>
      </div>
      <ProductRow :products="popularProducts" class="grid-cols-2 md:grid-cols-4 lg:grid-cols-5 mt-8" />
    </section>
  </main>
</template>
