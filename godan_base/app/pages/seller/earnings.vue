<script setup lang="ts">
definePageMeta({ layout: 'default' });
useSeoMeta({ title: 'Seller Earnings | goDan' });
type LedgerEntry = {
  id: string;
  order_id: string;
  order_item_id: string;
  currency: string;
  gross_amount: number;
  commission_rate: number;
  commission_amount: number;
  seller_net_amount: number;
  status: 'pending' | 'available' | 'paid';
  created_at: string;
  available_at: string | null;
  paid_at: string | null;
};
const supabase = useNuxtApp().$supabase as any;
const loading = ref(true);
const errorMessage = ref('');
const allowed = ref(false);
const entries = ref<LedgerEntry[]>([]);
const currency = (amount: number, code = 'KES') => new Intl.NumberFormat('en-KE', { style: 'currency', currency: code }).format(Number(amount || 0));
const total = (key: 'gross_amount' | 'commission_amount' | 'seller_net_amount', status?: LedgerEntry['status']) =>
  entries.value.filter(row => !status || row.status === status).reduce((sum, row) => sum + Number(row[key] || 0), 0);
const available = computed(() => total('seller_net_amount', 'available'));
const pending = computed(() => total('seller_net_amount', 'pending'));
const paid = computed(() => total('seller_net_amount', 'paid'));
const gross = computed(() => total('gross_amount'));
const commission = computed(() => total('commission_amount'));
const currencyCode = computed(() => entries.value[0]?.currency || 'KES');
const statusClass = (status: LedgerEntry['status']) => ({
  pending: 'bg-amber-100 text-amber-800',
  available: 'bg-emerald-100 text-emerald-800',
  paid: 'bg-slate-100 text-slate-700',
}[status] || 'bg-gray-100 text-gray-700');
async function load() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) { await navigateTo('/my-account'); return; }
    const { data: profile, error: profileError } = await supabase.from('profiles').select('is_seller').eq('id', auth.user.id).single();
    if (profileError) throw profileError;
    allowed.value = profile?.is_seller === true;
    if (!allowed.value) return;
    const { data, error } = await supabase.from('marketplace_earnings_ledger')
      .select('id,order_id,order_item_id,currency,gross_amount,commission_rate,commission_amount,seller_net_amount,status,created_at,available_at,paid_at')
      .eq('seller_id', auth.user.id).order('created_at', { ascending: false });
    if (error) throw error;
    entries.value = data || [];
  } catch (e: any) {
    errorMessage.value = e?.message || 'Earnings could not load. Please retry.';
  } finally {
    loading.value = false;
  }
}
onMounted(load);
</script>
<template>
<main class="mx-auto max-w-6xl px-4 py-8">
  <header class="mb-8 flex flex-wrap items-center justify-between gap-4">
    <div><p class="text-sm font-semibold uppercase tracking-wide text-primary">Seller portal</p><h1 class="mt-1 text-3xl font-bold">Earnings</h1><p class="mt-2 text-gray-600">Your sales, commission deductions, and seller balance from the marketplace ledger.</p></div>
    <div class="flex gap-2"><NuxtLink to="/seller/orders" class="rounded-lg border px-4 py-2 font-medium hover:bg-gray-50">Orders</NuxtLink><NuxtLink to="/seller/payouts" class="rounded-lg border px-4 py-2 font-medium hover:bg-gray-50">Payouts</NuxtLink><button @click="load" class="rounded-lg border px-4 py-2 font-medium hover:bg-gray-50" :disabled="loading">Refresh</button></div>
  </header>
  <div v-if="loading" class="rounded-xl border p-8 text-gray-500">Loading earnings…</div>
  <div v-else-if="!allowed" class="rounded-xl border bg-gray-50 p-6"><h2 class="text-lg font-semibold">Seller access required</h2><p class="mt-2 text-sm text-gray-600">Earnings are available to approved sellers only.</p><NuxtLink to="/sell" class="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-white">Apply to sell</NuxtLink></div>
  <div v-else>
    <div v-if="errorMessage" class="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">{{errorMessage}} <button class="ml-2 underline" @click="load">Retry</button></div>
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <section class="rounded-2xl border p-5"><p class="text-sm text-gray-500">Gross sales recorded</p><p class="mt-2 text-2xl font-bold">{{currency(gross,currencyCode)}}</p></section>
      <section class="rounded-2xl border p-5"><p class="text-sm text-gray-500">Commission deducted</p><p class="mt-2 text-2xl font-bold">{{currency(commission,currencyCode)}}</p></section>
      <section class="rounded-2xl border p-5"><p class="text-sm text-gray-500">Pending seller earnings</p><p class="mt-2 text-2xl font-bold">{{currency(pending,currencyCode)}}</p><p class="mt-1 text-xs text-gray-500">Awaiting delivery confirmation</p></section>
      <section class="rounded-2xl border p-5"><p class="text-sm text-gray-500">Available for payout</p><p class="mt-2 text-2xl font-bold text-emerald-700">{{currency(available,currencyCode)}}</p></section>
    </div>
    <section class="mt-4 rounded-2xl border p-5"><p class="text-sm text-gray-500">Paid to seller</p><p class="mt-1 text-2xl font-bold">{{currency(paid,currencyCode)}}</p><p class="mt-1 text-sm text-gray-500">Payout transfers are not yet enabled. This balance will populate as the payout workflow is implemented.</p></section>
    <section class="mt-8 overflow-hidden rounded-2xl border">
      <div class="border-b p-5"><h2 class="text-xl font-semibold">Earnings ledger</h2><p class="mt-1 text-sm text-gray-500">Per-order-item breakdown. Earnings are recorded when payment is confirmed.</p></div>
      <div v-if="!entries.length&&!errorMessage" class="p-10 text-center"><h3 class="font-semibold">No earnings yet</h3><p class="mt-2 text-sm text-gray-500">Your ledger entries will appear after a customer pays for an order containing your products.</p></div>
      <div v-else class="overflow-x-auto"><table class="w-full min-w-[780px] text-left text-sm"><thead class="bg-gray-50 text-gray-500"><tr><th class="p-3 font-medium">Order</th><th class="p-3 font-medium">Date</th><th class="p-3 font-medium">Gross</th><th class="p-3 font-medium">Commission</th><th class="p-3 font-medium">Your net</th><th class="p-3 font-medium">Status</th></tr></thead><tbody class="divide-y"><tr v-for="row in entries" :key="row.id"><td class="p-3 font-mono text-xs">{{row.order_id.slice(0,8)}}…</td><td class="p-3">{{new Date(row.created_at).toLocaleDateString('en-KE')}}</td><td class="p-3">{{currency(row.gross_amount,row.currency)}}</td><td class="p-3">{{currency(row.commission_amount,row.currency)}} <span class="text-gray-500">({{(Number(row.commission_rate)*100).toFixed(1)}}%)</span></td><td class="p-3 font-medium">{{currency(row.seller_net_amount,row.currency)}}</td><td class="p-3"><span class="rounded-full px-2.5 py-1 text-xs font-medium capitalize" :class="statusClass(row.status)">{{row.status}}</span></td></tr></tbody></table></div>
    </section>
  </div>
</main>
</template>
