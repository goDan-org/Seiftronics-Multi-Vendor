import { defineNuxtConfig } from 'nuxt/config';

export default defineNuxtConfig({
  modules: ['@nuxtjs/tailwindcss'],
  compatibilityDate: '2026-11-25',
  nitro: { preset: 'cloudflare-pages' },
  app: {
    head: {
      title: 'SeifTronics Admin',
      meta: [{ name: 'robots', content: 'noindex, nofollow' }]
    }
  },
  runtimeConfig: {
    public: {
      supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL || '',
      supabaseAnonKey: process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY || '',
      storefrontUrl: process.env.NUXT_PUBLIC_STOREFRONT_URL || 'https://seiftronics.co.ke'
    }
  }
})