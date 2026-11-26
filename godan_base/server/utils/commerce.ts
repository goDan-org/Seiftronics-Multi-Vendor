import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { H3Event } from 'h3';

type CommerceConfig = ReturnType<typeof useRuntimeConfig>;

export const cleanCommerceText = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

export class PaystackProviderError extends Error {
  constructor(message: string, readonly definitive: boolean) {
    super(message);
    this.name = 'PaystackProviderError';
  }
}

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
  const token = authorization.toLowerCase().startsWith('bearer ') ? authorization.slice(7).trim() : '';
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
  if (!path || path.startsWith('//') || path.includes('://')) {
    throw createError({ statusCode: 500, statusMessage: 'Invalid payment provider request path.' });
  }
  const safePath = path.startsWith('/') ? path.slice(1) : path;
  let response: Response;
  try {
    response = await fetch(`https://api.paystack.co/${safePath}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${config.paystackSecretKey}`,
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
      signal: init?.signal ?? AbortSignal.timeout(15000),
    });
  } catch (error) {
    // A network/timeout error is ambiguous: Paystack may have received the request.
    throw error;
  }
  const data = await response.json().catch(() => null) as PaystackResponse<T> | null;
  if (!response.ok) {
    throw new PaystackProviderError('Payment provider rejected the request.', true);
  }
  if (data?.status === false) {
    throw new PaystackProviderError('Payment provider rejected the transaction.', true);
  }
  if (!data || data.status !== true || !data.data) {
    // A malformed response is not proof that no transaction was created.
    throw new PaystackProviderError('Payment provider response could not be confirmed.', false);
  }
  return data;
}
