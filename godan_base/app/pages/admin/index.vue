<script setup lang="ts">
definePageMeta({ layout: false });
const supabase = useNuxtApp().$supabase;
const checking = ref(true);
const allowed = ref(false);
const errorMessage = ref('');

onMounted(async () => {
  if (!supabase) {
    errorMessage.value = 'Store backend is not configured.';
    checking.value = false;
    return;
  }
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    await navigateTo('/my-account');
    return;
  }
  const { data, error } = await supabase.rpc('is_admin');
  if (error) {
    errorMessage.value = 'Unable to verify admin access. Please contact the site administrator.';
  } else {
    allowed.value = data === true;
  }
  checking.value = false;
});
const sections = [
  { label: 'Products', hint: 'Catalog management', icon: '📦', href: '/admin/products' },
  { label: 'Orders', hint: 'Order processing', icon: '🧾', href: '/admin/orders' },
  { label: 'Inventory', hint: 'Stock control', icon: '🏷️', href: '/admin/inventory' },
  { label: 'Seller applications', hint: 'Review and approve seller requests', icon: '📝', href: '/admin/seller-applications' },
  { label: 'Sellers', hint: 'Marketplace vendors', icon: '🏪', href: '/admin/sellers' },
  { label: 'Customers', hint: 'Customer accounts', icon: '👥', href: '/admin/customers' },
  { label: 'Payments', hint: 'Payment monitoring', icon: '💳', href: '/admin/payments' },
  { label: 'Seller payouts', hint: 'Review payout requests and payment audit trail', icon: '💸', href: '/admin/payouts' },
  { label: 'Financial reconciliation', hint: 'Check seller ledger arithmetic and payout balances', icon: '🧮', href: '/admin/reconciliation' },
  { label: 'Payment ledger integrity', hint: 'Find paid orders missing earnings and ledger mismatches', icon: '🔍', href: '/admin/integrity' },
];
</script>

<template>
  <main class="min-h-screen bg-slate-950 text-slate-100">
    <div v-if="checking" class="grid min-h-screen place-items-center text-slate-300">Checking admin permissions…</div>
    <div v-else-if="!allowed" class="grid min-h-screen place-items-center p-6">
      <section class="max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
        <div class="mb-3 text-3xl">🔒</div>
        <h1 class="text-xl font-semibold">Admin access required</h1>
        <p class="mt-2 text-sm text-slate-400">{{ errorMessage || 'Your account is not assigned an administrator role.' }}</p>
        <NuxtLink to="/" class="mt-6 inline-flex rounded-lg bg-violet-600 px-4 py-2 font-medium text-white">Return to store</NuxtLink>
      </section>
    </div>
    <div v-else class="mx-auto max-w-7xl px-5 py-8">
      <header class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <p class="text-sm font-medium text-violet-400">goDan Marketplace</p>
          <h1 class="mt-1 text-2xl font-bold tracking-tight">Admin dashboard</h1>
          <p class="mt-1 text-sm text-slate-400">Operations overview and management</p>
        </div>
        <NuxtLink to="/" class="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-900">View storefront ↗</NuxtLink>
      </header>
      <section class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <NuxtLink v-for="section in sections" :key="section.label" :to="section.href" class="group rounded-2xl border border-slate-800 bg-slate-900 p-5 transition hover:border-violet-500/60 hover:bg-slate-900/80">
          <div class="flex items-center gap-3">
            <span class="grid size-11 place-items-center rounded-xl bg-slate-800 text-xl">{{ section.icon }}</span>
            <div>
              <h2 class="font-semibold group-hover:text-violet-300">{{ section.label }}</h2>
              <p class="mt-1 text-sm text-slate-400">{{ section.hint }}</p>
            </div>
          </div>
          <div class="mt-5 text-xs font-medium text-violet-400">Open section →</div>
        </NuxtLink>
      </section>
      <section class="mt-8 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <h2 class="font-semibold">Dashboard data</h2>
        <p class="mt-2 text-sm leading-6 text-slate-400">Live metrics will appear after the admin data queries and permissions are connected. No sample revenue or order totals are shown as real figures.</p>
      </section>
    </div>
  </main>
</template>
