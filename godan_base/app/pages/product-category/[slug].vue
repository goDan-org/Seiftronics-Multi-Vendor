<script setup lang="ts">
import type { Product } from '#types/gql';

const { setProducts, updateProductList } = useProducts();
const { storeSettings } = useAppConfig();
const route = useRoute();
const routeSlug = route.params.slug ?? route.params.categorySlug;
const slug = Array.isArray(routeSlug) ? routeSlug[0] : routeSlug;

const { getProducts, getCategories } = useStorefrontData();
const { data: seoCategories } = await useAsyncData('seo-category-list', getCategories);
const currentCategory = computed(() => seoCategories.value?.find((category) => category.slug === slug));
const { data: productsInCategory, error, status } = await useAsyncData(`products-category-${slug}`, () => getProducts(slug));
const productList = computed<Product[]>(() => productsInCategory.value ?? []);
const isLoading = computed<boolean>(() => status.value === 'idle' || status.value === 'pending');
const hasError = computed<boolean>(() => Boolean(error.value));

watchEffect(() => {
  setProducts(productList.value);
});

onMounted(() => {
  if (Object.keys(route.query).length > 0) updateProductList();
});

watch(
  () => route.query,
  () => {
    if (!['product-category-slug', 'product-category-page', 'product-category-page-pager'].includes(String(route.name))) return;
    updateProductList();
  },
);

const categoryTitle = computed(() => currentCategory.value?.name ? `Shop ${currentCategory.value.name} Electronics in Kenya` : 'Shop Electronics by Category | SeifTronics');
const categoryDescription = computed(() => currentCategory.value?.description || (currentCategory.value?.name ? `Browse ${currentCategory.value.name} products from SeifTronics. Shop electronics online for home, retail and business buyers across North Eastern Kenya, with stock and delivery subject to availability.` : 'Browse electronics by category at SeifTronics for home and business buyers in North Eastern Kenya.'));
useSeoMeta({
  title: categoryTitle,
  description: categoryDescription,
  ogTitle: categoryTitle,
  ogDescription: categoryDescription,
});
</script>

<template>
  <div v-if="isLoading" class="container flex items-center justify-center min-h-96">
    <LoadingIcon size="32" stroke="3" />
  </div>
  <div v-else-if="productList.length" class="container flex items-start gap-16">
    <Filters v-if="storeSettings.showFilters" :hide-categories="true" />

    <div class="w-full">
      <section v-if="currentCategory" class="mb-6 flex flex-col gap-4 overflow-hidden rounded-xl bg-gray-50 md:flex-row md:items-center">
        <NuxtImg v-if="currentCategory.image?.sourceUrl" :src="currentCategory.image.sourceUrl" :alt="currentCategory.image.altText || currentCategory.name || ''" class="h-40 w-full object-cover md:h-48 md:w-56" />
        <div class="p-4 md:p-6">
          <h1 class="text-xl font-semibold md:text-2xl">{{ currentCategory.name }}</h1>
          <p v-if="currentCategory.description" class="mt-2 max-w-2xl text-sm text-gray-600">{{ currentCategory.description }}</p>
        </div>
      </section>
      <div class="flex items-center justify-between w-full gap-4 mt-8 md:gap-8">
        <ProductResultCount />
        <OrderByDropdown v-if="storeSettings.showOrderByDropdown" class="hidden md:inline-flex" />
        <ShowFilterTrigger v-if="storeSettings.showFilters" class="md:hidden" />
      </div>
      <ProductGrid />
    </div>
  </div>
  <NoProductsFound v-else-if="hasError">We couldn't load products in this category. Please refresh and try again.</NoProductsFound>
  <NoProductsFound v-else>No products found in this category. Please try adjusting your filters or check back later.</NoProductsFound>
</template>
