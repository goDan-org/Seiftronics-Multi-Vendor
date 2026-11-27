<script setup lang="ts">
definePageMeta({ layout: 'admin' });
type Category = { id: string; name: string };
type Product = {
  id: string; name: string; slug: string; price: number; compare_at_price: number | null;
  stock: number; status: 'draft' | 'active' | 'archived'; category_id: string | null;
  description: string | null; created_at: string; image_urls: string[]; admin_rating: number | null; admin_rating_count: number | null; admin_rating_is_sample: boolean;
};
const supabase = useNuxtApp().$supabase as any;
const checking = ref(true), allowed = ref(false), loading = ref(false), saving = ref(false);
const message = ref(''), error = ref('');
const products = ref<Product[]>([]), categories = ref<Category[]>([]);
const search = ref(''), statusFilter = ref('all'), categoryFilter = ref('all'), showForm = ref(false), editingId = ref<string | null>(null);
const selectedIds = ref<string[]>([]), bulkStatus = ref(''), bulkCategory = ref('');
const selectedImages = ref<File[]>([]), imagePreviews = ref<string[]>([]);
const form = reactive({ name: '', category_id: '', description: '', price: '', compare_at_price: '', stock: '0', status: 'draft' as Product['status'], admin_rating: '4.7', admin_rating_count: '12' });
const filteredProducts = computed(() => products.value.filter(p => p.name.toLowerCase().includes(search.value.toLowerCase()) && (statusFilter.value==='all'||p.status===statusFilter.value) && (categoryFilter.value==='all'||p.category_id===categoryFilter.value)));
const selectedProducts = computed(() => products.value.filter(p => selectedIds.value.includes(p.id)));
const activeCount = computed(() => products.value.filter(p=>p.status==='active').length);
const draftCount = computed(() => products.value.filter(p=>p.status==='draft').length);
const lowStockCount = computed(() => products.value.filter(p=>p.stock>0&&p.stock<5).length);
const allFilteredSelected = computed(() => filteredProducts.value.length>0&&filteredProducts.value.every(p=>selectedIds.value.includes(p.id)));
function toggleSelectAllFiltered(){ if(allFilteredSelected.value) selectedIds.value=selectedIds.value.filter(id=>!filteredProducts.value.some(p=>p.id===id)); else selectedIds.value=[...new Set([...selectedIds.value,...filteredProducts.value.map(p=>p.id)])]; }
function toggleSelected(id:string,checked:boolean){selectedIds.value=checked?[...new Set([...selectedIds.value,id])]:selectedIds.value.filter(x=>x!==id);}
async function applyBulkChanges(){ if(!supabase||!selectedIds.value.length)return; error.value='';message.value='';const fields:any={updated_at:new Date().toISOString()};if(bulkCategory.value)fields.category_id=bulkCategory.value;if(bulkStatus.value)fields.status=bulkStatus.value;if(Object.keys(fields).length===1){error.value='Choose a category or status to apply.';return;}if(bulkStatus.value==='active'){const invalid=selectedProducts.value.filter(p=>!p.image_urls?.length||p.stock<=0);if(invalid.length){error.value=`Cannot publish ${invalid.length} selected item(s): each needs an image and stock. Remove them from selection or fix them first.`;return;}}loading.value=true;let updated=0;for(const id of selectedIds.value){const {error:err}=await supabase.from('products').update(fields).eq('id',id);if(!err)updated++;else error.value ||= err.message;}message.value=`Updated ${updated} of ${selectedIds.value.length} selected products.`;selectedIds.value=[];bulkStatus.value='';bulkCategory.value='';await loadData();loading.value=false; }
function resetForm() { imagePreviews.value.forEach(url=>URL.revokeObjectURL(url)); imagePreviews.value=[]; selectedImages.value=[]; editingId.value=null; form.name=''; form.category_id=''; form.description=''; form.price=''; form.compare_at_price=''; form.stock='0'; form.status='draft'; form.admin_rating='4.7'; form.admin_rating_count='12'; }
function selectImages(event: Event) { const input=event.target as HTMLInputElement; const files=Array.from(input.files||[]); input.value=''; if(files.length>5){error.value='Choose up to 5 images at a time.';return;} const invalid=files.find(file=>!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024); if(invalid){error.value='Images must be JPG, PNG or WebP and no larger than 5 MB each.';return;} imagePreviews.value.forEach(url=>URL.revokeObjectURL(url));selectedImages.value=files;imagePreviews.value=files.map(file=>URL.createObjectURL(file));error.value=''; }
async function uploadImages(productId:string,userId:string,files:File[]) { if(!files.length)return ''; const bucket=supabase.storage.from('product-images'); const startOrder=products.value.find(p=>p.id===productId)?.image_urls.length||0; for(let i=0;i<files.length;i++){const file=files[i];if(!file)continue;const ext=file.name.split('.').pop()?.toLowerCase()||'jpg';const path=`admin/${userId}/${productId}/${crypto.randomUUID()}.${ext}`;const {error:uploadError}=await bucket.upload(path,file,{contentType:file.type,upsert:false});if(uploadError)return uploadError.message;const {error:metaError}=await supabase.from('product_images').insert({product_id:productId,storage_path:path,alt_text:form.name.trim(),sort_order:startOrder+i});if(metaError){await bucket.remove([path]);return metaError.message;}}return ''; }
function startEdit(p: Product) { resetForm(); editingId.value=p.id; form.name=p.name; form.category_id=p.category_id||''; form.description=p.description||''; form.price=String(p.price); form.compare_at_price=p.compare_at_price===null?'':String(p.compare_at_price); form.stock=String(p.stock); form.status=p.status; form.admin_rating=String(p.admin_rating ?? 4.7); form.admin_rating_count=String(p.admin_rating_count ?? 12); showForm.value=true; }
async function loadData() {
  if (!supabase) return;
  loading.value=true; error.value='';
  const [productResult, categoryResult] = await Promise.all([
    supabase.from('products').select('id,name,slug,price,compare_at_price,stock,status,category_id,description,created_at,admin_rating,admin_rating_count,admin_rating_is_sample,product_images(storage_path,sort_order)').order('created_at',{ascending:false}),
    supabase.from('categories').select('id,name').order('name'),
  ]);
  if(productResult.error) error.value=productResult.error.message; else products.value=(productResult.data ?? []).map((row:any)=>({...row,image_urls:(row.product_images||[]).sort((a:any,b:any)=>a.sort_order-b.sort_order).map((img:any)=>supabase.storage.from('product-images').getPublicUrl(img.storage_path).data.publicUrl)})) as Product[];
  if(categoryResult.error) error.value ||= categoryResult.error.message; else categories.value=(categoryResult.data ?? []) as Category[];
  loading.value=false;
}
onMounted(async () => {
  if(!supabase) { error.value='Supabase is not configured.'; checking.value=false; return; }
  const {data:authData,error:authError}=await supabase.auth.getUser();
  if(authError || !authData.user){ await navigateTo('/login'); return; }
  const {data:roleData,error:roleError}=await supabase.rpc('is_godan_admin');
  if(roleError){error.value='Could not check admin permissions. Apply the admin SQL migration first.';checking.value=false;return;}
  allowed.value=roleData===true; checking.value=false;
  if(allowed.value) await loadData();
});
async function saveProduct(){
  if(!supabase)return;
  error.value='';message.value='';
  const price=Number(form.price), stock=Number(form.stock), compare=form.compare_at_price===''?null:Number(form.compare_at_price);
  if(!form.name.trim() || !Number.isFinite(Number(form.admin_rating)) || Number(form.admin_rating)<0 || Number(form.admin_rating)>5 || !Number.isInteger(Number(form.admin_rating_count)) || Number(form.admin_rating_count)<0 || !Number.isFinite(price) || price<0 || !Number.isInteger(stock) || stock<0 || (compare!==null && (!Number.isFinite(compare)||compare<0))){error.value='Check product name, price and stock values.';return;}
  const existing=editingId.value?products.value.find(p=>p.id===editingId.value):undefined;
  if(form.status==='active'&&!selectedImages.value.length&&!(existing?.image_urls?.length)){error.value='Add at least one product image before publishing.';return;}
  saving.value=true;
  const {data:authData}=await supabase.auth.getUser();
  if(!authData.user){error.value='Please sign in again.';saving.value=false;return;}
  let productId=editingId.value,saveError:any=null;
  if(editingId.value){
    const {error:err}=await supabase.from('products').update({name:form.name.trim(),category_id:form.category_id||null,description:form.description.trim()||null,price,compare_at_price:compare,status:form.status,admin_rating:Number(form.admin_rating),admin_rating_count:Number(form.admin_rating_count),admin_rating_is_sample:true,updated_at:new Date().toISOString()}).eq('id',editingId.value);
    saveError=err;
  } else {
    const slugBase=form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
    const slug=slugBase+'-'+crypto.randomUUID().slice(0,8);
    const initialStatus=form.status==='active'&&selectedImages.value.length?'draft':form.status;
    const {data:created,error:err}=await supabase.from('products').insert({seller_id:authData.user.id,name:form.name.trim(),slug,category_id:form.category_id||null,description:form.description.trim()||null,price,compare_at_price:compare,stock,status:initialStatus,admin_rating:Number(form.admin_rating),admin_rating_count:Number(form.admin_rating_count),admin_rating_is_sample:true}).select('id').single();
    saveError=err;productId=created?.id||null;
  }
  if(saveError){error.value=saveError.message;saving.value=false;return;}
  if(productId&&selectedImages.value.length){const imageError=await uploadImages(productId,authData.user.id,selectedImages.value);if(imageError){error.value='Product saved, but image upload failed: '+imageError;message.value='Product data saved. Please retry adding the images before publishing.';saving.value=false;await loadData();return;}}
  if(!editingId.value&&form.status==='active'&&productId){const {error:publishError}=await supabase.from('products').update({status:'active',updated_at:new Date().toISOString()}).eq('id',productId);if(publishError){error.value='Product saved with images but could not be published: '+publishError.message;saving.value=false;await loadData();return;}}
  message.value=editingId.value?'Product updated.':'Product created.';
  showForm.value=false;resetForm();await loadData();saving.value=false;
}
async function changeStatus(product:Product){
  if(!supabase)return;
  const next:Product['status']=product.status==='active'?'draft':'active';
  if(next==='active'&&!product.image_urls?.length){error.value='Add a product image before enabling availability.';return;} if(next==='active'&&product.stock<=0){error.value='Add stock in Inventory before enabling availability.';return;}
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
        <NuxtLink to="/" class="mt-5 inline-block rounded-lg bg-violet-600 px-4 py-2">Admin home</NuxtLink>
      </section>
    </div>
    <div v-else class="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header class="flex flex-wrap items-center justify-between gap-4">
        <div><NuxtLink to="/" class="text-sm text-violet-400">← Admin dashboard</NuxtLink><h1 class="mt-2 text-2xl font-bold">Products</h1><p class="mt-1 text-sm text-slate-400">Catalog inventory and publishing</p></div>
        <button @click="showForm=!showForm" class="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold hover:bg-violet-500">{{showForm?'Close form':'＋ Add product'}}</button>
      </header>
      <div v-if="error" class="mt-5 rounded-lg border border-rose-900 bg-rose-950/50 p-3 text-sm text-rose-300">{{error}}</div>
      <div v-if="message" class="mt-5 rounded-lg border border-emerald-900 bg-emerald-950/50 p-3 text-sm text-emerald-300">{{message}}</div>
      <form v-if="showForm" @submit.prevent="saveProduct" class="mt-6 grid gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 md:grid-cols-2">
        <label class="grid gap-1 text-sm">Product name<input v-model="form.name" required maxlength="180" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"/></label>
        <label class="grid gap-1 text-sm">Category<select v-model="form.category_id" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"><option value="">Uncategorized</option><option v-for="c in categories" :key="c.id" :value="c.id">{{c.name}}</option></select></label>
        <label class="grid gap-1 text-sm">Selling price (KES)<input v-model="form.price" type="number" min="0" step="0.01" required class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"/></label>
        <label class="grid gap-1 text-sm">Compare-at price (KES)<input v-model="form.compare_at_price" type="number" min="0" step="0.01" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"/></label>
        <p class="rounded-lg bg-slate-950 p-3 text-sm text-slate-400 md:col-span-2">New products start with zero stock. Add inventory from the Inventory page so each stock adjustment is logged.</p>
        <label class="grid gap-1 text-sm">Display rating (0–5)<input v-model="form.admin_rating" type="number" min="0" max="5" step="0.1" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"/></label><label class="grid gap-1 text-sm">Sample rating count<input v-model="form.admin_rating_count" type="number" min="0" step="1" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"/></label><label class="grid gap-1 text-sm">Status<select v-model="form.status" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"><option value="draft">Draft</option><option value="active">Published</option><option value="archived">Archived</option></select></label>
        <div class="grid gap-2 md:col-span-2"><label class="grid gap-1 text-sm font-medium">Product images <span class="text-xs text-slate-500 font-normal">JPG, PNG or WebP · max 5 MB each</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple @change="selectImages" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"/></label><div v-if="editingId&&products.find(p=>p.id===editingId)?.image_urls?.length" class="flex flex-wrap gap-2"><img v-for="url in products.find(p=>p.id===editingId)?.image_urls" :key="url" :src="url" alt="Existing product image" class="h-16 w-16 rounded-lg border border-slate-700 object-cover"/></div><div v-if="imagePreviews.length" class="flex flex-wrap gap-2"><img v-for="url in imagePreviews" :key="url" :src="url" alt="Selected product image preview" class="h-16 w-16 rounded-lg border border-slate-700 object-cover"/></div></div>\n        <label class="grid gap-1 text-sm md:col-span-2">Description<textarea v-model="form.description" rows="4" maxlength="10000" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"></textarea></label>
        <div class="flex flex-wrap gap-2 md:col-span-2"><button :disabled="saving" type="submit" class="rounded-lg bg-violet-600 px-4 py-2 font-semibold disabled:opacity-50">{{saving?'Saving…':(editingId?'Update product':'Save product')}}</button><button type="button" @click="resetForm" class="rounded-lg border border-slate-700 px-4 py-2">Reset form</button></div>
      </form>
      <div class="mt-6 grid gap-3 sm:grid-cols-3"><div class="rounded-xl border border-slate-800 bg-slate-900 p-4"><div class="text-sm text-slate-400">Total catalog</div><div class="mt-1 text-2xl font-bold">{{products.length}}</div></div><div class="rounded-xl border border-slate-800 bg-slate-900 p-4"><div class="text-sm text-slate-400">Published / drafts</div><div class="mt-1 text-2xl font-bold">{{activeCount}} <span class="text-slate-500 text-base">/ {{draftCount}}</span></div></div><div class="rounded-xl border border-slate-800 bg-slate-900 p-4"><div class="text-sm text-slate-400">Low stock (1–4)</div><div class="mt-1 text-2xl font-bold text-amber-300">{{lowStockCount}}</div></div></div>
      <section class="mt-6 rounded-2xl border border-slate-800 bg-slate-900">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4"><h2 class="font-semibold">Catalog <span class="text-slate-400">({{filteredProducts.length}} shown / {{products.length}} total)</span></h2><input v-model="search" placeholder="Search products…" class="w-full max-w-sm rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"/><div class="flex flex-wrap gap-2"><select v-model="statusFilter" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="all">All statuses</option><option value="draft">Drafts</option><option value="active">Published</option><option value="archived">Archived</option></select><select v-model="categoryFilter" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="all">All categories</option><option v-for="c in categories" :key="c.id" :value="c.id">{{c.name}}</option></select></div></div>
        <div v-if="loading" class="p-8 text-center text-slate-400">Loading products…</div>
        <div v-else-if="filteredProducts.length===0" class="p-8 text-center text-slate-400">No matching products. Add your first product above.</div>
        <div v-if="selectedIds.length" class="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-violet-950/30 p-3"><span class="text-sm">{{selectedIds.length}} selected</span><select v-model="bulkCategory" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="">Keep category</option><option v-for="c in categories" :key="c.id" :value="c.id">{{c.name}}</option></select><select v-model="bulkStatus" class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="">Keep status</option><option value="draft">Draft</option><option value="active">Publish</option><option value="archived">Archive</option></select><button @click="applyBulkChanges" :disabled="loading" class="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold disabled:opacity-50">Apply to selected</button><button @click="selectedIds=[]" class="rounded-lg border border-slate-700 px-3 py-2 text-sm">Clear selection</button></div>
        <div v-if="!loading&&filteredProducts.length>0" class="overflow-x-auto"><table class="w-full min-w-[780px] text-left text-sm"><thead class="text-slate-400"><tr><th class="p-3"><input type="checkbox" :checked="allFilteredSelected" @change="toggleSelectAllFiltered" aria-label="Select all filtered products"/></th><th class="p-3 font-medium">Product</th><th class="p-3 font-medium">Price</th><th class="p-3 font-medium">Stock</th><th class="p-3 font-medium">Status</th><th class="p-3 font-medium">Actions</th></tr></thead><tbody><tr v-for="p in filteredProducts" :key="p.id" class="border-t border-slate-800"><td class="p-3"><input type="checkbox" :checked="selectedIds.includes(p.id)" @change="toggleSelected(p.id,($event.target as HTMLInputElement).checked)" :aria-label="'Select '+p.name"/></td><td class="p-3 font-medium"><div class="flex items-center gap-3"><img v-if="p.image_urls?.[0]" :src="p.image_urls[0]" :alt="p.name" class="h-12 w-12 rounded-lg object-cover border border-slate-200"/><div>{{p.name}}<div class="text-xs text-slate-500">{{p.slug}}</div></div></div></td><td class="p-3">KSh {{Number(p.price).toLocaleString('en-KE')}}</td><td class="p-3" :class="p.stock<5?'text-amber-300':''">{{p.stock}}</td><td class="p-3"><span class="rounded-full px-2 py-1 text-xs" :class="p.status==='active'?'bg-emerald-950 text-emerald-300':'bg-slate-800 text-slate-300'">{{p.status==='active'?'Published':'Draft'}}</span></td><td class="p-3"><div class="flex flex-wrap gap-2"><button @click="startEdit(p)" class="rounded-md border border-slate-700 px-3 py-1.5 hover:border-violet-500">Edit</button><button v-if="p.status!=='archived'" @click="changeStatus(p)" class="rounded-md border border-slate-700 px-3 py-1.5 hover:border-violet-500">{{p.status==='active'?'Unpublish':'Publish'}}</button></div></td></tr></tbody></table></div>
      </section>
    </div>
  </main>
</template>
