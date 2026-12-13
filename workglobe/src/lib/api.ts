import { supabase } from './supabase.ts';

async function attachAuthHeader(
  headers: Headers,
  requireAuth?: boolean,
  forceRefresh = false
): Promise<boolean> {
  if (!supabase) {
    if (requireAuth) {
      throw new Error('Supabase authentication is not configured yet.');
    }
    return false;
  }

  let token: string | undefined;
  if (forceRefresh) {
    const { data } = await supabase.auth.refreshSession();
    token = data.session?.access_token;
  } else {
    const { data } = await supabase.auth.getSession();
    token = data.session?.access_token;
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
    return true;
  }

  if (requireAuth) {
    throw new Error('Please sign in to continue.');
  }
  return false;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { requireAuth?: boolean } = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const hadExplicitAuthHeader = headers.has('Authorization');
  if (!hadExplicitAuthHeader) {
    await attachAuthHeader(headers, options.requireAuth, false);
  }

  let response = await fetch(path, {
    ...options,
    headers,
  });

  // If access token expired mid-session, try a single transparent session refresh
  if (response.status === 401 && supabase && !hadExplicitAuthHeader) {
    const refreshed = await attachAuthHeader(headers, false, true);
    if (refreshed) {
      response = await fetch(path, {
        ...options,
        headers,
      });
    }
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(payload.error || 'Your session has expired. Please sign in again.');
    }
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return payload as T;
}
