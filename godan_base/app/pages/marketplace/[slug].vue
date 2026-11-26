<script setup lang="ts">
type MarketProduct = { id:string; name:string; slug:string; description:string|null; price:number; compare_at_price:number|null; stock:number; created_at:string; category_id:string|null };
type ProductImage = { id:string; storage_path:string; alt_text:string|null; sort_order:number; url:string };
const route = useRoute();
const supabase = useNuxtApp().$supabase as any;
const marketplaceCart = useMarketplaceCart();
const addedToCart = ref(false);
const loading = ref(true);
const product = ref<MarketProduct|null>(null);
const images = ref<ProductImage[]>([]);
const activeImage = ref(0);
const activeProductImage = computed(() => images.value[activeImage.value] ?? null);
const error = ref('');
const formatPrice = (price:number) => new Intl.NumberFormat('en-KE', {style:'currency',currency:'KES'}).format(Number(price||0));
async function load() {
  loading.value=true; error.value='';
  try {
    const {data,error:productError} = await supabase.from('products').select('id,name,slug,description,price,compare_at_price,stock,created_at,category_id').eq('slug',String(route.params.slug)).eq('status','active').single();
    if(productError) throw productError;
    product.value=data;
    const {data:rows,error:imageError} = await supabase.from('product_images').select('id,storage_path,alt_text,sort_order').eq('product_id',data.id).order('sort_order');
    if(imageError) throw imageError;
    images.value=(rows??[]).map((image:ProductImage)=>({...image,url:supabase.storage.from('product-images').getPublicUrl(image.storage_path).data.publicUrl}));
  } catch { error.value='Product could not be found or is no longer available.'; }
  finally { loading.value=false; }
}
watch(()=>route.params.slug,load);
onMounted(load);
useSeoMeta({ title: computed(() => product.value ? product.value.name + ' | goDan Marketplace' : 'Marketplace product | goDan'), description: computed(() => product.value?.description || 'Shop on goDan Marketplace') });
</script>
<template>
  <main class="container py-8">
    <NuxtLink to="/marketplace" class="mb-6 inline-flex text-sm font-medium text-primary">← Back to marketplace</NuxtLink>
    <div v-if="loading" class="py-20 text-center text-gray-500">Loading product…</div>
    <div v-else-if="error" class="rounded-xl border p-8 text-center"><h1 class="text-xl font-semibold">{{ error }}</h1><NuxtLink to="/marketplace" class="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-white">Browse products</NuxtLink></div>
    <div v-else-if="product" class="grid gap-8 md:grid-cols-2">
      <section>
        <div class="aspect-square overflow-hidden rounded-2xl bg-gray-100">
          <img v-if="activeProductImage" :src="activeProductImage.url" :alt="activeProductImage.alt_text || product?.name || 'Marketplace product'" class="h-full w-full object-contain" />
          <div v-else class="flex h-full items-center justify-center text-gray-400">No product photo</div>
        </div>
        <div v-if="images.length>1" class="mt-3 grid grid-cols-5 gap-2">
          <button v-for="(image,index) in images" :key="image.id" type="button" @click="activeImage=index" class="aspect-square overflow-hidden rounded-lg border-2" :class="activeImage===index?'border-primary':'border-transparent'"><img :src="image.url" :alt="image.alt_text||product.name" class="h-full w-full object-cover"/></button>
        </div>
      </section>
      <section class="py-2">
        <h1 class="text-2xl font-bold md:text-3xl">{{ product.name }}</h1>
        <div class="mt-4 flex items-baseline gap-3"><p class="text-2xl font-semibold">{{ formatPrice(product.price) }}</p><p v-if="product.compare_at_price && product.compare_at_price>product.price" class="text-gray-500 line-through">{{ formatPrice(product.compare_at_price) }}</p></div>
        <p class="mt-4 text-sm" :class="product.stock>0?'text-green-700':'text-red-700'">{{ product.stock>0?product.stock+' available':'Out of stock' }}</p>
        <div class="prose mt-6 max-w-none whitespace-pre-line text-gray-700">{{ product.description || 'No product description has been provided.' }}</div>
        <div class="mt-8 rounded-xl border bg-gray-50 p-4"><p class="font-medium">Marketplace item</p><p class="mt-1 text-sm text-gray-600">Product is listed by an independent goDan seller. Checkout and seller contact features will be connected in the next marketplace release.</p></div>
        <button type="button" :disabled="product.stock < 1" @click="marketplaceCart.add({ productId: product.id, slug: product.slug, name: product.name, price: Number(product.price), image: images[0]?.url }, 1); addedToCart = true" class="mt-6 inline-flex rounded-lg bg-primary px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{{ product.stock > 0 ? 'Add to marketplace cart' : 'Out of stock' }}</button>
        <p v-if="addedToCart" class="mt-3 text-sm text-green-700">Added to cart.</p>
        <NuxtLink to="/marketplace/cart" class="ml-3 mt-6 inline-flex rounded-lg border px-5 py-3 font-medium">View cart</NuxtLink>
      </section>
    </div>
  </main>
</template>
