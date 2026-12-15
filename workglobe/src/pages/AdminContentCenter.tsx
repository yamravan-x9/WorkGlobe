import React, { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import { AdSenseUnit } from '../components/AdSenseUnit.tsx';

type SitePage = {
  id: string; slug: string; title: string; page_type: string; summary: string;
  sections: Array<{ heading?: string; body?: string }>; status: 'draft' | 'published' | 'unpublished';
  seo_title: string; seo_description: string; updated_at: string;
};
type PlatformReview = { id: string; display_name: string; rating: number; title: string; feedback: string; status: 'pending' | 'approved' | 'rejected'; created_at: string; user_id: string };
type AuditLog = { id: string; admin_email: string; action: string; target_type: string; created_at: string; details: Record<string, unknown> };

const emptyPage = {
  slug: '', title: '', page_type: 'custom', summary: '',
  sections: '[\n  {\n    "heading": "Section heading",\n    "body": "Write page content here."\n  }\n]',
  status: 'draft', seo_title: '', seo_description: '', change_note: 'Page created',
};

export function AdminContentCenter() {
  const [ads, setAds] = useState({
    adsense_enabled: false,
    adsense_publisher_id: '',
    auto_ads_enabled: false,
    placements: { homepage_mid: { enabled: false, slot_id: '', format: 'horizontal' } },
  });
  const [adsSaving, setAdsSaving] = useState(false);
  const [siteConfig, setSiteConfig] = useState({ seo_title: 'WORKGLOBE – Jobs Without Borders | International Job Marketplace', seo_description: 'Discover verified international, remote, and visa-sponsored careers worldwide on WORKGLOBE. Connect with global employers and track applications.', hero_eyebrow: 'Jobs Without Borders.', hero_title: 'Global careers across verified international employers.', hero_description: 'Search borderless remote positions, visa-sponsored relocations, and regional leadership opportunities across verified employers in one structured marketplace.', hero_image_url: '/src/assets/images/hero_global_workplace_1797058552282.jpg', hero_image_alt: 'International corporate atrium with global professionals collaborating', default_robots: 'index, follow', global_og_image: '' });
  const [siteConfigSaving, setSiteConfigSaving] = useState(false);
  const [reviews, setReviews] = useState<PlatformReview[]>([]);
  const [pages, setPages] = useState<SitePage[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState(emptyPage);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const [pageRes, logRes] = await Promise.all([
        apiFetch<{ pages: SitePage[] }>('/api/admin/site-pages', { requireAuth: true }),
        apiFetch<{ logs: AuditLog[] }>('/api/admin/audit-logs', { requireAuth: true }),
      ]);
      setPages(pageRes.pages || []); setLogs(logRes.logs || []);
      try { const reviewRes = await apiFetch<{ reviews: PlatformReview[] }>('/api/admin/platform-reviews', { requireAuth: true }); setReviews(reviewRes.reviews || []); } catch { setReviews([]); }
      const [adsRes, configRes] = await Promise.all([apiFetch<{ settings: typeof ads }>('/api/admin/ads-settings', { requireAuth: true }), apiFetch<{ homepage: typeof siteConfig }>('/api/admin/site-config', { requireAuth: true })]);
      setAds(adsRes.settings as typeof ads);
      setSiteConfig(prev => ({ ...prev, ...(configRes.homepage || {}) }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load content management.');
    } finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);

  const saveAds = async () => {
    setAdsSaving(true); setError(''); setMessage('');
    try {
      const result = await apiFetch<{ settings: typeof ads }>('/api/admin/ads-settings', {
        method: 'PUT', requireAuth: true, body: JSON.stringify({ settings: ads }),
      });
      setAds(result.settings as typeof ads);
      setMessage('AdSense settings saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save AdSense settings.');
    } finally { setAdsSaving(false); }
  };

  const saveSiteConfig = async () => {
    setSiteConfigSaving(true); setError(''); setMessage('');
    try {
      const result = await apiFetch<{ homepage: typeof siteConfig }>('/api/admin/site-config', { method: 'PUT', requireAuth: true, body: JSON.stringify({ homepage: siteConfig }) });
      setSiteConfig(prev => ({ ...prev, ...(result.homepage || {}) })); setMessage('Homepage content and SEO settings saved and published.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save homepage content.'); }
    finally { setSiteConfigSaving(false); }
  };

  const moderateReview = async (review: PlatformReview, status: 'approved' | 'rejected' | 'pending') => {
    setError(''); setMessage('');
    try {
      const result = await apiFetch<{ review: PlatformReview }>('/api/admin/platform-reviews/' + review.id, { method: 'PATCH', requireAuth: true, body: JSON.stringify({ status }) });
      setReviews(prev => prev.map(item => item.id === review.id ? { ...item, status: result.review.status } : item));
      setMessage('Review ' + status + '.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to moderate review.'); }
  };

  const choosePage = (page: SitePage) => {
    setSelectedId(page.id);
    setForm({
      slug: page.slug, title: page.title, page_type: page.page_type, summary: page.summary || '',
      sections: JSON.stringify(page.sections || [], null, 2), status: page.status,
      seo_title: page.seo_title || '', seo_description: page.seo_description || '', change_note: 'Page updated',
    });
    setMessage(''); setError('');
  };
  const reset = () => { setSelectedId(''); setForm(emptyPage); setMessage(''); setError(''); };
  const update = (key: keyof typeof emptyPage, value: string) => setForm(prev => ({ ...prev, [key]: value }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setSaving(true); setMessage(''); setError('');
    let sections: Array<{ heading?: string; body?: string }>;
    try {
      const parsed = JSON.parse(form.sections);
      if (!Array.isArray(parsed)) throw new Error('Sections must be a JSON array.');
      sections = parsed;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid sections JSON.'); setSaving(false); return;
    }
    try {
      const payload = { ...form, sections };
      if (selectedId) {
        const result = await apiFetch<{ page: SitePage }>(`/api/admin/site-pages/${selectedId}`, {
          method: 'PATCH', requireAuth: true, body: JSON.stringify(payload),
        });
        setPages(prev => prev.map(p => p.id === selectedId ? result.page : p));
        setMessage('Page saved. A revision and audit entry were recorded.');
      } else {
        const result = await apiFetch<{ page: SitePage }>('/api/admin/site-pages', {
          method: 'POST', requireAuth: true, body: JSON.stringify(payload),
        });
        setPages(prev => [result.page, ...prev]); setSelectedId(result.page.id);
        setMessage('Page created and first revision recorded.');
      }
      const latest = await apiFetch<{ logs: AuditLog[] }>('/api/admin/audit-logs', { requireAuth: true });
      setLogs(latest.logs || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save page.');
    } finally { setSaving(false); }
  };

  const remove = async (page: SitePage) => {
    if (!window.confirm(`Delete the "${page.title}" page and its revision history?`)) return;
    setError(''); setMessage('');
    try {
      await apiFetch(`/api/admin/site-pages/${page.id}`, { method: 'DELETE', requireAuth: true });
      setPages(prev => prev.filter(p => p.id !== page.id));
      if (selectedId === page.id) reset();
      setMessage('Page deleted.');
      const latest = await apiFetch<{ logs: AuditLog[] }>('/api/admin/audit-logs', { requireAuth: true });
      setLogs(latest.logs || []);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to delete page.'); }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div><h2 className="text-lg font-bold text-navy-900">Homepage & Global SEO Controls</h2><p className="text-sm text-slate-500">Edit the live homepage hero content and homepage search snippet.</p></div>
        <label className="block text-xs font-semibold text-slate-600">SEO title<input maxLength={180} value={siteConfig.seo_title} onChange={e => setSiteConfig(p => ({ ...p, seo_title: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        <label className="block text-xs font-semibold text-slate-600">SEO description<textarea maxLength={320} rows={2} value={siteConfig.seo_description} onChange={e => setSiteConfig(p => ({ ...p, seo_description: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        <label className="block text-xs font-semibold text-slate-600">Hero eyebrow<input maxLength={90} value={siteConfig.hero_eyebrow} onChange={e => setSiteConfig(p => ({ ...p, hero_eyebrow: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        <label className="block text-xs font-semibold text-slate-600">Hero heading<input maxLength={180} value={siteConfig.hero_title} onChange={e => setSiteConfig(p => ({ ...p, hero_title: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        <label className="block text-xs font-semibold text-slate-600">Hero description<textarea maxLength={500} rows={3} value={siteConfig.hero_description} onChange={e => setSiteConfig(p => ({ ...p, hero_description: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="block text-xs font-semibold text-slate-600">Hero image URL<input maxLength={1000} value={siteConfig.hero_image_url} onChange={e => setSiteConfig(p => ({ ...p, hero_image_url: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="block text-xs font-semibold text-slate-600">Hero image alt text<input maxLength={180} value={siteConfig.hero_image_alt} onChange={e => setSiteConfig(p => ({ ...p, hero_image_alt: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        </div>
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <h3 className="text-sm font-bold text-navy-900">Global SEO & Social Preview</h3>
          <label className="block text-xs font-semibold text-slate-600">Default search engine indexing
            <select value={siteConfig.default_robots} onChange={e => setSiteConfig(p => ({ ...p, default_robots: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <option value="index, follow">Allow indexing</option>
              <option value="noindex, nofollow">Hide pages from search engines by default</option>
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-600">Global Open Graph / social preview image URL
            <input maxLength={1000} value={siteConfig.global_og_image} onChange={e => setSiteConfig(p => ({ ...p, global_og_image: e.target.value }))} placeholder="https://your-domain.com/social-preview.jpg" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <p className="text-xs text-slate-500">Page-specific no-index settings always take priority over this global default.</p>
        </div>
        <button type="button" disabled={siteConfigSaving} onClick={() => void saveSiteConfig()} className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{siteConfigSaving ? 'Publishing…' : 'Save & Publish Homepage'}</button>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-navy-900">Google AdSense</h2>
          <p className="text-sm text-slate-500">Add your AdSense publisher ID and ad slot ID. Ads remain off until you enable the placement.</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={ads.adsense_enabled} onChange={e => setAds(prev => ({ ...prev, adsense_enabled: e.target.checked }))} />
          Enable Google AdSense
        </label>
        <label className="block text-xs font-semibold text-slate-600">Publisher ID
          <input value={ads.adsense_publisher_id} onChange={e => setAds(prev => ({ ...prev, adsense_publisher_id: e.target.value }))} placeholder="ca-pub-0000000000000000" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
        </label>
        <div className="rounded-lg border border-slate-100 p-4 space-y-3">
          <h3 className="text-sm font-semibold text-navy-900">Homepage mid-page ad</h3>
          <label className="block text-xs font-semibold text-slate-600">Ad slot ID
            <input value={ads.placements.homepage_mid.slot_id} onChange={e => setAds(prev => ({ ...prev, placements: { ...prev.placements, homepage_mid: { ...prev.placements.homepage_mid, slot_id: e.target.value } } }))} placeholder="1234567890" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={ads.placements.homepage_mid.enabled} onChange={e => setAds(prev => ({ ...prev, placements: { ...prev.placements, homepage_mid: { ...prev.placements.homepage_mid, enabled: e.target.checked } } }))} />
            Enable homepage ad slot
          </label>
        </div>
        <button type="button" disabled={adsSaving} onClick={() => void saveAds()} className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
          {adsSaving ? 'Saving…' : 'Save AdSense Settings'}
        </button>
        <p className="text-xs text-slate-500">Live preview appears only when valid saved IDs and enabled settings are present.</p>
        <AdSenseUnit placement="homepage_mid" />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <div><h2 className="text-lg font-bold text-navy-900">Member Reviews Moderation</h2>
          <p className="text-sm text-slate-500">Only approved member feedback appears publicly.</p></div>
        {reviews.length === 0 ? <p className="text-sm text-slate-500">No member reviews have been submitted yet.</p> : <div className="space-y-3">
          {reviews.map(review => <article key={review.id} className="rounded-lg border border-slate-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><p className="font-semibold text-navy-900">{review.title}</p><p className="text-xs text-slate-500">{review.display_name} · {review.rating}/5 stars · {review.status}</p></div>
              <time className="text-xs text-slate-500">{new Date(review.created_at).toLocaleDateString()}</time>
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-700">{review.feedback}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void moderateReview(review, 'approved')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">Approve</button>
              <button type="button" onClick={() => void moderateReview(review, 'rejected')} className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white">Reject</button>
              <button type="button" onClick={() => void moderateReview(review, 'pending')} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold">Set pending</button>
            </div>
          </article>)}
        </div>}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-xl font-bold text-navy-900">Website Content Manager</h1>
            <p className="text-sm text-slate-500">Manage custom pages, SEO metadata, publication status and revision history.</p></div>
          <button type="button" onClick={reset} className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white">New Page</button>
        </div>
        {message && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p>}
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
        {loading ? <p className="text-sm text-slate-500">Loading pages…</p> : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {pages.map(page => <div key={page.id} className="rounded-lg border border-slate-200 p-3">
              <div className="flex items-start justify-between gap-2"><div><p className="font-semibold text-navy-900">{page.title}</p>
                <p className="text-xs text-slate-500">/{page.slug} · {page.page_type}</p></div>
                <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold uppercase">{page.status}</span></div>
              <div className="mt-3 flex gap-3"><button type="button" onClick={() => choosePage(page)} className="text-xs font-semibold text-violet-700">Edit page</button>
                <button type="button" onClick={() => void remove(page)} className="text-xs font-semibold text-rose-600">Delete</button></div>
            </div>)}
            {pages.length === 0 && <p className="text-sm text-slate-500">No CMS pages found yet.</p>}
          </div>
        )}
      </section>

      <form onSubmit={save} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy-900">{selectedId ? 'Edit Page' : 'Create Page'}</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="text-xs font-semibold text-slate-600">Page title<input required value={form.title} onChange={e => update('title', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="text-xs font-semibold text-slate-600">URL slug<input required value={form.slug} onChange={e => update('slug', e.target.value)} placeholder="careers-guide" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="text-xs font-semibold text-slate-600">Page type<select value={form.page_type} onChange={e => update('page_type', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
            {['custom','about','contact','help','faq','privacy','terms'].map(v => <option key={v} value={v}>{v}</option>)}</select></label>
          <label className="text-xs font-semibold text-slate-600">Publication status<select value={form.status} onChange={e => update('status', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
            {['draft','published','unpublished'].map(v => <option key={v} value={v}>{v}</option>)}</select></label>
        </div>
        <label className="block text-xs font-semibold text-slate-600">Short summary<textarea value={form.summary} onChange={e => update('summary', e.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        <label className="block text-xs font-semibold text-slate-600">Page sections (JSON array: heading and body)<textarea required value={form.sections} onChange={e => update('sections', e.target.value)} rows={10} spellCheck={false} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs" /></label>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="text-xs font-semibold text-slate-600">SEO title<input value={form.seo_title} onChange={e => update('seo_title', e.target.value)} maxLength={180} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="text-xs font-semibold text-slate-600">SEO description<input value={form.seo_description} onChange={e => update('seo_description', e.target.value)} maxLength={320} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        </div>
        <label className="block text-xs font-semibold text-slate-600">Revision note<input value={form.change_note} onChange={e => update('change_note', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
        <div className="flex flex-wrap gap-2"><button disabled={saving} type="submit" className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save Page'}</button>
          {selectedId && <button type="button" onClick={reset} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold">Cancel edit</button>}</div>
      </form>

      <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
        <h2 className="text-lg font-bold text-navy-900">Recent Admin Audit Logs</h2>
        {logs.length === 0 ? <p className="text-sm text-slate-500">No audit entries yet.</p> : <div className="divide-y divide-slate-100">
          {logs.map(log => <div key={log.id} className="py-3 flex flex-wrap justify-between gap-2"><div><p className="text-sm font-semibold text-navy-900">{log.action}</p>
            <p className="text-xs text-slate-500">{log.admin_email} · {log.target_type}</p></div><time className="text-xs text-slate-500">{new Date(log.created_at).toLocaleString()}</time></div>)}
        </div>}
      </section>
    </div>
  );
}
