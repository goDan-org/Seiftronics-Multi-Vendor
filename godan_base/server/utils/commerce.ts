import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { H3Event } from 'h3';

type CommerceConfig = ReturnType<typeof useRuntimeConfig>;

export function createCommerceSupabase(config: CommerceConfig): SupabaseClient {
  if (!config.public.supabase.url || !config.supabaseServiceRoleKey) {
    throw createError({ statusCode: 503, statusMessage: 'Commerce services are not configured.' });
  }
  return createClient(config.public.supabase.url, config.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export async function requireCommerceUser(event: H3Event, supabase: SupabaseClient): Promise<User> {
  const authorization = getHeader(event, 'authorization') || '';
  const token = authorization.match(/^Bearer\\s+(.+)$/i)?.[1]?.trim();
  if (!token) throw createError({ statusCode: 401, statusMessage: 'Sign in to continue.' });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw createError({ statusCode: 401, statusMessage: 'Your session is invalid. Sign in again.' });
  return data.user;
}

export type PaystackResponse<T> = {
  status: boolean;
  message?: string;
  data: T;
};

export async function paystackRequest<T>(
  config: CommerceConfig,
  path: string,
  init?: RequestInit,
): Promise<PaystackResponse<T>> {
  if (!config.paystackSecretKey) throw createError({ statusCode: 503, statusMessage: 'Payments are not configured.' });
  // Paths are server-authored. Reject absolute URLs to prevent credential forwarding.
  if (!path || path.startsWith('//') || /^https?:\\/\\//i.test(path)) {
    throw createError({ statusCode: 500, statusMessage: 'Invalid payment provider request path.' });
  }
  let response: Response;
  try {
    response = await fetch(`https://api.paystack.co/${path.replace(/^\\//, '')}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${config.paystackSecretKey}`,
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
      signal: init?.signal ?? AbortSignal.timeout(15000),
    });
  } catch (error) {
    // Preserve ambiguous network failures so callers can keep orders pending for reconciliation.
    throw error;
  }
  const data = await response.json().catch(() => null) as PaystackResponse<T> | null;
  if (!response.ok || !data || data.status !== true || !data.data) {
    throw createError({ statusCode: 502, statusMessage: 'Payment provider request failed. Please try again or contact support.' });
  }
  return data;
}
