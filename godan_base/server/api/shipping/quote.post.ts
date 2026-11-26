import { createClient } from '@supabase/supabase-js';

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig();
  const body = await readBody<{ county?: string; town?: string; method?: string }>(event);
  const county = String(body?.county || '').trim();
  const town = String(body?.town || '').trim();
  const method = String(body?.method || 'standard').trim();
  if (!county || !town || !['standard','express','same_day','pickup','special'].includes(method)) throw createError({ statusCode: 400, statusMessage: 'County, town and delivery method are required.' });
  if (!config.public.supabase.url || !config.public.supabase.anonKey) throw createError({ statusCode: 503, statusMessage: 'Shipping quotes are unavailable.' });
  const client = createClient(config.public.supabase.url, config.public.supabase.anonKey, { auth: { persistSession: false } });
  const { data, error } = await client.from('shipping_rates').select('id,county,town,delivery_method,fee,estimated_days').eq('active',true).ilike('county',county).ilike('town',town).eq('delivery_method',method).limit(1).maybeSingle();
  if (error) throw createError({ statusCode: 500, statusMessage: 'Could not calculate delivery fee.' });
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Delivery is not currently available for this location and method.' });
  return { rateId: data.id, fee: Number(data.fee), estimatedDays: data.estimated_days, method: data.delivery_method, county: data.county, town: data.town };
});
