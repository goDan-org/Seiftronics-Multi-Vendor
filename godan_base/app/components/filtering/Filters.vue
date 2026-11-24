<script setup lang="ts">
defineOptions({ inheritAttrs: false });

const { isFiltersActive } = useFiltering();
const { removeBodyClass } = useHelpers();
const { storeSettings } = useAppConfig();
const { getCategories } = useStorefrontData();

// hide-categories prop is used to hide the category filter on the product category page
const { hideCategories } = defineProps({ hideCategories: { type: Boolean, default: false } });

const { data: categories } = await useAsyncData('filter-categories', getCategories);
const productCategoryTerms = categories.value ?? [];
</script>

<template>
  <aside id="filters" v-bind="$attrs">
    <OrderByDropdown class="block w-full md:hidden" />
    <div class="relative z-30 grid mb-12 divide-y divide-gray-200 filters-container">
      <PriceFilter />
      <CategoryFilter v-if="!hideCategories" :terms="productCategoryTerms" />
      <OnSaleFilter />
      <LazyStarRatingFilter v-if="storeSettings.showReviews" />
      <LazyResetFiltersButton v-if="isFiltersActive" />
    </div>
  </aside>
  <div class="fixed inset-0 z-50 hidden bg-black opacity-25 filter-overlay" @click="removeBodyClass('show-filters')"></div>
</template>

<style>
@reference "#tailwind";

.show-filters .filter-overlay {
  @apply block;
}
.show-filters {
  overflow: hidden;
}

#filters {
  width: 280px;

  & .slider-connect {
    background-color: var(--color-primary);
  }

  &::-webkit-scrollbar {
    display: none;
  }
}

.price-input {
  @apply border rounded-xl outline-hidden leading-tight w-full p-2 transition-all;

  &.active {
    @apply border-gray-400 pl-6;
  }
}

@media (max-width: 768px) {
  #filters {
    @apply bg-white  h-full p-8 transform pl-2 transition-all ease-in-out bottom-0 left-4 translate-x-[-110vw] duration-300 overflow-auto fixed;

    box-shadow:
      -100px 0 0 white,
      -200px 0 0 white,
      -300px 0 0 white;
    z-index: 60;
  }

  .dark #filters {
    box-shadow:
      -100px 0 0 rgb(31 41 55),
      -200px 0 0 rgb(31 41 55),
      -300px 0 0 rgb(31 41 55);
  }

  .show-filters #filters {
    translate: none;
  }
}

.filters-container > div {
  @apply pb-8;
}
</style>
