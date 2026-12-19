import { Link } from 'react-router-dom';
import { Bookmark, ArrowUpRight, ShieldCheck } from 'lucide-react';
import type { JobListing } from '../types/workglobe.ts';

interface JobCardProps {
  job: JobListing;
  isSaved?: boolean;
  onToggleSave?: (jobId: string) => void;
}

export function formatSalaryRange(job: JobListing): string {
  if (!job.salary_min && !job.salary_max) return 'Compensation undisclosed';
  const currency = job.salary_currency || 'USD';
  const fmt = (n: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(n);

  const period = job.salary_period === 'hour' ? '/hr' : job.salary_period === 'month' ? '/mo' : '/yr';
  if (job.salary_min && job.salary_max) {
    return `${fmt(job.salary_min)} – ${fmt(job.salary_max)} ${period}`;
  }
  if (job.salary_min) return `From ${fmt(job.salary_min)} ${period}`;
  return `Up to ${fmt(job.salary_max!)} ${period}`;
}

function getJobCategoryImage(categoryName: string): string {
  const visuals: Array<[RegExp, string]> = [
    [/tech|software|data|artificial intelligence|cyber|information technology/i, 'photo-1518770660439-4636190af475'],
    [/health|medical|nurs|pharma|care/i, 'photo-1576091160399-112ba8d25d1d'],
    [/financ|bank|account|insurance/i, 'photo-1460925895917-afdab827c52f'],
    [/engineer|manufactur|industrial|mechanic/i, 'photo-1581091226825-a6a2a5aee158'],
    [/hospital|hotel|travel|tourism|restaurant|food/i, 'photo-1517248135467-4c7edcad34c4'],
    [/market|media|advertis|content|communication/i, 'photo-1552664730-d307ca884978'],
    [/logistic|supply|warehouse|transport|aviation/i, 'photo-1586528116311-ad8dd3c8310d'],
    [/educat|teach|train|research/i, 'photo-1503676260728-1c00da094a0b'],
    [/sales|business|management|human resource|recruit/i, 'photo-1556761175-b413da4baf72'],
    [/construct|architect|real estate|property/i, 'photo-1504307651254-35680f356dfd'],
    [/design|creative|art|fashion/i, 'photo-1558655146-9f40138edfeb'],
  ];
  const match = visuals.find(([pattern]) => pattern.test(categoryName));
  const photo = match?.[1] || 'photo-1521737711867-e3b97375f902';
  return `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=1000&q=82`;
}

export function JobCard({ job, isSaved, onToggleSave }: JobCardProps) {
  const companyName = job.company?.name || 'Employer';
  const postedDate = new Date(job.created_at).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <article className="group rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-7 hover:border-violet-400 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/10 transition-all duration-300">
      <div className="-mx-6 -mt-6 sm:-mx-7 sm:-mt-7 mb-5 relative h-28 overflow-hidden rounded-t-2xl bg-navy-900">
        <img src={getJobCategoryImage(job.category)} alt={`${job.category} workplace`} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950/75 via-navy-950/20 to-transparent" />
        <span className="absolute bottom-3 left-4 text-[10px] font-bold uppercase tracking-[0.18em] text-white/90">{job.category}</span>
      </div>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          {job.company?.logo_url ? (
            <img
              src={job.company.logo_url}
              alt={companyName}
              referrerPolicy="no-referrer"
              className="h-14 w-14 rounded-xl object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="h-14 w-14 rounded-xl bg-navy-900 text-white font-bold text-sm flex items-center justify-center shrink-0">
              {companyName.slice(0, 2).toUpperCase()}
            </div>
          )}

          <div className="min-w-0">
            <Link
              to={`/jobs/${job.slug || job.id}`}
              className="text-lg font-bold text-navy-900 group-hover:text-violet-700 transition-colors line-clamp-1"
            >
              {job.title}
            </Link>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
              <Link
                to={`/companies/${job.company?.slug || job.company_id}`}
                className="font-medium text-slate-800 hover:text-violet-700 inline-flex items-center gap-1"
              >
                <span>{companyName}</span>
                {job.company?.verified && (
                  <ShieldCheck className="h-3.5 w-3.5 text-violet-600" aria-label="Verified company" />
                )}
              </Link>
              <span aria-hidden="true">·</span>
              <span>{job.city ? `${job.city}, ${job.country}` : job.country}</span>
            </div>
          </div>
        </div>

        {onToggleSave && (
          <button
            type="button"
            onClick={() => onToggleSave(job.id)}
            aria-label={isSaved ? 'Remove saved job' : 'Save job'}
            className={`h-10 w-10 rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
              isSaved
                ? 'border-violet-600 bg-violet-50 text-violet-700'
                : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:text-navy-900'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>

      {/* Zero-Pill unboxed metadata line */}
      <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-500">
        <span className="text-navy-800">{job.category}</span>
        <span aria-hidden="true">·</span>
        <span className="capitalize">{job.workplace_type}</span>
        <span aria-hidden="true">·</span>
        <span className="capitalize">{job.employment_type.replace('-', ' ')}</span>
        <span aria-hidden="true">·</span>
        <span className="capitalize">{job.experience_level} level</span>
        {job.visa_sponsorship && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-violet-700 font-semibold">Visa Sponsorship</span>
          </>
        )}
      </div>

      <p className="mt-3 text-sm text-slate-600 line-clamp-2 leading-relaxed">{job.description}</p>

      <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Cross-border details</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600">
          {job.workplace_type === 'remote' && (
            <span><span className="font-semibold text-navy-900">Remote scope:</span> confirm eligible countries</span>
          )}
          <span><span className="font-semibold text-navy-900">Visa:</span> {job.visa_sponsorship ? 'Sponsorship listed' : 'Not listed'}</span>
          <span><span className="font-semibold text-navy-900">Relocation:</span> {job.relocation_assistance ? 'Support listed' : 'Not listed'}</span>
          <span><span className="font-semibold text-navy-900">Pay:</span> {job.salary_min || job.salary_max ? 'Range disclosed' : 'Not disclosed'}</span>
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span className="font-mono tabular-nums font-medium text-navy-900 text-sm">
            {formatSalaryRange(job)}
          </span>
          <span aria-hidden="true">·</span>
          <time className="tabular-nums" dateTime={job.created_at}>
            Posted {postedDate}
          </time>
        </div>

        <Link
          to={`/jobs/${job.slug || job.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-800 whitespace-nowrap shrink-0"
        >
          <span>View Role</span>
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}
