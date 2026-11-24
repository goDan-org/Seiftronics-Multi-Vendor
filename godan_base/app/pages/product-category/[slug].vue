<script setup lang="ts">
import type { Product } from '#types/gql';

const { setProducts, updateProductList } = useProducts();
const { storeSettings } = useAppConfig();
const route = useRoute();
const routeSlug = route.params.slug ?? route.params.categorySlug;
const slug = Array.isArray(routeSlug) ? routeSlug[0] : routeSlug;

const { getProducts } = useStorefrontData();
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

useHead({
  title: 'Products',
  meta: [{ name: 'description', content: 'Products' }],
});
</script>

<template>
  <div v-if="isLoading" class="container flex items-center justify-center min-h-96">
    <LoadingIcon size="32" stroke="3" />
  </div>
  <div v-else-if="productList.length" class="container flex items-start gap-16">
    <Filters v-if="storeSettings.showFilters" :hide-categories="true" />

    <div class="w-full">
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
