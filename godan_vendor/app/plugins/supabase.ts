import { createClient } from '@supabase/supabase-js';
export default defineNuxtPlugin(() => {
  const cfg = useRuntimeConfig().public;
  const supabaseUrl=String(cfg.supabaseUrl||'');
  const supabaseAnonKey=String(cfg.supabaseAnonKey||'');
  const client = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey, {
    auth: { autoRefreshToken: import.meta.client, detectSessionInUrl: import.meta.client, persistSession: import.meta.client }
  }) : null;
  return { provide: { supabase: client } };
});