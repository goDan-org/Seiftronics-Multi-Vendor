<script setup lang="ts">
const sb = useNuxtApp().$supabase as any
const config = useRuntimeConfig()
const route = useRoute()
const userEmail = ref('')
const navigation = [
 {label:'Overview',icon:'⌂',href:'/' ,group:'Workspace'},
 {label:'SeifTronics Profile',icon:'★',href:'/admin/seiftronics-profile',group:'Workspace'},
 {label:'Products',icon:'▦',href:'/admin/products',group:'Store management'},
 {label:'Blog studio',icon:'✎',href:'/admin/blog',group:'Store management'},
 {label:'Inventory',icon:'▣',href:'/admin/inventory',group:'Store management'},
 {label:'Categories',icon:'▧',href:'/admin/categories',group:'Store management'},
 {label:'Orders',icon:'▤',href:'/admin/orders',group:'Store management'},
 {label:'Shipping & delivery',icon:'↗',href:'/admin/shipping',group:'Store management'},
 {label:'Seller applications',icon:'♙',href:'/admin/seller-applications',group:'Marketplace'},
 {label:'Sellers',icon:'♧',href:'/admin/sellers',group:'Marketplace'},
 {label:'Reseller operations',icon:'♧',href:'/admin/resellers',group:'Marketplace'},
 {label:'Wholesale catalogue',icon:'▦',href:'/admin/wholesale',group:'Marketplace'},
 {label:'Customers',icon:'♧',href:'/admin/customers',group:'Marketplace'},
 {label:'Payments',icon:'₦',href:'/admin/payments',group:'Finance & control'},
 {label:'Payouts',icon:'↗',href:'/admin/payouts',group:'Finance & control'},
 {label:'Reconciliation',icon:'≋',href:'/admin/reconciliation',group:'Finance & control'},
 {label:'Integrity checks',icon:'◈',href:'/admin/integrity',group:'Finance & control'},
 {label:'Refunds',icon:'↩',href:'/admin/refunds',group:'Finance & control'}
]
const groups=['Workspace','Store management','Marketplace','Finance & control']
onMounted(async()=>{try{const {data}=await sb?.auth.getUser();userEmail.value=data?.user?.email||''}catch{} })
async function signOut(){await sb?.auth.signOut();await navigateTo('/login')}
</script>
<template>
<div class="admin-shell unified-shell">
 <aside class="admin-sidebar unified-sidebar">
  <div class="admin-brand"><div class="brand-mark">ST</div><div><div class="brand-name">SeifTronics Admin</div><div class="brand-caption">Marketplace operations</div></div></div>
  <nav v-for="group in groups" :key="group" class="unified-nav-group">
   <div class="sidebar-label">{{group}}</div>
   <div class="sidebar-nav">
    <NuxtLink v-for="item in navigation.filter(n=>n.group===group)" :key="item.href" :to="item.href" class="sidebar-link" :class="{active:route.path===item.href}"><span class="nav-icon">{{item.icon}}</span><span>{{item.label}}</span></NuxtLink>
   </div>
  </nav>
  <div class="sidebar-bottom"><strong>SeifTronics marketplace</strong><p>Secure marketplace administration with permission-checked tools.</p></div>
 </aside>
 <main class="admin-main unified-main">
  <header class="admin-topbar unified-topbar">
   <div class="breadcrumb">Workspace / <b>{{route.path==='/'?'Overview':route.path.split('/').filter(Boolean).at(-1)?.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}}</b></div>
   <div class="topbar-right"><a class="top-action" :href="String(config.public.storefrontUrl || 'https://seiftronics.co.ke')" target="_blank" rel="noopener">↗ Storefront</a><button class="top-action" @click="signOut">Sign out</button><div class="user-chip"><div class="user-avatar">{{userEmail.slice(0,2).toUpperCase()||'AD'}}</div><div><div class="user-name">{{userEmail||'Administrator'}}</div><div class="user-role">Administrator</div></div></div></div>
  </header>
  <section class="unified-content"><slot /></section>
 </main>
</div>
</template>