import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiFetch } from '../lib/api.ts';
import { SeoHead } from '../components/SeoHead.tsx';

type CmsPageData = {
  slug: string; title: string; summary: string;
  sections: Array<{ heading?: string; body?: string }>;
  seo_title: string; seo_description: string;
};
export function CmsPublicPage() {
  const { slug = '' } = useParams();
  const [page, setPage] = useState<CmsPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let active = true;
    setLoading(true); setMissing(false); setPage(null);
    apiFetch<{ page: CmsPageData }>(`/api/public/pages/${encodeURIComponent(slug)}`)
      .then(result => { if (active) setPage(result.page); })
      .catch(() => { if (active) setMissing(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);
  if (loading) return <main className="mx-auto max-w-4xl px-4 py-20"><p className="text-sm text-slate-500">Loading page…</p></main>;
  if (missing || !page) return <main className="mx-auto max-w-3xl px-4 py-24 text-center"><SeoHead title="Page Not Found" description="This page is unavailable." noIndex /><h1 className="text-3xl font-bold text-navy-900">Page not found</h1><p className="mt-3 text-slate-600">This page may be unpublished or no longer available.</p><a href="/" className="mt-6 inline-block rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white">Back to home</a></main>;
  return <main className="mx-auto max-w-4xl px-4 py-14 sm:py-20">
    <SeoHead
      title={page.seo_title || page.title}
      description={page.seo_description || page.summary}
      path={`/pages/${page.slug}`}
    />
    <header className="mb-10 border-b border-slate-200 pb-8"><p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">WORKGLOBE</p><h1 className="mt-3 text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">{page.title}</h1>{page.summary && <p className="mt-4 max-w-3xl text-base leading-7 text-slate-600">{page.summary}</p>}</header>
    <div className="space-y-8">{(page.sections || []).map((section, index) => <section key={index} className="space-y-3"><h2 className="text-xl font-bold text-navy-900">{section.heading}</h2><p className="whitespace-pre-line text-base leading-8 text-slate-700">{section.body}</p></section>)}</div>
  </main>;
}
