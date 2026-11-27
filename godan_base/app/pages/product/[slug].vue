<script lang="ts" setup>
import { ProductTypesEnum, StockStatusEnum, type AddToCartInput, type ProductAttributeInput, type ExternalProduct, type ProductDetail, type Variation, type VariationAttribute } from '#types/gql';

const route = useRoute();
const { storeSettings } = useAppConfig();
const { addToCart, isUpdatingCart, isAddingToCart, isOptimisticCartMode } = useCart();
const { getErrorMessage } = useHelpers();
const { t } = useI18n();
const { getProduct } = useStorefrontData();
const slug = route.params.slug as string;

const { data, error } = await useAsyncData(`product-${slug}`, () => getProduct(slug));
const product = ref<ProductDetail | null>(data.value ?? null);
const quantity = ref<number>(1);
const activeVariation = ref<Variation | null>(null);
const variation = ref<VariationAttribute[]>([]);
const attrValues = ref<ProductAttributeInput[]>([]);

const productLoadError = error.value ? getErrorMessage(error.value) || `We couldn't load "${slug}" right now. Please refresh and try again.` : t('shop.productNotFound');

const normalizeMatchToken = (value?: string | null): string =>
  (value ?? '')
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[\s-_]+/g, '');

const stripPaPrefix = (value?: string | null): string => (value ?? '').toString().replace(/^pa[_-]/i, '');

const normalizeMatchKey = (value?: string | null): string => normalizeMatchToken(stripPaPrefix(value));
const normalizeMatchValue = (value?: string | null): string => normalizeMatchToken(value);
type VariationSelection = Pick<VariationAttribute, 'name' | 'value'>;

const toSelectionName = (name?: string | null): string => {
  if (!name) return '';
  return name.charAt(0).toLowerCase() + name.slice(1);
};

const normalizedVariations = computed(() => {
  const nodes = product.value?.variations?.nodes ?? [];
  return nodes.map((node: Variation) => {
    const attrs: Record<string, string> = {};
    node.attributes?.nodes?.forEach((attr) => {
      const key = normalizeMatchKey(attr.name);
      if (!key) return;
      attrs[key] = normalizeMatchValue(attr.value);
    });

    const specificity = Object.values(attrs).filter(Boolean).length;
    return { variation: node, attrs, specificity };
  });
});

const findMatchingVariation = (selected: VariationSelection[]): Variation | null => {
  if (!selected?.length) return null;

  const selectedMap: Record<string, string> = {};
  selected.forEach((attr) => {
    const key = normalizeMatchKey(attr.name);
    if (!key) return;
    const value = normalizeMatchValue(attr.value);
    if (!value) return;
    selectedMap[key] = value;
  });

  if (Object.keys(selectedMap).length === 0) return null;

  let bestMatch: { variation: Variation; score: number } | null = null;

  for (const candidate of normalizedVariations.value) {
    let matches = true;
    let matchedSpecific = 0;

    for (const [key, value] of Object.entries(selectedMap)) {
      const candidateValue = candidate.attrs[key];
      if (!candidateValue) continue;
      if (candidateValue !== value) {
        matches = false;
        break;
      }
      matchedSpecific += 1;
    }

    if (!matches) continue;

    const score = matchedSpecific * 100 + candidate.specificity;
    if (!bestMatch || score > bestMatch.score) {
      bestMatch = { variation: candidate.variation, score };
    }
  }

  return bestMatch?.variation ?? null;
};

// Pre-select variation based on URL query params BEFORE component mounts
const queryParams = route.query;

const findVariationById = (value?: string | number | null): Variation | null => {
  if (!value || !product.value?.variations?.nodes?.length) return null;
  const parsed = typeof value === 'string' ? Number.parseInt(value, 10) : value;
  if (!parsed || Number.isNaN(parsed)) return null;
  return product.value?.variations?.nodes?.find((node: Variation) => node.databaseId === parsed) ?? null;
};

