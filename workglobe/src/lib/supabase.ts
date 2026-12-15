import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function cleanBrowserEnv(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\s+/g, '');
}

const rawSupabaseUrl = cleanBrowserEnv((import.meta.env?.VITE_SUPABASE_URL as string | undefined));
let supabaseUrl = rawSupabaseUrl;
if (rawSupabaseUrl) {
  try {
    const parsed = new URL(rawSupabaseUrl);
    if (parsed.pathname && parsed.pathname !== '/' && parsed.hostname.endsWith('.supabase.co')) {
      supabaseUrl = parsed.origin;
    }
  } catch {
    supabaseUrl = '';
  }
}
const supabaseAnonKey = cleanBrowserEnv((import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined));

export interface InitialAuthCallback {
  type: string | null;
  hasAccessToken: boolean;
  code: string | null;
  tokenHash: string | null;
  error: string | null;
  errorCode: string | null;
  errorDescription: string | null;
}

function captureInitialAuthCallback(): InitialAuthCallback {
  if (typeof window === 'undefined') {
    return {
      type: null,
      hasAccessToken: false,
      code: null,
      tokenHash: null,
      error: null,
      errorCode: null,
      errorDescription: null,
    };
  }

  const searchParams = new URLSearchParams(window.location.search);
  const rawHash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(rawHash);

  const pick = (key: string): string | null =>
    hashParams.get(key) ?? searchParams.get(key);

  return {
    type: pick('type'),
    hasAccessToken: hashParams.has('access_token'),
    code: searchParams.get('code'),
    tokenHash: pick('token_hash'),
    error: pick('error'),
    errorCode: pick('error_code'),
    errorDescription: pick('error_description'),
  };
}

export function formatAuthCallbackError(
  errorCode?: string | null,
  errorDescription?: string | null,
  fallback?: string
): string {
  const code = (errorCode || '').toLowerCase();
  const desc = (errorDescription || '').trim();
  const lowerDesc = desc.toLowerCase();

  if (
    code === 'otp_expired' ||
    lowerDesc.includes('expired') ||
    lowerDesc.includes('invalid or has expired')
  ) {
    return 'This email confirmation link has expired or was already used. If you already verified your account, try signing in below—otherwise request a new confirmation email.';
  }

  if (lowerDesc.includes('code verifier') || lowerDesc.includes('pkce')) {
    return 'This verification link was opened in a different browser session than signup. Please try signing in below or request a fresh confirmation link.';
  }

  if (code === 'access_denied') {
    return desc
      ? `${desc}. Please sign in if your account is already active, or request a new confirmation email.`
      : 'Verification was cancelled or denied. Please request a new confirmation email or sign in.';
  }

  if (desc) return desc;
  return fallback || 'Unable to verify your email link. Please try signing in or request a new confirmation email.';
}

export function getWorkGlobeAuthRedirectUrl(
  path = '/login',
  fallbackAppUrl?: string
): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin.replace(/\/$/, '');
    if (origin && !/aistudio\.google\.com|accounts\.google\.com/i.test(origin)) {
      return `${origin}${cleanPath}`;
    }
  }
  if (fallbackAppUrl) {
    const cleanFallback = fallbackAppUrl.replace(/\/$/, '');
    if (!/aistudio\.google\.com|accounts\.google\.com/i.test(cleanFallback)) {
      return `${cleanFallback}${cleanPath}`;
    }
  }
  return cleanPath;
}

// Captured synchronously before createClient() starts asynchronous URL hash cleanup
export const initialAuthCallback: InitialAuthCallback = captureInitialAuthCallback();

function isPublishableSupabaseKey(value: string): boolean {
  if (value.startsWith('sb_publishable_')) return true;
  if (!value.startsWith('eyJ')) return false;
  try {
    const payloadPart = value.split('.')[1] || '';
    const normalized = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '='));
    const payload = JSON.parse(decoded) as { role?: string };
    return payload.role === 'anon';
  } catch {
    return false;
  }
}
const hasPublishableSupabaseKey = isPublishableSupabaseKey(supabaseAnonKey);

// Never initialize a browser Supabase client with a secret/service-role key.
export const isSupabaseClientConfigured = Boolean(supabaseUrl && supabaseAnonKey && isPublishableSupabaseKey);

export const supabase: SupabaseClient | null = isSupabaseClientConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        flowType: 'implicit',
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;
