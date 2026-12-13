import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { EmailOtpType, Session, User } from '@supabase/supabase-js';
import {
  formatAuthCallbackError,
  initialAuthCallback,
  isSupabaseClientConfigured,
  supabase,
} from '../lib/supabase.ts';
import { apiFetch } from '../lib/api.ts';
import type { BackendConfigStatus, Profile } from '../types/workglobe.ts';

export type ConfirmationState = 'idle' | 'verifying' | 'confirmed' | 'error';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  configStatus: BackendConfigStatus;
  loading: boolean;
  authError: string | null;
  confirmationState: ConfirmationState;
  confirmationMessage: string | null;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  clearConfirmationState: () => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const VALID_EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
]);

function stripAuthParamsFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    const authParams = [
      'code',
      'token_hash',
      'type',
      'error',
      'error_code',
      'error_description',
    ];
    let changed = false;
    for (const key of authParams) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (url.hash) {
      url.hash = '';
      changed = true;
    }
    if (changed) {
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`);
    }
  } catch {
    // Ignore history cleanup failures in restricted contexts
  }
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [confirmationState, setConfirmationState] = useState<ConfirmationState>(() => {
    if (
      initialAuthCallback.error ||
      initialAuthCallback.errorCode ||
      initialAuthCallback.errorDescription
    ) {
      return 'error';
    }
    if (
      initialAuthCallback.tokenHash ||
      initialAuthCallback.code ||
      initialAuthCallback.hasAccessToken
    ) {
      return 'verifying';
    }
    return 'idle';
  });
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(() => {
    if (
      initialAuthCallback.error ||
      initialAuthCallback.errorCode ||
      initialAuthCallback.errorDescription
    ) {
      return formatAuthCallbackError(
        initialAuthCallback.errorCode,
        initialAuthCallback.errorDescription
      );
    }
    return null;
  });
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(
    () => initialAuthCallback.type === 'recovery' && !initialAuthCallback.error
  );
  const [configStatus, setConfigStatus] = useState<BackendConfigStatus>({
    supabaseClientConfigured: isSupabaseClientConfigured,
    supabaseServerConfigured: false,
    adminEmail: 'yamravanx9@gmail.com',
  });

  // Deduplicate concurrent /api/auth/sync-profile calls for the same access token
  const syncInFlightRef = useRef<{ token: string; promise: Promise<Profile | null> } | null>(null);

  const syncServerProfile = useCallback(async (activeSession: Session | null): Promise<Profile | null> => {
    if (!activeSession) {
      setProfile(null);
      return null;
    }

    const token = activeSession.access_token;
    if (syncInFlightRef.current && syncInFlightRef.current.token === token) {
      return syncInFlightRef.current.promise;
    }

    const run = (async (): Promise<Profile | null> => {
      try {
        const res = await apiFetch<{ profile: Profile }>('/api/auth/sync-profile', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({}),
        });
        setProfile(res.profile);
        if (res.profile.status === 'suspended') {
          setAuthError('This account has been suspended by an administrator.');
        } else {
          setAuthError(null);
        }
        return res.profile;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unable to verify profile.';
        if (/suspended/i.test(message)) {
          setAuthError(message);
          setProfile(null);
          return null;
        }
        if (supabase) {
          const { data } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', activeSession.user.id)
            .maybeSingle();
          const fallback = (data as Profile) || null;
          setProfile(fallback);
          setAuthError(
            fallback?.status === 'suspended'
              ? 'This account has been suspended by an administrator.'
              : null
          );
          return fallback;
        }
        return null;
      } finally {
        if (syncInFlightRef.current?.token === token) {
          syncInFlightRef.current = null;
        }
      }
    })();

    syncInFlightRef.current = { token, promise: run };
    return run;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    try {
      const { data } = await supabase.auth.getSession();
      setSession(data.session);
      setUser(data.session?.user ?? null);
      await syncServerProfile(data.session);
    } finally {
      setLoading(false);
    }
  }, [syncServerProfile]);

  useEffect(() => {
    let mounted = true;

    // Probe backend status in parallel without blocking auth callback verification
    fetch('/api/config-status')
      .then((r) => r.json())
      .then((cfg) => {
        if (mounted && cfg) {
          setConfigStatus(cfg);
        }
      })
      .catch(() => {
        // Ignore network error during initial status probe
      });

    if (!supabase) {
      setLoading(false);
      return;
    }

    const client = supabase;
    const isSignupConfirmCallback =
      !initialAuthCallback.error &&
      !initialAuthCallback.errorCode &&
      (initialAuthCallback.type === 'signup' ||
        initialAuthCallback.type === 'email' ||
        (initialAuthCallback.hasAccessToken && initialAuthCallback.type !== 'recovery'));

    const { data: subscription } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
        setConfirmationState('idle');
        setConfirmationMessage(null);
      }

      if (event === 'SIGNED_OUT') {
        setSession(null);
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession) {
        if (event !== 'TOKEN_REFRESHED') {
          setLoading(true);
        }
        syncServerProfile(nextSession)
          .then((syncedProfile) => {
            if (!mounted) return;
            if (
              syncedProfile &&
              event === 'SIGNED_IN' &&
              isSignupConfirmCallback
            ) {
              setConfirmationState('confirmed');
              setConfirmationMessage('Your email has been verified and your WORKGLOBE account is active.');
            }
          })
          .finally(() => {
            if (mounted) setLoading(false);
          });
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    async function initSession() {
      try {
        // 1. Surface any explicit Supabase callback errors from hash or query params
        if (
          initialAuthCallback.error ||
          initialAuthCallback.errorCode ||
          initialAuthCallback.errorDescription
        ) {
          const friendly = formatAuthCallbackError(
            initialAuthCallback.errorCode,
            initialAuthCallback.errorDescription
          );
          stripAuthParamsFromUrl();
          if (mounted) {
            setConfirmationState('error');
            setConfirmationMessage(friendly);
            setAuthError(friendly);
          }
          const { data } = await client.auth.getSession();
          if (!mounted) return;
          setSession(data.session);
          setUser(data.session?.user ?? null);
          if (data.session) {
            await syncServerProfile(data.session);
          }
          return;
        }

        // 2. Support token_hash + type links (custom email templates or scanner-safe verification links)
        if (initialAuthCallback.tokenHash) {
          const rawType = (initialAuthCallback.type || 'signup').toLowerCase() as EmailOtpType;
          const otpType: EmailOtpType = VALID_EMAIL_OTP_TYPES.has(rawType) ? rawType : 'signup';

          const { data: otpData, error: otpErr } = await client.auth.verifyOtp({
            token_hash: initialAuthCallback.tokenHash,
            type: otpType,
          });
          stripAuthParamsFromUrl();

          if (!mounted) return;
          if (otpErr) {
            const friendly = formatAuthCallbackError(otpErr.code, otpErr.message);
            setConfirmationState('error');
            setConfirmationMessage(friendly);
            setAuthError(friendly);
            return;
          }

          if (otpData.session) {
            setSession(otpData.session);
            setUser(otpData.session.user);
            const synced = await syncServerProfile(otpData.session);
            if (!mounted) return;
            if (otpType === 'recovery') {
              setIsPasswordRecovery(true);
              setConfirmationState('idle');
            } else if (synced) {
              setConfirmationState('confirmed');
              setConfirmationMessage('Your email has been verified and your WORKGLOBE account is active.');
            }
            return;
          }
        }

        // 3. Standard session recovery (including implicit #access_token=... handled by GoTrueClient)
        const { data, error: sessionErr } = await client.auth.getSession();
        if (!mounted) return;

        if (sessionErr) {
          const friendly = formatAuthCallbackError(sessionErr.code, sessionErr.message);
          stripAuthParamsFromUrl();
          setConfirmationState('error');
          setConfirmationMessage(friendly);
          setAuthError(friendly);
          return;
        }

        // 4. Fallback for PKCE ?code=... links if not already exchanged automatically
        if (!data.session && initialAuthCallback.code) {
          const { data: codeData, error: codeErr } = await client.auth.exchangeCodeForSession(
            initialAuthCallback.code
          );
          stripAuthParamsFromUrl();
          if (!mounted) return;

          if (codeErr) {
            const friendly = formatAuthCallbackError(codeErr.code, codeErr.message);
            setConfirmationState('error');
            setConfirmationMessage(friendly);
            setAuthError(friendly);
            return;
          }

          if (codeData.session) {
            setSession(codeData.session);
            setUser(codeData.session.user);
            const synced = await syncServerProfile(codeData.session);
            if (!mounted) return;
            if (initialAuthCallback.type === 'recovery') {
              setIsPasswordRecovery(true);
              setConfirmationState('idle');
            } else if (synced) {
              setConfirmationState('confirmed');
              setConfirmationMessage('Your email has been verified and your WORKGLOBE account is active.');
            }
            return;
          }
        }

        setSession(data.session);
        setUser(data.session?.user ?? null);

        if (data.session) {
          const synced = await syncServerProfile(data.session);
          if (!mounted) return;
          if (synced && isSignupConfirmCallback) {
            setConfirmationState('confirmed');
            setConfirmationMessage('Your email has been verified and your WORKGLOBE account is active.');
          }
        } else if (initialAuthCallback.hasAccessToken) {
          const friendly =
            'Your confirmation link could not establish an active session. Please try signing in or request a new confirmation email.';
          setConfirmationState('error');
          setConfirmationMessage(friendly);
          setAuthError(friendly);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    initSession();

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [syncServerProfile]);

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    setProfile(null);
    setAuthError(null);
    setConfirmationState('idle');
    setConfirmationMessage(null);
    setIsPasswordRecovery(false);
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  const clearConfirmationState = useCallback(() => {
    setConfirmationState('idle');
    setConfirmationMessage(null);
    setAuthError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        configStatus,
        loading,
        authError,
        confirmationState,
        confirmationMessage,
        isPasswordRecovery,
        clearPasswordRecovery,
        clearConfirmationState,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
