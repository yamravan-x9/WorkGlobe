import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BriefcaseBusiness, Globe2 } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { useMarketplaceTaxonomy } from '../lib/useMarketplaceTaxonomy.ts';
import { JobsPage } from './JobsPage.tsx';

type LandingType = 'country' | 'category';

function toSlug(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function TaxonomyJobsLandingPage({ type }: { type: LandingType }) {
  const params = useParams();
  const { countries, categories, loading } = useMarketplaceTaxonomy();
  const slug = type === 'country' ? params.countrySlug || '' : params.categorySlug || '';
  const item = type === 'country'
    ? countries.find((entry) => toSlug(entry.name) === slug)
    : categories.find((entry) => toSlug(entry.name) === slug);

  if (loading && !item) {
    return <main className="min-h-[55vh] flex items-center justify-center text-sm text-slate-500">Loading global job directory…</main>;
  }

  if (!item) {
    return (
      <main className="min-h-[55vh] flex flex-col items-center justify-center px-4 text-center">
        <BriefcaseBusiness className="h-10 w-10 text-slate-300" />
        <h1 className="mt-4 text-2xl font-bold text-navy-900">This job directory is not available</h1>
        <p className="mt-2 max-w-lg text-sm text-slate-600">Browse the full country and career directory to find the right search destination.</p>
        <Link to={type === 'country' ? '/jobs' : '/categories'} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-cyan-700"><ArrowLeft className="h-4 w-4" /> Back to directory</Link>
      </main>
    );
  }

  const country = type === 'country' ? item.name : undefined;
  const category = type === 'category' ? item.name : undefined;
  const title = type === 'country' ? `Jobs in ${item.name}` : `${item.name} Jobs Worldwide`;
  const description = type === 'country'
    ? `Explore job opportunities in ${item.name} on WORKGLOBE. Filter by city, industry, salary, experience, employment type, remote work, and visa support.`
    : `Explore ${item.name.toLowerCase()} jobs worldwide on WORKGLOBE. Search roles by country, city, experience, salary, workplace type, and employment options.`;
  const path = type === 'country' ? `/jobs/country/${slug}` : `/jobs/category/${slug}`;

  return (
    <>
      <SeoHead title={title} description={description} path={path} />
      <div className="border-b border-cyan-100 bg-gradient-to-r from-slate-950 via-[#102b42] to-[#17214b] text-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-5 sm:px-6 lg:px-8">
          {type === 'country' ? <Globe2 className="h-6 w-6 text-cyan-200" /> : <BriefcaseBusiness className="h-6 w-6 text-cyan-200" />}
          <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-cyan-200">{type === 'country' ? 'Country job directory' : 'Career category directory'}</p><p className="text-sm text-slate-200">{title}</p></div>
        </div>
      </div>
      <JobsPage key={path} mode="all" initialCountry={country} initialCategory={category} seoTitle={title} seoDescription={description} seoPath={path} />
    </>
  );
}
