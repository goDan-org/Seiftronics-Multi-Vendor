<script setup lang="ts">
const sb = useNuxtApp().$supabase as any
const email = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')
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
    const { data: isAdmin, error: permissionError } = await sb.rpc('is_admin')
    if (permissionError) throw permissionError
    if (isAdmin !== true) {
      await sb.auth.signOut()
      throw new Error('Your account does not have administrator permissions.')
    }
    await navigateTo('/')
  } catch (e: any) { error.value = e?.message || 'Sign-in failed.' }
  finally { busy.value = false }
}
</script>
<template>
  <main class="login-page">
    <section class="login-card">
      <div class="login-logo"><div class="brand-mark">ST</div><div><div class="brand-name">SeifTronics Admin</div><div class="brand-caption">Marketplace operations</div></div></div>
      <h1>Welcome back</h1>
      <p class="login-subtitle">Sign in to manage your marketplace. Administrator access is verified securely against your account.</p>
      <form @submit.prevent="signIn">
        <label class="login-field"><span>Email address</span><input v-model="email" type="email" autocomplete="username" placeholder="admin@yourdomain.com" required /></label>
        <label class="login-field"><span>Password</span><input v-model="password" type="password" autocomplete="current-password" placeholder="Enter your password" required /></label>
        <p v-if="error" class="login-error">{{error}}</p>
        <button class="login-submit" :disabled="busy">{{busy ? 'Verifying administrator access…' : 'Sign in to admin'}}</button>
      </form>
      <p class="login-note">Private administration portal · Backend verified access</p>
    </section>
  </main>
</template>