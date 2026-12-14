import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Star, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { useAuth } from '../context/AuthContext.tsx';

type Review = { id: string; display_name: string; rating: number; title: string; feedback: string; created_at: string };
export function PlatformReviewsSection() {
  const { user, profile } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [average, setAverage] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const load = async () => {
    try {
      const result = await apiFetch<{ reviews: Review[]; count: number; averageRating: number | null }>('/api/public/reviews');
      setReviews(result.reviews || []); setCount(result.count || 0); setAverage(result.averageRating);
    } catch { setReviews([]); }
  };
  useEffect(() => { void load(); }, []);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      await apiFetch('/api/platform-reviews', { method: 'POST', requireAuth: true, body: JSON.stringify({
        display_name: profile?.full_name || user?.email?.split('@')[0] || 'Member', rating, title, feedback,
      }) });
      setTitle(''); setFeedback('');
      setMessage('Thanks! Your feedback is awaiting review and will appear here after approval.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not submit review.'); }
    finally { setBusy(false); }
  };
  return <section className="border-y border-slate-200 bg-white py-16 lg:py-20">
    <div className="mx-auto max-w-7xl space-y-9 px-4 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-violet-700">Community feedback</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">Community feedback & platform highlights</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Member feedback is reviewed before publication. Explore the platform features below, and share your own experience when you join WORKGLOBE.</p>
        </div>
        {average !== null && <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-3">
          <div className="flex items-center gap-2"><span className="text-2xl font-bold text-navy-900">{average.toFixed(1)}</span><span className="flex text-amber-500">{[1,2,3,4,5].map(n => <Star key={n} className="h-4 w-4" fill={n <= Math.round(average) ? 'currentColor' : 'none'} />)}</span></div>
          <p className="text-xs text-slate-500">Based on {count} approved {count === 1 ? 'review' : 'reviews'}</p>
        </div>}
      </div>
      {reviews.length ? <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {reviews.map(review => <article key={review.id} className="rounded-xl border border-slate-200 bg-slate-50 p-5">
          <div className="flex gap-1 text-amber-500">{[1,2,3,4,5].map(n => <Star key={n} className="h-4 w-4" fill={n <= review.rating ? 'currentColor' : 'none'} />)}</div>
          <h3 className="mt-3 font-semibold text-navy-900">{review.title}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">{review.feedback}</p>
          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-500"><span>{review.display_name}</span><span className="inline-flex items-center gap-1 text-emerald-700"><ShieldCheck className="h-3.5 w-3.5" /> Member review</span></div>
        </article>)}
      </div> : <div className="space-y-4">
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
          <p className="font-semibold text-navy-900">Your next career move starts here</p>
          <p className="mt-1 text-sm text-slate-500">Member stories will appear here as registered users share feedback and our team approves it. Meanwhile, explore some of the ways WORKGLOBE helps candidates navigate opportunities.</p>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[
            { title: 'Finding relevant opportunities', feedback: 'A candidate can narrow a worldwide job search by role, country, workplace type, and experience level instead of browsing unrelated listings.' },
            { title: 'Comparing international roles', feedback: 'A job seeker can review location, employment type, salary details, and visa or relocation information before deciding whether to apply.' },
            { title: 'Keeping applications organised', feedback: 'A candidate can use a single account to maintain a profile and follow the progress of applications submitted through the platform.' },
          ].map((item) => <article key={item.title} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="inline-flex rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-violet-700">Explore WORKGLOBE features</div>
            <h3 className="mt-3 font-semibold text-navy-900">{item.title}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{item.feedback}</p>
            <div className="mt-4 border-t border-slate-100 pt-3 text-xs font-medium text-slate-500">How the platform can help</div>
          </article>)}
        </div>
      </div>}
      <div className="rounded-xl border border-slate-200 p-5 sm:p-6">
        <h3 className="font-bold text-navy-900">Share your experience with WORKGLOBE</h3>
        {user ? <form onSubmit={submit} className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="text-xs font-semibold text-slate-600">Your rating
            <select value={rating} onChange={e => setRating(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} out of 5 stars</option>)}</select>
          </label>
          <label className="text-xs font-semibold text-slate-600">Review title
            <input required minLength={5} maxLength={100} value={title} onChange={e => setTitle(e.target.value)} placeholder="Summarise your experience" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          <label className="text-xs font-semibold text-slate-600 md:col-span-2">Your feedback (20–600 characters)
            <textarea required minLength={20} maxLength={600} rows={3} value={feedback} onChange={e => setFeedback(e.target.value)} placeholder="Tell others about your real experience using the platform…" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </label>
          {error && <p className="text-sm text-rose-600 md:col-span-2">{error}</p>}
          {message && <p className="text-sm text-emerald-700 md:col-span-2">{message}</p>}
          <div className="md:col-span-2"><button disabled={busy} className="rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Submitting…' : 'Submit review'}</button></div>
        </form> : <p className="mt-2 text-sm text-slate-600"><Link to="/login" className="font-semibold text-violet-700">Sign in</Link> to leave a review. Only registered members can submit feedback.</p>}
      </div>
    </div>
  </section>;
}
