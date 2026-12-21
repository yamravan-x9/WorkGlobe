import { useMemo, useState } from 'react';
import { ArrowUpRight, BriefcaseBusiness, Globe2, Search, ShieldCheck, ExternalLink, Building2 } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';

type Source = {
  name: string;
  kind: string;
  description: string;
  url: (query: string, location: string) => string;
  accent: string;
};

const SOURCES: Source[] = [
  {
    name: 'LinkedIn Jobs',
    kind: 'Professional network',
    description: 'Search company-posted roles, recruiter listings and professional opportunities.',
    url: (q, l) => `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(q)}&location=${encodeURIComponent(l)}`,
    accent: 'from-sky-500 to-blue-700',
  },
  {
    name: 'Indeed',
    kind: 'Global job search',
    description: 'Explore a broad range of full-time, part-time, contract and local vacancies.',
    url: (q, l) => `https://www.indeed.com/jobs?q=${encodeURIComponent(q)}&l=${encodeURIComponent(l)}`,
    accent: 'from-blue-500 to-indigo-700',
  },
  {
    name: 'Glassdoor',
    kind: 'Jobs and company insights',
    description: 'Research employers, workplace reviews and salary information alongside vacancies.',
    url: (q, l) => `https://www.glassdoor.com/Job/jobs.htm?sc.keyword=${encodeURIComponent(q)}&locT=C&locName=${encodeURIComponent(l)}`,
    accent: 'from-emerald-500 to-teal-700',
  },
  {
    name: 'Wellfound',
    kind: 'Startups and tech',
    description: 'Discover startup roles and opportunities with growing companies.',
    url: (q, l) => `https://wellfound.com/role/r/${encodeURIComponent(q.toLowerCase().trim().replace(/\s+/g, '-'))}?location=${encodeURIComponent(l)}`,
    accent: 'from-orange-500 to-rose-600',
  },
  {
    name: 'Google Jobs',
    kind: 'Cross-site discovery',
    description: 'Find job listings surfaced from employer career pages and multiple job websites.',
    url: (q, l) => `https://www.google.com/search?q=${encodeURIComponent([q, l, 'jobs'].filter(Boolean).join(' '))}&ibp=htl;jobs`,
    accent: 'from-violet-500 to-fuchsia-700',
  },
  {
    name: 'Jooble',
    kind: 'Job search aggregator',
    description: 'Search vacancies collected from job boards and employer career sites.',
    url: (q, l) => `https://jooble.org/SearchResult?ukw=${encodeURIComponent(q)}&loc=${encodeURIComponent(l)}`,
    accent: 'from-cyan-500 to-blue-700',
  },
];

const PARTNERS = [
  {
    name: 'Greenhouse',
    label: 'Public company job-board API',
    detail: 'Companies using Greenhouse can expose published roles through its public Job Board API. A company board token is required.',
    url: 'https://docs.greenhouse.io/job-board',
  },
  {
    name: 'Adzuna',
    label: 'Job search data API',
    detail: 'Offers job-ad search and labour-market data for approved API users. An app ID, key and applicable usage terms are required.',
    url: 'https://developer.adzuna.com/',
  },
  {
    name: 'Jooble',
    label: 'Publisher / ATS API',
    detail: 'Offers an API for job-search portals and a separate ATS integration. Access requires registration and an API key or partner credentials.',
    url: 'https://jooble.org/api/about',
  },
  {
    name: 'JobTarget Publisher Network',
    label: 'Job-board publishing and programmatic network',
    detail: 'JobTarget invites job boards to apply for Marketplace and Programmatic Network distribution. Approval depends on audience quality, traffic and employer relevance; CPC/CPA terms are set by agreement.',
    url: 'https://www.jobtarget.com/job-board-partner',
  },
  {
    name: 'Teamtailor',
    label: 'Official job-board integration',
    detail: 'Teamtailor supports job-board integrations through webhooks or an always-included XML feed. A partner application, sandbox testing and marketplace launch review are required.',
    url: 'https://support.teamtailor.com/en/articles/7883983-integrate-your-job-board-with-teamtailor',
  },
  {
    name: 'QuickToJobs Publisher Program',
    label: 'Publisher XML / API job inventory',
    detail: 'Its publisher terms describe configurable XML and API feeds, click reporting and CPC or agreed compensation. Registration, website review and a separate agreement are required; the published terms state a €100 minimum payout.',
    url: 'https://www.quicktojobs.com/marketplace/contact-us',
  },
  {
    name: 'LinkedIn Talent Solutions',
    label: 'Partner-only job distribution',
    detail: 'Direct automated posting is restricted to approved partners; new partnership intake is currently limited. Employers can still share their own LinkedIn job URL.',
    url: 'https://learn.microsoft.com/en-us/linkedin/talent/job-postings/api/overview',
  },
  {
    name: 'Indeed',
    label: 'ATS / partner integration',
    detail: 'Indeed Job Sync is designed for approved ATS partners and supports creating and managing job postings under its terms.',
    url: 'https://docs.indeed.com/job-sync-api',
  },
];

