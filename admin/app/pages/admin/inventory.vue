<script setup lang="ts">
definePageMeta({layout:false});
type Product={id:string;name:string;stock:number;status:string};
type Movement={id:string;delta:number;stock_before:number;stock_after:number;reason:string;created_at:string;products?:{name:string}|null};
const supabase=useNuxtApp().$supabase;
const checking=ref(true),allowed=ref(false),loading=ref(false),saving=ref(false);
const error=ref(''),notice=ref('');
const products=ref<Product[]>([]),movements=ref<Movement[]>([]);
const selectedId=ref(''),delta=ref(''),reason=ref('');
const selectedProduct=computed(()=>products.value.find(p=>p.id===selectedId.value));
async function load(){
 if(!supabase)return;
 loading.value=true;
 const [p,m]=await Promise.all([
  supabase.from('products').select('id,name,stock,status').order('name'),
  supabase.from('inventory_movements').select('id,delta,stock_before,stock_after,reason,created_at,products(name)').order('created_at',{ascending:false}).limit(30)
 ]);
 if(p.error)error.value=p.error.message;else products.value=(p.data||[]) as Product[];
 if(m.error)error.value ||= m.error.message;else movements.value=(m.data||[]) as Movement[];
 loading.value=false;
}
onMounted(async()=>{
 if(!supabase){error.value='Supabase is not configured.';checking.value=false;return;}
 const {data:userData,error:authError}=await supabase.auth.getUser();
 if(authError||!userData.user){await navigateTo('/my-account');return;}
 const {data:role,error:roleError}=await supabase.rpc('is_godan_admin');
 if(roleError){error.value='Admin permissions could not be verified. Apply the admin and inventory migrations.';checking.value=false;return;}
 allowed.value=role===true;checking.value=false;if(allowed.value)await load();
});
async function adjust(){
 if(!supabase)return;
 const amount=Number(delta.value);
 if(!Number.isInteger(amount)||amount===0||!selectedId.value||reason.value.trim().length<3){error.value='Select a product, enter a whole-number adjustment, and add a reason.';return;}
 saving.value=true;error.value='';notice.value='';
 const {data,error:rpcError}=await supabase.rpc('admin_adjust_stock',{p_product_id:selectedId.value,p_delta:amount,p_reason:reason.value.trim()});
 if(rpcError)error.value=rpcError.message;
 else{notice.value='Stock adjusted successfully.';delta.value='';reason.value='';await load();}
 saving.value=false;
}
</script>
<template>
 <main class="min-h-screen bg-slate-950 text-slate-100">
  <div v-if="checking" class="grid min-h-screen place-items-center text-slate-400">Checking access…</div>
  <div v-else-if="!allowed" class="grid min-h-screen place-items-center p-6"><section class="max-w-md rounded-xl border border-slate-800 bg-slate-900 p-7 text-center"><h1 class="font-semibold text-xl">Admin access required</h1><p class="mt-2 text-sm text-slate-400">{{error||'You are not authorized to manage stock.'}}</p><NuxtLink to="/admin" class="mt-5 inline-block rounded-lg bg-violet-600 px-4 py-2">Admin home</NuxtLink></section></div>
  <div v-else class="mx-auto max-w-7xl p-4 py-8 sm:px-6">
   <header class="mb-7"><NuxtLink to="/admin" class="text-sm text-violet-400">← Admin dashboard</NuxtLink><h1 class="mt-2 text-2xl font-bold">Inventory control</h1><p class="mt-1 text-sm text-slate-400">Stock levels and traceable adjustments</p></header>
   <div v-if="error" class="mb-4 rounded-lg border border-rose-900 bg-rose-950/40 p-3 text-sm text-rose-300">{{error}}</div><div v-if="notice" class="mb-4 rounded-lg border border-emerald-900 bg-emerald-950/40 p-3 text-sm text-emerald-300">{{notice}}</div>
   <section class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
    <div class="rounded-xl border border-slate-800 bg-slate-900 p-4"><h2 class="mb-4 font-semibold">Stock overview <span class="text-slate-400">({{products.length}} products)</span></h2><div v-if="loading" class="py-8 text-center text-slate-400">Loading…</div><div v-else class="overflow-x-auto"><table class="w-full min-w-[400px] text-sm"><thead class="text-slate-400"><tr><th class="p-2 text-left">Product</th><th class="p-2 text-right">Stock</th><th class="p-2 text-left">Status</th></tr></thead><tbody><tr v-for="p in products" :key="p.id" class="border-t border-slate-800"><td class="p-2">{{p.name}}</td><td class="p-2 text-right" :class="p.stock<5?'text-amber-300 font-semibold':''">{{p.stock}}</td><td class="p-2">{{p.status}}</td></tr></tbody></table></div></div>
    <form @submit.prevent="adjust" class="h-fit rounded-xl border border-slate-800 bg-slate-900 p-4"><h2 class="font-semibold">Adjust stock</h2><label class="mt-4 grid gap-1 text-sm">Product<select v-model="selectedId" required class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"><option value="">Choose product…</option><option v-for="p in products" :key="p.id" :value="p.id">{{p.name}} · current {{p.stock}}</option></select></label><p v-if="selectedProduct" class="mt-2 text-xs text-slate-400">Current stock: {{selectedProduct.stock}}</p><label class="mt-4 grid gap-1 text-sm">Change quantity (+ restock, − remove)<input v-model="delta" type="number" step="1" required placeholder="e.g. 5 or -2" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"/></label><label class="mt-4 grid gap-1 text-sm">Reason<textarea v-model="reason" required minlength="3" maxlength="500" rows="3" placeholder="e.g. Received supplier delivery" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"></textarea></label><button :disabled="saving" class="mt-4 w-full rounded-lg bg-violet-600 px-4 py-2.5 font-semibold disabled:opacity-50">{{saving?'Saving adjustment…':'Save adjustment'}}</button></form>
   </section>
   <section class="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-4"><h2 class="mb-3 font-semibold">Recent stock movements</h2><div v-if="movements.length===0" class="py-6 text-sm text-slate-400">No adjustments logged yet.</div><div v-else class="overflow-x-auto"><table class="w-full min-w-[650px] text-sm"><thead class="text-slate-400"><tr><th class="p-2 text-left">Date</th><th class="p-2 text-left">Product</th><th class="p-2 text-right">Change</th><th class="p-2 text-right">Before</th><th class="p-2 text-right">After</th><th class="p-2 text-left">Reason</th></tr></thead><tbody><tr v-for="m in movements" :key="m.id" class="border-t border-slate-800"><td class="p-2">{{new Date(m.created_at).toLocaleString()}}</td><td class="p-2">{{m.products?.name||'Product'}}</td><td class="p-2 text-right" :class="m.delta>0?'text-emerald-300':'text-amber-300'">{{m.delta>0?'+':''}}{{m.delta}}</td><td class="p-2 text-right">{{m.stock_before}}</td><td class="p-2 text-right">{{m.stock_after}}</td><td class="p-2">{{m.reason}}</td></tr></tbody></table></div></section>
  </div>
 </main>
</template>