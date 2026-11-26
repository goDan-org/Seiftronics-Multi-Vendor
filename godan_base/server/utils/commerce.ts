import { createHash } from 'node:crypto';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { H3Event } from 'h3';

type CommerceConfig = ReturnType<typeof useRuntimeConfig>;

export const cleanCommerceText = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function requireCheckoutIdempotencyKey(event: H3Event): string {
  const key = cleanCommerceText(getHeader(event, 'idempotency-key'));
  if (!UUID_PATTERN.test(key)) throw createError({ statusCode: 400, statusMessage: 'Checkout retry key is missing or invalid. Refresh checkout and try again.' });
  return key;
}
export function checkoutPaymentReference(userId: string, idempotencyKey: string): string {
  return `gd_${userId.replace(/-/g, '').slice(0, 16)}_${idempotencyKey.replace(/-/g, '')}`;
}
export function checkoutFingerprint(payload: unknown): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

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

type StoredPayment = { id: string; order_id: string; provider_reference: string; status: string; amount: number | string; currency: string; metadata: Record<string, unknown> | null };
type VerifiedPaystackTransaction = { status?: string; reference?: string; amount?: number; currency?: string };
export type ResumedCheckout = { orderId: string; authorizationUrl?: string; paid?: boolean };

export async function resumeCheckout(
  config: CommerceConfig,
  supabase: SupabaseClient,
  userId: string,
  reference: string,
  fingerprint: string,
): Promise<ResumedCheckout | null> {
  const { data: payment, error: paymentError } = await supabase.from('payments')
    .select('id,order_id,provider_reference,status,amount,currency,metadata')
    .eq('provider', 'paystack').eq('provider_reference', reference).maybeSingle() as { data: StoredPayment | null; error: { message: string } | null };
  if (paymentError) throw createError({ statusCode: 503, statusMessage: 'Could not check the previous checkout attempt.' });
  if (!payment) return null;
  if (payment.metadata?.checkout_fingerprint !== fingerprint) {
    throw createError({ statusCode: 409, statusMessage: 'This checkout retry key was already used for different cart or delivery details. Refresh checkout to start a new attempt.' });
  }

  const { data: order, error: orderError } = await supabase.from('orders')
    .select('id,user_id,status').eq('id', payment.order_id).maybeSingle();
  if (orderError || !order || order.user_id !== userId) throw createError({ statusCode: 403, statusMessage: 'Previous checkout attempt does not belong to this account.' });
  if (payment.status === 'success' && order.status === 'paid') return { orderId: order.id, paid: true };
  if (payment.status !== 'pending' || order.status !== 'pending') {
    throw createError({ statusCode: 409, statusMessage: 'This payment attempt is no longer pending. Refresh checkout to try again.' });
  }

  let transaction: VerifiedPaystackTransaction;
  try {
    transaction = (await paystackRequest<VerifiedPaystackTransaction>(config, `transaction/verify/${encodeURIComponent(reference)}`)).data;
  } catch (error) {
    console.error('[checkout resume] Provider verification unavailable', { reference, error });
    const authorizationUrl = cleanCommerceText(payment.metadata?.authorization_url);
    if (authorizationUrl) return { orderId: order.id, authorizationUrl };
    throw createError({ statusCode: 502, statusMessage: `Previous payment outcome is uncertain. Do not start another payment. Contact support with reference: ${reference}` });
  }

  const expectedAmount = Math.round(Number(payment.amount) * 100);
  if (transaction.reference !== reference || transaction.currency !== payment.currency ||
      !Number.isSafeInteger(transaction.amount) || Number(transaction.amount) !== expectedAmount) {
    throw createError({ statusCode: 409, statusMessage: 'Previous payment details did not match this order. Contact support.' });
  }
  if (transaction.status === 'success') {
    const { error: completionError } = await supabase.rpc('complete_marketplace_payment', { p_provider_reference: reference });
    if (completionError) throw createError({ statusCode: 500, statusMessage: `Payment received but order completion needs retry. Contact support with reference: ${reference}` });
    return { orderId: order.id, paid: true };
  }
  if (['failed', 'abandoned'].includes(String(transaction.status))) {
    const { error: releaseError } = await supabase.rpc('release_marketplace_order', { p_order_id: order.id });
    if (releaseError) throw createError({ statusCode: 500, statusMessage: `Payment failed, but stock release needs retry. Contact support with reference: ${reference}` });
    const { error: updateError } = await supabase.from('payments').update({ status: 'failed', updated_at: new Date().toISOString() })
      .eq('id', payment.id).eq('status', 'pending');
    if (updateError) throw createError({ statusCode: 500, statusMessage: `Payment failure reconciliation needs retry. Contact support with reference: ${reference}` });
    throw createError({ statusCode: 409, statusMessage: 'The previous payment failed. Refresh checkout to start a new attempt.' });
  }
  const authorizationUrl = cleanCommerceText(payment.metadata?.authorization_url);
  if (authorizationUrl) return { orderId: order.id, authorizationUrl };
  throw createError({ statusCode: 409, statusMessage: `A payment attempt is still pending. Do not pay again. Contact support with reference: ${reference}` });
}
