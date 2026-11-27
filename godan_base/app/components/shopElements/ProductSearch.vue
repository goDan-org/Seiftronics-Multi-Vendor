<script setup lang="ts">
import type { Product, ProductCategory } from '#types/gql';

const { getSearchQuery, setSearchQuery, clearSearchQuery } = useSearching();
const { getProducts, getCategories } = useStorefrontData();
const searchQuery = ref(getSearchQuery() ?? '');
const isOpen = ref(false);
const isLoading = ref(false);
const products = ref<Product[]>([]);
const categories = ref<ProductCategory[]>([]);
const loaded = ref(false);
const popularSearches = ['TV', 'Laptop', 'Headphones', 'Power bank'];
const handleFocusOut = (event: FocusEvent) => { const current = event.currentTarget as HTMLElement | null; const next = event.relatedTarget as Node | null; if (!current || !next || !current.contains(next)) isOpen.value = false; };

const normalize = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, ' ');
const productMatches = computed(() => {
  const query = normalize(searchQuery.value);
  if (!query) return [];
  const terms = query.split(' ').filter(Boolean);
  return products.value
    .filter((product) => {
      const searchable = normalize([product.name, product.description, product.shortDescription, product.slug].filter(Boolean).join(' '));
      return terms.every((term) => searchable.includes(term));
    })
    .slice(0, 5);
});
const categoryMatches = computed(() => {
  const query = normalize(searchQuery.value);
  if (!query) return [];
  return categories.value.filter((category) => normalize(category.name ?? '').includes(query)).slice(0, 3);
});

async function loadSuggestions() {
  if (loaded.value || isLoading.value) return;
  isLoading.value = true;
  try {
    const [productData, categoryData] = await Promise.all([getProducts(), getCategories()]);
    products.value = productData;
    categories.value = categoryData;
    loaded.value = true;
  } catch (error) {
    console.warn('Search suggestions could not be loaded', error);
  } finally {
    isLoading.value = false;
  }
}

function submitSearch(query = searchQuery.value) {
  const clean = query.trim();
  isOpen.value = false;
  if (!clean) {
    clearSearchQuery();
    searchQuery.value = '';
    return;
  }
  searchQuery.value = clean;
  void setSearchQuery(clean);
}

function chooseCategory(category: ProductCategory) {
  submitSearch(category.name ?? '');
}

function reset() {
  searchQuery.value = '';
  clearSearchQuery();
  isOpen.value = true;
}

watch(() => getSearchQuery(), (value) => {
  if (value !== searchQuery.value) searchQuery.value = value ?? '';
});
watch(searchQuery, (value) => {
  if (value.trim().length >= 2) void loadSuggestions();
});
</script>

<template>
  <form
    class="relative flex-1"
    role="search"
    @submit.prevent="submitSearch()"
    @focusin="isOpen = true; loadSuggestions()"
    @focusout="handleFocusOut""
  >
    <div class="group flex h-11 w-full items-center overflow-hidden rounded-full border border-gray-200 bg-gray-50 transition focus-within:border-primary focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/10 hover:border-gray-300">
      <Icon name="ion:search-outline" size="20" class="ml-4 shrink-0 text-gray-400 transition group-focus-within:text-primary" />
      <input
        id="product-search-input"
        v-model="searchQuery"
        type="search"
        autocomplete="off"
        :placeholder="$t('shop.searchProducts')"
        :aria-label="$t('shop.searchProducts')"
        aria-autocomplete="list"
        aria-controls="product-search-suggestions"
        class="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-gray-800 outline-none placeholder:text-gray-400"
      />
      <button
        v-if="searchQuery"
        type="button"
        aria-label="Clear search"
        class="mr-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-gray-200 hover:text-gray-700"
        @click="reset"
      ><Icon name="ion:close-outline" size="18" /></button>
      <button type="submit" class="mr-1.5 hidden h-8 shrink-0 items-center gap-1 rounded-full bg-primary px-4 text-xs font-semibold text-white transition hover:opacity-90 sm:inline-flex">
        Search
      </button>
    </div>

    <Transition name="scale-y" mode="out-in">
      <div
        v-if="isOpen"
        id="product-search-suggestions"
        class="absolute left-0 right-0 top-full z-[70] mt-2 max-h-[min(70vh,520px)] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-3 shadow-xl shadow-gray-900/10"
      >
        <template v-if="searchQuery.trim().length < 2">
          <p class="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Popular searches</p>
          <div class="flex flex-wrap gap-2">
            <button v-for="term in popularSearches" :key="term" type="button" class="rounded-full border border-gray-200 bg-gray-50 px-3 py-1.5 text-sm text-gray-700 hover:border-primary/40 hover:bg-primary/5" @click="submitSearch(term)">{{ term }}</button>
          </div>
          <p class="mt-3 px-2 text-xs text-gray-400">Search products, brands, models and categories</p>
        </template>
        <template v-else>
          <div v-if="isLoading" class="flex items-center gap-2 px-2 py-4 text-sm text-gray-500"><Icon name="ion:load-outline" class="animate-spin" /> Finding matches…</div>
          <template v-else>
            <section v-if="productMatches.length">
              <p class="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Products</p>
              <button v-for="product in productMatches" :key="product.id" type="button" class="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-gray-50" @click="submitSearch(product.name)">
                <img v-if="product.image?.sourceUrl" :src="product.image.sourceUrl" :alt="product.name" class="h-12 w-12 rounded-lg border border-gray-100 bg-white object-contain" loading="lazy" />
                <div v-else class="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-400"><Icon name="ion:cube-outline" size="20" /></div>
                <span class="min-w-0 flex-1"><span class="block truncate text-sm font-medium text-gray-800">{{ product.name }}</span><span class="block text-xs text-gray-500">{{ product.price || 'View details' }}</span></span>
                <Icon name="ion:arrow-forward-outline" class="text-gray-400" />
              </button>
            </section>
            <section v-if="categoryMatches.length" class="mt-2 border-t border-gray-100 pt-2">
              <p class="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">Categories</p>
              <button v-for="category in categoryMatches" :key="category.id" type="button" class="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-gray-700 hover:bg-gray-50" @click="chooseCategory(category)">
                <Icon name="ion:folder-outline" class="text-gray-400" /><span class="flex-1">{{ category.name }}</span><Icon name="ion:arrow-forward-outline" class="text-gray-400" />
              </button>
            </section>
            <div v-if="!productMatches.length && !categoryMatches.length" class="px-2 py-3 text-sm text-gray-500">
              No suggestions yet. Press Enter to search the full catalogue for “{{ searchQuery }}”.
            </div>
          </template>
          <button type="submit" class="mt-2 flex w-full items-center gap-2 rounded-xl border-t border-gray-100 px-2 py-3 text-sm font-medium text-primary hover:bg-primary/5"><Icon name="ion:search-outline" />Search all products for “{{ searchQuery }}”</button>
        </template>
      </div>
    </Transition>
  </form>
</template>