const buildQuerySelections = (): VariationSelection[] => {
  if (!product.value?.attributes?.nodes?.length) return [];

  const selections: VariationSelection[] = [];
  for (const attr of product.value.attributes.nodes) {
    const key = toSelectionName(attr?.name);
    if (!key) continue;

    const rawQueryValue = queryParams[key];
    if (!rawQueryValue) continue;

    const value = Array.isArray(rawQueryValue) ? rawQueryValue[0] : rawQueryValue;
    const normalizedValue = normalizeMatchValue(value);
    if (!normalizedValue) continue;

    const isValidValue =
      attr.scope === 'LOCAL'
        ? (attr.options ?? []).some((option: string | null) => normalizeMatchValue(option ?? '') === normalizedValue)
        : 'terms' in attr && (attr.terms?.nodes ?? []).some((term) => normalizeMatchValue(term?.slug ?? '') === normalizedValue);

    if (!isValidValue) continue;

    selections.push({
      name: key,
      value: String(value),
    });
  }

  return selections;
};

const queryVariationId = queryParams.variationId ?? queryParams.variation;
const variationFromQuery = findVariationById(Array.isArray(queryVariationId) ? queryVariationId[0] : queryVariationId);

if (variationFromQuery?.attributes?.nodes?.length) {
  variation.value = variationFromQuery.attributes.nodes.map((attr: VariationAttribute) => ({
    name: attr.name || '',
    value: attr.value || '',
    attributeId: attr.attributeId ?? null,
    label: attr.label ?? attr.name ?? '',
  }));
  activeVariation.value = variationFromQuery;
} else {
  const initialSelections = buildQuerySelections();
  if (initialSelections.length > 0) {
    const matched = findMatchingVariation(initialSelections);
    if (matched?.attributes?.nodes?.length) {
      variation.value = matched.attributes.nodes.map((attr: VariationAttribute) => ({
        name: attr.name || '',
        value: attr.value || '',
        attributeId: attr.attributeId ?? null,
        label: attr.label ?? attr.name ?? '',
      }));
      activeVariation.value = matched;
    } else {
      variation.value = initialSelections.map((selection) => ({
        name: selection.name || '',
        value: selection.value || '',
        attributeId: null,
        label: selection.name || '',
      }));
    }
  }
}

const defaultAttributes = computed<{ nodes: VariationAttribute[] } | null>(() => {
  if (variation.value.length > 0) {
    return { nodes: variation.value };
  }
  return product.value?.defaultAttributes ? { nodes: product.value.defaultAttributes.nodes ?? [] } : null;
});

const isSimpleProduct = computed<boolean>(() => product.value?.type === ProductTypesEnum.Simple);
const isVariableProduct = computed<boolean>(() => product.value?.type === ProductTypesEnum.Variable);
const isExternalProduct = computed<boolean>(() => product.value?.type === ProductTypesEnum.External);
const externalProduct = computed<ExternalProduct | null>(() => (isExternalProduct.value ? (product.value as ExternalProduct) : null));
const shouldSkipStockRefresh = computed<boolean>(() => isExternalProduct.value);

