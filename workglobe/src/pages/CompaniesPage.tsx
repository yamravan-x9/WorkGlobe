import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ShieldCheck, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { BackendSetupNotice } from '../components/BackendSetupNotice.tsx';
import { useMarketplaceTaxonomy } from '../lib/useMarketplaceTaxonomy.ts';
import type { Company } from '../types/workglobe.ts';

export function CompaniesPage() {
  const { categories, countries } = useMarketplaceTaxonomy();
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [q, setQ] = useState('');
  const [country, setCountry] = useState('');
  const [industry, setIndustry] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    setPage(1);
  }, [q, country, industry]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (country) params.set('country', country);
    if (industry) params.set('industry', industry);
    params.set('page', String(page));
    params.set('limit', '18');

    fetch(`/api/companies?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setCompanies(data.companies || []);
        setConfigured(Boolean(data.configured));
        setTotalPages(data.totalPages || 1);
        setTotal(data.total ?? (data.companies || []).length);
      })
      .catch(() => {
        if (active) setCompanies([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, country, industry, page]);

  return (
    <div className="bg-slate-50 min-h-screen">
      <SeoHead
        title="Browse Global Companies"
        description="Explore global companies and verified international employers hiring worldwide. Discover company profiles, industries, locations, and organizations offering remote jobs and overseas career opportunities on WORKGLOBE."
        path="/companies"
      />

      <section className="bg-navy-900 text-white border-b border-navy-800 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-violet-300">Employer Directory</p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight">
            Browse Verified Companies
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-2xl">
            Research company headquarters, industry focus, team sizes, and active global vacancies.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {!configured && <BackendSetupNotice />}

        <div className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search company name..."
              className="w-full bg-transparent text-sm focus:outline-none"
            />
          </div>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
          >
            <option value="">All Headquarters Countries</option>
            {countries.map((c) => (
              <option key={c.iso_code || c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
          <select
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
          >
            <option value="">All Industries</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-500">
          Showing <span className="font-mono font-semibold text-navy-900">{companies.length}</span> of{' '}
          <span className="font-mono font-semibold text-navy-900">{total}</span> employers
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-48 rounded-xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : companies.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {companies.map((company) => (
                <Link
                  key={company.id}
                  to={`/companies/${company.slug || company.id}`}
                  className="group rounded-xl border border-slate-200 bg-white p-6 hover:border-violet-400 transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-3.5">
                      {company.logo_url ? (
                        <img
                          src={company.logo_url}
                          alt={company.name}
                          referrerPolicy="no-referrer"
                          className="h-12 w-12 rounded-lg object-cover border border-slate-200"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-lg bg-navy-900 text-white font-bold text-sm flex items-center justify-center">
                          {company.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <h2 className="text-base font-bold text-navy-900 group-hover:text-violet-700 inline-flex items-center gap-1.5">
                          <span>{company.name}</span>
                          {company.verified && <ShieldCheck className="h-4 w-4 text-violet-600" />}
                        </h2>
                        <p className="text-xs text-slate-500">
                          {company.industry} · {company.headquarters_country || 'Global'}
                        </p>
                      </div>
                    </div>
                    <p className="mt-4 text-sm text-slate-600 line-clamp-3">
                      {company.description || 'Employer profile registered on WORKGLOBE.'}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span>{company.company_size} employees</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-violet-700">
                      <span>View Profile</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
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
            <h3 className="text-lg font-bold text-navy-900">No Companies Registered Yet</h3>
            <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
              Verified employer profiles appear here once organizations sign up and complete their company details.
            </p>
            <Link
              to="/register/employer"
              className="mt-5 inline-block px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold"
            >
              Register Your Company
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
