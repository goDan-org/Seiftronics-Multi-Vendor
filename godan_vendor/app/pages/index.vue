<script setup lang="ts">
import { useVendorAuth } from '../composables/useVendorAuth';
definePageMeta({layout:'default'});useSeoMeta({title:'Vendor dashboard | SeifTronics',description:'Manage your SeifTronics seller business.'});
const {user,supabase,loadSession}=useVendorAuth();const loading=ref(true),error=ref(''),profile=ref<any>(null),application=ref<any>(null);
const stats=reactive({products:0,active:0,orders:0,net:0,pending:0});
const fmt=(n:any)=>new Intl.NumberFormat('en-KE',{style:'currency',currency:'KES',maximumFractionDigits:0}).format(Number(n||0));
const tasks=computed(()=>[{label:'Submit seller application',done:!!application.value,href:'/apply'},{label:'Publish your first product',done:stats.active>0,href:'/products'},{label:'Review marketplace orders',done:stats.orders>0,href:'/orders'},{label:'Review earnings',done:stats.net>0,href:'/earnings'}]);
async function load(){loading.value=true;error.value='';try{await loadSession();if(!user.value){await navigateTo('/login');return;}const {data:p,error:pe}=await supabase.from('profiles').select('id,display_name,is_seller').eq('id',user.value.id).maybeSingle();if(pe)throw pe;profile.value=p;const {data:a,error:ae}=await supabase.from('seller_applications').select('id,business_name,status,review_note,created_at').eq('applicant_id',user.value.id).order('created_at',{ascending:false}).limit(1).maybeSingle();if(ae)throw ae;application.value=a;if(p?.is_seller){const [products,items,ledger]=await Promise.all([supabase.from('products').select('id,status,stock').eq('seller_id',user.value.id),supabase.from('order_items').select('order_id').eq('seller_id',user.value.id),supabase.from('marketplace_earnings_ledger').select('seller_net_amount,status').eq('seller_id',user.value.id)]);if(products.error)throw products.error;if(items.error)throw items.error;if(ledger.error)throw ledger.error;stats.products=products.data?.length||0;stats.active=(products.data||[]).filter((x:any)=>x.status==='active').length;stats.orders=new Set((items.data||[]).map((x:any)=>x.order_id)).size;stats.net=(ledger.data||[]).reduce((n:number,x:any)=>n+Number(x.seller_net_amount||0),0);stats.pending=(ledger.data||[]).filter((x:any)=>['pending','held'].includes(String(x.status||'').toLowerCase())).reduce((n:number,x:any)=>n+Number(x.seller_net_amount||0),0);}}catch(e:any){error.value=e?.message||'Dashboard could not load'}finally{loading.value=false;}}
onMounted(load);
</script>
<template>
  <div class="space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-xs font-bold uppercase tracking-[.16em] text-blue-700">SELLER WORKSPACE</p>
        <h1 class="mt-1 text-3xl font-extrabold">Dashboard</h1>
        <p class="mt-1 text-sm text-slate-500">Marketplace products, orders and earnings in one place.</p>
      </div>
      <NuxtLink to="/academy" class="rounded-xl border bg-white px-4 py-2.5 text-sm font-semibold">Seller Academy ↗</NuxtLink>
    </header>

    <div v-if="loading" class="rounded-2xl border bg-white p-8 text-center text-slate-500">Loading your marketplace workspace…</div>
    <div v-else-if="!user" class="rounded-2xl border bg-white p-8 text-center">
      <h2 class="text-xl font-bold">Sign in to Vendor Hub</h2>
      <NuxtLink to="/login" class="mt-4 inline-flex rounded-xl bg-blue-800 px-5 py-3 text-white">Sign in</NuxtLink>
    </div>

    <div v-else class="space-y-5">
      <p v-if="error" class="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{{ error }}</p>

      <section class="rounded-3xl bg-gradient-to-br from-[#071c3c] via-[#103a7b] to-[#1d5fd0] p-6 text-white sm:p-8">
        <p class="text-xs font-bold uppercase tracking-widest text-blue-200">SEIFTRONICS VENDOR HUB</p>
        <h2 class="mt-2 text-2xl font-extrabold sm:text-3xl">Welcome{{ application?.business_name ? ', '+application.business_name : '' }}</h2>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-blue-100">
          {{ profile?.is_seller ? 'Manage your product catalog, order fulfilment and business earnings.' : 'Start your marketplace seller application and prepare your business for launch.' }}
        </p>
        <div class="mt-5 flex flex-wrap gap-2">
          <NuxtLink v-if="profile?.is_seller" to="/products" class="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-blue-900">Manage products</NuxtLink>
          <NuxtLink v-else to="/apply" class="rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-blue-900">Seller application</NuxtLink>
          <NuxtLink to="/orders" class="rounded-xl border border-white/30 px-4 py-2.5 text-sm font-semibold text-white">Orders</NuxtLink>
          <NuxtLink to="/earnings" class="rounded-xl border border-white/30 px-4 py-2.5 text-sm font-semibold text-white">Earnings</NuxtLink>
        </div>
      </section>

      <section v-if="!profile?.is_seller" class="rounded-2xl border border-amber-200 bg-white p-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="font-bold">{{ application?.status==='pending' ? 'Application under review' : 'Seller access not enabled' }}</h3>
          <span v-if="application" class="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold capitalize text-amber-800">{{ application.status }}</span>
        </div>
        <p class="mt-2 text-sm leading-6 text-slate-600">{{ application?.status==='pending' ? 'Your seller application is waiting for review.' : 'Submit a seller application to start listing products on SeifTronics.' }}</p>
        <p v-if="application?.review_note" class="mt-3 rounded-xl bg-slate-50 p-3 text-sm">{{ application.review_note }}</p>
        <NuxtLink to="/apply" class="mt-4 inline-flex rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-bold text-white">{{ application?.status==='pending' ? 'View application' : 'Apply to sell' }}</NuxtLink>
      </section>

      <template v-else>
        <section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <article v-for="metric in [
            {label:'Product listings',value:stats.products},
            {label:'Published listings',value:stats.active},
            {label:'Marketplace orders',value:stats.orders},
            {label:'Seller net recorded',value:fmt(stats.net)
          }]" :key="metric.label" class="rounded-2xl border bg-white p-5">
            <p class="text-sm font-medium text-slate-500">{{ metric.label }}</p>
            <p class="mt-2 text-2xl font-extrabold">{{ metric.value }}</p>
          </article>
        </section>

        <div class="grid gap-4 lg:grid-cols-2">
          <section class="rounded-2xl border bg-white p-5">
            <h2 class="font-bold">Marketplace tools</h2>
            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              <NuxtLink v-for="tool in [
                {title:'My products',desc:'Create and manage listings',to:'/products'},
                {title:'Marketplace orders',desc:'View orders containing your products',to:'/orders'},
                {title:'Earnings',desc:'Ledger and payout history',to:'/earnings'},
                {title:'Sales analytics',desc:'Paid orders and top products',to:'/analytics'},
                {title:'Seller profile',desc:'Business account information',to:'/profile'}
              ]" :key="tool.to" :to="tool.to" class="rounded-xl border p-4 hover:border-blue-300 hover:bg-blue-50">
                <h3 class="font-bold">{{ tool.title }} →</h3>
                <p class="mt-1 text-sm text-slate-500">{{ tool.desc }}</p>
              </NuxtLink>
            </div>
          </section>

          <section class="rounded-2xl border bg-white p-5">
            <h2 class="font-bold">Seller checklist</h2>
            <p class="mt-1 text-sm text-slate-500">Keep your marketplace business moving.</p>
            <div class="mt-4 space-y-3">
              <NuxtLink v-for="task in tasks" :key="task.label" :to="task.href" class="flex items-center gap-3">
                <span class="grid h-6 w-6 place-items-center rounded-full border text-xs" :class="task.done ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-400'">{{ task.done ? '✓' : '·' }}</span>
                <span class="text-sm" :class="task.done ? 'text-slate-400 line-through' : 'font-medium'">{{ task.label }}</span>
                <span class="ml-auto text-slate-400">›</span>
              </NuxtLink>
            </div>
            <NuxtLink to="/help" class="mt-5 block rounded-xl bg-slate-50 p-3 text-sm font-semibold text-blue-800">Seller support →</NuxtLink>
          </section>
        </div>
      </template>
    </div>
  </div>
</template>