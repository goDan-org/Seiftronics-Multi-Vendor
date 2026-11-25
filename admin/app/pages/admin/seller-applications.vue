<script setup lang="ts">
definePageMeta({ layout: false });
useSeoMeta({ title: 'Seller Applications | goDan Admin' });

type ApplicationStatus = 'pending' | 'approved' | 'rejected';
type SellerApplication = {
  id: string;
  applicant_id: string;
  business_name: string;
  contact_phone: string;
  business_description: string | null;
  status: ApplicationStatus;
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

const supabase = useNuxtApp().$supabase as any;
const loading = ref(true);
const savingId = ref('');
const allowed = ref(false);
const errorMessage = ref('');
const successMessage = ref('');
const filter = ref<ApplicationStatus | 'all'>('pending');
const applications = ref<SellerApplication[]>([]);
const notes = reactive<Record<string, string>>({});

async function loadApplications() {
  loading.value = true;
  errorMessage.value = '';
  successMessage.value = '';
  try {
    if (!supabase) throw new Error('Backend unavailable');
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      await navigateTo('/my-account');
      return;
    }
    const { data: adminData, error: adminError } = await supabase.rpc('is_admin');
    if (adminError || adminData !== true) {
      errorMessage.value = 'Admin access is required to review seller applications.';
      allowed.value = false;
      return;
    }
    allowed.value = true;
    let query = supabase.from('seller_applications')
      .select('id,applicant_id,business_name,contact_phone,business_description,status,review_note,reviewed_by,reviewed_at,created_at')
      .order('created_at', { ascending: false });
    if (filter.value !== 'all') query = query.eq('status', filter.value);
    const { data, error } = await query;
    if (error) throw error;
    applications.value = data ?? [];
    for (const app of applications.value) if (notes[app.id] === undefined) notes[app.id] = app.review_note ?? '';
  } catch {
    errorMessage.value = 'Could not load applications. Check your database migration and admin read permissions, then retry.';
  } finally {
    loading.value = false;
  }
}

async function reviewApplication(app: SellerApplication, decision: 'approved' | 'rejected') {
  if (savingId.value) return;
  savingId.value = app.id;
  errorMessage.value = '';
  successMessage.value = '';
  try {
    const { error } = await supabase.rpc('review_seller_application', {
      p_application_id: app.id,
      p_decision: decision,
      p_review_note: notes[app.id]?.trim() || null,
    });
    if (error) throw error;
    successMessage.value = decision === 'approved'
      ? `${app.business_name} approved. Seller access has been enabled.`
      : `${app.business_name} application rejected.`;
    await loadApplications();
  } catch {
    errorMessage.value = 'Review action failed. Confirm the seller workflow migration is applied and your role has sellers.write permission.';
  } finally {
    savingId.value = '';
  }
}

watch(filter, loadApplications);
onMounted(loadApplications);
</script>

<template>
  <main class="min-h-screen bg-slate-950 text-slate-100">
    <div class="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <header class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <NuxtLink to="/admin" class="text-sm text-violet-400 hover:text-violet-300">← Admin dashboard</NuxtLink>
          <h1 class="mt-2 text-2xl font-bold">Seller applications</h1>
          <p class="mt-1 text-sm text-slate-400">Review marketplace seller requests and record a decision.</p>
        </div>
        <button type="button" @click="loadApplications" :disabled="loading" class="rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-900 disabled:opacity-50">Refresh</button>
      </header>

      <div class="mt-6 flex flex-wrap items-center gap-3">
        <label for="application-filter" class="text-sm text-slate-400">Status</label>
        <select id="application-filter" v-model="filter" class="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm">
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="all">All applications</option>
        </select>
        <span class="text-sm text-slate-500">{{ applications.length }} result(s)</span>
      </div>

      <p v-if="errorMessage" role="alert" class="mt-5 rounded-xl border border-red-900 bg-red-950/60 p-4 text-sm text-red-300">{{ errorMessage }}</p>
      <p v-if="successMessage" role="status" class="mt-5 rounded-xl border border-emerald-900 bg-emerald-950/50 p-4 text-sm text-emerald-300">{{ successMessage }}</p>

      <div v-if="loading" class="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-8 text-center text-slate-400">Loading applications…</div>
      <div v-else-if="!allowed" class="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-8 text-center">
        <h2 class="font-semibold">Access restricted</h2>
        <p class="mt-2 text-sm text-slate-400">Your account cannot access seller application reviews.</p>
      </div>
      <div v-else-if="applications.length === 0" class="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-8 text-center">
        <h2 class="font-semibold">No applications found</h2>
        <p class="mt-2 text-sm text-slate-400">There are no applications in this status right now.</p>
      </div>
      <section v-else class="mt-6 space-y-4">
        <article v-for="app in applications" :key="app.id" class="rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:p-6">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 class="text-lg font-semibold">{{ app.business_name }}</h2>
              <p class="mt-1 text-sm text-slate-400">{{ app.contact_phone }}</p>
            </div>
            <span class="rounded-full border px-3 py-1 text-xs capitalize" :class="app.status === 'pending' ? 'border-amber-700 bg-amber-950/50 text-amber-300' : app.status === 'approved' ? 'border-emerald-700 bg-emerald-950/50 text-emerald-300' : 'border-rose-800 bg-rose-950/50 text-rose-300'">{{ app.status }}</span>
          </div>
          <p v-if="app.business_description" class="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-300">{{ app.business_description }}</p>
          <dl class="mt-4 grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
            <div><dt class="inline">Submitted: </dt><dd class="inline">{{ new Date(app.created_at).toLocaleString() }}</dd></div>
            <div><dt class="inline">Applicant ID: </dt><dd class="inline break-all">{{ app.applicant_id }}</dd></div>
            <div v-if="app.reviewed_at"><dt class="inline">Reviewed: </dt><dd class="inline">{{ new Date(app.reviewed_at).toLocaleString() }}</dd></div>
            <div v-if="app.review_note"><dt class="inline">Review note: </dt><dd class="inline">{{ app.review_note }}</dd></div>
          </dl>
          <div v-if="app.status === 'pending'" class="mt-5 border-t border-slate-800 pt-5">
            <label :for="'note-' + app.id" class="mb-2 block text-sm font-medium">Decision note (optional)</label>
            <textarea :id="'note-' + app.id" v-model="notes[app.id]" rows="3" maxlength="2000" class="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-violet-500" placeholder="Reason or guidance for the applicant"></textarea>
            <div class="mt-3 flex flex-wrap gap-3">
              <button type="button" @click="reviewApplication(app, 'approved')" :disabled="!!savingId" class="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold hover:bg-emerald-600 disabled:opacity-50">{{ savingId === app.id ? 'Saving…' : 'Approve seller' }}</button>
              <button type="button" @click="reviewApplication(app, 'rejected')" :disabled="!!savingId" class="rounded-lg bg-rose-800 px-4 py-2 text-sm font-semibold hover:bg-rose-700 disabled:opacity-50">{{ savingId === app.id ? 'Saving…' : 'Reject application' }}</button>
            </div>
          </div>
        </article>
      </section>
    </div>
  </main>
</template>
