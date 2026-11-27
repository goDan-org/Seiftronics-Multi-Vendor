export const useVendorAuth = () => {
  const supabase = useNuxtApp().$supabase as any;
  const user = useState<any>('vendorhub-user', () => null);
  const account = useState<any>('vendorhub-account', () => null);
  const busy = useState('vendorhub-auth-busy', () => false);
  const authError = useState<string>('vendorhub-auth-error', () => '');
  async function loadSession() {
    if (!supabase) { authError.value = 'Supabase is not configured. Add the public Supabase URL and anon key to deployment variables.'; return; }
    const { data, error } = await supabase.auth.getSession();
    if (error) { authError.value = error.message; return; }
    user.value = data.session?.user ?? null;
    if (user.value) {
      const { data: reseller, error: accountError } = await supabase.from('reseller_accounts').select('*').eq('user_id', user.value.id).maybeSingle();
      if (accountError) authError.value = accountError.message;
      account.value = reseller;
    }
  }
  async function signIn(email: string, password: string) {
    if (!supabase) throw new Error('Supabase is not configured.');
    busy.value = true; authError.value = '';
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      user.value = data.user;
      await loadSession();
      await navigateTo('/');
    } catch (e: any) { authError.value = e?.message || 'Sign-in failed'; throw e; }
    finally { busy.value = false; }
  }
  async function signUp(email: string, password: string, name: string) {
    if (!supabase) throw new Error('Supabase is not configured.');
    busy.value = true; authError.value = '';
    try {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: name } } });
      if (error) throw error;
      user.value = data.user;
      if (data.user && data.session) await navigateTo('/');
      else await navigateTo('/login?registered=1');
    } catch (e: any) { authError.value = e?.message || 'Registration failed'; throw e; }
    finally { busy.value = false; }
  }
  async function signOut() {
    if (supabase) await supabase.auth.signOut();
    user.value = null; account.value = null;
    await navigateTo('/login');
  }
  return { supabase, user, account, busy, authError, loadSession, signIn, signUp, signOut };
};