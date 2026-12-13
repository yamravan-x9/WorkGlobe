import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { CAREER_ADVICE_ARTICLES } from '../data/taxonomy.ts';

export function CareerAdvicePage() {
  const [activeSlug, setActiveSlug] = useState(CAREER_ADVICE_ARTICLES[0].slug);
  const current = CAREER_ADVICE_ARTICLES.find((a) => a.slug === activeSlug) || CAREER_ADVICE_ARTICLES[0];

  return (
    <div className="bg-slate-50 min-h-screen">
      <SeoHead
        title="International Career Advice & Relocation Guides"
        description="Practical guides for global CVs, employer visa sponsorship, relocation negotiation, and asynchronous remote interviews."
      />

      <section className="bg-navy-900 text-white border-b border-navy-800 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-violet-300">WORKGLOBE Editorial</p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight">
            International Career Advice
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-2xl">
            Structured playbooks for candidates navigating cross-border applications, remote interviews, and work permit sponsorship.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-4 space-y-3">
          {CAREER_ADVICE_ARTICLES.map((article) => {
            const active = article.slug === current.slug;
            return (
              <button
                key={article.slug}
                type="button"
                onClick={() => setActiveSlug(article.slug)}
                className={`w-full text-left rounded-xl border p-5 transition-colors ${
                  active
                    ? 'border-violet-600 bg-white'
                    : 'border-slate-200 bg-white/70 hover:border-slate-300'
                }`}
              >
                <div className="text-xs text-slate-500">
                  {article.category} · {article.readTime}
                </div>
                <h2 className="mt-1.5 text-base font-bold text-navy-900">{article.title}</h2>
              </button>
            );
          })}

          <div className="rounded-xl border border-navy-800 bg-navy-900 text-white p-6 space-y-3">
            <h3 className="text-base font-bold">Ready to Apply Globally?</h3>
            <p className="text-sm text-slate-300">
              Upload your CV once and filter roles offering remote contracts or visa sponsorship.
            </p>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-2 text-sm font-semibold text-violet-300 hover:text-white"
            >
              <span>Explore Open Roles</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </aside>

        <article className="lg:col-span-8 rounded-xl border border-slate-200 bg-white overflow-hidden">
          {current.image && (
            <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
              <img
                src={current.image}
                alt={current.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}
          <div className="p-8 space-y-6">
            <div>
              <div className="text-xs font-medium text-slate-500">
                {current.category} · {current.publishedDate} · {current.readTime}
              </div>
              <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
                {current.title}
              </h2>
              <p className="mt-3 text-base text-slate-600 leading-relaxed">{current.summary}</p>
            </div>

            <div className="space-y-6 pt-4 border-t border-slate-100">
              {current.sections.map((sec) => (
                <section key={sec.heading} className="space-y-2">
                  <h3 className="text-lg font-bold text-navy-900">{sec.heading}</h3>
                  <p className="text-sm sm:text-base text-slate-700 leading-relaxed">{sec.body}</p>
                </section>
              ))}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
