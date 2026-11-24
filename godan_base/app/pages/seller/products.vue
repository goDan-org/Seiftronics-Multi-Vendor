<script setup lang="ts">
definePageMeta({ layout: 'default' });
useSeoMeta({ title: 'Seller Products | goDan' });

type ProductStatus = 'draft' | 'active' | 'archived';
type SellerProduct = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  stock: number;
  status: ProductStatus;
  category_id: string | null;
  created_at: string;
};
type Category = { id: string; name: string };

const supabase = useNuxtApp().$supabase as any;
const loading = ref(true);
const saving = ref(false);
const allowed = ref(false);
const products = ref<SellerProduct[]>([]);
const categories = ref<Category[]>([]);
const errorMessage = ref('');
const successMessage = ref('');
const editingId = ref('');
const filter = ref<ProductStatus | 'all'>('all');
const form = reactive({
  name: '', description: '', price: '', compareAtPrice: '', stock: '0', categoryId: '', status: 'draft' as ProductStatus,
});

function resetForm() {
  editingId.value = '';
  Object.assign(form, { name: '', description: '', price: '', compareAtPrice: '', stock: '0', categoryId: '', status: 'draft' });
}
function makeSlug(name: string) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Math.random().toString(36).slice(2, 7);
}
async function loadProducts() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) { await navigateTo('/my-account'); return; }
    const { data: profile, error: profileError } = await supabase.from('profiles').select('is_seller').eq('id', auth.user.id).single();
    if (profileError) throw profileError;
    allowed.value = profile?.is_seller === true;
    if (!allowed.value) return;
    const [productResult, categoryResult] = await Promise.all([
      supabase.from('products').select('id,name,slug,description,price,compare_at_price,stock,status,category_id,created_at').eq('seller_id', auth.user.id).order('created_at', { ascending: false }),
      supabase.from('categories').select('id,name').order('name'),
    ]);
    if (productResult.error) throw productResult.error;
    if (categoryResult.error) throw categoryResult.error;
    products.value = productResult.data ?? [];
    categories.value = categoryResult.data ?? [];
  } catch {
    errorMessage.value = 'Could not load your products. Verify the marketplace database migration is installed.';
  } finally { loading.value = false; }
}
function editProduct(product: SellerProduct) {
  editingId.value = product.id;
  Object.assign(form, { name: product.name, description: product.description ?? '', price: String(product.price), compareAtPrice: product.compare_at_price == null ? '' : String(product.compare_at_price), stock: String(product.stock), categoryId: product.category_id ?? '', status: product.status });
  successMessage.value = '';
  errorMessage.value = '';
}
async function saveProduct() {
  if (saving.value) return;
  const price = Number(form.price), stock = Number(form.stock), compareAt = form.compareAtPrice === '' ? null : Number(form.compareAtPrice);
  if (form.name.trim().length < 2 || !Number.isFinite(price) || price < 0 || !Number.isInteger(stock) || stock < 0 || (compareAt !== null && (!Number.isFinite(compareAt) || compareAt < 0))) {
    errorMessage.value = 'Enter a product name, valid price, and non-negative whole-number stock.';
    return;
  }
  saving.value = true; errorMessage.value = ''; successMessage.value = '';
  try {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) throw authError ?? new Error('Sign in required');
    const payload = { name: form.name.trim(), description: form.description.trim() || null, price, compare_at_price: compareAt, stock, category_id: form.categoryId || null, status: form.status, updated_at: new Date().toISOString() };
    const result = editingId.value
      ? await supabase.from('products').update(payload).eq('id', editingId.value).eq('seller_id', auth.user.id)
      : await supabase.from('products').insert({ ...payload, seller_id: auth.user.id, slug: makeSlug(form.name) });
    if (result.error) throw result.error;
    successMessage.value = editingId.value ? 'Product updated.' : 'Product created.';
    resetForm();
    await loadProducts();
  } catch {
    errorMessage.value = 'Save failed. Make sure seller approval and the product-policy migration are deployed.';
  } finally { saving.value = false; }
}
async function removeProduct(product: SellerProduct) {
  if (saving.value) return;
  saving.value = true; errorMessage.value = ''; successMessage.value = '';
  try {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) throw authError ?? new Error('Sign in required');
    const { error } = await supabase.from('products').delete().eq('id', product.id).eq('seller_id', auth.user.id);
    if (error) throw error;
    successMessage.value = 'Product deleted.';
    if (editingId.value === product.id) resetForm();
    await loadProducts();
  } catch { errorMessage.value = 'Unable to delete this product. It may already be attached to an order.'; }
  finally { saving.value = false; }
}
const visibleProducts = computed(() => filter.value === 'all' ? products.value : products.value.filter(p => p.status === filter.value));
onMounted(loadProducts);
</script>

