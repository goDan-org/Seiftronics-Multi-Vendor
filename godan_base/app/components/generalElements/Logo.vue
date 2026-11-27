<script setup lang="ts">
const { siteName } = useAppConfig();
</script>

<template>
  <NuxtLink to="/" class="inline-flex items-center" :aria-label="`${siteName} home`">
    <img
      src="/seiftronics-wordmark.svg"
      alt="SeifTronics"
      class="block h-10 w-auto max-w-full"
    />
  </NuxtLink>
</template>
