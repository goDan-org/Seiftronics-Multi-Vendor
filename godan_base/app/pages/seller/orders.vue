<script setup lang="ts">
definePageMeta({ layout: 'default' });
useSeoMeta({ title: 'Seller Orders | goDan' });
type OrderItem = { id: string; order_id: string; name: string; unit_price: number; quantity: number; created_at: string };
type Order = { id: string; status: string; created_at: string; shipping_address: Record<string, any> | null; customer_note: string | null; currency: string; total: number };
type Fulfillment = { order_id: string; status: string; shipping_carrier: string | null; tracking_number: string | null; updated_at: string };
type Draft = { status: 'processing'|'shipped'|'delivered'; carrier: string; tracking: string; saving: boolean; error: string };
const supabase = useNuxtApp().$supabase as any;
const loading=ref(true), allowed=ref(false), errorMessage=ref('');
const items=ref<OrderItem[]>([]), orders=ref<Order[]>([]), fulfillments=ref<Fulfillment[]>([]);
const drafts=ref<Record<string,Draft>>({});
const filter=ref('all');
const currency=(amount:number,code='KES')=>new Intl.NumberFormat('en-KE',{style:'currency',currency:code}).format(Number(amount||0));
const filteredItems=computed(()=>filter.value==='all'?items.value:items.value.filter(item=>orders.value.find(order=>order.id===item.order_id)?.status===filter.value));
const grouped=computed(()=>{
 const groups=new Map<string,OrderItem[]>();
 for(const item of filteredItems.value){const group=groups.get(item.order_id)??[];group.push(item);groups.set(item.order_id,group);}
 return [...groups.entries()].map(([id,lines])=>({id,lines,order:orders.value.find(order=>order.id===id),fulfillment:fulfillments.value.find(f=>f.order_id===id)})).sort((a,b)=>(b.order?.created_at??'').localeCompare(a.order?.created_at??''));
});
function addressText(address:Record<string,any>|null){if(!address)return 'No delivery address recorded';return [address.fullName,address.full_name,address.name,address.phone,address.address,address.address_line_1,address.address_line_2,address.city,address.county,address.postal_code].filter(Boolean).join(' · ')||'Delivery details unavailable';}
function draftFor(id:string, f?:Fulfillment){if(!drafts.value[id])drafts.value[id]={status:(f?.status==='shipped'||f?.status==='delivered'?f.status:'processing'),carrier:f?.shipping_carrier||'',tracking:f?.tracking_number||'',saving:false,error:''};return drafts.value[id];}
async function saveFulfillment(id:string,f?:Fulfillment){
 const d=draftFor(id,f);d.error='';
 if((d.status==='shipped'||d.status==='delivered')&&(!d.carrier.trim()||!d.tracking.trim())){d.error='Carrier and tracking number are required for shipment.';return;}
 d.saving=true;
 try{
  const {data,error}=await supabase.rpc('update_seller_fulfillment',{p_order_id:id,p_status:d.status,p_shipping_carrier:d.carrier.trim()||null,p_tracking_number:d.tracking.trim()||null});
  if(error)throw error;
  fulfillments.value=fulfillments.value.filter(x=>x.order_id!==id).concat(data);
 }catch(e:any){d.error=e?.message||'Could not save shipment update.';}
 finally{d.saving=false;}
}
async function load(){
 loading.value=true;errorMessage.value='';
 try{
  const {data:auth,error:authError}=await supabase.auth.getUser();if(authError||!auth.user){await navigateTo('/my-account');return;}
  const {data:profile,error:profileError}=await supabase.from('profiles').select('is_seller').eq('id',auth.user.id).single();if(profileError)throw profileError;
  allowed.value=profile?.is_seller===true;if(!allowed.value)return;
  const {data:ownItems,error:itemError}=await supabase.from('order_items').select('id,order_id,name,unit_price,quantity,created_at').eq('seller_id',auth.user.id).order('created_at',{ascending:false});if(itemError)throw itemError;
  items.value=ownItems??[];const ids=[...new Set(items.value.map(i=>i.order_id))];if(!ids.length){orders.value=[];fulfillments.value=[];return;}
  const {data:ownOrders,error:orderError}=await supabase.from('orders').select('id,status,created_at,shipping_address,customer_note,currency,total').in('id',ids);if(orderError)throw orderError;orders.value=ownOrders??[];
  const {data:ownFulfillments,error:fulfillmentError}=await supabase.from('seller_fulfillments').select('order_id,status,shipping_carrier,tracking_number,updated_at').in('order_id',ids);if(fulfillmentError)throw fulfillmentError;fulfillments.value=ownFulfillments??[];
  for(const order of orders.value)draftFor(order.id,fulfillments.value.find(f=>f.order_id===order.id));
 }catch{errorMessage.value='Orders or fulfillment updates could not load. Ensure checkout and seller-fulfillment migrations are deployed.';}
 finally{loading.value=false;}
}
onMounted(load);
</script>
<template>
<main class="mx-auto max-w-6xl px-4 py-8">
<header class="mb-8 flex flex-wrap items-center justify-between gap-4"><div><p class="text-sm font-semibold uppercase tracking-wide text-primary">Seller portal</p><h1 class="mt-1 text-3xl font-bold">Orders & fulfillment</h1><p class="mt-2 text-gray-600">Prepare paid orders and update your own shipment status and tracking details.</p></div><div class="flex flex-wrap gap-2"><NuxtLink to="/seller/earnings" class="rounded-lg border px-4 py-2 font-medium hover:bg-gray-50">Earnings</NuxtLink><NuxtLink to="/seller/products" class="rounded-lg border px-4 py-2 font-medium hover:bg-gray-50">Manage products</NuxtLink></div></header>
<div v-if="loading" class="rounded-xl border p-8 text-gray-500">Loading seller orders…</div>
<div v-else-if="!allowed" class="rounded-xl border bg-gray-50 p-6"><h2 class="font-semibold text-lg">Seller access required</h2><p class="mt-2 text-sm text-gray-600">Seller order tools are available after your seller account is approved.</p><NuxtLink to="/sell" class="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-white">Apply to sell</NuxtLink></div>
<div v-else>
<p v-if="errorMessage" class="mb-4 rounded-lg bg-red-50 p-4 text-sm text-red-700">{{errorMessage}}</p>
<div class="mb-6 flex flex-wrap gap-2"><button v-for="status in ['all','pending','paid','cancelled','refunded']" :key="status" @click="filter=status" class="rounded-full border px-4 py-2 text-sm capitalize" :class="filter===status?'bg-primary text-white border-primary':'bg-white hover:bg-gray-50'">{{status}}</button></div>
<div v-if="!grouped.length&&!errorMessage" class="rounded-xl border border-dashed p-10 text-center"><h2 class="font-semibold text-lg">No orders yet</h2><p class="mt-2 text-sm text-gray-600">Orders containing your products will appear here after customers purchase.</p></div>
<div class="space-y-5"><article v-for="group in grouped" :key="group.id" class="overflow-hidden rounded-2xl border bg-white shadow-sm">
<div class="flex flex-wrap items-start justify-between gap-4 border-b bg-gray-50 p-5"><div><p class="text-xs text-gray-500">Order</p><h2 class="mt-1 font-semibold break-all">{{group.id}}</h2><p class="mt-1 text-sm text-gray-500">{{group.order?.created_at?new Date(group.order.created_at).toLocaleString():''}}</p></div><span class="rounded-full bg-gray-100 px-3 py-1 text-sm font-medium capitalize">Payment: {{group.order?.status||'unknown'}}</span></div>
<div class="p-5"><div class="divide-y"><div v-for="line in group.lines" :key="line.id" class="flex flex-wrap justify-between gap-3 py-3"><div><p class="font-medium">{{line.name}}</p><p class="text-sm text-gray-500">Qty {{line.quantity}} × {{currency(line.unit_price,group.order?.currency||'KES')}}</p></div><p class="font-semibold">{{currency(line.unit_price*line.quantity,group.order?.currency||'KES')}}</p></div></div>
<div class="mt-4 grid gap-4 border-t pt-4 md:grid-cols-2"><div><p class="text-xs font-semibold uppercase tracking-wide text-gray-500">Delivery details</p><p class="mt-1 text-sm">{{addressText(group.order?.shipping_address||null)}}</p></div><div v-if="group.order?.customer_note"><p class="text-xs font-semibold uppercase tracking-wide text-gray-500">Customer note</p><p class="mt-1 text-sm">{{group.order.customer_note}}</p></div></div>
<section v-if="group.order?.status==='paid'" class="mt-5 rounded-xl border bg-gray-50 p-4"><div class="flex flex-wrap items-center justify-between gap-3"><h3 class="font-semibold">Shipment for your items</h3><span class="text-sm capitalize text-gray-600">Current: {{group.fulfillment?.status||'pending'}}</span></div>
<div class="mt-4 grid gap-3 sm:grid-cols-2"><label class="text-sm">Fulfillment status<select v-model="draftFor(group.id,group.fulfillment).status" class="mt-1 block w-full rounded-md border bg-white p-2"><option value="processing">Processing</option><option value="shipped">Shipped</option><option value="delivered">Delivered</option></select></label><label class="text-sm">Carrier / delivery provider<input v-model="draftFor(group.id,group.fulfillment).carrier" class="mt-1 block w-full rounded-md border bg-white p-2" placeholder="e.g. G4S, Fargo, rider"></label><label class="text-sm sm:col-span-2">Tracking / delivery reference<input v-model="draftFor(group.id,group.fulfillment).tracking" class="mt-1 block w-full rounded-md border bg-white p-2" placeholder="Enter tracking or delivery reference"></label></div>
<p v-if="draftFor(group.id,group.fulfillment).error" class="mt-3 rounded bg-red-50 p-2 text-sm text-red-700">{{draftFor(group.id,group.fulfillment).error}}</p><button @click="saveFulfillment(group.id,group.fulfillment)" :disabled="draftFor(group.id,group.fulfillment).saving" class="mt-4 rounded-lg bg-primary px-4 py-2 font-medium text-white disabled:opacity-60">{{draftFor(group.id,group.fulfillment).saving?'Saving…':'Save shipment update'}}</button><p class="mt-2 text-xs text-gray-500">Only paid orders can be updated. Shipment details are saved for your seller account.</p></section>
</div></article></div></div>
</main>
</template>