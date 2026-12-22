import { useMemo, useState } from 'react';
import { ArrowRight, Globe2, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SeoHead } from '../components/SeoHead.tsx';
import { useMarketplaceTaxonomy } from '../lib/useMarketplaceTaxonomy.ts';

function countrySlug(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function CountriesPage() {
  const { countries, loading } = useMarketplaceTaxonomy();
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('');
  const regions = useMemo(() => Array.from(new Set(countries.map((item) => item.region).filter(Boolean))).sort(), [countries]);
  const filtered = useMemo(() => countries
    .filter((item) => !region || item.region === region)
    .filter((item) => !query.trim() || item.name.toLowerCase().includes(query.trim().toLowerCase()) || item.iso_code.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name)), [countries, query, region]);

  return (
    <main className="min-h-screen bg-slate-50">
      <SeoHead title="Browse Jobs by Country" description="Explore WORKGLOBE's global country directory and find job opportunities by country, city, industry, work type, and experience." path="/countries" />
      <section className="relative overflow-hidden bg-gradient-to-br from-[#071321] via-[#102b42] to-[#17214b] text-white">
        <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-16">
          <div className="flex items-center gap-3 text-cyan-200"><Globe2 className="h-6 w-6" /><span className="text-xs font-bold uppercase tracking-[.2em]">Global country directory</span></div>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold tracking-tight sm:text-5xl">Explore opportunities around the world.</h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">Choose a country to explore roles by city, career field, experience, salary, workplace type, and visa support.</p>
          <div className="mt-8 grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-[1fr_220px]">
            <label className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md">
              <Search className="h-4 w-4 shrink-0 text-cyan-200" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a country or ISO code" aria-label="Search countries" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-400" />
            </label>
            <select value={region} onChange={(event) => setRegion(event.target.value)} aria-label="Filter by region" className="rounded-xl border border-white/15 bg-[#102b42] px-4 py-3 text-sm text-white outline-none focus:border-cyan-300">
              <option value="">All regions</option>
              {regions.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <p className="mt-4 text-xs text-slate-400">{filtered.length} of {countries.length} countries and territories</p>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        {loading && countries.length === 0 ? (
          <p className="py-16 text-center text-sm text-slate-500">Loading country directory…</p>
        ) : filtered.length ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((item) => (
              <Link key={item.id} to={`/jobs/country/${countrySlug(item.name)}`} className="group flex min-h-[104px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-cyan-300 hover:shadow-lg hover:shadow-slate-900/5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-50 to-indigo-50 text-[11px] font-extrabold tracking-wide text-cyan-800">{item.iso_code}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-slate-900 group-hover:text-cyan-800">{item.name}</span><span className="mt-1 block truncate text-xs text-slate-500">{item.region || 'Global market'}</span></span>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-1 group-hover:text-cyan-700" />
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><Globe2 className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-semibold text-slate-700">No countries match that search.</p><button type="button" onClick={() => { setQuery(''); setRegion(''); }} className="mt-3 text-sm font-semibold text-cyan-700 hover:text-cyan-900">Clear filters</button></div>
        )}
      </section>
    </main>
  );
}
