<script setup lang="ts">
definePageMeta({ layout: 'default' });
useSeoMeta({ title: 'Payment Ledger Integrity | goDan' });

type Issue = {
  issue_type: string;
  order_id: string;
  order_item_id: string;
  seller_id: string;
  currency: string;
  expected_gross: number | null;
  recorded_gross: number | null;
  details: string;
};

const supabase = useNuxtApp().$supabase as any;
const loading = ref(true);
const authorized = ref(false);
const error = ref('');
const issues = ref<Issue[]>([]);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      await navigateTo('/my-account');
      return;
    }
    const { data: permissions, error: permissionsError } = await supabase.rpc('get_my_admin_permissions');
    if (permissionsError) throw permissionsError;
    authorized.value = (permissions ?? []).includes('finance.read') || (permissions ?? []).includes('finance.write');
    if (!authorized.value) return;
    const { data, error: reportError } = await supabase.rpc('admin_financial_integrity_issues');
    if (reportError) throw reportError;
    issues.value = data ?? [];
  } catch (e: any) {
    error.value = e?.message || 'Unable to load integrity report.';
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const money = (amount: number | null, currency: string) => amount == null
  ? '—'
  : new Intl.NumberFormat('en-KE', { style: 'currency', currency }).format(Number(amount));
</script>

<template>
  <main class="mx-auto max-w-7xl px-4 py-8">
    <header class="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div>
        <p class="text-sm font-semibold uppercase tracking-wide text-primary">Finance controls</p>
        <h1 class="mt-1 text-3xl font-bold">Payment ledger integrity</h1>
        <p class="mt-2 text-gray-600">Checks paid orders against seller earnings entries and flags ledger inconsistencies.</p>
      </div>
      <button @click="load" :disabled="loading" class="rounded-lg border px-4 py-2">Refresh report</button>
    </header>

    <div v-if="loading" class="rounded-xl border p-8 text-gray-500">Checking financial records…</div>
    <div v-else-if="!authorized" class="rounded-xl border bg-gray-50 p-6">
      <h2 class="font-semibold">Finance access required</h2>
      <p class="mt-2 text-sm text-gray-600">Requires finance.read or finance.write.</p>
    </div>
    <div v-else>
      <p v-if="error" class="mb-4 rounded bg-red-50 p-3 text-red-700">{{ error }}</p>
      <div class="mb-4 flex flex-wrap items-center gap-3 rounded-xl border p-4">
        <div class="text-2xl font-bold">{{ issues.length }}</div>
        <div>
          <div class="font-semibold">Potential issues found</div>
          <div class="text-sm text-gray-500">This report is read-only. Confirm records before any manual correction.</div>
        </div>
      </div>
      <section class="overflow-hidden rounded-xl border">
        <div v-if="!issues.length" class="p-8 text-center text-emerald-700">No payment-to-ledger integrity issues found.</div>
        <div v-else class="overflow-x-auto">
          <table class="min-w-[1000px] w-full text-left text-sm">
            <thead class="bg-gray-50 text-gray-500">
              <tr>
                <th class="p-3">Issue</th>
                <th class="p-3">Order</th>
                <th class="p-3">Order item</th>
                <th class="p-3">Seller</th>
                <th class="p-3">Expected gross</th>
                <th class="p-3">Ledger gross</th>
                <th class="p-3">Details</th>
              </tr>
            </thead>
            <tbody class="divide-y">
              <tr v-for="(issue, index) in issues" :key="index">
                <td class="p-3 font-medium text-amber-700">{{ issue.issue_type }}</td>
                <td class="p-3 font-mono text-xs">{{ issue.order_id }}</td>
                <td class="p-3 font-mono text-xs">{{ issue.order_item_id }}</td>
                <td class="p-3 font-mono text-xs">{{ issue.seller_id }}</td>
                <td class="p-3">{{ money(issue.expected_gross, issue.currency) }}</td>
                <td class="p-3">{{ money(issue.recorded_gross, issue.currency) }}</td>
                <td class="p-3 max-w-xs">{{ issue.details }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </main>
</template>
