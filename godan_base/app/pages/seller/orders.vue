<script setup lang="ts">
definePageMeta({ layout: 'default' });
useSeoMeta({ title: 'Seller Orders | goDan' });

type OrderItem = { id: string; order_id: string; name: string; unit_price: number; quantity: number; created_at: string };
type Order = { id: string; status: string; created_at: string; shipping_address: Record<string, any> | null; customer_note: string | null; currency: string; total: number };
const supabase = useNuxtApp().$supabase as any;
const loading = ref(true);
const allowed = ref(false);
const errorMessage = ref('');
const items = ref<OrderItem[]>([]);
const orders = ref<Order[]>([]);
const filter = ref('all');
const currency = (amount: number, code = 'KES') => new Intl.NumberFormat('en-KE', { style: 'currency', currency: code }).format(Number(amount || 0));
const filteredItems = computed(() => filter.value === 'all' ? items.value : items.value.filter(item => orders.value.find(order => order.id === item.order_id)?.status === filter.value));
const grouped = computed(() => {
  const groups = new Map<string, OrderItem[]>();
  for (const item of filteredItems.value) {
    const group = groups.get(item.order_id) ?? [];
    group.push(item); groups.set(item.order_id, group);
  }
  return [...groups.entries()].map(([id, lines]) => ({ id, lines, order: orders.value.find(order => order.id === id) })).sort((a,b) => (b.order?.created_at ?? '').localeCompare(a.order?.created_at ?? ''));
});
function addressText(address: Record<string, any> | null) {
  if (!address) return 'No delivery address recorded';
  return [address.full_name, address.name, address.phone, address.address, address.address_line_1, address.address_line_2, address.city, address.county, address.postal_code].filter(Boolean).join(' · ') || 'Delivery details unavailable';
}
async function load() {
  loading.value = true; errorMessage.value = '';
  try {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) { await navigateTo('/my-account'); return; }
    const { data: profile, error: profileError } = await supabase.from('profiles').select('is_seller').eq('id', auth.user.id).single();
    if (profileError) throw profileError;
    allowed.value = profile?.is_seller === true;
    if (!allowed.value) return;
    const { data: ownItems, error: itemError } = await supabase.from('order_items').select('id,order_id,name,unit_price,quantity,created_at').eq('seller_id', auth.user.id).order('created_at', { ascending: false });
    if (itemError) throw itemError;
    items.value = ownItems ?? [];
    const ids = [...new Set(items.value.map(item => item.order_id))];
    if (!ids.length) { orders.value = []; return; }
    const { data: ownOrders, error: orderError } = await supabase.from('orders').select('id,status,created_at,shipping_address,customer_note,currency,total').in('id', ids);
    if (orderError) throw orderError;
    orders.value = ownOrders ?? [];
  } catch {
    errorMessage.value = 'Orders could not be loaded. Confirm the marketplace and seller-order RLS migrations are deployed.';
  } finally { loading.value = false; }
}
onMounted(load);
</script>

<template>
  <main class="mx-auto max-w-6xl px-4 py-8">
    <header class="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div>
        <p class="text-sm font-semibold uppercase tracking-wide text-primary">Seller portal</p>
        <h1 class="mt-1 text-3xl font-bold">Orders</h1>
        <p class="mt-2 text-gray-600">Track orders that include your products and prepare deliveries.</p>
      </div>
      <NuxtLink to="/seller/products" class="rounded-lg border px-4 py-2 font-medium hover:bg-gray-50">Manage products</NuxtLink>
    </header>
    <div v-if="loading" class="rounded-xl border p-8 text-gray-500">Loading seller orders…</div>
    <div v-else-if="!allowed" class="rounded-xl border bg-gray-50 p-6">
      <h2 class="font-semibold text-lg">Seller access required</h2>
      <p class="mt-2 text-sm text-gray-600">Seller order tools are available after your seller account is approved.</p>
      <NuxtLink to="/sell" class="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-white">Apply to sell</NuxtLink>
    </div>
    <div v-else>
      <p v-if="errorMessage" class="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">{{ errorMessage }}</p>
      <div class="mb-6 flex flex-wrap gap-2">
        <button v-for="status in ['all','pending','paid','cancelled','refunded']" :key="status" @click="filter=status" class="rounded-full border px-4 py-2 text-sm capitalize" :class="filter===status ? 'bg-primary text-white border-primary' : 'bg-white hover:bg-gray-50'">{{ status }}</button>
      </div>
      <div v-if="!grouped.length && !errorMessage" class="rounded-xl border border-dashed p-10 text-center">
        <h2 class="font-semibold text-lg">No orders yet</h2>
        <p class="mt-2 text-sm text-gray-600">Orders containing your products will appear here after customers purchase.</p>
      </div>
      <div class="space-y-5">
        <article v-for="group in grouped" :key="group.id" class="overflow-hidden rounded-2xl border bg-white shadow-sm">
          <div class="flex flex-wrap items-start justify-between gap-4 border-b bg-gray-50 p-5">
            <div>
              <p class="text-xs text-gray-500">Order</p>
              <h2 class="mt-1 font-semibold break-all">{{ group.id }}</h2>
              <p class="mt-1 text-sm text-gray-500">{{ group.order?.created_at ? new Date(group.order.created_at).toLocaleString() : '' }}</p>
            </div>
            <span class="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium capitalize">{{ group.order?.status || 'unknown' }}</span>
          </div>
          <div class="p-5">
            <div class="divide-y">
              <div v-for="line in group.lines" :key="line.id" class="flex flex-wrap justify-between gap-3 py-3">
                <div><p class="font-medium">{{ line.name }}</p><p class="text-sm text-gray-500">Qty {{ line.quantity }} × {{ currency(line.unit_price, group.order?.currency || 'KES') }}</p></div>
                <p class="font-semibold">{{ currency(line.unit_price * line.quantity, group.order?.currency || 'KES') }}</p>
              </div>
            </div>
            <div class="mt-4 grid gap-4 border-t pt-4 md:grid-cols-2">
              <div><p class="text-xs font-semibold uppercase tracking-wide text-gray-500">Delivery details</p><p class="mt-1 text-sm">{{ addressText(group.order?.shipping_address || null) }}</p></div>
              <div v-if="group.order?.customer_note"><p class="text-xs font-semibold uppercase tracking-wide text-gray-500">Customer note</p><p class="mt-1 text-sm">{{ group.order.customer_note }}</p></div>
            </div>
          </div>
        </article>
      </div>
    </div>
  </main>
</template>
