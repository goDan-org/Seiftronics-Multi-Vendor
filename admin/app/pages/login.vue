<script setup lang="ts">
const sb = useNuxtApp().$supabase as any
const email = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')
const config = useRuntimeConfig()
onMounted(async () => {
  if (!sb) return
  const { data } = await sb.auth.getSession()
  if (data.session) await navigateTo('/')
})
async function signIn() {
  error.value = ''
  if (!sb) { error.value = 'Admin portal is not configured yet.'; return }
  busy.value = true
  try {
    const { error: authError } = await sb.auth.signInWithPassword({ email: email.value, password: password.value })
    if (authError) throw authError
    const { data: permissions, error: permissionError } = await sb.rpc('get_my_admin_permissions')
    if (permissionError) throw permissionError
    if (!(permissions || []).includes('admin.access') && !(permissions || []).includes('finance.read') && !(permissions || []).includes('finance.write') && !(permissions || []).includes('catalog.write')) {
      await sb.auth.signOut()
      throw new Error('Your account does not have administrator permissions.')
    }
    await navigateTo('/')
  } catch (e: any) { error.value = e?.message || 'Sign-in failed.' }
  finally { busy.value = false }
}
</script>
<template>
  <main class="min-h-screen bg-[#080d18] text-slate-100 grid place-items-center p-5">
    <section class="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
      <div class="mb-7">
        <p class="text-sm font-semibold tracking-widest text-violet-400">GODAN CONTROL</p>
        <h1 class="mt-2 text-3xl font-bold">Admin sign in</h1>
        <p class="mt-2 text-sm text-slate-400">Restricted access. Sign in with an approved goDan administrator account.</p>
      </div>
      <form class="space-y-4" @submit.prevent="signIn">
        <label class="block text-sm font-medium">Email
          <input v-model="email" type="email" autocomplete="username" required class="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 outline-none focus:border-violet-500" />
        </label>
        <label class="block text-sm font-medium">Password
          <input v-model="password" type="password" autocomplete="current-password" required class="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 outline-none focus:border-violet-500" />
        </label>
        <p v-if="error" class="rounded-lg border border-red-900 bg-red-950/60 p-3 text-sm text-red-300">{{ error }}</p>
        <button :disabled="busy" class="w-full rounded-lg bg-violet-600 px-4 py-3 font-semibold hover:bg-violet-500 disabled:opacity-50">{{ busy ? 'Verifying access…' : 'Sign in securely' }}</button>
      </form>
      <p class="mt-6 text-center text-xs text-slate-500">Access is permission-checked against goDan's backend.</p>
    </section>
  </main>
</template>