import { createClient } from '@supabase/supabase-js';

const staticPaths = [
  '/',
  '/products',
  '/categories',
  '/wholesale-electronics',
  '/electronics/garissa',
  '/electronics/wajir',
  '/electronics/mandera',
  '/contact',
  '/about',
  '/faq',
  '/shipping-delivery',
  '/privacy-policy',
  '/terms-conditions',
];

const escapeXml = (value: string): string =>
  value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const baseUrl = String(config.public.SITE_URL || 'https://seiftronics.co.ke').replace(/\/+$/, '');
  const urls = new Set(staticPaths.map((path) => `${baseUrl}${path === '/' ? '/' : path}`));

  const supabaseUrl = config.public.supabase?.url;
  const supabaseAnonKey = config.public.supabase?.anonKey;
  if (supabaseUrl && supabaseAnonKey) {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    try {
      for (let offset = 0; offset < 50000; offset += 1000) {
        const { data, error } = await supabase.from('products').select('slug').eq('status', 'active').order('created_at', { ascending: false }).range(offset, offset + 999);
        if (error) throw error;
        const rows = data ?? [];
        for (const row of rows) if (row.slug) urls.add(`${baseUrl}/product/${encodeURIComponent(row.slug)}`);
        if (rows.length < 1000) break;
      }
      const { data: categories, error: categoryError } = await supabase.from('categories').select('slug').order('name');
      if (categoryError) throw categoryError;
      for (const category of categories ?? []) if (category.slug) urls.add(`${baseUrl}/product-category/${encodeURIComponent(category.slug)}`);
    } catch (error) {
      console.warn('[sitemap] Dynamic catalog URLs could not be loaded; static SEO pages remain available.', error);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...urls].map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`).join('\n')}\n</urlset>`;
  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8');
  setHeader(event, 'Cache-Control', 'public, max-age=1800, s-maxage=1800, stale-while-revalidate=3600');
  return xml;
});
