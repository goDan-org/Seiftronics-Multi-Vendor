<script setup lang="ts">
const route = useRoute();
const { user, signOut } = useVendorAuth();
const mobileNav = ref(false);
const nav = [
  { label: 'Overview', to: '/' },
  { label: 'Products & inventory', to: '/inventory' },
  { label: 'Orders', to: '/orders' },
  { label: 'Customers', to: '/customers' },
  { label: 'Storefront', to: '/storefront' },
  { label: 'Academy', to: '/academy' },
  { label: 'Help', to: '/help' },
];
</script>
<template>
  <div class="min-h-screen bg-slate-50 text-slate-900">
    <header class="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div class="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        <NuxtLink to="/" class="flex items-center gap-2.5 font-bold tracking-tight">
          <span class="grid h-9 w-9 place-items-center rounded-xl bg-blue-700 text-white">S</span>
          <span>SeifTronics<span class="text-amber-500">★</span><span class="ml-2 text-sm font-semibold text-slate-500">Vendor Hub</span></span>
        </NuxtLink>
        <button class="rounded-lg border px-3 py-2 text-sm md:hidden" @click="mobileNav=!mobileNav">Menu</button>
        <nav class="hidden items-center gap-5 md:flex">
          <NuxtLink to="/" class="text-sm font-medium text-slate-600 hover:text-blue-700">Dashboard</NuxtLink>
          <NuxtLink to="/inventory" class="text-sm font-medium text-slate-600 hover:text-blue-700">Inventory</NuxtLink>
          <NuxtLink to="/orders" class="text-sm font-medium text-slate-600 hover:text-blue-700">Orders</NuxtLink>
          <NuxtLink to="/academy" class="text-sm font-medium text-slate-600 hover:text-blue-700">Seller Academy</NuxtLink>
          <NuxtLink to="/help" class="text-sm font-medium text-slate-600 hover:text-blue-700">Help</NuxtLink>
          <NuxtLink v-if="!user" to="/login" class="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Sign in</NuxtLink>
          <button v-else @click="signOut" class="rounded-lg border px-4 py-2 text-sm font-semibold">Sign out</button>
        </nav>
      </div>
      <nav v-if="mobileNav" class="grid gap-1 border-t p-3 md:hidden">
        <NuxtLink v-for="item in nav" :key="item.to" :to="item.to" class="rounded-lg px-3 py-2 text-sm hover:bg-slate-100">{{item.label}}</NuxtLink>
        <button v-if="user" @click="signOut" class="text-left px-3 py-2 text-sm">Sign out</button>
      </nav>
    </header>
    <main class="mx-auto max-w-7xl px-4 py-7 sm:py-10">
      <NuxtPage />
    </main>
    <footer class="border-t bg-white">
      <div class="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-sm text-slate-500 sm:flex-row sm:justify-between">
        <span>© {{new Date().getFullYear()}} SeifTronics Vendor Hub</span>
        <a :href="useRuntimeConfig().public.storefrontUrl" class="font-medium text-blue-700">Visit marketplace ↗</a>
      </div>
    </footer>
  </div>
</template>