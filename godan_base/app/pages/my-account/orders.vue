<script setup lang="ts">
definePageMeta({ layout: 'default' });
useSeoMeta({ title: 'My Orders | goDan' });

type Order = { id: string; status: string; created_at: string; subtotal: number; shipping: number; total: number; currency: string; shipping_address: Record<string, any> | null; customer_note: string | null };
type Item = { id: string; order_id: string; seller_id: string; name: string; unit_price: number; quantity: number };
type Payment = { order_id: string; status: string; provider: string; provider_reference: string | null };
type Shipment = { order_id: string; seller_id: string; status: string; shipping_carrier: string | null; tracking_number: string | null; updated_at: string };
type DeliveryShipment = {id:string;order_id:string;status:string;courier:string|null;tracking_number:string|null;estimated_delivery:string|null;updated_at:string};
type DeliveryEvent = {id:string;shipment_id:string;status:string;note:string|null;created_at:string};
const supabase = useNuxtApp().$supabase as any;
const loading = ref(true), errorMessage = ref('');
const orders = ref<Order[]>([]);
const items = ref<Item[]>([]);
const payments = ref<Payment[]>([]);
const shipments = ref<Shipment[]>([]);
const deliveryShipments = ref<DeliveryShipment[]>([]);
const deliveryEvents = ref<DeliveryEvent[]>([]);
const filter = ref('all');
const currency = (amount:number, code='KES') => new Intl.NumberFormat('en-KE',{style:'currency',currency:code}).format(Number(amount||0));
const filteredOrders = computed(()=>filter.value==='all'?orders.value:orders.value.filter(o=>o.status===filter.value));
const linesFor = (orderId:string)=>items.value.filter(i=>i.order_id===orderId);
const paymentFor = (orderId:string)=>payments.value.find(p=>p.order_id===orderId);
const shipmentsFor = (orderId:string)=>shipments.value.filter(s=>s.order_id===orderId);
const deliveryFor = (orderId:string)=>deliveryShipments.value.filter(s=>s.order_id===orderId);
const eventsFor = (shipmentId:string)=>deliveryEvents.value.filter(e=>e.shipment_id===shipmentId).sort((a,b)=>new Date(a.created_at).getTime()-new Date(b.created_at).getTime());
const addressText = (address:Record<string,any>|null)=>address?[address.fullName,address.phone,address.address,address.city,address.county].filter(Boolean).join(' · '):'No delivery address recorded';
async function load(){
 loading.value=true;errorMessage.value='';
 try{
  const {data:auth,error:authError}=await supabase.auth.getUser();
  if(authError||!auth.user){await navigateTo('/my-account');return;}
  const {data:ownOrders,error:ordersError}=await supabase.from('orders').select('id,status,created_at,subtotal,shipping,total,currency,shipping_address,customer_note').order('created_at',{ascending:false});
  if(ordersError)throw ordersError;
  orders.value=ownOrders??[];
  const ids=orders.value.map(o=>o.id);
  if(!ids.length){items.value=[];payments.value=[];shipments.value=[];deliveryShipments.value=[];deliveryEvents.value=[];return;}
  const [itemResult,paymentResult,shipmentResult,deliveryResult]=await Promise.all([
   supabase.from('order_items').select('id,order_id,seller_id,name,unit_price,quantity').in('order_id',ids),
   supabase.from('payments').select('order_id,status,provider,provider_reference').in('order_id',ids),
   supabase.from('seller_fulfillments').select('order_id,seller_id,status,shipping_carrier,tracking_number,updated_at').in('order_id',ids),
   supabase.from('shipments').select('id,order_id,status,courier,tracking_number,estimated_delivery,updated_at').in('order_id',ids)
  ]);
  if(itemResult.error)throw itemResult.error;if(paymentResult.error)throw paymentResult.error;if(shipmentResult.error)throw shipmentResult.error;if(deliveryResult.error)throw deliveryResult.error;
  items.value=itemResult.data??[];payments.value=paymentResult.data??[];shipments.value=shipmentResult.data??[];deliveryShipments.value=deliveryResult.data??[];
  const shipmentIds=deliveryShipments.value.map(s=>s.id);
  if(shipmentIds.length){const {data:eventData,error:eventError}=await supabase.from('shipment_events').select('id,shipment_id,status,note,created_at').in('shipment_id',shipmentIds);if(eventError)throw eventError;deliveryEvents.value=eventData??[];}else deliveryEvents.value=[];
 }catch(e:any){errorMessage.value=e?.message||'Your orders could not be loaded. Please try again.';}
 finally{loading.value=false;}
}
onMounted(load);
</script>

<template>
<main class="mx-auto max-w-5xl px-4 py-8">
<header class="mb-8 flex flex-wrap items-center justify-between gap-4">
 <div><p class="text-sm font-semibold uppercase tracking-wide text-primary">Customer account</p><h1 class="mt-1 text-3xl font-bold">My orders</h1><p class="mt-2 text-gray-600">Review purchases, payment status and delivery updates.</p></div>
 <NuxtLink to="/marketplace" class="rounded-lg border px-4 py-2 font-medium hover:bg-gray-50">Continue shopping</NuxtLink>
