<script setup lang="ts">
const { FALLBACK_IMG } = useHelpers();
defineProps({
  node: { type: Object, required: true },
  imageLoading: { type: String as PropType<'lazy' | 'eager'>, default: 'lazy' },
});
const imgWidth = 220;
const imgHeight = Math.round(imgWidth * 1.125);
</script>

<template>
  <NuxtLink
    v-if="node"
    :to="`/product-category/${decodeURIComponent(node.slug)}`"
    class="group relative flex aspect-[4/5] items-end overflow-hidden rounded-xl border border-white snap-mandatory snap-x"
  >
    <NuxtPicture
      :width="imgWidth"
      :height="imgHeight"
      :src="node.image?.sourceUrl || FALLBACK_IMG"
      :alt="node.image?.altText || node.name"
      :title="node.image?.title || node.name"
      :loading="imageLoading"
      :sizes="`sm:${imgWidth / 2}px md:${imgWidth}px`"
      :img-attrs="{ class: 'absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105' }"
    />
    <div class="absolute inset-0 bg-linear-to-t from-black/90 via-black/25 to-transparent"></div>
    <div class="relative z-10 w-full px-3 pb-3 pt-10 text-white md:px-4 md:pb-4">
      <span class="block text-sm font-semibold capitalize md:text-base" v-html="node.name"></span>
      <p v-if="node.description" class="mt-1 line-clamp-2 text-left text-[10px] leading-snug text-white/85 md:text-xs">{{ node.description }}</p>
    </div>
  </NuxtLink>
</template>
