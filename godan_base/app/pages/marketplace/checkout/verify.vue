<script setup lang="ts">
const route = useRoute();
const supabase = useSupabase();
const status = ref<'checking' | 'success' | 'pending' | 'failed'>('checking');
const message = ref('Confirming your payment securely…');
const orderId = ref<string | null>(null);
const { clear } = useMarketplaceCart();
onMounted(async () => {
  const reference = String(route.query.reference || route.query.trxref || '');
  if (!reference) {
    status.value = 'failed'; message.value = 'Payment reference was not found in the return URL.';
    if (import.meta.client) { try { sessionStorage.removeItem('godan.marketplace.checkout.idempotency'); } catch { /* ignore storage errors */ } }
    return;
  }
  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session?.access_token) throw new Error('Please sign in to confirm this order.');
    const result = await $fetch<{ success: boolean; paymentStatus?: 'pending' | 'failed'; orderId: string; message: string }>(`/api/marketplace/checkout/verify?reference=${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${sessionData.session.access_token}` },
    });
    orderId.value = result.orderId; status.value = result.success ? 'success' : result.paymentStatus === 'pending' ? 'pending' : 'failed'; message.value = result.message;
    if (result.success) clear();
    if (result.success || status.value === 'failed') { try { sessionStorage.removeItem('godan.marketplace.checkout.idempotency'); } catch { /* ignore storage errors */ } }
  } catch (error: unknown) {
    status.value = 'failed'; message.value = error instanceof Error ? error.message : 'Could not confirm payment. Try again later.';
  }
});
useSeoMeta({ title: 'Payment status | goDan Marketplace' });
</script>
<template>
  <main class="container mx-auto my-16 max-w-xl px-4">
    <section class="rounded-2xl border p-8 text-center">
      <div class="mx-auto mb-4 h-12 w-12 rounded-full bg-gray-100 text-2xl leading-[3rem]">{{ status === 'checking' ? '…' : status === 'success' ? '✓' : status === 'pending' ? '⌛' : '!' }}</div>
      <h1 class="text-2xl font-bold">{{ status === 'checking' ? 'Checking payment' : status === 'success' ? 'Payment confirmed' : status === 'pending' ? 'Payment pending' : 'Payment not confirmed' }}</h1>
      <p class="mt-3 text-gray-600">{{ message }}</p>
      <p v-if="orderId && status === 'success'" class="mt-4 break-all text-sm">Order: {{ orderId }}</p>
      <div class="mt-6 flex justify-center gap-3">
        <NuxtLink to="/marketplace" class="rounded-lg border px-4 py-2">Marketplace</NuxtLink>
        <NuxtLink v-if="status === 'failed'" to="/marketplace/cart" class="rounded-lg bg-purple-700 px-4 py-2 text-white">Return to cart</NuxtLink>
      </div>
    </section>
  </main>
</template>
