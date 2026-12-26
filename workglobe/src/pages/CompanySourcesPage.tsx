import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock3, Globe2, Link2, Send, ShieldCheck, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SeoHead } from '../components/SeoHead.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';

type Source = {
  id: string;
  company_name: string;
  careers_url: string;
  provider: string;
  board_key?: string | null;
  country: string;
  status: 'pending' | 'approved' | 'rejected' | 'paused';
  review_notes?: string;
  last_sync_status?: string;
  last_sync_error?: string;
  created_at: string;
};

export function CompanySourcesPage() {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const [companyName, setCompanyName] = useState('');
  const [careersUrl, setCareersUrl] = useState('');
  const [country, setCountry] = useState('');
  const [sources, setSources] = useState<Source[]>([]);
  const [statusFilter, setStatusFilter] = useState<'pending' | 'approved' | 'rejected' | 'paused'>('pending');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadSources = useCallback(async () => {
    if (!user || !profile || !['employer', 'admin'].includes(profile.role)) return;
    setLoading(true);
    setError('');
    try {
      const result = isAdmin
        ? await apiFetch<{ sources: Source[] }>(`/api/admin/company-job-sources?status=${statusFilter}`, { requireAuth: true })
        : await apiFetch<{ sources: Source[] }>('/api/company-job-sources/mine', { requireAuth: true });
      setSources(result.sources || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load company sources.');
    } finally {
      setLoading(false);
    }
  }, [user, profile, isAdmin, statusFilter]);

  useEffect(() => { loadSources(); }, [loadSources]);

  const submitSource = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage('');
    setError('');
    try {
      await apiFetch('/api/company-job-sources', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({ company_name: companyName, careers_url: careersUrl, country }),
      });
      setMessage('Company careers source submitted. It will be reviewed before any jobs are displayed.');
      setCompanyName('');
      setCareersUrl('');
      setCountry('');
      await loadSources();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit this source.');
    } finally {
      setSubmitting(false);
    }
  };

  const reviewSource = async (source: Source, status: 'approved' | 'rejected' | 'paused') => {
    setError('');
    try {
      await apiFetch(`/api/admin/company-job-sources/${source.id}`, {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ status, review_notes: status === 'approved' ? 'Approved for source onboarding; job ingestion remains subject to provider permissions.' : '' }),
      });
      setMessage(`${source.company_name} source marked ${status}.`);
      await loadSources();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update source status.');
    }
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <SeoHead title="Company Job Feed Registration" description="Submit an official company careers page to WorkGlobe for review and job-feed integration." path="/company-sources" noIndex />
      <section className="bg-navy-950 text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-cyan-300"><Globe2 className="h-4 w-4" /> WorkGlobe source onboarding</p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold">Connect your company careers page</h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base leading-relaxed text-slate-300">Employers can submit their official careers page. WorkGlobe reviews ownership, source permissions and technical access before enabling any job import. Submitting a URL does not automatically publish jobs.</p>
        </div>
      </section>
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {!user ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <h2 className="text-xl font-bold text-navy-950">Sign in as an employer</h2>
            <p className="mt-2 text-sm text-slate-600">Company-source registration is available to verified employer accounts.</p>
            <Link to="/login" className="mt-5 inline-flex rounded-lg bg-violet-600 px-5 py-3 text-sm font-bold text-white">Sign in</Link>
          </div>
        ) : !profile || !['employer', 'admin'].includes(profile.role) ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">This area is available to employer accounts and WorkGlobe administrators.</div>
        ) : (
          <div className="grid gap-7 lg:grid-cols-[0.9fr_1.1fr]">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2 text-navy-950"><Link2 className="h-5 w-5 text-violet-600" /><h2 className="text-lg font-extrabold">Submit a company source</h2></div>
              <form onSubmit={submitSource} className="mt-5 space-y-4">
                <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">Company name</span><input required minLength={2} maxLength={160} value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Official registered company name" className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100" /></label>
                <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">Official careers page URL</span><input required type="url" value={careersUrl} onChange={(e) => setCareersUrl(e.target.value)} placeholder="https://careers.company.com/jobs" className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100" /></label>
                <label className="block"><span className="mb-1.5 block text-sm font-semibold text-slate-700">Company country</span><input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. India, United States, Germany" className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100" /></label>
                <button disabled={submitting} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-violet-600 px-5 py-3 text-sm font-bold text-white hover:bg-violet-700 disabled:opacity-50"><Send className="h-4 w-4" /> {submitting ? 'Submitting…' : 'Submit for review'}</button>
              </form>
              {message && <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
              {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
              <div className="mt-6 rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-600"><ShieldCheck className="mb-2 h-5 w-5 text-emerald-600" />Supported public ATS boards can be detected automatically: Greenhouse, Lever, Ashby, SmartRecruiters, Recruitee and Workable. Other careers pages are recorded for manual review. WorkGlobe will not scrape private pages or bypass provider permissions.</div>
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h2 className="text-lg font-extrabold text-navy-950">{isAdmin ? 'Source review queue' : 'Your submitted sources'}</h2><p className="mt-1 text-sm text-slate-500">{isAdmin ? 'Review employer-submitted company career pages.' : 'Track review status of your company sources.'}</p></div>
                {isAdmin && <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm"><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="paused">Paused</option></select>}
              </div>
              {loading ? <p className="py-10 text-center text-sm text-slate-500">Loading sources…</p> : sources.length ? <div className="mt-5 space-y-3">{sources.map((source) => (
                <article key={source.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="font-bold text-navy-950">{source.company_name}</h3><p className="mt-1 break-all text-xs text-slate-500">{source.careers_url}</p></div><span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-600">{source.status}</span></div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500"><span>{source.provider}</span>{source.country && <span>· {source.country}</span>}{source.board_key && <span>· board: {source.board_key}</span>}<span>· sync: {source.last_sync_status || 'not started'}</span></div>
                  {source.review_notes && <p className="mt-2 text-xs text-slate-600">{source.review_notes}</p>}{source.last_sync_error && <p className="mt-2 text-xs text-rose-700">Last sync: {source.last_sync_error}</p>}
                  {isAdmin && source.status === 'pending' && <div className="mt-4 space-y-3">
                    {source.provider === 'direct' && <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">This URL is not a supported automatic-import ATS. Keep it pending or reject it; approval is blocked until a supported feed or explicit provider permission is available.</p>}
                    <div className="flex flex-wrap gap-2">
                      {source.provider !== 'direct' && <button onClick={() => reviewSource(source, 'approved')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white"><CheckCircle2 className="h-4 w-4" /> Approve source</button>}
                      <button onClick={() => reviewSource(source, 'rejected')} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700"><XCircle className="h-4 w-4" /> Reject</button>
                    </div>
                  </div>}
                </article>
              ))}</div> : <div className="mt-6 rounded-xl bg-slate-50 p-8 text-center"><Clock3 className="mx-auto h-7 w-7 text-slate-400" /><p className="mt-2 text-sm font-semibold text-slate-700">No sources in this list yet</p><p className="mt-1 text-xs text-slate-500">Submitted careers pages will appear here.</p></div>}
            </section>
          </div>
        )}
      </section>
    </main>
  );
}