const displayProduct = computed<ProductDetail | Variation>(() => activeVariation.value || product.value!);
const priceTarget = computed<ProductDetail | Variation>(() => activeVariation.value || product.value!);
const productImage = computed(() => product.value?.image || null);
const productSeoTitle = computed(() => product.value?.name ? `${product.value.name} | Buy in Kenya` : 'Electronics | SeifTronics');
const productSeoBaseUrl = (() => {
  const configured = String(useRuntimeConfig().public.SITE_URL || 'https://seiftronics.co.ke');
  return configured.endsWith('/') ? configured.slice(0, -1) : configured;
})();
const productSeoDescription = computed(() => {
  const raw = String(product.value?.description || 'Shop electronics at SeifTronics for home and business buyers in North Eastern Kenya.').replace(/<[^>]*>/g, ' ').trim();
  return raw.slice(0, 155);
});
const productSeoImage = computed(() => product.value?.image?.sourceUrl || undefined);
useSeoMeta({
  title: productSeoTitle,
  description: productSeoDescription,
  ogTitle: productSeoTitle,
  ogDescription: productSeoDescription,
  ogImage: productSeoImage,
  twitterCard: 'summary_large_image',
});
useHead({
  script: [{
    type: 'application/ld+json',
    innerHTML: computed(() => {
      if (!product.value) return '';
      const price = Number(product.value.rawPrice);
      const inStock = product.value.stockStatus === StockStatusEnum.InStock || product.value.stockStatus === StockStatusEnum.OnBackorder;
      const schema: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.value.name,
        description: productSeoDescription.value,
        brand: { '@type': 'Brand', name: 'SeifTronics' },
        image: productSeoImage.value ? [productSeoImage.value] : undefined,
        offers: Number.isFinite(price) && price > 0 ? {
          '@type': 'Offer',
          price: price.toFixed(2),
          priceCurrency: 'KES',
          availability: `https://schema.org/${inStock ? 'InStock' : 'OutOfStock'}`,
          url: `${productSeoBaseUrl}${route.path}`,
        } : undefined,
      };
      return JSON.stringify(schema);
    }),
  }],
});
const productGallery = computed(() => ({ nodes: product.value?.galleryImages?.nodes ?? [] }));
const averageRating = computed(() => product.value?.averageRating ?? 0);
const reviewCount = computed(() => product.value?.reviewCount ?? 0);

const selectProductInput = computed<AddToCartInput>(() => {
  const input: AddToCartInput = {
    productId: displayProduct.value.databaseId,
    quantity: quantity.value,
  };

  if (activeVariation.value?.databaseId !== undefined) input.variationId = activeVariation.value.databaseId;
  else if (attrValues.value.length) input.variation = attrValues.value;

  return input;
});

const handleAddToCart = (): void => {
  if (!product.value) return;
  void addToCart(selectProductInput.value, { product: product.value, variation: activeVariation.value });
};

const updateSelectedVariations = (variations: VariationAttribute[]): void => {
  if (!product.value?.variations) return;

  attrValues.value = variations.map((el) => ({ attributeName: el.name || '', attributeValue: el.value || '' }));
  activeVariation.value = findMatchingVariation(variations);
  variation.value = variations;

  // Update URL with current selections for persistence and sharing (client-side only)
  if (import.meta.client) {
    const query: Record<string, string> = {};
    variations.forEach((v) => {
      if (v.name && v.value) {
        query[v.name] = v.value;
      }
    });
    if (activeVariation.value?.databaseId) {
      query.variationId = String(activeVariation.value.databaseId);
    }

    // Build new URL with query params
    const url = new URL(window.location.href);
    url.search = new URLSearchParams(query).toString();

    // Use replaceState to update URL without triggering navigation/scroll
    window.history.replaceState({ ...window.history.state }, '', url.toString());
  }
};

const mergeLiveStockStatus = (payload: ProductDetail): void => {
  if (product.value) {
    product.value = {
      ...product.value,
      stockStatus: payload.stockStatus ?? product.value.stockStatus,
      variations: product.value.variations
        ? {
            ...product.value.variations,
            nodes:
              product.value.variations.nodes?.map((node, index) => ({
                ...node,
                stockStatus: payload.variations?.nodes?.[index]?.stockStatus || node.stockStatus,
              })) ?? [],
          }
        : undefined,
    };
  }
};

const refreshStockStatus = async (): Promise<void> => {
  const updatedProduct = await getProduct(slug);
  if (updatedProduct) mergeLiveStockStatus(updatedProduct);
};

onMounted(() => {
  if (!shouldSkipStockRefresh.value) void refreshStockStatus();
});

