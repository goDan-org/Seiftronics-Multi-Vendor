<script setup lang="ts">
const { user, account, supabase, loadSession } = useVendorAuth();
const loading = ref(true), message = ref('');
const metrics = reactive({ products: 0, orders: 0, customers: 0, stock: 0 });
const links = [
  { title: 'Manage inventory', description: 'Keep products, availability and pricing up to date.', href: '/inventory', icon: '📦' },
  { title: 'Review orders', description: 'Stay on top of new orders and order fulfilment.', href: '/orders', icon: '🧾' },
  { title: 'Grow your business', description: 'Learn marketplace selling skills and best practices.', href: '/academy', icon: '🎓' },
  { title: 'Storefront settings', description: 'Manage the information customers see about your store.', href: '/storefront', icon: '🏪' }
];
onMounted(async () => {
  try {
    await loadSession();
    if (!user.value) { await navigateTo('/login'); return; }
    if (account.value?.status === 'approved' && supabase) {
      const uid = user.value.id;
      const [inv, orders, customers] = await Promise.all([
        supabase.from('reseller_inventory').select('id,stock_quantity').eq('reseller_id', uid),
        supabase.from('reseller_order_requests').select('id').eq('reseller_id', uid),
        supabase.from('reseller_customers').select('id').eq('reseller_id', uid)
      ]);
      if (inv.error) throw inv.error;
      if (orders.error) throw orders.error;
      if (customers.error) throw customers.error;
      metrics.products = inv.data?.length || 0; metrics.stock = (inv.data||[]).reduce((sum:any,row:any)=>sum+Number(row.stock_quantity||0),0);
      metrics.orders = orders.data?.length || 0; metrics.customers = customers.data?.length || 0;
    }
  } catch (e:any) { message.value = e?.message || 'Could not load your vendor dashboard.'; }
  finally { loading.value = false; }
});
</script>
<template>
  <div v-if="loading" class="py-20 text-center text-slate-500">Loading Vendor Hub…</div>
  <div v-else-if="!user" class="mx-auto max-w-xl rounded-2xl border bg-white p-8 text-center"><h1 class="text-2xl font-bold">Vendor Hub sign in</h1><p class="mt-2 text-slate-500">Sign in to manage your SeifTronics seller account.</p><NuxtLink to="/login" class="mt-5 inline-flex rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white">Sign in</NuxtLink></div>
  <div v-else class="space-y-7">
    <section class="rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-blue-800 px-6 py-8 text-white sm:px-9 sm:py-10">
      <p class="text-sm font-semibold text-blue-200">SEIFTRONICS VENDOR HUB</p>
      <h1 class="mt-2 text-3xl font-bold sm:text-4xl">Welcome{{account?.business_name ? ', '+account.business_name : ''}}</h1>
      <p class="mt-3 max-w-2xl text-blue-100">Your vendor workspace for products, stock, orders, customers and business growth.</p>
      <div class="mt-6 flex flex-wrap gap-3"><NuxtLink to="/inventory" class="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-blue-900">Manage products</NuxtLink><NuxtLink to="/academy" class="rounded-xl border border-white/30 px-4 py-2.5 text-sm font-semibold text-white">Seller Academy</NuxtLink></div>
    </section>
    <p v-if="message" class="rounded-xl bg-rose-50 p-3 text-rose-700">{{message}}</p>
    <section v-if="account?.status!=='approved'" class="rounded-2xl border bg-white p-6">
      <div class="flex items-start gap-3"><span class="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold uppercase text-amber-800">{{account?.status || 'Application required'}}</span></div>
      <h2 class="mt-3 text-xl font-bold">{{account ? 'Your vendor application is under review' : 'Start selling on SeifTronics'}}</h2>
      <p class="mt-2 text-slate-600">{{account ? 'We are reviewing your seller details. Approved vendors will be able to use the seller tools from this hub.' : 'Apply for vendor access to unlock marketplace seller tools.'}}</p>
      <NuxtLink to="https://seiftronics.co.ke/reseller" class="mt-4 inline-flex rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Vendor application / account</NuxtLink>
    </section>
    <section v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div v-for="m in [{label:'Listed products',value:metrics.products,icon:'📦'},{label:'Stock units',value:metrics.stock,icon:'▣'},{label:'Order requests',value:metrics.orders,icon:'🧾'},{label:'Customers',value:metrics.customers,icon:'👥'}]" :key="m.label" class="rounded-2xl border bg-white p-5 shadow-sm"><div class="flex justify-between text-sm text-slate-500"><span>{{m.label}}</span><span>{{m.icon}}</span></div><p class="mt-3 text-3xl font-bold">{{m.value}}</p></div>
    </section>
    <section><h2 class="text-xl font-bold">Your workspace</h2><p class="mt-1 text-sm text-slate-500">Choose a tool to get started.</p><div class="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><NuxtLink v-for="item in links" :key="item.href" :to="item.href" class="group rounded-2xl border bg-white p-5 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"><span class="text-2xl">{{item.icon}}</span><h3 class="mt-3 font-bold group-hover:text-blue-700">{{item.title}} ↗</h3><p class="mt-2 text-sm leading-6 text-slate-500">{{item.description}}</p></NuxtLink></div></section>
    <section class="rounded-2xl border bg-white p-5"><h2 class="font-bold">Need help?</h2><p class="mt-1 text-sm text-slate-500">Visit Vendor Centre for onboarding and marketplace guidance.</p><NuxtLink to="https://seiftronics.co.ke/vendor-center" class="mt-3 inline-block text-sm font-semibold text-blue-700">Open Vendor Centre →</NuxtLink></section>
  </div>
</template>