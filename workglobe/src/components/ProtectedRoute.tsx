import React from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import type { UserRole } from '../types/workglobe.ts';
import { BackendSetupNotice } from './BackendSetupNotice.tsx';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, profile, loading, authError, configStatus, signOut } = useAuth();

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-64 bg-slate-200 rounded" />
          <div className="h-40 w-full bg-slate-100 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!configStatus.supabaseClientConfigured) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <div className="flex items-center gap-3 text-navy-900">
            <Lock className="h-5 w-5 text-violet-700" />
            <h1 className="text-2xl font-bold">Protected Workspace</h1>
          </div>
          <p className="mt-2 text-slate-600 text-sm">
            Sign in is required to access role-protected dashboards. Connect Supabase credentials to
            enable authentication and role verification.
          </p>
          <div className="mt-6">
            <BackendSetupNotice />
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/login"
              className="px-4 py-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-lg"
            >
              Go to Sign In
            </Link>
            <Link
              to="/jobs"
              className="px-4 py-2 text-sm font-semibold text-navy-900 border border-slate-200 hover:border-slate-300 rounded-lg"
            >
              Browse Marketplace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <Lock className="h-8 w-8 text-violet-700 mx-auto" />
          <h1 className="mt-4 text-2xl font-bold text-navy-900">Sign In Required</h1>
          <p className="mt-2 text-sm text-slate-600">
            Please sign in with an authorized account to open this workspace.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-lg"
          >
            Sign In to WORKGLOBE
          </Link>
        </div>
      </div>
    );
  }

  if (profile?.status === 'suspended' || (authError && /suspended/i.test(authError))) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <Lock className="h-8 w-8 text-rose-600 mx-auto" />
          <h1 className="mt-4 text-2xl font-bold text-navy-900">Account Suspended</h1>
          <p className="mt-2 text-sm text-slate-600">
            {authError || 'This account has been suspended by an administrator.'}
          </p>
          <button
            type="button"
            onClick={signOut}
            className="mt-6 inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (!profile || !allowedRoles.includes(profile.role)) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="rounded-xl border border-slate-200 bg-white p-8">
          <Lock className="h-8 w-8 text-rose-600 mx-auto" />
          <h1 className="mt-4 text-2xl font-bold text-navy-900">Access Restricted</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your account role ({profile?.role || 'unverified'}) does not have permission to view
            this section.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-white bg-navy-900 hover:bg-navy-800 rounded-lg"
          >
            Return Home
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
