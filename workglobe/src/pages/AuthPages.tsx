import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, MailCheck } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { BackendSetupNotice } from '../components/BackendSetupNotice.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { getWorkGlobeAuthRedirectUrl, supabase } from '../lib/supabase.ts';
import { useMarketplaceTaxonomy } from '../lib/useMarketplaceTaxonomy.ts';

function getRoleDashboardPath(role?: string | null): string {
  if (role === 'admin') return '/admin';
  if (role === 'employer') return '/employer';
  return '/candidate';
}

export function LoginPage() {
  const navigate = useNavigate();
  const {
    user,
    profile,
    loading: authLoading,
    authError,
    confirmationState,
    confirmationMessage,
    clearConfirmationState,
    configStatus,
    refreshProfile,
    isPasswordRecovery,
    clearPasswordRecovery,
  } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryDone, setRecoveryDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showResendBox, setShowResendBox] = useState(false);
  const [resendEmail, setResendEmail] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);

  // Automatically route authenticated users (including freshly email-confirmed users) to their dashboard
  useEffect(() => {
    if (authLoading || isPasswordRecovery || !user || !profile) return;
    const timer = window.setTimeout(() => {
      if (confirmationState === 'confirmed') {
        clearConfirmationState();
      }
      navigate(getRoleDashboardPath(profile.role), { replace: true });
    }, confirmationState === 'confirmed' ? 900 : 150);
    return () => window.clearTimeout(timer);
  }, [authLoading, isPasswordRecovery, user, profile, confirmationState, clearConfirmationState, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase credentials are not configured yet.');
      return;
    }

    setLoading(true);
    setError(null);
    setResendMessage(null);
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const { data, error: signInErr } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (signInErr) {
        if (/not confirmed/i.test(signInErr.message)) {
          setResendEmail(normalizedEmail);
          setShowResendBox(true);
          throw new Error(
            'Your email address is not verified yet. Please click the confirmation link in your inbox or resend a fresh verification email below.'
          );
        }
        throw signInErr;
      }
      if (!data.session) {
        setResendEmail(normalizedEmail);
        setShowResendBox(true);
        throw new Error('Please verify your email address before signing in.');
      }

      clearConfirmationState();
      const synced = await apiFetch<{ profile: { role: string } }>('/api/auth/sync-profile', {
        method: 'POST',
        headers: { Authorization: `Bearer ${data.session.access_token}` },
        body: JSON.stringify({}),
      });
      await refreshProfile();
      navigate(getRoleDashboardPath(synced.profile.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const targetEmail = (resendEmail || email).trim().toLowerCase();
    if (!targetEmail) {
      setResendMessage('Please enter the email address you registered with.');
      return;
    }

    setResendLoading(true);
    setResendMessage(null);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: targetEmail,
        options: {
          emailRedirectTo: getWorkGlobeAuthRedirectUrl('/login', configStatus.appUrl),
        },
      });
      if (resendErr) throw resendErr;
      setResendMessage(`A fresh verification link/code has been sent to ${targetEmail}.`);
    } catch (err) {
      setResendMessage(err instanceof Error ? err.message : 'Unable to resend confirmation email.');
    } finally {
      setResendLoading(false);
    }
  };

  const handleVerifyOtpCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const targetEmail = (resendEmail || email).trim().toLowerCase();
    const cleanCode = otpCode.replace(/\s+/g, '');
    if (!targetEmail || !/^\d{6}$/.test(cleanCode)) {
      setResendMessage('Enter your email address and the 6-digit numeric code from your confirmation email.');
      return;
    }

    setOtpLoading(true);
    setResendMessage(null);
    setError(null);
    try {
      const { data: verifyData, error: verifyErr } = await supabase.auth.verifyOtp({
        email: targetEmail,
        token: cleanCode,
        type: 'signup',
      });
      if (verifyErr) throw verifyErr;

      if (verifyData.session) {
        clearConfirmationState();
        const synced = await apiFetch<{ profile: { role: string } }>('/api/auth/sync-profile', {
          method: 'POST',
          headers: { Authorization: `Bearer ${verifyData.session.access_token}` },
          body: JSON.stringify({}),
        });
        await refreshProfile();
        navigate(getRoleDashboardPath(synced.profile.role), { replace: true });
      } else {
        setResendMessage('Email verified! You can now sign in with your password.');
      }
    } catch (err) {
      setResendMessage(err instanceof Error ? err.message : 'Invalid or expired 6-digit verification code.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleRecoveryUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    if (recoveryPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password: recoveryPassword });
      if (updateErr) throw updateErr;
      setRecoveryDone(true);
      setRecoveryPassword('');
      clearPasswordRecovery();
      await refreshProfile();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setLoading(false);
    }
  };

  const effectiveCallbackError =
    confirmationState === 'error' ? confirmationMessage || authError : authError;
  const shouldShowResendPanel =
    showResendBox || confirmationState === 'error';

  return (
    <div className="bg-slate-50 min-h-screen py-14 px-4">
      <SeoHead
        title="Sign In"
        description="Sign in to your WORKGLOBE Candidate, Employer, or Administrator account."
        path="/login"
        noIndex
      />
      <div className="max-w-md mx-auto space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8 space-y-6">
          <div>
            <p className="text-xs font-semibold text-violet-700">WORKGLOBE Account</p>
            <h1 className="mt-1 text-2xl font-extrabold text-navy-900">
              {isPasswordRecovery ? 'Set New Password' : 'Sign In'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {isPasswordRecovery
                ? 'Choose a new password (minimum 8 characters) to complete account recovery.'
                : 'Access your applications, saved roles, or employer hiring console.'}
            </p>
          </div>

          {confirmationState === 'verifying' && (
            <div className="rounded-lg border border-violet-200 bg-violet-50 p-4 flex items-center gap-3 text-xs text-violet-900">
              <Loader2 className="h-4 w-4 animate-spin text-violet-700 shrink-0" />
              <span>Completing your email verification and loading your WORKGLOBE workspace...</span>
            </div>
          )}

          {user && profile && !isPasswordRecovery && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-900">
                  <p className="font-semibold">
                    {confirmationState === 'confirmed'
                      ? 'Email Verified Successfully'
                      : 'Signed In'}
                  </p>
                  <p className="mt-1">
                    {confirmationMessage || `Welcome back, ${profile.email}. Redirecting to your workspace...`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  clearConfirmationState();
                  navigate(getRoleDashboardPath(profile.role), { replace: true });
                }}
                className="w-full px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors"
              >
                Continue to Dashboard
              </button>
            </div>
          )}

          {effectiveCallbackError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 flex items-start gap-3 text-xs text-rose-900">
              <AlertCircle className="h-4 w-4 text-rose-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Verification Attention Required</p>
                <p>{effectiveCallbackError}</p>
              </div>
            </div>
          )}

          {recoveryDone && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              Password updated successfully. You may now sign in or open your dashboard.
            </div>
          )}

          {isPasswordRecovery ? (
            <form onSubmit={handleRecoveryUpdate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">New Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={recoveryPassword}
                  onChange={(e) => setRecoveryPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>
              {error && <p className="text-xs text-rose-600">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
              >
                {loading ? 'Updating Password...' : 'Save New Password'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <Link to="/forgot-password" className="text-xs font-medium text-violet-700 hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>

              {error && <p className="text-xs text-rose-600">{error}</p>}

              <button
                type="submit"
                disabled={loading || !configStatus.supabaseClientConfigured}
                className="w-full px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
              >
                {loading ? 'Signing In...' : 'Sign In'}
              </button>
            </form>
          )}

          {shouldShowResendPanel && !isPasswordRecovery && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
              <form onSubmit={handleResendConfirmation} className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-navy-900">
                  <MailCheck className="h-4 w-4 text-violet-700 shrink-0" />
                  <span>Complete or Resend Email Verification</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Check the Inbox (and Spam/Junk or Promotions folder) of your registration email for the confirmation message. Click the confirmation link inside, or paste the 6-digit code shown in the email body below.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    required
                    value={resendEmail || email}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="Enter your registration email"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-violet-600"
                  />
                  <button
                    type="submit"
                    disabled={resendLoading}
                    className="px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    {resendLoading ? 'Sending...' : 'Resend Email'}
                  </button>
                </div>
              </form>

              <form onSubmit={handleVerifyOtpCode} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200/80">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="6-digit verification code"
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-violet-600"
                />
                <button
                  type="submit"
                  disabled={otpLoading}
                  className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                >
                  {otpLoading ? 'Verifying...' : 'Verify 6-Digit Code'}
                </button>
              </form>
              {resendMessage && <p className="text-xs text-slate-700">{resendMessage}</p>}
            </div>
          )}

          <div className="pt-4 border-t border-slate-100 text-xs text-slate-600 flex flex-col gap-2">
            <span>
              Looking for a job?{' '}
              <Link to="/register/candidate" className="font-semibold text-violet-700 hover:underline">
                Register as Candidate
              </Link>
            </span>
            <span>
              Hiring talent?{' '}
              <Link to="/register/employer" className="font-semibold text-navy-900 hover:underline">
                Register as Employer
              </Link>
            </span>
          </div>
        </div>

        <BackendSetupNotice />
      </div>
    </div>
  );
}

export function CandidateRegisterPage() {
  const navigate = useNavigate();
  const { configStatus, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);

  const signupDisabled = configStatus.marketplaceSettings?.allow_candidate_signup === false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (signupDisabled) {
      setError('Public candidate registration is currently paused by an administrator.');
      return;
    }
    if (!supabase) {
      setError('Supabase credentials are not configured yet.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    setError(null);
    setResendStatus(null);
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: getWorkGlobeAuthRedirectUrl('/login', configStatus.appUrl),
          data: {
            full_name: fullName.trim(),
            requested_role: 'candidate',
          },
        },
      });
      if (signUpErr) throw signUpErr;

      // Supabase returns an empty identities array when email already belongs to a confirmed account
      if (!data.session && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError('An account with this email already exists. Please sign in or reset your password.');
        return;
      }

      if (data.session) {
        const synced = await apiFetch<{ profile: { role: string } }>('/api/auth/sync-profile', {
          method: 'POST',
          headers: { Authorization: `Bearer ${data.session.access_token}` },
          body: JSON.stringify({ full_name: fullName.trim() }),
        });
        await refreshProfile();
        navigate(getRoleDashboardPath(synced.profile.role));
      } else {
        setPendingConfirm(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register candidate account.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!supabase || !email.trim()) return;
    setResendLoading(true);
    setResendStatus(null);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo: getWorkGlobeAuthRedirectUrl('/login', configStatus.appUrl),
        },
      });
      if (resendErr) throw resendErr;
      setResendStatus(`Confirmation email re-sent to ${email.trim().toLowerCase()}.`);
    } catch (err) {
      setResendStatus(err instanceof Error ? err.message : 'Unable to resend verification email.');
    } finally {
      setResendLoading(false);
    }
  };

  const handleVerifyCandidateOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !email.trim()) return;
    const cleanCode = otpCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setResendStatus('Please enter the exact 6-digit numeric code shown inside your verification email.');
      return;
    }
    setOtpLoading(true);
    setResendStatus(null);
    try {
      const { data: verifyData, error: verifyErr } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: cleanCode,
        type: 'signup',
      });
      if (verifyErr) throw verifyErr;
      if (verifyData.session) {
        const synced = await apiFetch<{ profile: { role: string } }>('/api/auth/sync-profile', {
          method: 'POST',
          headers: { Authorization: `Bearer ${verifyData.session.access_token}` },
          body: JSON.stringify({ full_name: fullName.trim() }),
        });
        await refreshProfile();
        navigate(getRoleDashboardPath(synced.profile.role), { replace: true });
      } else {
        setResendStatus('Email verified! You can now sign in to your account.');
      }
    } catch (err) {
      setResendStatus(err instanceof Error ? err.message : 'Invalid or expired 6-digit verification code.');
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen py-14 px-4">
      <SeoHead
        title="Candidate Registration"
        description="Create a WORKGLOBE Candidate account to upload your resume, save jobs, and track international applications."
        path="/register/candidate"
        noIndex
      />
      <div className="max-w-md mx-auto space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8 space-y-6">
          <div>
            <p className="text-xs font-semibold text-violet-700">For Global Professionals</p>
            <h1 className="mt-1 text-2xl font-extrabold text-navy-900">Candidate Registration</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Build your international profile, upload your CV, and set custom job alerts.
            </p>
          </div>

          {signupDisabled ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Public candidate registration is currently disabled by the platform administrator.
            </div>
          ) : pendingConfirm ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
                <div className="text-sm text-emerald-900 space-y-1.5">
                  <p className="font-semibold">Verify Your Email</p>
                  <p className="text-xs leading-relaxed">
                    Open the confirmation email sent to{' '}
                    <span className="font-semibold">{email.trim().toLowerCase()}</span> (check{' '}
                    <span className="font-semibold">Inbox</span>, <span className="font-semibold">Spam/Junk</span>, or{' '}
                    <span className="font-semibold">Promotions</span>).
                  </p>
                  <p className="text-xs leading-relaxed">
                    Look for the <span className="font-semibold">6-digit verification code</span> printed inside the email body and enter it below, or click the <span className="font-semibold">Confirm your mail</span> link in the same email.
                  </p>
                </div>
              </div>
              <form onSubmit={handleVerifyCandidateOtp} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-emerald-200/70">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="Enter 6-digit code from email"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-violet-600"
                />
                <button
                  type="submit"
                  disabled={otpLoading || !otpCode.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                >
                  {otpLoading ? 'Verifying...' : 'Verify 6-Digit Code'}
                </button>
              </form>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-emerald-200/70">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendLoading}
                  className="text-xs font-semibold text-emerald-900 hover:underline disabled:opacity-50"
                >
                  {resendLoading ? 'Resending...' : 'Resend Confirmation Email'}
                </button>
                <Link to="/login" className="text-xs font-semibold text-violet-700 hover:underline">
                  Go to Sign In →
                </Link>
              </div>
              {resendStatus && <p className="text-xs text-emerald-900">{resendStatus}</p>}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>
              {error && <p className="text-xs text-rose-600">{error}</p>}
              <button
                type="submit"
                disabled={loading || !configStatus.supabaseClientConfigured}
                className="w-full px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold"
              >
                {loading ? 'Creating Account...' : 'Create Candidate Account'}
              </button>
            </form>
          )}

          <p className="text-xs text-slate-600 pt-2 border-t border-slate-100">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-violet-700 hover:underline">
              Sign In
            </Link>
          </p>
        </div>

        <BackendSetupNotice />
      </div>
    </div>
  );
}

