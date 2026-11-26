<script setup lang="ts">
const { items, subtotal, initialize } = useMarketplaceCart();
const supabase = useSupabase();
const formatPrice = (price: number) => new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES' }).format(price);
const fullName = ref(''); const phone = ref(''); const address = ref(''); const city = ref(''); const county = ref(''); const note = ref('');
const submitting = ref(false); const errorMessage = ref(''); const checkoutIdempotencyKey = ref('');
const checkoutKeyStorage = 'godan.marketplace.checkout.idempotency';
const clientCheckoutFingerprint = () => {
  const raw = JSON.stringify({ items: items.value.map(item => `${item.productId}:${item.quantity}`).sort(), fullName: fullName.value, phone: phone.value, address: address.value, city: city.value, county: county.value, method: selectedMethod.value, note: note.value });
  let hash = 2166136261;
  for (let index = 0; index < raw.length; index += 1) hash = Math.imul(hash ^ raw.charCodeAt(index), 16777619);
  return (hash >>> 0).toString(36);
};
const resetCheckoutKey = () => { checkoutIdempotencyKey.value=''; if (import.meta.client) { try { sessionStorage.removeItem(checkoutKeyStorage); } catch { /* storage may be unavailable */ } } };
const getCheckoutKey = () => {
  if (checkoutIdempotencyKey.value) return checkoutIdempotencyKey.value;
  if (import.meta.client) {
    try { const saved = JSON.parse(sessionStorage.getItem(checkoutKeyStorage) || 'null') as { key?: string; fingerprint?: string } | null; if (saved?.fingerprint === clientCheckoutFingerprint() && typeof saved.key === 'string' && /^[0-9a-f-]{36}$/i.test(saved.key)) { checkoutIdempotencyKey.value=saved.key; return saved.key; } } catch { /* ignore invalid storage */ }
  }
  checkoutIdempotencyKey.value=crypto.randomUUID();
  if (import.meta.client) { try { sessionStorage.setItem(checkoutKeyStorage, JSON.stringify({ key: checkoutIdempotencyKey.value, fingerprint: clientCheckoutFingerprint() })); } catch { /* in-memory key still protects retries within this page */ } }
  return checkoutIdempotencyKey.value;
}; const selectedMethod = ref('standard'); const quote = ref<{rateId:string;fee:number;estimatedDays:string;method:string}|null>(null); const quoting = ref(false);
onMounted(initialize);
useSeoMeta({ title: 'Marketplace Checkout | goDan', description: 'Enter delivery details and pay securely.' });
const calculateShipping = async () => {
  if (!county.value.trim() || !city.value.trim()) { quote.value=null; errorMessage.value='Enter county and town to calculate delivery.'; return; }
  quoting.value=true; errorMessage.value='';
  try { quote.value=await $fetch('/api/shipping/quote',{method:'POST',body:{county:county.value.trim(),town:city.value.trim(),method:selectedMethod.value}}); }
  catch(err:unknown){ quote.value=null; errorMessage.value=err instanceof Error?err.message:'Shipping quote unavailable for this location.'; }
  finally { quoting.value=false; }
};
watch([county,city,selectedMethod,fullName,phone,address,note,() => items.value.map(item => `${item.productId}:${item.quantity}`).join('|')],()=>{quote.value=null;if(checkoutIdempotencyKey.value)resetCheckoutKey();});
const pay = async () => {
  errorMessage.value = '';
  if (submitting.value) return;
  if (!fullName.value.trim() || !phone.value.trim() || !address.value.trim() || !city.value.trim()) { errorMessage.value = 'Please complete all required delivery details.'; return; }
  if (!items.value.length) { errorMessage.value = 'Your cart is empty.'; return; }
  if (!quote.value || quote.value.method!==selectedMethod.value) { await calculateShipping(); if (!quote.value) return; }
  submitting.value = true;
  const checkoutKey = getCheckoutKey();
  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session?.access_token) { await navigateTo('/my-account'); return; }
    let accessToken = sessionData.session.access_token;
    try {
      const { data: refreshed } = await supabase.auth.refreshSession();
      if (refreshed.session?.access_token) accessToken = refreshed.session.access_token;
    } catch { /* current token may still be valid */ }
    const initializePayment = (token: string) => $fetch<{ authorizationUrl?: string; orderId: string; paid?: boolean }>('/api/marketplace/checkout/initialize', {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Idempotency-Key': checkoutKey },
      body: { items: items.value.map(({ productId, quantity }) => ({ productId, quantity })), shippingAddress: { fullName: fullName.value.trim(), phone: phone.value.trim(), address: address.value.trim(), city: city.value.trim(), county: county.value.trim() }, shippingRateId: quote.value?.rateId, shippingMethod: selectedMethod.value, customerNote: note.value.trim() },
    });
    let response: { authorizationUrl?: string; orderId: string; paid?: boolean };
    try { response = await initializePayment(accessToken); }
    catch (initialError: unknown) {
      const statusCode = (initialError as { statusCode?: number; status?: number }).statusCode ?? (initialError as { status?: number }).status;
      if (statusCode !== 401) throw initialError;
      const { data: retrySession, error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError || !retrySession.session?.access_token) throw new Error('Your session expired. Sign in again before paying.');
      response = await initializePayment(retrySession.session.access_token);
    }
    if (response.paid) { window.location.assign(`/order-summary/${response.orderId}`); return; }
    if (!response.authorizationUrl) throw new Error('Payment provider returned an incomplete checkout response.');
    window.location.assign(response.authorizationUrl);
  } catch (error: unknown) {
    const apiError = error as { data?: { statusMessage?: string }; statusMessage?: string; message?: string };
    const message = apiError.data?.statusMessage || apiError.statusMessage || apiError.message || 'Checkout could not be started. Please try again.';
    if (message.includes('Paystack rejected checkout') || message.includes('previous payment failed') || message.includes('already used for different cart')) resetCheckoutKey();
    errorMessage.value = message;
  }
  finally { submitting.value = false; }
};
</script>
<template>
  <main class="container mx-auto my-10 max-w-3xl px-4">
    <h1 class="mb-6 text-3xl font-bold">Marketplace checkout</h1>
    <div v-if="!items.length" class="rounded-xl border p-8 text-center"><p>Your cart is empty.</p><NuxtLink to="/marketplace" class="mt-4 inline-block underline">Browse marketplace</NuxtLink></div>
    <div v-else class="space-y-6">
      <section class="rounded-xl border p-5">
        <h2 class="text-lg font-semibold">Order review</h2>
        <ul class="mt-4 divide-y"><li v-for="item in items" :key="item.productId" class="flex justify-between gap-3 py-3"><span>{{ item.name }} × {{ item.quantity }}</span><strong>{{ formatPrice(item.price * item.quantity) }}</strong></li></ul>
        <div class="mt-4 flex justify-between border-t pt-4 text-xl font-bold"><span>Subtotal</span><span>{{ formatPrice(subtotal) }}</span></div>
        <div v-if="quote" class="mt-3 space-y-2 rounded-lg bg-gray-50 p-4"><div class="flex justify-between text-sm"><span>Delivery</span><strong>{{formatPrice(quote.fee)}}</strong></div><div class="flex justify-between border-t pt-2 font-bold"><span>Estimated total</span><strong>{{formatPrice(subtotal+quote.fee)}}</strong></div></div>
        <p class="mt-2 text-sm text-gray-500">Prices and stock are rechecked on the server before payment.</p>
      </section>
      <form class="space-y-4 rounded-xl border p-5" @submit.prevent="pay">
        <h2 class="text-lg font-semibold">Delivery details</h2>
        <label class="block">Full name<input v-model="fullName" autocomplete="name" required class="mt-1 block w-full rounded-md border p-3"></label>
        <label class="block">Phone number<input v-model="phone" autocomplete="tel" required class="mt-1 block w-full rounded-md border p-3" placeholder="07xx xxx xxx"></label>
        <label class="block">Delivery address<textarea v-model="address" autocomplete="street-address" required rows="2" class="mt-1 block w-full rounded-md border p-3"></textarea></label>
        <label class="block">City / town<input v-model="city" autocomplete="address-level2" required class="mt-1 block w-full rounded-md border p-3"></label>
        <label class="block">County<input v-model="county" autocomplete="address-level1" required class="mt-1 block w-full rounded-md border p-3"></label>
        <label class="block">Delivery method<select v-model="selectedMethod" class="mt-1 block w-full rounded-md border p-3"><option value="standard">Standard</option><option value="express">Express</option><option value="same_day">Same-day</option><option value="pickup">Pickup</option><option value="special">Special delivery</option></select></label>
        <button type="button" :disabled="quoting" class="w-full rounded-lg border px-4 py-2" @click="calculateShipping">{{quoting ? "Calculating…" : "Calculate delivery fee"}}</button>
        <div v-if="quote" class="rounded-lg bg-violet-50 p-4 text-sm text-violet-900"><div class="flex justify-between"><span>Delivery fee</span><strong>{{formatPrice(quote.fee)}}</strong></div><p class="mt-1">Estimated delivery: {{quote.estimatedDays}}</p></div>
        <label class="block">Order note (optional)<textarea v-model="note" rows="2" class="mt-1 block w-full rounded-md border p-3"></textarea></label>
        <p v-if="errorMessage" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">{{ errorMessage }}</p>
        <button type="submit" :disabled="submitting" class="w-full rounded-lg bg-purple-700 px-5 py-3 font-semibold text-white disabled:opacity-60">{{ submitting ? 'Starting secure payment…' : 'Continue to Paystack' }}</button>
      </form>
      <NuxtLink to="/marketplace/cart" class="inline-block text-sm underline">Back to cart</NuxtLink>
    </div>
  </main>
</template>
