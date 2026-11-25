<script setup lang="ts">
const sb = useNuxtApp().$supabase as any
const config = useRuntimeConfig()
const loading = ref(true)
const denied = ref(false)
const error = ref('')
const userEmail = ref('')
const stats = ref({ products: 0, orders: 0, pending: 0, paidPayments: 0 })
const modules = [
  { title: 'Product catalog', detail: 'Products, categories and inventory', path: '/admin/products' },
  { title: 'Order management', detail: 'Review and fulfill customer orders', path: '/admin/orders' },
  { title: 'Seller operations', detail: 'Applications, sellers and marketplace', path: '/admin/seller-applications' },
  { title: 'Customer accounts', detail: 'Customer directory and support', path: '/admin/customers' },
  { title: 'Payments', detail: 'Payment monitoring', path: '/admin/payments' },
  { title: 'Seller payouts', detail: 'Finance approvals and payout audit', path: '/admin/payouts' },
  { title: 'Reconciliation', detail: 'Ledger balance and financial checks', path: '/admin/reconciliation' },
  { title: 'Payment integrity', detail: 'Detect payment and ledger exceptions', path: '/admin/integrity' },
  { title: 'Refunds', detail: 'Refund monitoring and initiation', path: '/admin/refunds' },
]
onMounted(async () => {
  if (!sb) { error.value = 'Backend configuration is missing.'; loading.value = false; return }
  try {
    const { data: userData, error: authError } = await sb.auth.getUser()
    if (authError || !userData.user) { await navigateTo('/login'); return }
    userEmail.value = userData.user.email || ''
    const { data: perms, error: permError } = await sb.rpc('get_my_admin_permissions')
    if (permError) throw permError
    const isAdmin = (perms || []).some((p: string) => ['admin.access','catalog.write','finance.read','finance.write','orders.write','sellers.write'].includes(p))
    if (!isAdmin) { denied.value = true; return }
    const [products, orders, payments] = await Promise.all([
      sb.from('products').select('id', { count: 'exact', head: true }),
      sb.from('orders').select('id,status'),
      sb.from('payments').select('amount,status').eq('status','success')
    ])
    if (products.error) throw products.error
    if (orders.error) throw orders.error
    if (payments.error) throw payments.error
    stats.value.products = products.count || 0
    stats.value.orders = (orders.data || []).length
    stats.value.pending = (orders.data || []).filter((o: any) => o.status === 'pending').length
    stats.value.paidPayments = (payments.data || []).length
  } catch (e: any) { error.value = e?.message || 'Unable to load admin dashboard.' }
  finally { loading.value = false }
})
async function signOut() { await sb?.auth.signOut(); await navigateTo('/login') }
</script>
<template>
  <main class="min-h-screen bg-[#080d18] text-slate-100">
    <div v-if="loading" class="grid min-h-screen place-items-center text-slate-400">Verifying admin permissions…</div>
    <div v-else-if="denied" class="grid min-h-screen place-items-center p-6"><section class="max-w-md rounded-xl border border-slate-800 bg-slate-900 p-8 text-center"><h1 class="text-xl font-bold">Access denied</h1><p class="mt-2 text-sm text-slate-400">Your account does not have administrator permissions.</p><button class="mt-5 rounded-lg border border-slate-700 px-4 py-2" @click="signOut">Sign out</button></section></div>
    <div v-else class="mx-auto max-w-7xl px-5 py-8">
      <header class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div><p class="text-sm font-semibold tracking-widest text-violet-400">GODAN CONTROL</p><h1 class="mt-1 text-3xl font-bold">Operations dashboard</h1><p class="mt-2 text-sm text-slate-400">Signed in as {{ userEmail }}</p></div>
        <div class="flex gap-2"><a :href="config.public.storefrontUrl" class="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-900">Open storefront ↗</a><button @click="signOut" class="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-900">Sign out</button></div>
      </header>
      <p v-if="error" class="mt-5 rounded-lg border border-amber-900 bg-amber-950/30 p-4 text-sm text-amber-300">{{ error }}</p>
      <section class="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <article class="rounded-xl border border-slate-800 bg-slate-900 p-5"><p class="text-sm text-slate-400">Products</p><p class="mt-2 text-3xl font-bold">{{ stats.products.toLocaleString() }}</p></article>
        <article class="rounded-xl border border-slate-800 bg-slate-900 p-5"><p class="text-sm text-slate-400">Orders</p><p class="mt-2 text-3xl font-bold">{{ stats.orders.toLocaleString() }}</p></article>
        <article class="rounded-xl border border-slate-800 bg-slate-900 p-5"><p class="text-sm text-slate-400">Pending orders</p><p class="mt-2 text-3xl font-bold text-amber-300">{{ stats.pending.toLocaleString() }}</p></article>
        <article class="rounded-xl border border-slate-800 bg-slate-900 p-5"><p class="text-sm text-slate-400">Successful payment records</p><p class="mt-2 text-3xl font-bold">{{ stats.paidPayments.toLocaleString() }}</p></article>
      </section>
      <section class="mt-9"><div class="mb-4 flex items-end justify-between"><div><h2 class="text-xl font-semibold">Management modules</h2><p class="mt-1 text-sm text-slate-400">These modules currently open the existing protected admin screens on the storefront domain.</p></div></div>
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <a v-for="module in modules" :key="module.title" :href="config.public.storefrontUrl + module.path" class="group rounded-xl border border-slate-800 bg-slate-900 p-5 hover:border-violet-500/60"><h3 class="font-semibold group-hover:text-violet-300">{{ module.title }}</h3><p class="mt-2 text-sm text-slate-400">{{ module.detail }}</p><p class="mt-4 text-xs font-medium text-violet-400">Open existing module ↗</p></a>
        </div>
      </section>
      <footer class="mt-10 border-t border-slate-800 pt-5 text-xs text-slate-500">goDan Admin Portal · Private operational interface · noindex</footer>
    </div>
  </main>
</template>