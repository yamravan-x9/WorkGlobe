import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, ShieldCheck } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { JobCard } from '../components/JobCard.tsx';
import type { Company, JobListing } from '../types/workglobe.ts';

export function CompanyDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [company, setCompany] = useState<Company | null>(null);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetch(`/api/companies/${id}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Company not found');
        setCompany(data.company);
        setJobs(data.jobs || []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load company'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16">
        <div className="h-52 rounded-xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <SeoHead title="Company Not Found" description="Company profile unavailable." />
        <div className="rounded-xl border border-slate-200 bg-white p-10">
          <h1 className="text-2xl font-bold text-navy-900">Company Profile Unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{error || 'This company could not be located.'}</p>
          <Link
            to="/companies"
            className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Companies</span>
          </Link>
        </div>
      </div>
    );
  }

  const safeWebsite =
    company.website && (company.website.startsWith('https://') || company.website.startsWith('http://'))
      ? company.website
      : null;

  return (
    <div className="bg-slate-50 min-h-screen py-10">
      <SeoHead
        title={`${company.name} Careers & Profile`}
        description={`Explore open international positions and company information for ${company.name} on WORKGLOBE.`}
        path={`/companies/${company.slug || company.id}`}
        companySchema={company}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <Link to="/companies" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-navy-900">
          <ArrowLeft className="h-4 w-4" />
          <span>All Companies</span>
        </Link>

        <section className="rounded-xl border border-slate-200 bg-white p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              {company.logo_url ? (
                <img
                  src={company.logo_url}
                  alt={company.name}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-xl object-cover border border-slate-200"
                />
              ) : (
                <div className="h-16 w-16 rounded-xl bg-navy-900 text-white font-bold text-lg flex items-center justify-center">
                  {company.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-900 inline-flex items-center gap-2">
                  <span>{company.name}</span>
                  {company.verified && <ShieldCheck className="h-5 w-5 text-violet-600" />}
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                  <span>{company.industry}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {company.headquarters_city
                      ? `${company.headquarters_city}, ${company.headquarters_country}`
                      : company.headquarters_country || 'International'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{company.company_size} employees</span>
                  {company.founded_year && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">Founded {company.founded_year}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {safeWebsite && (
              <a
                href={safeWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 hover:border-violet-400 text-sm font-semibold text-navy-900 whitespace-nowrap shrink-0"
              >
                <span>Company Website</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
          </div>

          {company.description && (
            <p className="mt-6 pt-6 border-t border-slate-100 text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {company.description}
            </p>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-navy-900">
            Open Positions at {company.name} ({jobs.length})
          </h2>
          {jobs.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
              No active approved openings listed by {company.name} at this moment.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
