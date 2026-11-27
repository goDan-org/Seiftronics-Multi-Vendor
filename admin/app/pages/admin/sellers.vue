<script setup lang="ts">
definePageMeta({ layout: 'admin' });
type Seller={id:string;display_name:string|null;phone:string|null;created_at:string|null};
type OfficialStore={store_name:string|null;location:string|null;phone:string|null;logo_url:string|null;updated_at:string|null};
type Pin={seller_key:string;seller_id:string|null;pinned_at:string};
const supabase=useNuxtApp().$supabase;
const checking=ref(true),allowed=ref(false),loading=ref(false),pinBusy=ref('');
const error=ref(''),notice=ref('');
const sellers=ref<Seller[]>([]),official=ref<OfficialStore|null>(null),pins=ref<Pin[]>([]),search=ref('');
const officialKey='official:seiftronics';
const pinKey=(id:string)=>'seller:'+id;
const pinnedKeys=computed(()=>new Set(pins.value.map(p=>p.seller_key)));
const entries=computed(()=>[
 ...(official.value?[{kind:'official' as const,key:officialKey,name:official.value.store_name||'SeifTronics Official Store',id:'Official store reseller',phone:official.value.phone||null,joined:official.value.updated_at||null,location:official.value.location||'Wajir, Kenya',logo:official.value.logo_url||null}]:[]),
 ...sellers.value.map(s=>({kind:'seller' as const,key:pinKey(s.id),name:s.display_name||'Unnamed seller',id:s.id,phone:s.phone,joined:s.created_at,location:null,logo:null}))
]);
const filtered=computed(()=>entries.value.filter(s=>(s.name||'').toLowerCase().includes(search.value.toLowerCase())||s.id.toLowerCase().includes(search.value.toLowerCase())||(s.location||'').toLowerCase().includes(search.value.toLowerCase())).sort((a,b)=>Number(pinnedKeys.value.has(b.key))-Number(pinnedKeys.value.has(a.key))||Number(b.kind==='official')-Number(a.kind==='official')||((b.joined||'').localeCompare(a.joined||''))));
async function load(){
 if(!supabase)return;loading.value=true;error.value='';
 const [sellerResult,profileResult,pinResult]=await Promise.all([
  supabase.from('profiles').select('id,display_name,phone,created_at').eq('is_seller',true).order('created_at',{ascending:false}),
  supabase.from('seiftronics_store_profile').select('store_name,location,phone,logo_url,updated_at').eq('id',true).maybeSingle(),
  supabase.from('admin_pinned_sellers').select('seller_key,seller_id,pinned_at')
 ]);
 if(sellerResult.error)error.value=sellerResult.error.message;else sellers.value=(sellerResult.data||[]) as Seller[];
 if(profileResult.error)error.value=error.value||profileResult.error.message;else official.value=profileResult.data as OfficialStore|null;
 if(pinResult.error)error.value=error.value||'Pinned seller list could not load. Apply the seller-pinning migration.';else pins.value=(pinResult.data||[]) as Pin[];
 loading.value=false;
}
async function togglePin(entry:{key:string;kind:string;id:string},isPinned:boolean){
 pinBusy.value=entry.key;error.value='';notice.value='';
 try{
  const {data:user,error:authError}=await supabase.auth.getUser();if(authError||!user.user)throw new Error('Please sign in again.');
  if(isPinned){const {error:e}=await supabase.from('admin_pinned_sellers').delete().eq('seller_key',entry.key);if(e)throw e;}
  else {const {error:e}=await supabase.from('admin_pinned_sellers').insert({seller_key:entry.key,seller_id:entry.kind==='seller'?entry.id:null,pinned_by:user.user.id});if(e)throw e;}
  await load();notice.value=isPinned?'Seller unpinned.':'Seller pinned to the top.';
 }catch(e:any){error.value=e?.message||'Could not update pin.'}
 finally{pinBusy.value='';}
}
onMounted(async()=>{
 const client=supabase;if(!client){error.value='Supabase is not configured.';checking.value=false;return;}
 const {data:user,error:authError}=await client.auth.getUser();if(authError||!user.user){await navigateTo('/login');return;}
 const {data:admin,error:adminError}=await client.rpc('is_godan_admin');
 if(adminError){error.value='Admin permissions could not be checked.';checking.value=false;return;}
 allowed.value=admin===true;checking.value=false;if(allowed.value)await load();
});
</script>
<template>
<main class="min-h-screen bg-slate-950 text-slate-100">
 <div v-if="checking" class="grid min-h-screen place-items-center text-slate-400">Checking access…</div>
 <div v-else-if="!allowed" class="grid min-h-screen place-items-center p-6"><section class="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center"><h1 class="text-xl font-semibold">Admin access required</h1><p class="mt-2 text-sm text-slate-400">{{error||'Unauthorized.'}}</p><NuxtLink to="/" class="mt-5 inline-block rounded-lg bg-violet-600 px-4 py-2">Admin home</NuxtLink></section></div>
 <div v-else class="mx-auto max-w-7xl p-4 py-8 sm:px-6">
  <header class="mb-7"><NuxtLink to="/" class="text-sm text-violet-400">← Admin dashboard</NuxtLink><h1 class="mt-2 text-2xl font-bold">Sellers & reseller accounts</h1><p class="mt-1 text-sm text-slate-400">Marketplace sellers and SeifTronics official reseller management.</p></header>
  <div class="mb-4 grid gap-3 sm:grid-cols-3">
   <div class="rounded-xl border border-slate-800 bg-slate-900 p-4"><p class="text-xs text-slate-400">Registered sellers</p><p class="mt-1 text-2xl font-bold">{{sellers.length}}</p></div>
   <div class="rounded-xl border border-slate-800 bg-slate-900 p-4"><p class="text-xs text-slate-400">Pinned accounts</p><p class="mt-1 text-2xl font-bold">{{pins.length}}</p></div>
   <div class="rounded-xl border border-violet-900 bg-violet-950/40 p-4"><p class="text-xs text-violet-300">Official reseller</p><p class="mt-1 text-lg font-bold">SeifTronics</p><p class="text-xs text-violet-200">Included in this seller directory</p></div>
  </div>
  <section class="rounded-xl border border-slate-800 bg-slate-900">
   <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4"><h2 class="font-semibold">Accounts ({{entries.length}})</h2><input v-model="search" placeholder="Search name, location or ID…" class="w-full max-w-sm rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"/></div>
   <div v-if="error" class="m-4 rounded-lg bg-rose-950/50 p-3 text-sm text-rose-300">{{error}}</div><div v-if="notice" class="m-4 rounded-lg bg-emerald-950/50 p-3 text-sm text-emerald-300">{{notice}}</div>
   <div v-if="loading" class="p-8 text-center text-slate-400">Loading accounts…</div><div v-else-if="!filtered.length" class="p-8 text-center text-slate-400">No accounts found.</div>
   <div v-else class="divide-y divide-slate-800">
    <article v-for="entry in filtered" :key="entry.key" class="flex flex-wrap items-center gap-3 p-4" :class="pinnedKeys.has(entry.key)?'bg-amber-950/10':''">
     <div class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-800"><img v-if="entry.logo" :src="entry.logo" :alt="entry.name+' logo'" class="h-full w-full object-cover"/><span v-else class="font-semibold text-slate-400">{{entry.kind==='official'?'ST':entry.name.slice(0,2).toUpperCase()}}</span></div>
     <div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-2"><h3 class="font-semibold">{{entry.name}}</h3><span v-if="entry.kind==='official'" class="rounded-full bg-violet-900 px-2 py-0.5 text-xs text-violet-200">Official reseller</span><span v-if="pinnedKeys.has(entry.key)" class="rounded-full bg-amber-900 px-2 py-0.5 text-xs text-amber-200">Pinned</span></div><p class="mt-1 text-xs text-slate-400">{{entry.id}} <span v-if="entry.phone">· {{entry.phone}}</span><span v-if="entry.location">· {{entry.location}}</span></p></div>
     <button type="button" :disabled="pinBusy===entry.key" @click="togglePin(entry,pinnedKeys.has(entry.key))" class="rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-50" :class="pinnedKeys.has(entry.key)?'border-amber-700 bg-amber-950/40 text-amber-200':'border-slate-700 text-slate-300 hover:bg-slate-800'">{{pinBusy===entry.key?'Updating…':pinnedKeys.has(entry.key)?'Unpin':'Pin to top'}}</button>
    </article>
   </div>
  </section>
 </div>
</main>
</template>