const officialStoreProfile = ref<any>(null);
onMounted(async () => {
  try {
    const supabase = useNuxtApp().$supabase as any;
    if (!supabase) return;
    const { data } = await supabase.from('seiftronics_store_profile').select('store_name,logo_url,location,description').eq('id', true).maybeSingle();
    officialStoreProfile.value = data;
  } catch { /* Store profile is optional until its migration is deployed. */ }
});

const stockStatus = computed(() => {
  if (isVariableProduct.value) {
    return activeVariation.value?.stockStatus ?? product.value?.stockStatus ?? StockStatusEnum.OutOfStock;
  }
  return product.value?.stockStatus ?? StockStatusEnum.OutOfStock;
});

const disabledAddToCart = computed(() => {
  const canPurchaseWithCurrentStock = stockStatus.value === StockStatusEnum.InStock || stockStatus.value === StockStatusEnum.OnBackorder;
  const isInvalidType = !displayProduct.value;
  const isCartUpdating = isOptimisticCartMode.value ? false : isUpdatingCart.value || isAddingToCart.value;
  const hasValidVariation = !isVariableProduct.value || !!activeVariation.value;
  return !canPurchaseWithCurrentStock || isCartUpdating || !hasValidVariation || isInvalidType;
});

const addToCartLoading = computed(() => (isOptimisticCartMode.value ? false : isUpdatingCart.value));
</script>

