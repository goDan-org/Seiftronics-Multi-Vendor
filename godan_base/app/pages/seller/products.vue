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
type ProductImage = { id: string; product_id: string; storage_path: string; alt_text: string | null; sort_order: number; url?: string };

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
const productImages = ref<ProductImage[]>([]);
const productThumbs = ref<Record<string, string>>({});
const selectedFiles = ref<File[]>([]);
const selectedFilePreviewUrls = ref<string[]>([]);
onBeforeUnmount(() => { selectedFilePreviewUrls.value.forEach(url => URL.revokeObjectURL(url)); });
const uploadingImages = ref(false);
const imageError = ref('');
const maxImages = 8;
const maxImageBytes = 5 * 1024 * 1024;
const acceptedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const form = reactive({
  name: '', description: '', price: '', compareAtPrice: '', stock: '0', categoryId: '', status: 'draft' as ProductStatus,
});

function resetForm() {
  selectedFilePreviewUrls.value.forEach(url => URL.revokeObjectURL(url));
  selectedFilePreviewUrls.value = [];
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
async function loadProductImages(productId: string) {
  const { data, error } = await supabase.from('product_images').select('id,product_id,storage_path,alt_text,sort_order').eq('product_id', productId).order('sort_order');
  if (error) throw error;
  productImages.value = (data ?? []).map((image: ProductImage) => ({ ...image, url: supabase.storage.from('product-images').getPublicUrl(image.storage_path).data.publicUrl }));
}
function chooseImages(event: Event) {
  const target = event.target as HTMLInputElement;
  const files = Array.from(target.files ?? []);
  imageError.value = '';
  const valid = files.filter(file => {
    if (!acceptedImageTypes.includes(file.type)) { imageError.value = 'Use JPG, PNG, or WebP images only.'; return false; }
    if (file.size > maxImageBytes) { imageError.value = 'Each image must be 5 MB or less.'; return false; }
    return true;
  });
  if (valid.length + selectedFiles.value.length + productImages.value.length > maxImages) { imageError.value = 'You can add up to 8 images per product.'; return; }
  selectedFiles.value = [...selectedFiles.value, ...valid];
  selectedFilePreviewUrls.value.forEach(url => URL.revokeObjectURL(url));
  selectedFilePreviewUrls.value = selectedFiles.value.map(file => URL.createObjectURL(file));
  target.value = '';
}
function removeSelected(index: number) { const preview = selectedFilePreviewUrls.value[index]; if (preview) URL.revokeObjectURL(preview); selectedFiles.value.splice(index, 1); selectedFilePreviewUrls.value.splice(index, 1); }
async function uploadSelectedImages(productId: string, userId: string) {
  if (!selectedFiles.value.length) return;
  uploadingImages.value = true;
  try {
    for (const file of selectedFiles.value) {
      const safeName = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '');
      const path = userId + '/' + productId + '/' + Date.now() + '-' + safeName;
      const upload = await supabase.storage.from('product-images').upload(path, file, { cacheControl: '3600', upsert: false, contentType: file.type });
      if (upload.error) throw upload.error;
      const insert = await supabase.from('product_images').insert({ product_id: productId, storage_path: path, alt_text: form.name.trim(), sort_order: productImages.value.length });
      if (insert.error) { await supabase.storage.from('product-images').remove([path]); throw insert.error; }
      productImages.value.push({ id: '', product_id: productId, storage_path: path, alt_text: form.name.trim(), sort_order: productImages.value.length, url: supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl });
    }
    selectedFiles.value = [];
    selectedFilePreviewUrls.value.forEach(url => URL.revokeObjectURL(url));
    selectedFilePreviewUrls.value = [];
  } finally { uploadingImages.value = false; }
}
async function removeProductImage(image: ProductImage) {
  if (!image.id || saving.value) return;
  saving.value = true; imageError.value = '';
  try {
    const { error: dbError } = await supabase.from('product_images').delete().eq('id', image.id).eq('product_id', editingId.value);
    if (dbError) throw dbError;
    const { error: storageError } = await supabase.storage.from('product-images').remove([image.storage_path]);
    if (storageError) throw storageError;
    productImages.value = productImages.value.filter(entry => entry.id !== image.id);
    productThumbs.value[editingId.value] = productImages.value[0]?.url || '';
  } catch { imageError.value = 'Image could not be removed. Please try again.'; }
  finally { saving.value = false; }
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
    let productId = editingId.value;
    if (editingId.value) {
      const result = await supabase.from('products').update(payload).eq('id', editingId.value).eq('seller_id', auth.user.id);
      if (result.error) throw result.error;
    } else {
      const result = await supabase.from('products').insert({ ...payload, seller_id: auth.user.id, slug: makeSlug(form.name) }).select('id').single();
      if (result.error) throw result.error;
      productId = result.data.id;
    }
    await uploadSelectedImages(productId, auth.user.id);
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
          <div class="sm:col-span-2 rounded-xl border border-dashed p-4">
            <label for="seller-product-images" class="mb-2 block font-medium">Product photos (up to 8, 5 MB each)</label>
            <p class="mb-3 text-sm text-gray-500">JPG, PNG, or WebP. Create or edit the product to upload photos.</p>
            <input id="seller-product-images" type="file" accept="image/jpeg,image/png,image/webp" multiple @change="chooseImages"  :disabled="saving || uploadingImages" class="block w-full text-sm" />
            <p v-if="imageError" class="mt-2 text-sm text-red-700" role="alert">{{ imageError }}</p>
            <div v-if="productImages.length || selectedFiles.length" class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div v-for="image in productImages" :key="image.id" class="relative overflow-hidden rounded-lg border">
                <img :src="image.url" :alt="image.alt_text || form.name" class="aspect-square w-full object-cover" />
                <button type="button" @click="removeProductImage(image)" :disabled="saving" class="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-1 text-xs text-red-700 shadow">Remove</button>
              </div>
              <div v-for="(file, index) in selectedFiles" :key="file.name + file.size + index" class="relative overflow-hidden rounded-lg border">
                <img :src="selectedFilePreviewUrls[index] || ''" :alt="file.name" class="aspect-square w-full object-cover" />
                <button type="button" @click="removeSelected(index)" class="absolute right-2 top-2 rounded-full bg-white/90 px-2 py-1 text-xs text-red-700 shadow">Remove</button>
                <p class="truncate p-1 text-xs">{{ file.name }}</p>
              </div>
            </div>
          </div>
          <div class="sm:col-span-2 flex flex-wrap gap-3">
            <button type="submit" :disabled="saving || uploadingImages" class="rounded-lg bg-primary px-5 py-2.5 font-semibold text-white disabled:opacity-50">{{ saving || uploadingImages ? 'Saving…' : editingId ? 'Save changes' : 'Create product' }}</button>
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
              <div class="flex items-start gap-3"><img v-if="productThumbs[product.id]" :src="productThumbs[product.id]" :alt="product.name" class="h-16 w-16 rounded-lg object-cover" /><div><h3 class="font-semibold">{{ product.name }}</h3>
              <p class="mt-1 text-sm text-gray-600">KES {{ Number(product.price).toLocaleString() }} · Stock: {{ product.stock }}</p>
              <p class="mt-1 text-xs capitalize text-gray-500">Status: {{ product.status }}</p>
              </div>
            </div>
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