export function EmployerRegisterPage() {
  const navigate = useNavigate();
  const { configStatus, refreshProfile } = useAuth();
  const { countries } = useMarketplaceTaxonomy();
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [country, setCountry] = useState('United States');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);

  const signupDisabled = configStatus.marketplaceSettings?.allow_employer_signup === false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (signupDisabled) {
      setError('Public employer registration is currently paused by an administrator.');
      return;
    }
    if (!supabase) {
      setError('Supabase credentials are not configured yet.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    setError(null);
    setResendStatus(null);
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: getWorkGlobeAuthRedirectUrl('/login', configStatus.appUrl),
          data: {
            full_name: fullName.trim(),
            requested_role: 'employer',
            company_name: companyName.trim(),
            headquarters_country: country,
          },
        },
      });
      if (signUpErr) throw signUpErr;

      if (!data.session && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setError('An account with this email already exists. Please sign in or reset your password.');
        return;
      }

      if (data.session) {
        const synced = await apiFetch<{ profile: { role: string } }>('/api/auth/sync-profile', {
          method: 'POST',
          headers: { Authorization: `Bearer ${data.session.access_token}` },
          body: JSON.stringify({
            full_name: fullName.trim(),
            company_name: companyName.trim(),
            headquarters_country: country,
          }),
        });
        await refreshProfile();
        navigate(getRoleDashboardPath(synced.profile.role));
      } else {
        setPendingConfirm(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register employer account.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!supabase || !email.trim()) return;
    setResendLoading(true);
    setResendStatus(null);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo: getWorkGlobeAuthRedirectUrl('/login', configStatus.appUrl),
        },
      });
      if (resendErr) throw resendErr;
      setResendStatus(`Confirmation email re-sent to ${email.trim().toLowerCase()}.`);
    } catch (err) {
      setResendStatus(err instanceof Error ? err.message : 'Unable to resend verification email.');
    } finally {
      setResendLoading(false);
    }
  };

  const handleVerifyEmployerOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !email.trim()) return;
    const cleanCode = otpCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setResendStatus('Please enter the exact 6-digit numeric code shown inside your verification email.');
      return;
    }
    setOtpLoading(true);
    setResendStatus(null);
    try {
      const { data: verifyData, error: verifyErr } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: cleanCode,
        type: 'signup',
      });
      if (verifyErr) throw verifyErr;
      if (verifyData.session) {
        const synced = await apiFetch<{ profile: { role: string } }>('/api/auth/sync-profile', {
          method: 'POST',
          headers: { Authorization: `Bearer ${verifyData.session.access_token}` },
          body: JSON.stringify({
            full_name: fullName.trim(),
            company_name: companyName.trim(),
            headquarters_country: country,
          }),
        });
        await refreshProfile();
        navigate(getRoleDashboardPath(synced.profile.role), { replace: true });
      } else {
        setResendStatus('Email verified! You can now sign in to initialize your company workspace.');
      }
    } catch (err) {
      setResendStatus(err instanceof Error ? err.message : 'Invalid or expired 6-digit verification code.');
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen py-14 px-4">
      <SeoHead
        title="Employer Registration"
        description="Register any business on WORKGLOBE—from a local shop, restaurant or hotel to a global company—to publish jobs and review applicants."
        path="/register/employer"
        noIndex
      />
      <div className="max-w-md mx-auto space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8 space-y-6">
          <div>
            <p className="text-xs font-semibold text-violet-700">For every employer — local or global</p>
            <h1 className="mt-1 text-2xl font-extrabold text-navy-900">Create an Employer Account</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">Small shop, restaurant, hotel, farm, workshop or large company — you can register and post jobs. No company website or corporate email is required.</p>
            <p className="mt-1.5 text-sm text-slate-600">
              Create your company workspace to post vacancies and manage candidates worldwide.
            </p>
          </div>

          {signupDisabled ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Public employer registration is currently disabled by the platform administrator.
            </div>
          ) : pendingConfirm ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
                <div className="text-sm text-emerald-900 space-y-1.5">
                  <p className="font-semibold">Verify Your Work Email</p>
                  <p className="text-xs leading-relaxed">
                    Open the confirmation email sent to{' '}
                    <span className="font-semibold">{email.trim().toLowerCase()}</span> (check{' '}
                    <span className="font-semibold">Inbox</span>, <span className="font-semibold">Spam/Junk</span>, or{' '}
                    <span className="font-semibold">Promotions</span>).
                  </p>
                  <p className="text-xs leading-relaxed">
                    Look for the <span className="font-semibold">6-digit verification code</span> printed inside the email body and enter it below to finish setting up{' '}
                    <span className="font-semibold">{companyName.trim()}</span>, or click the <span className="font-semibold">Confirm your mail</span> link in the same email.
                  </p>
                </div>
              </div>
              <form onSubmit={handleVerifyEmployerOtp} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-emerald-200/70">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="Enter 6-digit code from email"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-violet-600"
                />
                <button
                  type="submit"
                  disabled={otpLoading || !otpCode.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                >
                  {otpLoading ? 'Verifying...' : 'Verify 6-Digit Code'}
                </button>
              </form>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-emerald-200/70">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resendLoading}
                  className="text-xs font-semibold text-emerald-900 hover:underline disabled:opacity-50"
                >
                  {resendLoading ? 'Resending...' : 'Resend Confirmation Email'}
                </button>
                <Link to="/login" className="text-xs font-semibold text-violet-700 hover:underline">
                  Go to Sign In →
                </Link>
              </div>
              {resendStatus && <p className="text-xs text-emerald-900">{resendStatus}</p>}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Your Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name</label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Headquarters Country</label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-violet-600"
                >
                  {countries.map((c) => (
                    <option key={c.iso_code || c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email address (business or personal)</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>
              {error && <p className="text-xs text-rose-600">{error}</p>}
              <button
                type="submit"
                disabled={loading || !configStatus.supabaseClientConfigured}
                className="w-full px-4 py-2.5 rounded-lg bg-navy-900 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold"
              >
                {loading ? 'Creating Company Account...' : 'Create Employer Account'}
              </button>
            </form>
          )}

          <p className="text-xs text-slate-600 pt-2 border-t border-slate-100">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-violet-700 hover:underline">
              Sign In
            </Link>
          </p>
        </div>

        <BackendSetupNotice />
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { configStatus, clearPasswordRecovery, refreshProfile } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendLoading, setResendLoading] = useState(false);
  const [recoveryStatus, setRecoveryStatus] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [recoverySessionReady, setRecoverySessionReady] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase credentials are not configured yet.');
      return;
    }
    setLoading(true);
    setError(null);
    setRecoveryStatus(null);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: getWorkGlobeAuthRedirectUrl('/login', configStatus.appUrl),
      });
      if (resetErr) throw resetErr;
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset link.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendRecovery = async () => {
    if (!supabase || !email.trim()) return;
    setResendLoading(true);
    setRecoveryStatus(null);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: getWorkGlobeAuthRedirectUrl('/login', configStatus.appUrl),
      });
      if (resetErr) throw resetErr;
      setRecoveryStatus(`Recovery email re-sent to ${email.trim().toLowerCase()}.`);
    } catch (err) {
      setRecoveryStatus(err instanceof Error ? err.message : 'Unable to resend recovery email.');
    } finally {
      setResendLoading(false);
    }
  };

  const handleVerifyRecoveryOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !email.trim()) return;
    const cleanCode = otpCode.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      setRecoveryStatus('Please enter the exact 6-digit numeric code from your recovery email.');
      return;
    }
    setOtpLoading(true);
    setRecoveryStatus(null);
    try {
      const { data: verifyData, error: verifyErr } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: cleanCode,
        type: 'recovery',
      });
      if (verifyErr) throw verifyErr;
      if (verifyData.session) {
        setRecoverySessionReady(true);
        setRecoveryStatus('Code verified. Enter your new password below.');
      } else {
        setRecoveryStatus('Recovery verified. Please follow the link in your email or sign in.');
      }
    } catch (err) {
      setRecoveryStatus(err instanceof Error ? err.message : 'Invalid or expired 6-digit recovery code.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    if (newPassword.length < 8) {
      setRecoveryStatus('New password must be at least 8 characters.');
      return;
    }
    setUpdatingPassword(true);
    setRecoveryStatus(null);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
      if (updateErr) throw updateErr;
      setPasswordUpdated(true);
      setNewPassword('');
      clearPasswordRecovery();
      await refreshProfile();
    } catch (err) {
      setRecoveryStatus(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen py-14 px-4">
      <SeoHead
        title="Reset Password"
        description="Reset your WORKGLOBE account password via email."
        path="/forgot-password"
        noIndex
      />
      <div className="max-w-md mx-auto space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8 space-y-5">
          <div>
            <h1 className="text-2xl font-extrabold text-navy-900">Forgot Password</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Enter your account email to receive a password recovery link.
            </p>
          </div>

          {passwordUpdated ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 space-y-3 text-sm text-emerald-900">
              <p className="font-semibold">Password Updated</p>
              <p className="text-xs leading-relaxed">
                Your WORKGLOBE password has been updated securely.
              </p>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
              >
                Continue to Sign In
              </button>
            </div>
          ) : recoverySessionReady ? (
            <form onSubmit={handleSaveNewPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>
              {recoveryStatus && <p className="text-xs text-slate-700">{recoveryStatus}</p>}
              <button
                type="submit"
                disabled={updatingPassword}
                className="w-full px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold"
              >
                {updatingPassword ? 'Updating Password...' : 'Save New Password'}
              </button>
            </form>
          ) : sent ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 space-y-3 text-sm text-emerald-900">
              <div className="space-y-1.5">
                <p className="font-semibold">Check Your Email</p>
                <p className="text-xs leading-relaxed">
                  If an account exists for <span className="font-semibold">{email.trim().toLowerCase()}</span>, password recovery instructions have been sent. Check your <span className="font-semibold">Inbox</span>, <span className="font-semibold">Spam/Junk</span>, or <span className="font-semibold">Promotions</span> folder.
                </p>
                <p className="text-xs leading-relaxed">
                  Click the recovery link in the email, or enter the 6-digit recovery code if included in your email template.
                </p>
              </div>
              <form onSubmit={handleVerifyRecoveryOtp} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-emerald-200/70">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={8}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="6-digit recovery code"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs text-slate-900 focus:outline-none focus:border-violet-600"
                />
                <button
                  type="submit"
                  disabled={otpLoading || !otpCode.trim()}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                >
                  {otpLoading ? 'Verifying...' : 'Verify Code'}
                </button>
              </form>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-emerald-200/70">
                <button
                  type="button"
                  onClick={handleResendRecovery}
                  disabled={resendLoading}
                  className="text-xs font-semibold text-emerald-900 hover:underline disabled:opacity-50"
                >
                  {resendLoading ? 'Resending...' : 'Resend Recovery Email'}
                </button>
                <Link to="/login" className="text-xs font-semibold text-violet-700 hover:underline">
                  Go to Sign In →
                </Link>
              </div>
              {recoveryStatus && <p className="text-xs text-emerald-900">{recoveryStatus}</p>}
            </div>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>
              {error && <p className="text-xs text-rose-600">{error}</p>}
              <button
                type="submit"
                disabled={loading || !configStatus.supabaseClientConfigured}
                className="w-full px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold"
              >
                {loading ? 'Sending...' : 'Send Recovery Link'}
              </button>
            </form>
          )}

          <Link to="/login" className="block text-xs font-semibold text-violet-700 hover:underline">
            ← Back to Sign In
          </Link>
        </div>
        <BackendSetupNotice />
      </div>
    </div>
  );
}
