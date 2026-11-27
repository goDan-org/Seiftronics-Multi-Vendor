<script setup lang="ts">
import { useVendorAuth } from '../composables/useVendorAuth';
const {user,account,loadSession}=useVendorAuth();const loading=ref(true);
onMounted(async()=>{await loadSession();if(!user.value)await navigateTo('/login');loading.value=false});
</script>
<template><div v-if="loading" class="p-10 text-center text-slate-500">Loading…</div><section v-else class="rounded-2xl border bg-white p-6"><NuxtLink to="/" class="text-sm text-blue-700">← Dashboard</NuxtLink><h1 class="mt-2 text-2xl font-bold">Storefront settings</h1><p class="mt-2 text-slate-500">Your reseller storefront is managed by the marketplace seller tools.</p><NuxtLink to="https://seiftronics.co.ke/reseller/store" class="mt-5 inline-flex rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Open storefront manager ↗</NuxtLink><p class="mt-4 text-sm">Account: {{account?.business_name||user?.email}} · {{account?.status||'not applied'}}</p></section></template>