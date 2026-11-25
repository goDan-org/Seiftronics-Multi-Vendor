import { createClient } from '@supabase/supabase-js'

export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig()
  const client = config.public.supabaseUrl && config.public.supabaseAnonKey
    ? createClient(config.public.supabaseUrl, config.public.supabaseAnonKey, {
        auth: { autoRefreshToken: true, detectSessionInUrl: true, persistSession: true }
      })
    : null
  return { provide: { supabase: client } }
})