export function ExternalJobsPage() {
  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [selectedSource, setSelectedSource] = useState('LinkedIn Jobs');
  const ready = useMemo(() => keyword.trim().length > 0 || location.trim().length > 0, [keyword, location]);

  const search = () => {
    if (!ready) {
      setSubmitted(true);
      return;
    }
    const q = keyword.trim() || 'jobs';
    const l = location.trim();
    const provider = SOURCES.find((source) => source.name === selectedSource) ?? SOURCES[0];
    window.open(provider.url(q, l), '_blank', 'noopener,noreferrer');
    setSubmitted(false);
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <SeoHead
        title="Explore Jobs Across Trusted Job Boards"
        description="Search external job platforms including LinkedIn, Indeed, Glassdoor, Wellfound, Google Jobs and Jooble from one WorkGlobe discovery page."
        path="/external-jobs"
      />
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div className="absolute inset-0 opacity-30" aria-hidden="true" style={{ backgroundImage: 'radial-gradient(circle at 75% 15%, #0e9ca9 0, transparent 32%), radial-gradient(circle at 15% 90%, #3454a4 0, transparent 35%)' }} />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-300"><Globe2 className="h-4 w-4" /> One search. A wider world.</p>
          <h1 className="mt-4 max-w-3xl text-4xl sm:text-5xl font-extrabold tracking-tight">Explore opportunities across the hiring world.</h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300">Discover opportunities across the hiring world. WorkGlobe is preparing official job-feed and ATS partnerships so approved partner listings can be brought into one global search, while employers can distribute WorkGlobe vacancies through partner feeds once each provider onboards the connection.</p>
          <div className="mt-8 max-w-4xl rounded-2xl border border-white/15 bg-white/10 p-3 sm:p-4 backdrop-blur">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_0.8fr_auto] gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-200">Job title or skill</span>
                <input value={keyword} onChange={(e) => setKeyword(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} placeholder="e.g. React Developer, Nurse, Accountant" className="w-full rounded-lg border border-white/15 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-cyan-400" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-200">Country or city</span>
                <input value={location} onChange={(e) => setLocation(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} placeholder="e.g. India, Singapore, Remote" className="w-full rounded-lg border border-white/15 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-cyan-400" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-200">Search platform</span>
                <select value={selectedSource} onChange={(e) => setSelectedSource(e.target.value)} className="w-full rounded-lg border border-white/15 bg-white px-3 py-3 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-cyan-400">
                  {SOURCES.map((source) => <option key={source.name} value={source.name}>{source.name}</option>)}
                </select>
              </label>
              <button type="button" onClick={search} className="self-end inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-6 py-3 text-sm font-bold text-navy-950 hover:bg-cyan-400 transition-colors"><Search className="h-4 w-4" /> Search Jobs</button>
            </div>
            {submitted && !ready && <p className="mt-2 text-xs text-amber-200">Enter a job title, skill or location to start searching.</p>}
            <p className="mt-3 text-[11px] text-slate-300">Search opens your selected platform in a new tab. You can switch platforms here or use the direct links below.</p>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-7">
          <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-700">External job network</p><h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-navy-950">Continue your search on leading platforms</h2></div>
          <p className="max-w-md text-sm text-slate-500">These links are external search destinations, not live data connections. Automatic imports and cross-posting only activate after each provider approves WorkGlobe and supplies its feed/API access.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {SOURCES.map((source) => {
            const href = source.url(keyword.trim() || 'jobs', location.trim());
            return (
              <article key={source.name} className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-cyan-300 hover:shadow-xl">
                <div className="flex items-start justify-between gap-3">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${source.accent} text-white`}><BriefcaseBusiness className="h-5 w-5" /></div>
                  <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{source.kind}</span>
                </div>
                <h3 className="mt-5 text-xl font-bold text-navy-950">{source.name}</h3>
                <p className="mt-2 min-h-[3rem] text-sm leading-relaxed text-slate-600">{source.description}</p>
                <a href={href} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-cyan-800 hover:text-cyan-600">Explore {source.name} <ArrowUpRight className="h-4 w-4" /></a>
              </article>
            );
          })}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-3xl"><p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-700">For employers and hiring partners</p><h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-navy-950">Build a connected hiring network</h2><p className="mt-3 text-sm leading-relaxed text-slate-600">WorkGlobe now exposes a partner-ready XML feed of approved, active vacancies. Job boards and ATS partners can ingest it after onboarding. Incoming partner feeds will be enabled individually after access, terms and source verification are approved.</p></div>
          <div className="mt-8 rounded-2xl border border-cyan-200 bg-cyan-50 p-5 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-800">WorkGlobe partner job feed</p>
                <h3 className="mt-1 text-lg font-bold text-navy-950">Approved jobs, ready for partner ingestion</h3>
                <p className="mt-1 text-sm text-slate-600">A public RSS/XML feed contains approved, non-expired WorkGlobe vacancies, company details, location, salary fields and the WorkGlobe application URL. Partners must register and approve this feed before publishing.</p>
                <div className="mt-3 grid gap-2">
                  <a href="/feeds/jobs.xml" target="_blank" rel="noopener noreferrer" className="block break-all rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:text-cyan-800">General RSS/XML: https://workglobe.onrender.com/feeds/jobs.xml</a>
                  <a href="/feeds/jooble.xml" target="_blank" rel="noopener noreferrer" className="block break-all rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:text-cyan-800">Jooble XML: https://workglobe.onrender.com/feeds/jooble.xml</a>
                  <a href="/feeds/talent.xml" target="_blank" rel="noopener noreferrer" className="block break-all rounded-lg bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:text-cyan-800">Talent.com XML: https://workglobe.onrender.com/feeds/talent.xml</a>
                </div>
              </div>
              <a href="/feeds/jobs.xml" target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-cyan-700 px-4 py-3 text-sm font-bold text-white hover:bg-cyan-800">View XML feed <ExternalLink className="h-4 w-4" /></a>
            </div>
          </div>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {PARTNERS.map((partner) => (
              <article key={partner.name} className="rounded-xl border border-slate-200 p-5">
                <div className="flex items-start gap-3"><div className="mt-0.5 rounded-lg bg-cyan-50 p-2 text-cyan-800"><Building2 className="h-4 w-4" /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-navy-950">{partner.name}</h3><span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{partner.label}</span></div><p className="mt-2 text-sm leading-relaxed text-slate-600">{partner.detail}</p><a href={partner.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-cyan-800 hover:text-cyan-600">Official integration details <ExternalLink className="h-3.5 w-3.5" /></a></div></div>
              </article>
            ))}
          </div>
          <div className="mt-8 rounded-2xl bg-navy-950 p-6 sm:p-8 text-white">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
              <div className="max-w-2xl"><div className="flex items-center gap-2 text-cyan-300 text-xs font-bold uppercase tracking-[0.16em]"><ShieldCheck className="h-4 w-4" /> Trusted application paths</div><h3 className="mt-2 text-xl font-bold">Apply on the employer's original page whenever possible.</h3><p className="mt-2 text-sm leading-relaxed text-slate-300">External applications remain on the provider or employer site unless a partner agreement supports in-WorkGlobe applications. Imported jobs will need source verification, deduplication and expiry syncing before being shown as active. Never pay a recruiter to secure a job.</p></div>
              <a href="/register/employer" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-cyan-500 px-5 py-3 text-sm font-bold text-navy-950 hover:bg-cyan-400">Hire on WorkGlobe <ArrowUpRight className="h-4 w-4" /></a>
            </div>
          </div>
        </div>
      </section>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 text-xs text-slate-500">External platform names and services belong to their respective owners. WorkGlobe links users to provider search pages; it is not affiliated with or endorsed by those platforms.</div>
    </main>
  );
}
