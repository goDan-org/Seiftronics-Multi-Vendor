<script setup lang="ts">
const { isShowingSearch } = useSearching();
</script>

<template>
  <header class="sticky top-0 z-40 bg-white shadow-md shadow-gray-200 border-b border-transparent outline-gray-950/10 outline">
    <div class="container flex items-center justify-between py-4">
      <!-- Hook: Before header navigation -->
      <HookOutlet name="layout.header.beforeNav" as="div" />

      <div class="flex items-center">
        <MenuTrigger class="lg:hidden" />
        <Logo class="w-40" />
      </div>
      <MainMenu class="items-center hidden gap-6 text-sm text-gray-500 lg:flex lg:px-4" />
      <div class="flex min-w-0 flex-1 items-center justify-end gap-3 ml-auto md:gap-5">
        <ProductSearch class="hidden sm:flex w-full max-w-xl min-w-[180px] flex-1" />
        <SearchTrigger />
        <div class="flex gap-4 items-center">
          <NuxtLink to="/blog" class="whitespace-nowrap text-sm font-semibold text-gray-600 transition hover:text-primary">Blog & Guides</NuxtLink>
          <NuxtLink to="/reseller" class="hidden whitespace-nowrap text-sm font-medium text-gray-600 transition hover:text-primary sm:inline">Reseller</NuxtLink>
          <SignInLink />
          <CartTrigger />
        </div>
      </div>
    </div>
    <Transition name="scale-y" mode="out-in">
      <div v-if="isShowingSearch" class="container mb-3 -mt-1 sm:hidden">
        <ProductSearch class="flex w-full" />
      </div>
    </Transition>
  </header>
</template>