<template>
  <main class="container max-w-6xl py-8">
    <header class="mb-8 flex flex-wrap items-center justify-between gap-4">
      <div>
        <p class="text-sm font-semibold uppercase tracking-wider text-primary">Seller portal</p>
        <h1 class="mt-1 text-3xl font-bold">My products</h1>
        <p class="mt-2 text-gray-600">Create listings and manage price, inventory, and visibility.</p>
      </div>
      <NuxtLink to="/sell" class="rounded-lg border px-4 py-2 text-sm font-medium">Seller status</NuxtLink>
    </header>
    <div v-if="loading" class="rounded-xl border p-6 text-gray-500">Loading seller tools…</div>
    <div v-else-if="!allowed" class="rounded-xl border bg-gray-50 p-6">
      <h2 class="text-lg font-semibold">Seller approval required</h2>
      <p class="mt-2 text-gray-600">Seller product tools are available only to approved seller accounts.</p>
      <NuxtLink to="/sell" class="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 font-semibold text-white">Apply to sell</NuxtLink>
    </div>
    <template v-else>
      <p v-if="errorMessage" role="alert" class="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{{ errorMessage }}</p>
      <p v-if="successMessage" role="status" class="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">{{ successMessage }}</p>
      <section class="mb-8 rounded-2xl border p-5 sm:p-6">
        <h2 class="mb-4 text-xl font-semibold">{{ editingId ? 'Edit product' : 'Add a product' }}</h2>
        <form class="grid gap-4 sm:grid-cols-2" @submit.prevent="saveProduct">
          <div class="sm:col-span-2">
            <label for="seller-product-name" class="mb-1 block text-sm font-medium">Product name</label>
            <input id="seller-product-name" v-model="form.name" required minlength="2" maxlength="160" class="w-full rounded-lg border px-3 py-2.5" placeholder="Product title" />
          </div>
          <div>
            <label for="seller-product-price" class="mb-1 block text-sm font-medium">Price (KES)</label>
            <input id="seller-product-price" v-model="form.price" required type="number" min="0" step="0.01" class="w-full rounded-lg border px-3 py-2.5" />
          </div>
          <div>
            <label for="seller-product-compare" class="mb-1 block text-sm font-medium">Previous price (optional)</label>
            <input id="seller-product-compare" v-model="form.compareAtPrice" type="number" min="0" step="0.01" class="w-full rounded-lg border px-3 py-2.5" />
          </div>
          <div>
            <label for="seller-product-stock" class="mb-1 block text-sm font-medium">Stock quantity</label>
            <input id="seller-product-stock" v-model="form.stock" required type="number" min="0" step="1" class="w-full rounded-lg border px-3 py-2.5" />
          </div>
          <div>
            <label for="seller-product-category" class="mb-1 block text-sm font-medium">Category</label>
            <select id="seller-product-category" v-model="form.categoryId" class="w-full rounded-lg border bg-white px-3 py-2.5">
              <option value="">Uncategorized</option>
              <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option>
            </select>
          </div>
          <div>
            <label for="seller-product-status" class="mb-1 block text-sm font-medium">Listing status</label>
            <select id="seller-product-status" v-model="form.status" class="w-full rounded-lg border bg-white px-3 py-2.5">
              <option value="draft">Draft</option>
              <option value="active">Active (publish)</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          <div class="sm:col-span-2">
            <label for="seller-product-description" class="mb-1 block text-sm font-medium">Description</label>
            <textarea id="seller-product-description" v-model="form.description" rows="5" maxlength="10000" class="w-full rounded-lg border px-3 py-2.5" placeholder="Product features, details, condition, and specifications"></textarea>
          </div>
          <div class="sm:col-span-2 flex flex-wrap gap-3">
            <button type="submit" :disabled="saving" class="rounded-lg bg-primary px-5 py-2.5 font-semibold text-white disabled:opacity-50">{{ saving ? 'Saving…' : editingId ? 'Save changes' : 'Create product' }}</button>
            <button v-if="editingId" type="button" @click="resetForm" class="rounded-lg border px-5 py-2.5">Cancel edit</button>
          </div>
        </form>
      </section>
      <section>
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-xl font-semibold">Your catalog ({{ products.length }})</h2>
          <select v-model="filter" class="rounded-lg border bg-white px-3 py-2 text-sm" aria-label="Filter products by status">
            <option value="all">All statuses</option><option value="draft">Drafts</option><option value="active">Active</option><option value="archived">Archived</option>
          </select>
        </div>
        <div v-if="visibleProducts.length === 0" class="rounded-xl border p-6 text-center text-gray-500">No products in this filter yet.</div>
        <div v-else class="space-y-3">
          <article v-for="product in visibleProducts" :key="product.id" class="flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4">
            <div class="min-w-0 flex-1">
              <h3 class="font-semibold">{{ product.name }}</h3>
              <p class="mt-1 text-sm text-gray-600">KES {{ Number(product.price).toLocaleString() }} · Stock: {{ product.stock }}</p>
              <p class="mt-1 text-xs capitalize text-gray-500">Status: {{ product.status }}</p>
            </div>
            <div class="flex gap-2">
              <button type="button" @click="editProduct(product)" class="rounded-lg border px-3 py-2 text-sm">Edit</button>
              <button type="button" @click="removeProduct(product)" :disabled="saving" class="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700 disabled:opacity-50">Delete</button>
            </div>
          </article>
        </div>
      </section>
    </template>
  </main>
</template>
