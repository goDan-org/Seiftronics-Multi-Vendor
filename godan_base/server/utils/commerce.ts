import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

type CommerceConfig = ReturnType<typeof useRuntimeConfig>;

export function createCommerceSupabase(config: CommerceConfig): SupabaseClient {
  if (!config.public.supabase.url || !config.supabaseServiceRoleKey) {
    throw createError({ statusCode: 503, statusMessage: 'Commerce services are not configured.' });
  }
  return createClient(config.public.supabase.url, config.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export async function requireCommerceUser(event: Parameters<typeof getHeader>[0], supabase: SupabaseClient): Promise<User> {
  const authorization = getHeader(event, 'authorization') || '';
  const token = authorization.match(/^Bearer\\s+(.+)$/i)?.[1];
  if (!token) throw createError({ statusCode: 401, statusMessage: 'Sign in to continue.' });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw createError({ statusCode: 401, statusMessage: 'Your session is invalid. Sign in again.' });
  return data.user;
}

export async function paystackRequest<T>(config: CommerceConfig, path: string, init?: RequestInit): Promise<T> {
  if (!config.paystackSecretKey) throw createError({ statusCode: 503, statusMessage: 'Payments are not configured.' });
  const response = await fetch(`https://api.paystack.co/${path.replace(/^\\//, '')}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${config.paystackSecretKey}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = await response.json().catch(() => null) as T & { status?: boolean; message?: string } | null;
  if (!response.ok || !data || (typeof data === 'object' && 'status' in data && data.status === false)) {
    throw createError({ statusCode: 502, statusMessage: 'Payment provider request failed. Please try again or contact support.' });
  }
  return data as T;
}
