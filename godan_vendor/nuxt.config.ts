import { defineNuxtConfig } from 'nuxt/config';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
const vendorRoot = fileURLToPath(new URL('.', import.meta.url));
export default defineNuxtConfig({
  rootDir: vendorRoot,
  srcDir: fileURLToPath(new URL('./app/', import.meta.url)),
  buildDir: fileURLToPath(new URL('./.nuxt/', import.meta.url)),
  compatibilityDate: '2026-11-24',
  devServer: { host: '0.0.0.0' },
  vite: { root: vendorRoot, plugins: [tailwindcss()] },
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: 'Vendor Hub | SeifTronics',
      meta: [{ name: 'description', content: 'SeifTronics vendor workspace for marketplace sellers.' }],
      htmlAttrs: { lang: 'en' }
    }
  },
  runtimeConfig: {
    public: {
      supabaseUrl: process.env.NUXT_PUBLIC_SUPABASE_URL || '',
      supabaseAnonKey: process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY || '',
      storefrontUrl: process.env.NUXT_PUBLIC_STOREFRONT_URL || 'https://seiftronics.co.ke'
    }
  }
});