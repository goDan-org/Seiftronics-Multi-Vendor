<script setup lang="ts">
type MarketProduct = { id: string; name: string; slug: string; description: string | null; price: number; compare_at_price: number | null; stock: number; category_id: string | null; created_at: string; images: string[]; category?: string };
const supabase = useNuxtApp().$supabase as any;
const loading = ref(true);
const products = ref<MarketProduct[]>([]);
const categories = ref<{id:string;name:string}[]>([]);
const search = ref('');
const categoryFilter = ref('');
const sort = ref('newest');
const error = ref('');
const formatPrice = (price:number) => new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(Number(price || 0));
const filtered = computed(() => {
  let result = products.value.filter(p => (!categoryFilter.value || p.category_id === categoryFilter.value) && (!search.value.trim() || (p.name + ' ' + (p.description || '')).toLowerCase().includes(search.value.trim().toLowerCase())));
  if (sort.value === 'price-low') result = [...result].sort((a,b) => a.price - b.price);
  if (sort.value === 'price-high') result = [...result].sort((a,b) => b.price - a.price);
  if (sort.value === 'newest') result = [...result].sort((a,b) => b.created_at.localeCompare(a.created_at));
  return result;
});
async function load() {
  loading.value = true; error.value = '';
  try {
    const [productRes, categoryRes] = await Promise.all([
      supabase.from('products').select('id,name,slug,description,price,compare_at_price,stock,category_id,created_at').eq('status','active').gt('stock',0).order('created_at',{ascending:false}),
      supabase.from('categories').select('id,name').order('name')
    ]);
    if (productRes.error) throw productRes.error;
    if (categoryRes.error) throw categoryRes.error;
    categories.value = categoryRes.data ?? [];
    const rows = productRes.data ?? [];
    if (rows.length) {
      const { data: imageRows, error: imageError } = await supabase.from('product_images').select('product_id,storage_path,sort_order').in('product_id',rows.map((p:any)=>p.id)).order('sort_order');
      if (imageError) throw imageError;
      const grouped: Record<string,string[]> = {};
      for (const image of imageRows ?? []) {
        const url = supabase.storage.from('product-images').getPublicUrl(image.storage_path).data.publicUrl;
        (grouped[image.product_id] ||= []).push(url);
      }
      products.value = rows.map((p:any) => ({...p, images: grouped[p.id] ?? [], category: categories.value.find(c=>c.id===p.category_id)?.name}));
    } else products.value = [];
  } catch {
    error.value = 'Marketplace listings could not load. Please try again later.';
  } finally { loading.value = false; }
}
onMounted(load);
useSeoMeta({ title: 'Marketplace | goDan', description: 'Discover products from approved sellers on the goDan marketplace.' });
</script>
<template>
  <main class="container py-8">
    <header class="mb-8 rounded-2xl bg-gray-50 p-6 md:p-10">
      <p class="text-sm font-semibold uppercase tracking-wide text-primary">goDan Marketplace</p>
      <h1 class="mt-2 text-3xl font-bold md:text-4xl">Discover something you love</h1>
      <p class="mt-3 max-w-2xl text-gray-600">Shop products listed by sellers on goDan. New products are added as our seller community grows.</p>
      <div class="mt-6 grid gap-3 md:grid-cols-[1fr_220px_180px]">
        <input v-model="search" type="search" placeholder="Search products…" aria-label="Search products" class="rounded-xl border bg-white px-4 py-3" />
        <select v-model="categoryFilter" aria-label="Filter by category" class="rounded-xl border bg-white px-4 py-3"><option value="">All categories</option><option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option></select>
        <select v-model="sort" aria-label="Sort products" class="rounded-xl border bg-white px-4 py-3"><option value="newest">Newest</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select>
      </div>
    </header>
    <div v-if="loading" class="py-20 text-center text-gray-500">Loading marketplace…</div>
    <div v-else-if="error" role="alert" class="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">{{ error }}</div>
    <div v-else-if="filtered.length" class="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      <NuxtLink v-for="product in filtered" :key="product.id" :to="'/marketplace/'+product.slug" class="group overflow-hidden rounded-xl border bg-white transition hover:-translate-y-0.5 hover:shadow-md">
        <div class="aspect-square bg-gray-100">
          <img v-if="product.images[0]" :src="product.images[0]" :alt="product.name" loading="lazy" class="h-full w-full object-cover" />
          <div v-else class="flex h-full items-center justify-center text-sm text-gray-400">No photo yet</div>
        </div>
        <div class="p-3 md:p-4">
          <p v-if="product.category" class="mb-1 text-xs text-gray-500">{{ product.category }}</p>
          <h2 class="line-clamp-2 font-medium group-hover:text-primary">{{ product.name }}</h2>
          <p class="mt-2 font-semibold">{{ formatPrice(product.price) }}</p>
          <p v-if="product.compare_at_price && product.compare_at_price > product.price" class="text-xs text-gray-500 line-through">{{ formatPrice(product.compare_at_price) }}</p>
        </div>
      </NuxtLink>
    </div>
    <div v-else class="rounded-xl border border-dashed p-12 text-center">
      <h2 class="text-lg font-semibold">No matching products</h2>
      <p class="mt-2 text-sm text-gray-500">Try another search or category. Check back soon as sellers add new listings.</p>
      <button type="button" @click="search='';categoryFilter='';sort='newest'" class="mt-4 rounded-lg border px-4 py-2">Reset filters</button>
    </div>
  </main>
</template>
