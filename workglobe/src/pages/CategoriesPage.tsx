import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { useMarketplaceTaxonomy } from '../lib/useMarketplaceTaxonomy.ts';

export function CategoriesPage() {
  const { categories, loading } = useMarketplaceTaxonomy();

  return (
    <div className="bg-slate-50 min-h-screen">
      <SeoHead
        title={`${categories.length} Job Categories`}
        description="Browse global employment categories on WORKGLOBE, from Technology and Healthcare to Engineering, Logistics, and Internships."
        path="/categories"
      />

      <section className="bg-navy-900 text-white border-b border-navy-800 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-violet-300">Global Industry Taxonomy</p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight">
            All {categories.length} Job Categories
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-2xl">
            Select a sector to view open international, remote, and on-site positions.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {loading && categories.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-36 rounded-xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {categories.map((cat, idx) => (
              <Link
                key={cat.id}
                to={`/jobs?category=${encodeURIComponent(cat.name)}`}
                className="group rounded-xl border border-slate-200 bg-white p-6 hover:border-violet-500 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs font-mono tabular-nums text-slate-400">
                    {String(idx + 1).padStart(2, '0')}.
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-navy-900 group-hover:text-violet-700">
                    {cat.name}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{cat.description}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700">
                  <span>Browse {cat.name} Roles</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
