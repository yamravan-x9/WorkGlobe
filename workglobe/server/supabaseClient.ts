import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function cleanEnvValue(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/\s+/g, '');
}

export const AUTHORIZED_ADMIN_EMAIL = (
  cleanEnvValue(process.env.ADMIN_EMAIL) || 'yamravanx9@gmail.com'
).toLowerCase();

export function getSupabaseServerConfig() {
  const rawUrl = cleanEnvValue(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL);
  const anonKey = cleanEnvValue(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY);
  const clientUrl = cleanEnvValue(process.env.VITE_SUPABASE_URL);
  const clientAnonKey = cleanEnvValue(process.env.VITE_SUPABASE_ANON_KEY);

  let url = rawUrl;
  let urlIssue: string | null = null;
  let urlHostKind: string = 'missing';

  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        urlIssue = `Unsupported URL protocol: ${parsed.protocol}`;
        urlHostKind = 'invalid-protocol';
      } else if (parsed.hostname === 'supabase.com' || parsed.hostname === 'app.supabase.com') {
        urlHostKind = 'dashboard-url';
        urlIssue = 'URL points to the Supabase Dashboard instead of the project API URL (https://<project-ref>.supabase.co).';
      } else if (parsed.pathname && parsed.pathname !== '/') {
        urlHostKind = parsed.hostname.endsWith('.supabase.co') ? 'supabase-origin-with-path' : 'custom-with-path';
        url = parsed.origin;
        urlIssue = `Extra path (${parsed.pathname}) was stripped to use project origin.`;
      } else {
        urlHostKind = parsed.hostname.endsWith('.supabase.co') ? 'supabase-project-url' : 'custom-host';
      }
    } catch {
      urlHostKind = 'invalid-url';
      urlIssue = 'Supabase URL is not a valid http(s) URL.';
    }
  }

  let keyKind = 'missing';
  if (anonKey) {
    if (anonKey.startsWith('sb_publishable_')) {
      keyKind = 'sb-publishable-key';
    } else if (anonKey.startsWith('sb_secret_') || anonKey.includes('service_role')) {
      keyKind = 'unexpected-secret-key';
    } else if (anonKey.startsWith('eyJ')) {
      try {
        const payloadPart = anonKey.split('.')[1] || '';
        const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString('utf8')) as { role?: string };
        keyKind = payload.role === 'anon' ? 'jwt-anon-key' : 'unexpected-secret-key';
      } catch {
        keyKind = 'unknown-format';
      }
    } else {
      keyKind = 'unknown-format';
    }
  }

  return {
    url,
    anonKey,
    urlIssue,
    urlHostKind,
    keyKind,
    isServerConfigured: Boolean(
      url &&
      anonKey &&
      (keyKind === 'jwt-anon-key' || keyKind === 'sb-publishable-key') &&
      urlHostKind !== 'invalid-url' &&
      urlHostKind !== 'invalid-protocol' &&
      urlHostKind !== 'dashboard-url'
    ),
    isClientConfigured: Boolean(
      clientUrl &&
      clientAnonKey &&
      (clientAnonKey.startsWith('eyJ') || clientAnonKey.startsWith('sb_publishable_'))
    ),
  };
}

let cachedPublicClient: SupabaseClient | null = null;
let cachedPublicSignature = '';

/**
 * Unauthenticated public Supabase client using ONLY the publishable/anon key.
 * All queries are governed strictly by public PostgreSQL Row Level Security (RLS).
 */
export function getSupabasePublicClient(): SupabaseClient | null {
  const { url, anonKey, isServerConfigured } = getSupabaseServerConfig();
  if (!isServerConfigured) {
    return null;
  }

  const signature = `${url}:${anonKey.slice(0, 8)}`;
  if (cachedPublicClient && cachedPublicSignature === signature) {
    return cachedPublicClient;
  }

  cachedPublicClient = createClient(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
  cachedPublicSignature = signature;
  return cachedPublicClient;
}

/**
 * User-scoped Supabase client using the publishable/anon key + the caller's verified JWT.
 * Every database and storage operation executes under the caller's own RLS permissions.
 */
export function getSupabaseUserClient(accessToken: string): SupabaseClient | null {
  const { url, anonKey, isServerConfigured } = getSupabaseServerConfig();
  if (!isServerConfigured || !accessToken) {
    return null;
  }

  return createClient(url, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
