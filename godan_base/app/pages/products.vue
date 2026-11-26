<script setup lang="ts">
import type { Product } from '#types/gql';

const { setProducts, updateProductList } = useProducts();
const route = useRoute();
const { storeSettings } = useAppConfig();

const { getProducts } = useStorefrontData();
const { data: allProducts, error, status } = await useAsyncData('products', () => getProducts());
const productList = computed<Product[]>(() => allProducts.value ?? []);
const isLoading = computed<boolean>(() => status.value === 'idle' || status.value === 'pending');
const hasError = computed<boolean>(() => Boolean(error.value));
const hasProducts = computed<boolean>(() => productList.value.length > 0);

watchEffect(() => {
  setProducts(productList.value);
});

onMounted(() => {
  if (Object.keys(route.query).length > 0) updateProductList();
});

watch(
  () => route.query,
  () => {
    if (!['products', 'product-page-pager'].includes(String(route.name))) return;
    updateProductList();
  },
);

useSeoMeta({
  title: 'Shop Electronics Online in North Eastern Kenya',
  description: 'Browse electronics for home, retailers and businesses. SeifTronics is headquartered in Wajir and focuses on regional supply across Garissa, Wajir and Mandera, subject to product and delivery availability.',
  ogTitle: 'Shop Electronics Online | SeifTronics',
  ogDescription: 'Browse current electronics listings for homes, shops and businesses across North Eastern Kenya.',
});
</script>

<template>
  <main>
    <div v-if="isLoading" class="container flex items-center justify-center min-h-96">
      <LoadingIcon size="32" stroke="3" />
    </div>
    <div v-else-if="hasProducts" class="container flex items-start gap-16">
      <Filters v-if="storeSettings.showFilters" />

      <div class="w-full">
        <div class="flex items-center justify-between w-full gap-4 mt-8 md:gap-8">
          <ProductResultCount />
          <OrderByDropdown v-if="storeSettings.showOrderByDropdown" class="hidden md:inline-flex" />
          <ShowFilterTrigger v-if="storeSettings.showFilters" class="md:hidden" />
        </div>
        <ProductGrid />
      </div>
    </div>
    <NoProductsFound v-else-if="hasError">We couldn't load products right now. Please refresh and try again.</NoProductsFound>
    <NoProductsFound v-else>No products found. Please try adjusting your filters or check back later.</NoProductsFound>
  </main>
</template>
