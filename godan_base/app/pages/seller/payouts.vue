<script setup lang="ts">
definePageMeta({ layout: 'default' });
useSeoMeta({ title: 'Seller Payouts | goDan' });
type LedgerRow = { seller_net_amount:number; currency:string; status:'pending'|'available'|'paid' };
type RequestRow = { id:string; amount:number; currency:string; payout_method:string; destination_summary:string; status:string; seller_note:string|null; admin_note:string|null; payment_reference:string|null; requested_at:string; updated_at:string; processed_at:string|null };
const supabase=useNuxtApp().$supabase as any;
const loading=ref(true), submitting=ref(false), allowed=ref(false), errorMessage=ref(''), successMessage=ref('');
const ledger=ref<LedgerRow[]>([]), requests=ref<RequestRow[]>([]);
const amount=ref(''), method=ref('mobile_money'), destination=ref(''), note=ref('');
const currency=(value:number,code='KES')=>new Intl.NumberFormat('en-KE',{style:'currency',currency:code}).format(Number(value||0));
const currencyCode=computed(()=>ledger.value.find(r=>r.status==='available')?.currency||requests.value[0]?.currency||'KES');
const available=computed(()=>ledger.value.filter(r=>r.status==='available'&&r.currency===currencyCode.value).reduce((sum,r)=>sum+Number(r.seller_net_amount||0),0));
const reserved=computed(()=>requests.value.filter(r=>r.currency===currencyCode.value&&['requested','approved','processing','paid'].includes(r.status)).reduce((sum,r)=>sum+Number(r.amount||0),0));
const freeBalance=computed(()=>Math.max(0,available.value-reserved.value));
const statuses:Record<string,string>={requested:'bg-amber-100 text-amber-800',approved:'bg-blue-100 text-blue-800',processing:'bg-violet-100 text-violet-800',paid:'bg-emerald-100 text-emerald-800',rejected:'bg-red-100 text-red-800',cancelled:'bg-gray-100 text-gray-700'};
async function load(){
 loading.value=true; errorMessage.value='';
 try{
  const {data:auth,error:authError}=await supabase.auth.getUser();if(authError||!auth.user){await navigateTo('/my-account');return;}
  const {data:profile,error:profileError}=await supabase.from('profiles').select('is_seller').eq('id',auth.user.id).single();if(profileError)throw profileError;
  allowed.value=profile?.is_seller===true;if(!allowed.value)return;
  const [ledgerResult,requestResult]=await Promise.all([
   supabase.from('marketplace_earnings_ledger').select('seller_net_amount,currency,status').eq('seller_id',auth.user.id),
   supabase.from('marketplace_payout_requests').select('id,amount,currency,payout_method,destination_summary,status,seller_note,admin_note,payment_reference,requested_at,updated_at,processed_at').eq('seller_id',auth.user.id).order('requested_at',{ascending:false})
  ]);
  if(ledgerResult.error)throw ledgerResult.error;if(requestResult.error)throw requestResult.error;
  ledger.value=ledgerResult.data||[];requests.value=requestResult.data||[];
 }catch(e:any){errorMessage.value=e?.message||'Payout information could not load. Please retry.';}
 finally{loading.value=false;}
}
async function submitRequest(){
 errorMessage.value='';successMessage.value='';
 const value=Number(amount.value);
 if(!Number.isFinite(value)||value<=0){errorMessage.value='Enter a valid payout amount.';return;}
 if(value>freeBalance.value){errorMessage.value='Amount exceeds your available balance after existing requests.';return;}
 if(destination.value.trim().length<4){errorMessage.value='Enter payout destination details (for example, your mobile-money number).';return;}
 submitting.value=true;
 try{
  const {data,error}=await supabase.rpc('request_seller_payout',{p_amount:value,p_currency:currencyCode.value,p_payout_method:method.value,p_destination_summary:destination.value.trim(),p_seller_note:note.value.trim()||null});
  if(error)throw error;
  successMessage.value='Payout request submitted. It will remain pending until reviewed.';
  amount.value='';destination.value='';note.value='';
  requests.value=[data,...requests.value];await load();
 }catch(e:any){errorMessage.value=e?.message||'Could not submit payout request.';}
 finally{submitting.value=false;}
}
async function cancelRequest(id:string){
 errorMessage.value='';successMessage.value='';
 try{const {data,error}=await supabase.rpc('cancel_seller_payout_request',{p_request_id:id});if(error)throw error;requests.value=requests.value.map(r=>r.id===id?data:r);}
 catch(e:any){errorMessage.value=e?.message||'Unable to cancel request.';}
}
onMounted(load);
</script>
<template>
<main class="mx-auto max-w-5xl px-4 py-8">
<header class="mb-8 flex flex-wrap items-center justify-between gap-4"><div><p class="text-sm font-semibold uppercase tracking-wide text-primary">Seller portal</p><h1 class="mt-1 text-3xl font-bold">Payout requests</h1><p class="mt-2 text-gray-600">Request a payout from your cleared earnings and track its review status.</p></div><div class="flex gap-2"><NuxtLink to="/seller/earnings" class="rounded-lg border px-4 py-2 font-medium hover:bg-gray-50">Earnings</NuxtLink><button @click="load" :disabled="loading" class="rounded-lg border px-4 py-2 font-medium hover:bg-gray-50">Refresh</button></div></header>
<div v-if="loading" class="rounded-xl border p-8 text-gray-500">Loading payout information…</div>
<div v-else-if="!allowed" class="rounded-xl border bg-gray-50 p-6"><h2 class="text-lg font-semibold">Seller access required</h2><p class="mt-2 text-sm text-gray-600">Payout tools are available to approved sellers only.</p><NuxtLink to="/sell" class="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-white">Apply to sell</NuxtLink></div>
<div v-else>
<div v-if="errorMessage" class="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">{{errorMessage}}</div>
<div v-if="successMessage" class="mb-4 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">{{successMessage}}</div>
<section class="mb-6 rounded-2xl border p-5"><p class="text-sm text-gray-500">Free balance available for new requests</p><p class="mt-2 text-3xl font-bold text-emerald-700">{{currency(freeBalance,currencyCode)}}</p><p class="mt-2 text-sm text-gray-500">Available earnings: {{currency(available,currencyCode)}} · Reserved by open requests: {{currency(reserved,currencyCode)}}</p></section>
<section class="rounded-2xl border p-5"><h2 class="text-xl font-semibold">Request payout</h2><p class="mt-1 text-sm text-gray-500">Your request reserves the amount until cancelled or reviewed. No automatic transfer is sent yet.</p>
<form class="mt-5 grid gap-4 sm:grid-cols-2" @submit.prevent="submitRequest">
<label class="text-sm font-medium">Amount ({{currencyCode}})<input v-model="amount" type="number" min="0.01" step="0.01" :max="freeBalance" required class="mt-1 block w-full rounded-md border p-2.5" placeholder="Amount"></label>
<label class="text-sm font-medium">Payout method<select v-model="method" class="mt-1 block w-full rounded-md border bg-white p-2.5"><option value="mobile_money">Mobile money</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option></select></label>
<label class="text-sm font-medium sm:col-span-2">Payout destination summary<input v-model="destination" required maxlength="200" class="mt-1 block w-full rounded-md border p-2.5" placeholder="e.g. M-Pesa number or bank/account name (avoid passwords or PINs)"><p class="mt-1 text-xs text-gray-500">This is stored with your request and visible to you and authorized administrators. Do not enter PINs, passwords, or full card credentials.</p></label>
<label class="text-sm font-medium sm:col-span-2">Note (optional)<textarea v-model="note" rows="2" maxlength="500" class="mt-1 block w-full rounded-md border p-2.5" placeholder="Any additional payout instructions"></textarea></label>
<div class="sm:col-span-2"><button type="submit" :disabled="submitting||freeBalance<=0" class="rounded-lg bg-primary px-5 py-2.5 font-semibold text-white disabled:opacity-50">{{submitting?'Submitting…':'Submit payout request'}}</button></div>
</form></section>
<section class="mt-8 overflow-hidden rounded-2xl border"><div class="border-b p-5"><h2 class="text-xl font-semibold">Request history</h2><p class="mt-1 text-sm text-gray-500">Status and amount for all payout requests.</p></div>
<div v-if="!requests.length" class="p-8 text-center text-gray-500">You have not requested a payout yet.</div>
<div v-else class="overflow-x-auto"><table class="w-full min-w-[700px] text-left text-sm"><thead class="bg-gray-50 text-gray-500"><tr><th class="p-3">Date</th><th class="p-3">Amount</th><th class="p-3">Method</th><th class="p-3">Destination</th><th class="p-3">Status</th><th class="p-3">Action</th></tr></thead><tbody class="divide-y"><tr v-for="r in requests" :key="r.id"><td class="p-3">{{new Date(r.requested_at).toLocaleDateString('en-KE')}}</td><td class="p-3 font-medium">{{currency(r.amount,r.currency)}}</td><td class="p-3 capitalize">{{r.payout_method.replace('_',' ')}}</td><td class="p-3">{{r.destination_summary}}</td><td class="p-3"><span class="rounded-full px-2.5 py-1 text-xs font-medium capitalize" :class="statuses[r.status]||'bg-gray-100'">{{r.status}}</span><p v-if="r.admin_note" class="mt-1 text-xs text-gray-500">Note: {{r.admin_note}}</p></td><td class="p-3"><button v-if="r.status==='requested'" @click="cancelRequest(r.id)" class="text-red-700 underline">Cancel</button><span v-else class="text-gray-400">—</span></td></tr></tbody></table></div></section>
</div></main>
</template>
