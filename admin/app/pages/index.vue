<script setup lang="ts">
const sb = useNuxtApp().$supabase as any
const config = useRuntimeConfig()
const loading = ref(true)
const denied = ref(false)
const error = ref('')
const userEmail = ref('')
const stats = ref({ products: 0, orders: 0, pending: 0, paidPayments: 0 })
const modules = [
  { title: 'SeifTronics Profile', detail: 'Edit the official store profile, contacts and public information', path: '/admin/seiftronics-profile', icon: '★', group: 'Marketplace' },
  { title: 'Product catalog', detail: 'Create and manage marketplace listings', path: '/admin/products', icon: '▦', group: 'Store' },
  { title: 'Inventory', detail: 'Stock levels and inventory controls', path: '/admin/inventory', icon: '▣', group: 'Store' },
  { title: 'Categories', detail: 'Manage product categories', path: '/admin/categories', icon: '▧', group: 'Store' },
  { title: 'Order management', detail: 'Review and fulfill customer orders', path: '/admin/orders', icon: '▤', group: 'Store' },
  { title: 'Seller operations', detail: 'Applications, sellers and marketplace', path: '/admin/seller-applications', icon: '♙', group: 'Marketplace' },
  { title: 'Reseller operations', detail: 'Approve resellers and wholesale order requests', path: '/admin/resellers', icon: '♧', group: 'Marketplace' },
  { title: 'Wholesale catalogue', detail: 'Set reseller pricing, minimums and catalogue access', path: '/admin/wholesale', icon: '▦', group: 'Marketplace' },
  { title: 'Customer accounts', detail: 'Customer directory and support', path: '/admin/customers', icon: '♧', group: 'Marketplace' },
  { title: 'Payments', detail: 'Payment activity and status', path: '/admin/payments', icon: '₦', group: 'Finance' },
  { title: 'Seller payouts', detail: 'Payout approvals and audit', path: '/admin/payouts', icon: '↗', group: 'Finance' },
  { title: 'Reconciliation', detail: 'Ledger balances and financial checks', path: '/admin/reconciliation', icon: '≋', group: 'Finance' },
  { title: 'Payment integrity', detail: 'Detect payment and ledger exceptions', path: '/admin/integrity', icon: '◈', group: 'Finance' },
  { title: 'Refunds', detail: 'Review and initiate order refunds', path: '/admin/refunds', icon: '↩', group: 'Finance' },
]
const nav = [
  {label:'Overview',icon:'⌂',active:true,href:'/' },
  {label:'SeifTronics Profile',icon:'★',href:'/admin/seiftronics-profile'},
  {label:'Products',icon:'▦',href:'/admin/products'},
  {label:'Inventory',icon:'▣',href:'/admin/inventory'},
  {label:'Categories',icon:'▧',href:'/admin/categories'},
  {label:'Orders',icon:'▤',href:'/admin/orders'},
  {label:'Sellers & marketplace',icon:'♙',href:'/admin/seller-applications'},
  {label:'Reseller operations',icon:'♧',href:'/admin/resellers'},
  {label:'Wholesale catalogue',icon:'▦',href:'/admin/wholesale'},
  {label:'Customers',icon:'♧',href:'/admin/customers'},
  {label:'Payments',icon:'₦',href:'/admin/payments'},
  {label:'Payouts',icon:'↗',href:'/admin/payouts'},
  {label:'Reconciliation',icon:'≋',href:'/admin/reconciliation'},
  {label:'Integrity checks',icon:'◈',href:'/admin/integrity'},
  {label:'Refunds',icon:'↩',href:'/admin/refunds'},
]
onMounted(async () => {
  if (!sb) { error.value = 'Backend configuration is missing.'; loading.value = false; return }
  try {
    const { data: userData, error: authError } = await sb.auth.getUser()
    if (authError || !userData.user) { await navigateTo('/login'); return }
    userEmail.value = userData.user.email || ''
    const { data: isAdmin, error: adminError } = await sb.rpc('is_admin')
    if (adminError) throw adminError
    if (isAdmin !== true) { denied.value = true; return }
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
  <div v-if="loading" class="loading-screen">Checking your admin session…</div>
  <div v-else-if="denied" class="access-denied"><div class="brand-mark" style="margin:0 auto 18px">ST</div><h2>Access restricted</h2><p>This account is not authorized to access SeifTronics administration portal.</p><button class="btn-secondary" @click="signOut">Sign out</button></div>
  <div v-else class="admin-shell">
    <aside class="admin-sidebar">
      <div class="admin-brand"><div class="brand-mark">ST</div><div><div class="brand-name">SeifTronics Admin</div><div class="brand-caption">Marketplace operations</div></div></div>
      <div class="sidebar-label">WORKSPACE</div>
      <nav class="sidebar-nav">
        <a v-for="item in nav.slice(0,1)" :key="item.label" class="sidebar-link active" :href="item.href"><span class="nav-icon">{{item.icon}}</span><span>{{item.label}}</span></a>
      </nav>
      <div class="sidebar-label">STORE MANAGEMENT</div>
      <nav class="sidebar-nav">
        <a v-for="item in nav.slice(1,5)" :key="item.label" class="sidebar-link" :href="item.href"><span class="nav-icon">{{item.icon}}</span><span>{{item.label}}</span></a>
      </nav>
      <div class="sidebar-label">FINANCE & CONTROL</div>
      <nav class="sidebar-nav">
        <a v-for="item in nav.slice(5)" :key="item.label" class="sidebar-link" :href="item.href"><span class="nav-icon">{{item.icon}}</span><span>{{item.label}}</span></a>
      </nav>
      <div class="sidebar-bottom"><strong>SeifTronics marketplace</strong><p>Admin access is permission checked. Financial tools are restricted to authorized staff.</p></div>
    </aside>
    <main class="admin-main">
      <header class="admin-topbar">
        <div class="breadcrumb">Workspace / <b>Overview</b></div>
        <div class="topbar-right"><a class="top-action" :href="String(config.public.storefrontUrl || 'https://seiftronics.co.ke')" target="_blank" rel="noopener">↗ Storefront</a><button class="top-action" @click="signOut">Sign out</button><div class="user-chip"><div class="user-avatar">{{userEmail.slice(0,2).toUpperCase() || 'AD'}}</div><div><div class="user-name">{{userEmail}}</div><div class="user-role">Administrator</div></div></div></div>
      </header>
      <div class="page-heading"><div><h1>Good day, administrator</h1><p>Here's your marketplace overview. Manage your store from one workspace.</p></div><div class="heading-actions"><a class="btn-secondary" :href="String(config.public.storefrontUrl || 'https://seiftronics.co.ke')" target="_blank" rel="noopener">View storefront ↗</a></div></div>
      <div v-if="error" class="login-error">{{error}}</div>
      <section class="kpi-grid">
        <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Products in catalog</span><span class="kpi-icon">▦</span></div><div class="kpi-value">{{stats.products.toLocaleString()}}</div><div class="kpi-note">Catalog listings currently visible to backend</div></article>
        <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">All orders</span><span class="kpi-icon">▤</span></div><div class="kpi-value">{{stats.orders.toLocaleString()}}</div><div class="kpi-note">Orders recorded in the system</div></article>
        <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Pending orders</span><span class="kpi-icon" style="background:#fff5e6;color:#c58b31">◷</span></div><div class="kpi-value">{{stats.pending.toLocaleString()}}</div><div class="kpi-note">Require follow-up or fulfillment</div></article>
        <article class="kpi-card"><div class="kpi-top"><span class="kpi-label">Successful payments</span><span class="kpi-icon" style="background:#eaf7f0;color:#36946f">✓</span></div><div class="kpi-value">{{stats.paidPayments.toLocaleString()}}</div><div class="kpi-note">Payment records marked successful</div></article>
      </section>
      <section class="dashboard-grid">
        <div class="panel"><div class="panel-header"><div><div class="panel-title">Operational overview</div><div class="panel-subtitle">Quick snapshot of marketplace activity</div></div><span class="panel-select">Live backend counts</span></div><div class="activity-list">
          <div class="activity-row"><span class="activity-dot"></span><span class="activity-text"><strong>{{stats.pending}}</strong> orders currently pending</span><span class="activity-time">Orders</span></div>
          <div class="activity-row"><span class="activity-dot" style="background:#4aa67d;box-shadow:0 0 0 4px #edf8f2"></span><span class="activity-text"><strong>{{stats.paidPayments}}</strong> successful payment records</span><span class="activity-time">Payments</span></div>
          <div class="activity-row"><span class="activity-dot" style="background:#a58ac8;box-shadow:0 0 0 4px #f5f0fa"></span><span class="activity-text"><strong>{{stats.products}}</strong> catalog products</span><span class="activity-time">Catalog</span></div>
          <div class="activity-row"><span class="activity-dot" style="background:#d8a355;box-shadow:0 0 0 4px #fff7ed"></span><span class="activity-text">Financial monitoring tools available below</span><span class="activity-time">Finance</span></div>
        </div></div>
        <div class="panel"><div class="panel-header"><div><div class="panel-title">Admin access</div><div class="panel-subtitle">Current session information</div></div><span class="kpi-icon">♙</span></div><div style="font-size:12px;color:#928b9e">Signed in account</div><div style="font-size:13px;font-weight:700;color:#484153;margin-top:7px;word-break:break-word">{{userEmail}}</div><div style="margin-top:18px;padding:12px;border-radius:10px;background:#f1faf5;color:#428367;font-size:11px;font-weight:600">✓ Administrator role verified by backend</div><button class="btn-secondary" style="margin-top:14px;width:100%" @click="signOut">Sign out of admin</button></div>
      </section>
      <div class="page-heading" style="margin-top:29px;margin-bottom:13px"><div><h1 style="font-size:19px">Management modules</h1><p>Access store operations, marketplace controls and finance tools.</p></div></div>
      <section class="module-grid">
        <a v-for="module in modules" :key="module.title" class="module-card" :href="module.path"><div class="module-icon">{{module.icon}}</div><h3>{{module.title}}</h3><p>{{module.detail}}</p><span class="module-open">Open module ↗</span></a>
      </section>
      <footer class="admin-footer"><span>SeifTronics Admin Portal · Private operational interface</span><span>Secure workspace · noindex</span></footer>
    </main>
  </div>
</template>