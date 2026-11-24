import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export default defineNuxtPlugin(() => {
  const { supabase: config } = useRuntimeConfig().public;
  const client =
    config.url && config.anonKey
      ? createClient(config.url, config.anonKey, {
          auth: {
            autoRefreshToken: import.meta.client,
            detectSessionInUrl: import.meta.client,
            persistSession: import.meta.client,
          },
        })
      : null;

  return {
    provide: {
      supabase: client,
    },
  };
});

declare module '#app' {
  interface NuxtApp {
    $supabase: SupabaseClient | null;
  }
}

declare module 'vue' {
  interface ComponentCustomProperties {
    $supabase: SupabaseClient | null;
  }
}