</header>
<div v-if="loading" class="rounded-xl border p-8 text-gray-500">Loading your orders…</div>
<div v-else-if="errorMessage" class="rounded-xl border bg-red-50 p-6 text-red-700"><p>{{errorMessage}}</p><button @click="load" class="mt-3 rounded-lg border px-4 py-2">Retry</button></div>
<div v-else>
<div class="mb-6 flex flex-wrap gap-2"><button v-for="status in ['all','pending','paid','cancelled','refunded']" :key="status" @click="filter=status" class="rounded-full border px-4 py-2 text-sm capitalize" :class="filter===status?'bg-primary text-white border-primary':'bg-white hover:bg-gray-50'">{{status}}</button></div>
<div v-if="!filteredOrders.length" class="rounded-xl border border-dashed p-10 text-center"><h2 class="text-lg font-semibold">No orders found</h2><p class="mt-2 text-gray-600">Your purchases will appear here after checkout.</p><NuxtLink to="/marketplace" class="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-white">Explore marketplace</NuxtLink></div>
<div class="space-y-5">
<article v-for="order in filteredOrders" :key="order.id" class="overflow-hidden rounded-2xl border bg-white shadow-sm">
<header class="flex flex-wrap items-start justify-between gap-4 border-b bg-gray-50 p-5">
<div><p class="text-xs text-gray-500">Order number</p><h2 class="mt-1 break-all font-semibold">{{order.id}}</h2><p class="mt-1 text-sm text-gray-500">{{new Date(order.created_at).toLocaleString()}}</p></div>
<div class="flex flex-wrap gap-2"><span class="rounded-full bg-gray-100 px-3 py-1 text-sm capitalize">Order: {{order.status}}</span><span class="rounded-full bg-gray-100 px-3 py-1 text-sm capitalize">Payment: {{paymentFor(order.id)?.status||'unknown'}}</span></div>
</header>
<div class="p-5">
<div class="divide-y"><div v-for="line in linesFor(order.id)" :key="line.id" class="flex flex-wrap justify-between gap-3 py-3"><div><p class="font-medium">{{line.name}}</p><p class="text-sm text-gray-500">{{line.quantity}} × {{currency(line.unit_price,order.currency)}}</p></div><p class="font-semibold">{{currency(line.unit_price*line.quantity,order.currency)}}</p></div></div>
<div class="mt-4 grid gap-4 border-t pt-4 sm:grid-cols-2"><div><p class="text-xs font-semibold uppercase tracking-wide text-gray-500">Delivery address</p><p class="mt-1 text-sm">{{addressText(order.shipping_address)}}</p></div><div v-if="order.customer_note"><p class="text-xs font-semibold uppercase tracking-wide text-gray-500">Note to seller</p><p class="mt-1 text-sm">{{order.customer_note}}</p></div></div>
<div class="mt-4 flex flex-wrap justify-between gap-2 border-t pt-4 text-sm"><span>Subtotal {{currency(order.subtotal,order.currency)}} · Shipping {{currency(order.shipping,order.currency)}}</span><span class="text-lg font-bold">Total {{currency(order.total,order.currency)}}</span></div>
<section v-if="deliveryFor(order.id).length" class="mt-5 rounded-xl border bg-gray-50 p-4"><h3 class="font-semibold">goDan delivery tracking</h3><div v-for="shipment in deliveryFor(order.id)" :key="shipment.id" class="mt-3 rounded-lg border bg-white p-3"><div class="flex flex-wrap items-center justify-between gap-2"><span class="font-medium capitalize">{{shipment.status.replaceAll('_',' ')}}</span><span v-if="shipment.estimated_delivery" class="text-xs text-gray-500">ETA {{shipment.estimated_delivery}}</span></div><p v-if="shipment.courier" class="mt-2 text-sm">Courier: {{shipment.courier}}</p><p v-if="shipment.tracking_number" class="text-sm">Tracking: <span class="font-medium break-all">{{shipment.tracking_number}}</span></p><ol v-if="eventsFor(shipment.id).length" class="mt-3 space-y-2 border-l-2 pl-4"><li v-for="event in eventsFor(shipment.id)" :key="event.id" class="relative"><span class="absolute -left-[21px] top-1 h-2 w-2 rounded-full bg-violet-600"></span><p class="text-sm font-medium capitalize">{{event.status.replaceAll('_',' ')}}</p><p v-if="event.note" class="text-xs text-gray-600">{{event.note}}</p><p class="text-xs text-gray-400">{{new Date(event.created_at).toLocaleString()}}</p></li></ol></div></section>
<section class="mt-5 rounded-xl border bg-gray-50 p-4"><h3 class="font-semibold">Delivery tracking</h3>
<div v-if="!shipmentsFor(order.id).length" class="mt-2 text-sm text-gray-600">Your sellers haven't added tracking details yet. Check back for updates.</div>
<div v-else class="mt-3 space-y-3">
<div v-for="shipment in shipmentsFor(order.id)" :key="shipment.seller_id" class="rounded-lg border bg-white p-3">
<div class="flex flex-wrap items-center justify-between gap-2"><span class="font-medium">Shipment update</span><span class="rounded-full bg-gray-100 px-2 py-1 text-sm capitalize">{{shipment.status}}</span></div>
<p v-if="shipment.shipping_carrier" class="mt-2 text-sm">Carrier: {{shipment.shipping_carrier}}</p>
<p v-if="shipment.tracking_number" class="text-sm">Tracking / delivery reference: <span class="font-medium break-all">{{shipment.tracking_number}}</span></p>
<p class="mt-1 text-xs text-gray-500">Updated {{new Date(shipment.updated_at).toLocaleString()}}</p>
</div>
</div>
</section>
</div></article>
</div>
</div>
</main>
</template>
