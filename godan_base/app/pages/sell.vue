<script setup lang="ts">
definePageMeta({ layout: 'default' });
useSeoMeta({ title: 'Become a Seller' });

type SellerApplication = {
  id: string;
  business_name: string;
  contact_phone: string;
  business_description: string | null;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string | null;
  created_at: string;
};

const supabase = useNuxtApp().$supabase as any;
const { viewer } = useAuth();
const loading = ref(true);
const submitting = ref(false);
const application = ref<SellerApplication | null>(null);
const businessName = ref('');
const phone = ref('');
const description = ref('');
const errorMessage = ref('');
const successMessage = ref('');

async function loadApplication() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      application.value = null;
      loading.value = false;
      return;
    }
    const { data, error } = await supabase
      .from('seller_applications')
      .select('id,business_name,contact_phone,business_description,status,review_note,created_at')
      .eq('applicant_id', authData.user.id)
      .order('created_at', { ascending: false })
      .limit(1);
    if (error) throw error;
    application.value = data?.[0] ?? null;
  } catch {
    errorMessage.value = 'We could not load your seller application. Please try again.';
  } finally {
    loading.value = false;
  }
}

async function submitApplication() {
  if (submitting.value) return;
  if (businessName.value.trim().length < 2 || phone.value.trim().length < 7) {
    errorMessage.value = 'Enter a business name and a valid contact phone number.';
    return;
  }
  submitting.value = true;
  errorMessage.value = '';
  successMessage.value = '';
  try {
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      errorMessage.value = 'Please sign in before submitting your seller application.';
      return;
    }
    const { error } = await supabase.from('seller_applications').insert({
      applicant_id: authData.user.id,
      business_name: businessName.value.trim(),
      contact_phone: phone.value.trim(),
      business_description: description.value.trim() || null,
      status: 'pending',
    });
    if (error) throw error;
    successMessage.value = 'Your application has been submitted for review.';
    businessName.value = '';
    phone.value = '';
    description.value = '';
    await loadApplication();
  } catch {
    errorMessage.value = 'Application submission failed. Please try again later.';
  } finally {
    submitting.value = false;
  }
}

onMounted(loadApplication);
</script>

<template>
  <section class="container max-w-3xl py-10">
    <div class="mb-8">
      <p class="text-sm font-semibold uppercase tracking-wider text-primary">SeifTronics Marketplace</p>
      <h1 class="mt-2 text-3xl font-bold">Sell on SeifTronics</h1>
      <p class="mt-3 max-w-2xl text-gray-600">Apply to become a seller. Once approved, we'll enable your seller account so you can take the next steps to list your products.</p>
    </div>

    <div v-if="loading" class="rounded-xl border p-6 text-gray-500">Loading your application status…</div>
    <div v-else-if="!viewer" class="rounded-xl border bg-gray-50 p-6">
      <h2 class="font-semibold text-lg">Sign in to apply</h2>
      <p class="mt-2 text-sm text-gray-600">You need a SeifTronics account before submitting a seller application.</p>
      <NuxtLink to="/my-account" class="mt-4 inline-flex rounded-lg bg-primary px-5 py-3 font-semibold text-white">Sign in or create account</NuxtLink>
    </div>
    <template v-else>
      <div v-if="application?.status === 'approved'" class="rounded-xl border border-green-200 bg-green-50 p-6">
        <h2 class="text-xl font-semibold text-green-800">You're approved to sell 🎉</h2>
        <p class="mt-2 text-sm text-green-700">Your seller application for <strong>{{ application.business_name }}</strong> was approved. Seller tools are being prepared for your account.</p>
      </div>
      <div v-else-if="application?.status === 'pending'" class="rounded-xl border border-amber-200 bg-amber-50 p-6">
        <h2 class="text-xl font-semibold text-amber-900">Application under review</h2>
        <p class="mt-2 text-sm text-amber-800">Your application for <strong>{{ application.business_name }}</strong> was submitted. We'll update this page when a decision is made.</p>
        <p class="mt-2 text-xs text-amber-700">Submitted {{ new Date(application.created_at).toLocaleDateString() }}</p>
      </div>
      <div v-else class="rounded-2xl border bg-white p-6 shadow-sm">
        <p v-if="application?.status === 'rejected'" class="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
          Your previous application was not approved. You may submit a new application with updated details.
          <span v-if="application.review_note" class="mt-2 block">Review note: {{ application.review_note }}</span>
        </p>
        <form class="space-y-5" @submit.prevent="submitApplication">
          <div>
            <label for="business-name" class="mb-1 block text-sm font-medium">Business or seller name</label>
            <input id="business-name" v-model="businessName" required minlength="2" maxlength="120" class="w-full rounded-lg border px-3 py-3 outline-none focus:border-primary" placeholder="e.g. Nairobi Gadgets" />
          </div>
          <div>
            <label for="seller-phone" class="mb-1 block text-sm font-medium">Contact phone</label>
            <input id="seller-phone" v-model="phone" required minlength="7" maxlength="30" class="w-full rounded-lg border px-3 py-3 outline-none focus:border-primary" placeholder="Phone number customers or our team can reach you on" />
          </div>
          <div>
            <label for="seller-description" class="mb-1 block text-sm font-medium">What do you plan to sell? (optional)</label>
            <textarea id="seller-description" v-model="description" maxlength="2000" rows="4" class="w-full rounded-lg border px-3 py-3 outline-none focus:border-primary" placeholder="Tell us briefly about your products or business"></textarea>
          </div>
          <p v-if="errorMessage" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">{{ errorMessage }}</p>
          <p v-if="successMessage" class="rounded-lg bg-green-50 p-3 text-sm text-green-700">{{ successMessage }}</p>
          <button type="submit" :disabled="submitting" class="rounded-lg bg-primary px-5 py-3 font-semibold text-white disabled:opacity-60">
            {{ submitting ? 'Submitting…' : 'Submit seller application' }}
          </button>
        </form>
      </div>
    </template>
  </section>
</template>
