import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, Search, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { JobCard } from '../components/JobCard.tsx';
import { BackendSetupNotice } from '../components/BackendSetupNotice.tsx';
import { ExternalJobsFallback } from '../components/ExternalJobsFallback.tsx';
import { useMarketplaceTaxonomy } from '../lib/useMarketplaceTaxonomy.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { JobListing } from '../types/workglobe.ts';
import remoteWorkspaceImage from '../assets/images/remote_workspace_editorial_1797058552258.jpg';
import internationalHubImage from '../assets/images/global_hub_singapore_1797058555082.jpg';

interface JobsPageProps {
  mode?: 'all' | 'remote' | 'international';
  initialCountry?: string;
  initialCategory?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoPath?: string;
}

export function JobsPage({ mode = 'all', initialCountry, initialCategory, seoTitle, seoDescription, seoPath }: JobsPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, profile } = useAuth();
  const { categories, countries } = useMarketplaceTaxonomy();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [country, setCountry] = useState(initialCountry || searchParams.get('country') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [category, setCategory] = useState(initialCategory || searchParams.get('category') || '');
  const [experience, setExperience] = useState(searchParams.get('experience') || '');
  const [employmentType, setEmploymentType] = useState(searchParams.get('employment_type') || '');
  const [workplaceType, setWorkplaceType] = useState(
    mode === 'remote' ? 'remote' : searchParams.get('workplace_type') || ''
  );
  const [salaryMin, setSalaryMin] = useState(searchParams.get('salary_min') || '');
  const [postedWithin, setPostedWithin] = useState(searchParams.get('posted_within') || '');
  const [visaOnly, setVisaOnly] = useState(
    mode === 'international' ? true : searchParams.get('visa') === 'true'
  );
  const [relocationOnly, setRelocationOnly] = useState(searchParams.get('relocation') === 'true');
  const [sort, setSort] = useState<'newest' | 'salary_desc' | 'salary_asc'>('newest');
  const [page, setPage] = useState(1);

  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (country) params.set('country', country);
    if (city.trim()) params.set('city', city.trim());
    if (category) params.set('category', category);
    if (experience) params.set('experience', experience);
    if (employmentType) params.set('employment_type', employmentType);
    if (mode === 'remote') {
      params.set('workplace_type', 'remote');
    } else if (workplaceType) {
      params.set('workplace_type', workplaceType);
    }
    if (salaryMin) params.set('salary_min', salaryMin);
    if (postedWithin) params.set('posted_within', postedWithin);
    if (visaOnly) params.set('visa', 'true');
    if (relocationOnly) params.set('relocation', 'true');
    params.set('sort', sort);
    params.set('page', String(page));
    params.set('limit', '20');

    try {
      const response = await fetch(`/api/jobs?${params.toString()}`);
      if (!response.ok) throw new Error(`Job search failed (${response.status}). Please try again.`);
      const data = await response.json();
      setJobs(data.jobs || []);
      setTotal(data.total ?? (data.jobs || []).length);
      setTotalPages(data.totalPages || 1);
      setConfigured(Boolean(data.configured));
      setActionNotice(null);
    } catch (err) {
      setJobs([]);
      setTotal(0);
      setTotalPages(1);
      setActionNotice(err instanceof Error ? err.message : 'Unable to load jobs. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [
    q,
    country,
    city,
    category,
    experience,
    employmentType,
    workplaceType,
    salaryMin,
    postedWithin,
    visaOnly,
    relocationOnly,
    sort,
    page,
    mode,
  ]);

  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setCountry(initialCountry || searchParams.get('country') || '');
    setCity(searchParams.get('city') || '');
    setCategory(initialCategory || searchParams.get('category') || '');
    setExperience(searchParams.get('experience') || '');
    setEmploymentType(searchParams.get('employment_type') || '');
    setWorkplaceType(mode === 'remote' ? 'remote' : searchParams.get('workplace_type') || '');
    setSalaryMin(searchParams.get('salary_min') || '');
    setPostedWithin(searchParams.get('posted_within') || '');
    setVisaOnly(mode === 'international' ? true : searchParams.get('visa') === 'true');
    setRelocationOnly(searchParams.get('relocation') === 'true');
    setPage(1);
  }, [searchParams, mode, initialCountry, initialCategory]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  useEffect(() => {
    if (!user || profile?.role !== 'candidate') {
      setSavedIds(new Set());
      return;
    }
    apiFetch<{ savedJobs: { job_id: string }[] }>('/api/candidate/saved-jobs', { requireAuth: true })
      .then((res) => setSavedIds(new Set(res.savedJobs.map((s) => s.job_id))))
      .catch(() => {});
  }, [user, profile]);

  const handleToggleSave = async (jobId: string) => {
    if (!user) {
      setActionNotice('Sign in with a candidate account to save jobs to your shortlist.');
      return;
    }
    if (profile?.role !== 'candidate') {
      setActionNotice('Only candidate accounts can save job bookmarks.');
      return;
    }
    try {
      if (savedIds.has(jobId)) {
        await apiFetch(`/api/candidate/saved-jobs/${jobId}`, { method: 'DELETE', requireAuth: true });
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(jobId);
          return next;
        });
      } else {
        await apiFetch('/api/candidate/saved-jobs', {
          method: 'POST',
          requireAuth: true,
          body: JSON.stringify({ job_id: jobId }),
        });
        setSavedIds((prev) => new Set(prev).add(jobId));
      }
      setActionNotice(null);
    } catch (err) {
      setActionNotice(err instanceof Error ? err.message : 'Unable to update saved jobs.');
    }
  };

  const resetFilters = () => {
    setQ('');
    setCountry('');
    setCity('');
    setCategory('');
    setExperience('');
    setEmploymentType('');
    setWorkplaceType(mode === 'remote' ? 'remote' : '');
    setSalaryMin('');
    setPostedWithin('');
    setVisaOnly(mode === 'international');
    setRelocationOnly(false);
    setSort('newest');
    setPage(1);
    setSearchParams({});
  };

  const pageTitle = seoTitle || (
    mode === 'remote'
      ? 'Remote Jobs Worldwide'
      : mode === 'international'
      ? 'International & Visa-Sponsored Jobs'
      : 'Find Jobs Worldwide');

  const pagePath = seoPath || (
    mode === 'remote'
      ? '/remote-jobs'
      : mode === 'international'
      ? '/international-jobs'
      : '/jobs');

  const pageDescription = seoDescription || (
    mode === 'remote'
      ? 'Find remote jobs worldwide, including work-from-home and international remote careers in technology, design, marketing, finance, customer support, and operations. Explore current remote opportunities on WORKGLOBE.'
      : mode === 'international'
      ? 'Search international jobs with visa sponsorship, work permit support, and relocation assistance. Explore overseas job opportunities across countries, industries, and experience levels on WORKGLOBE.'
      : 'Find jobs worldwide and search international job vacancies by role, skill, country, city, salary, industry, experience level, employment type, and remote or on-site work options.');

  return (
    <div className="bg-slate-50 min-h-screen">
      <SeoHead title={pageTitle} description={pageDescription} path={pagePath} />

      {/* Page Header */}
      <section className="bg-navy-900 text-white border-b border-navy-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8">
              <p className="text-xs font-semibold text-violet-300">
                {mode === 'remote'
                  ? 'Distributed Hiring'
                  : mode === 'international'
                  ? 'Cross-Border Relocation'
                  : 'Global Job Marketplace'}
              </p>
              <h1 className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight">
                {pageTitle}
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-slate-300 max-w-2xl">
                {pageDescription}
              </p>
            </div>
            {mode !== 'all' && (
              <div className="lg:col-span-4">
                <div className="aspect-[16/9] rounded-xl overflow-hidden border border-navy-700">
                  <img
                    src={
                      mode === 'remote'
                        ? remoteWorkspaceImage
                        : internationalHubImage
                    }
                    alt={pageTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {!configured && (
          <div className="mb-8">
            <BackendSetupNotice />
          </div>
        )}

        {actionNotice && (
          <div className="mb-6 rounded-lg border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-900 flex items-center justify-between">
            <span>{actionNotice}</span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <section className="mb-6 rounded-2xl border border-cyan-200 bg-gradient-to-r from-cyan-50 via-white to-violet-50 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-cyan-800">More opportunities · Connected job network</p>
              <h2 className="mt-1 text-lg font-extrabold text-navy-950">Explore jobs from public platforms and company career sites</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">Search Jobicy and Remote OK public feeds, plus supported company career boards. External vacancies keep their original source credit and application links and are shown separately from employer-posted WorkGlobe jobs.</p>
            </div>
            <a href="/network-jobs" className="inline-flex shrink-0 items-center justify-center rounded-lg bg-cyan-700 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-cyan-800">
              Explore connected jobs <span aria-hidden="true" className="ml-2">→</span>
            </a>
          </div>
        </section>

        {/* Mobile Filter Toggle */}
        <div className="lg:hidden mb-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-navy-900"
          >
            <Filter className="h-4 w-4 text-violet-700" />
            <span>{mobileFiltersOpen ? 'Hide Filters' : 'Show Filters'}</span>
          </button>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            {total} results
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Filters Sidebar */}
          <aside
            className={`lg:col-span-4 xl:col-span-3 rounded-xl border border-slate-200 bg-white p-5 space-y-5 ${
              mobileFiltersOpen ? 'block' : 'hidden lg:block'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-navy-900">Filter Openings</h2>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 hover:text-violet-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Keyword</label>
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 focus-within:border-violet-600">
                  <Search className="h-4 w-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Title, skill, stack..."
                    className="w-full bg-transparent text-sm focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-violet-600"
                >
                  <option value="">All {categories.length} Categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                <select
                  value={country}
                  onChange={(e) => {
                    setCountry(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-violet-600"
                >
                  <option value="">All Countries</option>
                  {countries.map((c) => (
                    <option key={c.iso_code || c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    setPage(1);
                  }}
                  placeholder="e.g. London, Berlin, Toronto"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-violet-600"
                />
              </div>

              {mode !== 'remote' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Workplace Mode</label>
                  <select
                    value={workplaceType}
                    onChange={(e) => {
                      setWorkplaceType(e.target.value);
                      setPage(1);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-violet-600"
                  >
                    <option value="">Remote, Hybrid, or On-site</option>
                    <option value="remote">Remote</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="on-site">On-site</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Employment Type</label>
                <select
                  value={employmentType}
                  onChange={(e) => {
                    setEmploymentType(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-violet-600"
                >
                  <option value="">All Types</option>
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="freelance">Freelance</option>
                  <option value="internship">Internship</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Experience Level</label>
                <select
                  value={experience}
                  onChange={(e) => {
                    setExperience(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-violet-600"
                >
                  <option value="">Any Level</option>
                  <option value="entry">Entry</option>
                  <option value="mid">Mid</option>
                  <option value="senior">Senior</option>
                  <option value="lead">Lead</option>
                  <option value="executive">Executive</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Minimum Salary (Annual)</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={salaryMin}
                  onChange={(e) => {
                    setSalaryMin(e.target.value);
                    setPage(1);
                  }}
                  placeholder="e.g. 60000"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-mono tabular-nums focus:outline-none focus:border-violet-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Date Posted</label>
                <select
                  value={postedWithin}
                  onChange={(e) => {
                    setPostedWithin(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-violet-600"
                >
                  <option value="">Anytime</option>
                  <option value="24h">Last 24 hours</option>
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                </select>
              </div>

              <label className="flex items-center gap-2.5 pt-1 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visaOnly}
                  onChange={(e) => {
                    setVisaOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-600"
                />
                <span>Visa Sponsorship Available</span>
              </label>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={relocationOnly}
                  onChange={(e) => {
                    setRelocationOnly(e.target.checked);
                    setPage(1);
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-600"
                />
                <span>Relocation Assistance</span>
              </label>
            </div>
          </aside>

          {/* Results Column */}
          <main className="lg:col-span-8 xl:col-span-9 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
              <p className="text-sm text-slate-600">
                Showing <span className="font-mono tabular-nums font-bold text-navy-900">{jobs.length}</span> of{' '}
                <span className="font-mono tabular-nums font-bold text-navy-900">{total}</span>{' '}
                approved openings
              </p>
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <label htmlFor="jobs-sort" className="font-medium">Sort:</label>
                <select
                  id="jobs-sort"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value as 'newest' | 'salary_desc' | 'salary_asc');
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900 focus:outline-none focus:border-violet-600"
                >
                  <option value="newest">Most Recent</option>
                  <option value="salary_desc">Highest Salary</option>
                  <option value="salary_asc">Lowest Salary</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-44 rounded-xl border border-slate-200 bg-white animate-pulse" />
                ))}
              </div>
            ) : jobs.length > 0 ? (
              <>
                <div className="space-y-4">
                  {jobs.map((job) => (
                    <JobCard
                      key={job.id}
                      job={job}
                      isSaved={savedIds.has(job.id)}
                      onToggleSave={handleToggleSave}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-4">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-navy-900 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      <span>Previous</span>
                    </button>
                    <span className="text-xs font-mono text-slate-600">
                      Page {page} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-navy-900 disabled:opacity-40"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
                <h3 className="text-lg font-bold text-navy-900">No Matching Jobs Found</h3>
                <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
                  {configured
                    ? 'Try broadening your country, salary, or category filters to see additional active positions.'
                    : 'Connect Supabase credentials in your environment so live jobs from PostgreSQL can be queried here.'}
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 px-4 py-2 rounded-lg bg-navy-900 hover:bg-violet-700 text-white text-sm font-semibold transition-colors"
                >
                  Clear All Filters
                </button>
                {mode !== 'international' && !visaOnly && !relocationOnly && !salaryMin && !experience && !employmentType && !category ? (
                  <ExternalJobsFallback
                    keyword={q}
                    location={[city, country].filter(Boolean).join(', ')}
                    remoteOnly={mode === 'remote'}
                  />
                ) : (
                  <div className="mt-6 border-t border-slate-100 pt-5">
                    <p className="text-sm leading-relaxed text-slate-600">
                      Public network listings are shown separately and do not provide verified visa, relocation, salary or experience filters. Remove those filters or browse the public job network to explore external opportunities.
                    </p>
                    <a href="/network-jobs" className="mt-4 inline-flex items-center justify-center rounded-lg bg-cyan-700 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-cyan-800">
                      Explore Public & Partner Jobs
                    </a>
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