<template>
  <main class="container relative py-6 xl:max-w-7xl">
    <div v-if="product">
      <SEOHead :info="product" />
      <Breadcrumb v-if="storeSettings.showBreadcrumbOnSingleProduct" :product class="mb-6" />

      <div class="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(26rem,34rem)] lg:gap-24">
        <ProductImageGallery
          v-if="productImage"
          class="relative w-full min-w-0"
          :main-image="productImage"
          :gallery="productGallery"
          :node="displayProduct"
          :active-variation="activeVariation" />
        <NuxtImg
          v-else
          class="relative aspect-square w-full min-w-0 rounded-xl object-contain skeleton"
          src="/images/placeholder.jpg"
          :alt="product?.name || 'Product'" />

        <div class="w-full min-w-0 md:py-2">
          <!-- Hook: Before product title -->
          <HookOutlet name="product.summary.beforeTitle" :ctx="{ product: displayProduct }" as="div" />

          <div class="flex justify-between mb-4">
            <div class="flex-1">
              <h1 class="flex flex-wrap items-center gap-2 mb-2 text-2xl font-sesmibold">
                {{ displayProduct.name }}
              </h1>
              <StarRating v-if="storeSettings.showReviews" :rating="averageRating" :count="reviewCount" />
            </div>
            <ProductPrice class="text-xl" :sale-price="priceTarget?.salePrice" :regular-price="priceTarget?.regularPrice" />
          </div>

          <!-- Hook: After product price -->
          <HookOutlet name="product.summary.afterPrice" :ctx="{ product: displayProduct }" as="div" />

          <div class="grid gap-2 my-8 text-sm empty:hidden">
            <div v-if="!isExternalProduct" class="flex items-center gap-2">
              <span class="text-gray-400">{{ $t('shop.availability') }}: </span>
              <StockStatus :stock-status="stockStatus" />
            </div>
            <div v-if="storeSettings.showSKU && product?.sku" class="flex items-center gap-2">
              <span class="text-gray-400">{{ $t('shop.sku') }}: </span>
              <span class="">{{ product?.sku || 'N/A' }}</span>
            </div>
          </div>

          <div class="mb-8 font-light prose" v-html="product.shortDescription || product.description"></div>

          <NuxtLink to="/store/seiftronics" class="my-5 flex items-center gap-3 rounded-xl border border-gray-200 p-4 transition hover:border-primary hover:shadow-sm">
            <NuxtImg v-if="officialStoreProfile?.logo_url" :src="officialStoreProfile.logo_url" alt="SeifTronics official store logo" class="h-12 w-12 rounded-lg object-contain" />
            <div v-else class="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 font-bold text-primary">ST</div>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2 font-semibold">{{ officialStoreProfile?.store_name || 'SeifTronics' }} <span class="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">Official store ✓</span></div>
              <div class="text-xs text-gray-500">{{ officialStoreProfile?.location || 'Wajir, Kenya' }}</div>
              <div class="text-sm text-primary">Visit official store →</div>
            </div>
          </NuxtLink>

          <hr class="border-gray-300" />

          <form @submit.prevent="handleAddToCart">
            <AttributeSelections
              v-if="isVariableProduct && product?.attributes?.nodes?.length && product?.variations"
              class="mt-4 mb-8"
              :attributes="product.attributes.nodes"
              :default-attributes="defaultAttributes"
              :variations="product.variations.nodes"
              @attrs-changed="updateSelectedVariations" />
            <div
              v-if="isVariableProduct || isSimpleProduct"
              class="fixed bottom-0 left-0 z-10 flex items-center w-full gap-4 p-4 mt-12 shadow-lg bg-white/90 md:static md:bg-transparent md:p-0 md:shadow-none">
              <input
                v-model="quantity"
                type="number"
                min="1"
                aria-label="Quantity"
                class="flex items-center justify-center w-20 gap-4 p-2 text-left bg-white border border-gray-300 rounded-lg focus:outline-hidden" />
              <Button class="flex-1 w-full" :disabled="disabledAddToCart" :loading="addToCartLoading" type="submit">
                {{ $t('shop.addToCart') }}
              </Button>
            </div>
            <a
              v-if="externalProduct?.externalUrl"
              :href="externalProduct.externalUrl"
              target="_blank"
              class="rounded-lg flex font-bold bg-gray-800 text-white text-center min-w-37.5 p-2.5 gap-4 items-center justify-center focus:outline-hidden hover:bg-gray-700">
              {{ externalProduct?.buttonText || 'View product' }}
            </a>
          </form>

          <div v-if="storeSettings.showProductCategoriesOnSingleProduct && product.productCategories">
            <div class="grid gap-2 my-8 text-sm">
              <div class="flex items-center gap-2">
                <span class="text-gray-400">{{ $t('shop.category', 2) }}:</span>
                <div class="product-categories">
                  <NuxtLink
                    v-for="category in product.productCategories.nodes"
                    :key="category.databaseId"
                    :to="`/product-category/${decodeURIComponent(category?.slug || '')}`"
                    class="hover:text-primary"
                    :title="category.name || ''"
                    >{{ category.name }}<span class="comma">, </span>
                  </NuxtLink>
                </div>
              </div>
            </div>
            <hr class="border-gray-300" />
          </div>

          <div class="flex flex-wrap gap-4">
            <WishlistButton :product />
            <ShareButton :product />
          </div>
        </div>
      </div>
      <div v-if="product.description || product.reviews" class="my-32">
        <ProductTabs :product />

        <!-- Hook: After product tabs -->
        <HookOutlet name="product.tabs.after" :ctx="{ product }" as="div" />
      </div>
      <div v-if="product.related && storeSettings.showRelatedProducts" class="my-32">
        <div class="mb-4 text-xl font-semibold">{{ $t('shop.youMayLike') }}</div>
        <LazyProductRow :products="product.related.nodes" class="grid-cols-2 md:grid-cols-4 lg:grid-cols-5" />
      </div>
    </div>
    <div v-else class="my-24 text-center text-gray-500">
      {{ productLoadError }}
    </div>
  </main>
</template>

<style scoped>
.product-categories > a:last-child .comma {
  display: none;
}

input[type='number']::-webkit-inner-spin-button,
input[type='number']::-webkit-outer-spin-button {
  opacity: 1;
}

/* Dark mode uses color-scheme to style native controls */
.dark input[type='number'] {
  color-scheme: dark;
}
</style>
