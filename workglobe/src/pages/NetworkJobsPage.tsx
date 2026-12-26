import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Globe2, RefreshCw, Search } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';

type NetworkJob = {
  id: string;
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

export function NetworkJobsPage() {
  const [keyword, setKeyword] = useState('');
  const [geo, setGeo] = useState('');
  const [provider, setProvider] = useState('all');
  const [board, setBoard] = useState('');
  const [careerUrl, setCareerUrl] = useState('');
  const [jobs, setJobs] = useState<NetworkJob[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const featuredBoards = [
    { name: 'Linear', provider: 'ashby', board: 'linear', careersUrl: 'https://linear.app/careers' },
    { name: 'Palantir', provider: 'lever', board: 'palantir', careersUrl: 'https://jobs.lever.co/palantir' },
  ];

  const searchCompanyBoard = (selected: typeof featuredBoards[number]) => {
    setProvider(selected.provider);
    setBoard(selected.board);
    setCareerUrl('');
    setKeyword('');
    setGeo('');
  };

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (keyword.trim()) params.set('q', keyword.trim());
      if (geo.trim()) params.set('geo', geo.trim());
      params.set('provider', provider);
      if (provider === 'auto') params.set('career_url', careerUrl.trim());
      else if (board.trim()) params.set('board', board.trim());
      const response = await fetch(`/api/network-jobs?${params.toString()}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load partner jobs.');
      let combined: NetworkJob[] = Array.isArray(data.jobs) ? data.jobs : [];
      let combinedTotal = Number(data.total || 0);
      if (provider === 'all') {
        const importedParams = new URLSearchParams();
        if (keyword.trim()) importedParams.set('q', keyword.trim());
        if (geo.trim()) importedParams.set('geo', geo.trim());
        try {
          const importedResponse = await fetch(`/api/imported-jobs?${importedParams.toString()}`);
          if (importedResponse.ok) {
            const importedData = await importedResponse.json();
            if (Array.isArray(importedData.jobs)) {
              combined = [...importedData.jobs, ...combined];
              combinedTotal += Number(importedData.total || 0);
            }
          } else {
            // Keep the independent public feeds visible if the employer-import
            // endpoint is temporarily unavailable.
            console.warn('Connected employer job imports are temporarily unavailable:', importedResponse.status);
          }
        } catch (importError) {
          // A failure in one optional source must not blank the other job feeds.
          console.warn('Connected employer job imports could not be loaded:', importError);
        }
      }
      setJobs(combined);
      setTotal(combinedTotal);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load partner jobs.');
      setJobs([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [keyword, geo, provider, board, careerUrl]);

  useEffect(() => { loadJobs(); }, [loadJobs]);

  return (
    <main className="min-h-screen bg-slate-50">
      <SeoHead title="Global Remote Jobs from Partner Feeds" description="Explore live remote job listings from WorkGlobe's connected public job network, with original-source links and employer details." path="/network-jobs" />
      <section className="bg-navy-950 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-cyan-300"><Globe2 className="h-4 w-4" /> Connected job network</p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold">Jobs from connected platforms</h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-300">Browse public job feeds from Jobicy and Remote OK, and connect a company's public careers board. Every external listing keeps its source credit and required original job link; external listings stay separate from WorkGlobe employer posts.</p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-300">Try public company boards:</span>
            {featuredBoards.map((item) => <button key={item.board} type="button" onClick={() => searchCompanyBoard(item)} className="rounded-full border border-cyan-300/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20">{item.name} jobs</button>)}
          </div>
          <form className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 max-w-6xl" onSubmit={(event) => { event.preventDefault(); loadJobs(); }}>
            <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-200">Role, company or skill</span><input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="e.g. developer, designer, marketing" className="w-full rounded-lg bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-cyan-400" /></label>
            <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-200">Location</span><input value={geo} onChange={(event) => setGeo(event.target.value)} placeholder="e.g. worldwide, Europe, USA" className="w-full rounded-lg bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-cyan-400" /></label>
            <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-200">Source / ATS</span><select value={provider} onChange={(event) => setProvider(event.target.value)} className="w-full rounded-lg bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-cyan-400"><option value="all">All public feeds (Jobicy + Remote OK)</option><option value="auto">Auto-detect company careers URL</option><option value="jobicy">Jobicy</option><option value="remoteok">Remote OK</option><option value="greenhouse">Greenhouse company board</option><option value="lever">Lever company board</option><option value="ashby">Ashby company board</option><option value="smartrecruiters">SmartRecruiters company board</option><option value="recruitee">Recruitee company board</option><option value="workable">Workable company board</option></select></label>
            {provider === 'auto' ? <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-200">Company careers URL</span><input value={careerUrl} onChange={(event) => setCareerUrl(event.target.value)} placeholder="https://jobs.lever.co/company" className="w-full rounded-lg bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-cyan-400" /></label> : provider !== 'all' && provider !== 'jobicy' && provider !== 'remoteok' && <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-200">Company board ID</span><input value={board} onChange={(event) => setBoard(event.target.value)} placeholder="Company board identifier" className="w-full rounded-lg bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-cyan-400" /></label>}
            <button type="submit" className="self-end inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-5 py-3 text-sm font-bold text-navy-950 hover:bg-cyan-400"><Search className="h-4 w-4" /> Search jobs</button>
          </form>
        </div>
      </section>
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div><h2 className="text-xl font-extrabold text-navy-950">Live public feeds + connected company career pages</h2><p className="mt-1 text-sm text-slate-500">{total} matching listings · company-board imports are refreshed hourly; public feeds are cached hourly</p></div>
          <button type="button" onClick={loadJobs} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-navy-900 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh</button>
        </div>
        {error && <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</div>}
        {loading ? <div className="space-y-4">{[1,2,3].map((item) => <div key={item} className="h-40 animate-pulse rounded-2xl bg-white border border-slate-200" />)}</div> :
          jobs.length ? <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">{jobs.map((job) => (
            <article key={job.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-wide text-cyan-700">{job.category}</p><h3 className="mt-1 text-lg font-bold text-navy-950">{job.title}</h3><p className="mt-1 text-sm font-medium text-slate-700">{job.company}</p></div><span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase text-slate-600">{job.source} source</span></div>
              <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500"><span>{job.location}</span><span>{job.employmentType}</span><span>{job.level}</span>{job.salary && <span>{job.salary}</span>}</div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 line-clamp-3">{job.description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()}</p>
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3"><span className="text-xs text-slate-500">{job.publishedAt ? `Published ${new Date(job.publishedAt).toLocaleDateString()}` : 'Publication date not supplied'}</span><div className="flex items-center gap-3"><a href={job.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-slate-600 underline">Source: {job.source}</a><a href={job.applyUrl || job.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-bold text-cyan-800 hover:text-cyan-600">Apply / View job <ExternalLink className="h-4 w-4" /></a></div></div>
            </article>
          ))}</div> : <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center"><h3 className="font-bold text-navy-950">No matching partner jobs</h3><p className="mt-2 text-sm text-slate-500">Try a broader keyword or location search.</p></div>}
        <p className="mt-7 text-xs leading-relaxed text-slate-500">Public career-board listings are shown with attribution and original apply links; they do not mean the employer has entered a WorkGlobe partnership. For a formal employer partnership or automatic feed approval, companies must submit the onboarding request. Select auto-detect and paste a supported careers URL to inspect its public board. No credentials or private data are requested.</p>
      </section>
    </main>
  );
}
