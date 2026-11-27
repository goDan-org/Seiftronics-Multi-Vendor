import { createClient } from '@supabase/supabase-js';
export default defineNuxtPlugin(() => {
  const cfg = useRuntimeConfig().public;
  const client = cfg.supabaseUrl && cfg.supabaseAnonKey ? createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { autoRefreshToken: import.meta.client, detectSessionInUrl: import.meta.client, persistSession: import.meta.client }
  }) : null;
  return { provide: { supabase: client } };
});