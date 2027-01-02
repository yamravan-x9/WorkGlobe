import { useEffect, useState } from 'react';
import { ExternalLink, Globe2 } from 'lucide-react';

type NetworkJob = {
  id: string | number;
  title: string;
  company: string;
  location: string;
  category: string;
  employmentType: string;
  level: string;
  description: string;
  publishedAt: string;
  salary: string;
  source: string;
  sourceUrl: string;
  applyUrl: string;
};

type Props = {
  keyword?: string;
  location?: string;
  remoteOnly?: boolean;
};

export function ExternalJobsFallback({ keyword = '', location = '', remoteOnly = false }: Props) {
  const [jobs, setJobs] = useState<NetworkJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ provider: 'all' });
    if (keyword.trim()) params.set('q', keyword.trim());
    if (location.trim()) params.set('geo', location.trim());

    setLoading(true);
    setError('');
    fetch(`/api/network-jobs?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'External job feeds are temporarily unavailable.');
        return data;
      })
      .then((data) => setJobs(Array.isArray(data.jobs) ? data.jobs : []))
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'External job feeds are temporarily unavailable.');
        setJobs([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [keyword, location]);

  if (loading) {
    return <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">Checking live public job feeds…</div>;
  }

  const visibleJobs = remoteOnly ? jobs.filter((job) => /remote/i.test([job.location, job.employmentType].join(' '))) : jobs;

  return (
    <section className="mt-6 rounded-2xl border border-cyan-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-cyan-800"><Globe2 className="h-4 w-4" /> Public job network</p>
          <h3 className="mt-1 text-lg font-extrabold text-navy-950">Explore live external opportunities</h3>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">These listings come from public Jobicy and Remote OK feeds. They are not WorkGlobe employer posts; view the original source and apply through the source or employer.</p>
        </div>
        <a href="/network-jobs" className="text-xs font-bold text-cyan-800 underline">All network jobs</a>
      </div>

      {error ? (
        <p className="mt-4 rounded-lg bg-amber-50 px-3 py-3 text-sm text-amber-900">{error} <a href="/network-jobs" className="font-semibold underline">Open job network</a></p>
      ) : visibleJobs.length ? (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {visibleJobs.slice(0, 8).map((job) => (
            <article key={`${job.source}-${job.id}`} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="font-bold text-navy-950">{job.title}</h4>
                  <p className="mt-1 text-sm text-slate-700">{job.company}</p>
                </div>
                <span className="shrink-0 rounded bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">{job.source}</span>
              </div>
              <p className="mt-2 text-xs text-slate-500">{job.location}{job.category ? ` · ${job.category}` : ''}{job.salary ? ` · ${job.salary}` : ''}</p>
              <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <span className="text-[11px] text-slate-500">{job.publishedAt ? new Date(job.publishedAt).toLocaleDateString() : 'Date not supplied'}</span>
                <a href={job.applyUrl || job.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-cyan-800 hover:text-cyan-600">View & apply <ExternalLink className="h-3.5 w-3.5" /></a>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-4 rounded-lg bg-slate-50 px-3 py-4 text-sm text-slate-600">No matching public-feed listings were returned for these filters. Try a broader search or open the full job network.</p>
      )}
    </section>
  );
}
