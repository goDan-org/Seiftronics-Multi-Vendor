<script setup lang="ts">
definePageMeta({ layout: false });
type Category = { id: string; name: string };
type Product = {
  id: string; name: string; slug: string; price: number; compare_at_price: number | null;
  stock: number; status: 'draft' | 'active' | 'archived'; category_id: string | null;
  description: string | null; created_at: string;
};
const supabase = useNuxtApp().$supabase;
const checking = ref(true), allowed = ref(false), loading = ref(false), saving = ref(false);
const message = ref(''), error = ref('');
const products = ref<Product[]>([]), categories = ref<Category[]>([]);
const search = ref(''), showForm = ref(false), editingId = ref<string | null>(null);
const form = reactive({ name: '', category_id: '', description: '', price: '', compare_at_price: '', stock: '0', status: 'draft' as Product['status'] });
const filteredProducts = computed(() => products.value.filter(p => p.name.toLowerCase().includes(search.value.toLowerCase())));
function resetForm() { editingId.value=null; form.name=''; form.category_id=''; form.description=''; form.price=''; form.compare_at_price=''; form.stock='0'; form.status='draft'; }
function startEdit(p: Product) { editingId.value=p.id; form.name=p.name; form.category_id=p.category_id||''; form.description=p.description||''; form.price=String(p.price); form.compare_at_price=p.compare_at_price===null?'':String(p.compare_at_price); form.stock=String(p.stock); form.status=p.status; showForm.value=true; }
async function loadData() {
  if (!supabase) return;
  loading.value=true; error.value='';
  const [productResult, categoryResult] = await Promise.all([
    supabase.from('products').select('id,name,slug,price,compare_at_price,stock,status,category_id,description,created_at').order('created_at',{ascending:false}),
    supabase.from('categories').select('id,name').order('name'),
  ]);
  if(productResult.error) error.value=productResult.error.message; else products.value=(productResult.data ?? []) as Product[];
  if(categoryResult.error) error.value ||= categoryResult.error.message; else categories.value=(categoryResult.data ?? []) as Category[];
  loading.value=false;
}
onMounted(async () => {
  if(!supabase) { error.value='Supabase is not configured.'; checking.value=false; return; }
  const {data:authData,error:authError}=await supabase.auth.getUser();
  if(authError || !authData.user){ await navigateTo('/my-account'); return; }
  const {data:roleData,error:roleError}=await supabase.rpc('is_godan_admin');
  if(roleError){error.value='Could not check admin permissions. Apply the admin SQL migration first.';checking.value=false;return;}
  allowed.value=roleData===true; checking.value=false;
  if(allowed.value) await loadData();
});
async function saveProduct(){
  if(!supabase)return;
  error.value='';message.value='';
  const price=Number(form.price), stock=Number(form.stock), compare=form.compare_at_price===''?null:Number(form.compare_at_price);
  if(!form.name.trim() || !Number.isFinite(price) || price<0 || !Number.isInteger(stock) || stock<0 || (compare!==null && (!Number.isFinite(compare)||compare<0))){error.value='Check product name, price and stock values.';return;}
  saving.value=true;
  const {data:authData}=await supabase.auth.getUser();
  if(!authData.user){error.value='Please sign in again.';saving.value=false;return;}
  let saveError;
  if(editingId.value){
    const {error:err}=await supabase.from('products').update({name:form.name.trim(),category_id:form.category_id||null,description:form.description.trim()||null,price,compare_at_price:compare,stock,status:form.status,updated_at:new Date().toISOString()}).eq('id',editingId.value);
    saveError=err;
  } else {
    const slugBase=form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
    const slug=slugBase+'-'+crypto.randomUUID().slice(0,8);
    const {error:err}=await supabase.from('products').insert({seller_id:authData.user.id,name:form.name.trim(),slug,category_id:form.category_id||null,description:form.description.trim()||null,price,compare_at_price:compare,stock,status:form.status});
    saveError=err;
  }
  if(saveError) error.value=saveError.message;
  else {message.value=editingId.value?'Product updated.':'Product created.';showForm.value=false;resetForm();await loadData();}
  saving.value=false;
}
async function changeStatus(product:Product){
  if(!supabase)return;
  const next:Product['status']=product.status==='active'?'draft':'active';
  const {error:editError}=await supabase.from('products').update({status:next,updated_at:new Date().toISOString()}).eq('id',product.id);
  if(editError)error.value=editError.message;else await loadData();
}
</script>
<template>
  <main class="min-h-screen bg-slate-950 text-slate-100">
    <div v-if="checking" class="grid min-h-screen place-items-center text-slate-400">Checking admin permissions…</div>
    <div v-else-if="!allowed" class="grid min-h-screen place-items-center p-6">
      <section class="max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
        <h1 class="text-xl font-semibold">Admin access required</h1>
        <p class="mt-2 text-sm text-slate-400">{{ error || 'Your account is not authorized to manage products.' }}</p>
        <NuxtLink to="/admin" class="mt-5 inline-block rounded-lg bg-violet-600 px-4 py-2">Admin home</NuxtLink>
      </section>
    </div>
    <div v-else class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header class="flex flex-wrap items-center justify-between gap-4">
        <div><NuxtLink to="/admin" class="text-sm text-violet-400">← Admin dashboard</NuxtLink><h1 class="mt-2 text-2xl font-bold">Products</h1><p class="mt-1 text-sm text-slate-400">Catalog inventory and publishing</p></div>
        <button @click="showForm=!showForm" class="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold hover:bg-violet-500">{{showForm?'Close form':'＋ Add product'}}</button>
      </header>
      <div v-if="error" class="mt-5 rounded-lg border border-rose-900 bg-rose-950/50 p-3 text-sm text-rose-300">{{error}}</div>
      <div v-if="message" class="mt-5 rounded-lg border border-emerald-900 bg-emerald-950/50 p-3 text-sm text-emerald-300">{{message}}</div>
      <form v-if="showForm" @submit.prevent="saveProduct" class="mt-6 grid gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 md:grid-cols-2">
        <label class="grid gap-1 text-sm">Product name<input v-model="form.name" required maxlength="180" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"/></label>
        <label class="grid gap-1 text-sm">Category<select v-model="form.category_id" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"><option value="">Uncategorized</option><option v-for="c in categories" :key="c.id" :value="c.id">{{c.name}}</option></select></label>
        <label class="grid gap-1 text-sm">Selling price (KES)<input v-model="form.price" type="number" min="0" step="0.01" required class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"/></label>
        <label class="grid gap-1 text-sm">Compare-at price (KES)<input v-model="form.compare_at_price" type="number" min="0" step="0.01" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"/></label>
        <label class="grid gap-1 text-sm">Initial stock<input v-model="form.stock" type="number" min="0" step="1" required class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"/></label>
        <label class="grid gap-1 text-sm">Status<select v-model="form.status" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"><option value="draft">Draft</option><option value="active">Published</option><option value="archived">Archived</option></select></label>
        <label class="grid gap-1 text-sm md:col-span-2">Description<textarea v-model="form.description" rows="4" maxlength="10000" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"></textarea></label>
        <div class="flex flex-wrap gap-2 md:col-span-2"><button :disabled="saving" type="submit" class="rounded-lg bg-violet-600 px-4 py-2 font-semibold disabled:opacity-50">{{saving?'Saving…':(editingId?'Update product':'Save product')}}</button><button type="button" @click="resetForm" class="rounded-lg border border-slate-700 px-4 py-2">Reset form</button></div>
      </form>
      <section class="mt-6 rounded-2xl border border-slate-800 bg-slate-900">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4"><h2 class="font-semibold">Catalog <span class="text-slate-400">({{products.length}})</span></h2><input v-model="search" placeholder="Search products…" class="w-full max-w-sm rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"/></div>
        <div v-if="loading" class="p-8 text-center text-slate-400">Loading products…</div>
        <div v-else-if="filteredProducts.length===0" class="p-8 text-center text-slate-400">No matching products. Add your first product above.</div>
        <div v-else class="overflow-x-auto"><table class="w-full min-w-[720px] text-left text-sm"><thead class="text-slate-400"><tr><th class="p-3 font-medium">Product</th><th class="p-3 font-medium">Price</th><th class="p-3 font-medium">Stock</th><th class="p-3 font-medium">Status</th><th class="p-3 font-medium">Actions</th></tr></thead><tbody><tr v-for="p in filteredProducts" :key="p.id" class="border-t border-slate-800"><td class="p-3 font-medium">{{p.name}}<div class="text-xs text-slate-500">{{p.slug}}</div></td><td class="p-3">KSh {{Number(p.price).toLocaleString('en-KE')}}</td><td class="p-3" :class="p.stock<5?'text-amber-300':''">{{p.stock}}</td><td class="p-3"><span class="rounded-full px-2 py-1 text-xs" :class="p.status==='active'?'bg-emerald-950 text-emerald-300':'bg-slate-800 text-slate-300'">{{p.status}}</span></td><td class="p-3"><div class="flex flex-wrap gap-2"><button @click="startEdit(p)" class="rounded-md border border-slate-700 px-3 py-1.5 hover:border-violet-500">Edit</button><button v-if="p.status!=='archived'" @click="changeStatus(p)" class="rounded-md border border-slate-700 px-3 py-1.5 hover:border-violet-500">{{p.status==='active'?'Unpublish':'Publish'}}</button></div></td></tr></tbody></table></div>
      </section>
    </div>
  </main>
</template>
