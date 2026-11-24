export const useSupabase = () => {
  const client = useNuxtApp().$supabase;
  if (!client) {
    throw new Error('Supabase is not configured. Set NUXT_PUBLIC_SUPABASE_URL and NUXT_PUBLIC_SUPABASE_ANON_KEY.');
  }
  return client;
};
