<script setup lang="ts">
const { siteName } = useAppConfig();
</script>

<template>
  <NuxtLink to="/" class="inline-flex items-center gap-2.5" :aria-label="`${siteName} home`">
    <span class="grid h-9 w-9 place-items-center rounded-xl bg-gray-950 text-white shadow-sm">
      <svg viewBox="0 0 32 32" class="h-6 w-6" fill="none" aria-hidden="true">
        <path d="M7 5h18v6H13v4h10v6H13v6H7V5Z" fill="currentColor"/>
        <path d="M21 16h4v11h-4z" fill="#3B82F6"/>
      </svg>
    </span>
    <span class="flex flex-col leading-tight">
      <span class="text-lg font-extrabold tracking-tight text-gray-950">{{ siteName }}</span>
      <span class="text-[10px] font-semibold tracking-[0.12em] text-gray-500">ELECTRONICS · REGIONAL SUPPLY</span>
    </span>
  </NuxtLink>
</template>
