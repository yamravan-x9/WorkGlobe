import { AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export function BackendSetupNotice({ compact = false }: { compact?: boolean }) {
  const { configStatus } = useAuth();

  if (configStatus.supabaseClientConfigured && configStatus.supabaseServerConfigured) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-slate-800">
      <div className="flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-violet-700 shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-navy-900">
            Supabase Connection Required for Live Auth &amp; Database Operations
          </h3>
          <p className="mt-1 text-sm text-slate-600 leading-relaxed">
            WORKGLOBE uses user-scoped Supabase Authentication, PostgreSQL Row Level Security, and
            Storage without any elevated service-role key. No credentials are currently detected in
            this runtime, so authentication and live records are intentionally disabled.
          </p>

          {!compact && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <p className="font-semibold text-navy-900">1. Required Environment Variables</p>
                <ul className="mt-2 space-y-1 font-mono text-slate-600">
                  <li>
                    VITE_SUPABASE_URL:{' '}
                    <span className={configStatus.supabaseClientConfigured ? 'text-emerald-700' : 'text-amber-700'}>
                      {configStatus.supabaseClientConfigured ? 'Configured' : 'Missing'}
                    </span>
                  </li>
                  <li>
                    VITE_SUPABASE_ANON_KEY:{' '}
                    <span className={configStatus.supabaseClientConfigured ? 'text-emerald-700' : 'text-amber-700'}>
                      {configStatus.supabaseClientConfigured ? 'Configured' : 'Missing'}
                    </span>
                  </li>
                  <li>
                    ADMIN_EMAIL:{' '}
                    <span className="text-navy-900">{configStatus.adminEmail}</span>
                  </li>
                </ul>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <p className="font-semibold text-navy-900">2. Database &amp; Admin Bootstrap</p>
                <p className="mt-2 text-slate-600 leading-relaxed">
                  Execute <span className="font-mono text-navy-900">supabase/schema.sql</span> in your
                  Supabase SQL Editor to create tables, RLS policies, storage buckets, and the trigger
                  granting initial admin access exclusively to{' '}
                  <span className="font-mono text-navy-900">{configStatus.adminEmail}</span>.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
