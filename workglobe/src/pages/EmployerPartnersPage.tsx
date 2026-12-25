import { useState, type FormEvent } from 'react';
import { ArrowRight, Building2, CheckCircle2, Globe2, Link2, ShieldCheck, UploadCloud } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SeoHead } from '../components/SeoHead.tsx';

export function EmployerPartnersPage() {
  const [company, setCompany] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [careersUrl, setCareersUrl] = useState('');
  const [needs, setNeeds] = useState('Post jobs directly on WorkGlobe');
  const [details, setDetails] = useState('');
  const [authorised, setAuthorised] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      if (careersUrl.trim()) {
        const parsed = new URL(careersUrl.trim());
        if (parsed.protocol !== 'https:') throw new Error('Please enter a secure https:// careers page URL.');
      }
      const message = [
        'Employer partnership / company onboarding request',
        'Company: ' + company.trim(),
        'Contact: ' + contactName.trim(),
        'Country: ' + country.trim(),
        'Request: ' + needs,
        'Official careers URL: ' + (careersUrl.trim() || 'Not provided'),
        'Details: ' + (details.trim() || 'Not provided'),
        'Company authorisation: ' + (authorised ? 'Confirmed by submitter' : 'Not confirmed'),
      ].join('\n');
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: contactName.trim(), email: email.trim(), subject: 'Employer onboarding — ' + company.trim(), message }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not submit the request. Please try again.');
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit the request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <SeoHead title="For Employers — Post Jobs and Connect Your Careers Page" description="Any company, from a small local business to a global employer, can create a WorkGlobe employer account, post vacancies worldwide, or request a company careers-feed connection." path="/employers" />
      <section className="relative overflow-hidden bg-navy-950 text-white">
        <div className="absolute inset-0 opacity-30" aria-hidden="true" style={{ backgroundImage: 'radial-gradient(circle at 80% 20%, #0e9ca9 0, transparent 32%), radial-gradient(circle at 10% 90%, #6746c8 0, transparent 38%)' }} />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-cyan-300"><Globe2 className="h-4 w-4" /> WorkGlobe for employers</p>
          <h1 className="mt-4 max-w-3xl text-4xl sm:text-5xl font-extrabold tracking-tight">Reach talent beyond borders.</h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300">Every employer is welcome—from a one-person shop, restaurant, hotel, farm, workshop or local contractor to a multinational company, in any country or district. No company website or ATS is required: create an employer account, add basic business details and post vacancies for candidates worldwide.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register/employer" className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-5 py-3 text-sm font-bold text-white hover:bg-violet-500">Create employer account <ArrowRight className="h-4 w-4" /></Link>
            <a href="#company-onboarding" className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10">Connect company careers page</a>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid gap-5 md:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-6">
            <Building2 className="h-6 w-6 text-violet-700" />
            <h2 className="mt-4 text-lg font-bold text-navy-900">Post directly</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">Create an employer profile and publish vacancies for local or international candidates. Small businesses can post manually without a company website, recruitment software or an ATS integration.</p>
          </article>
          <article className="rounded-2xl border border-slate-200 bg-white p-6">
            <Link2 className="h-6 w-6 text-violet-700" />
            <h2 className="mt-4 text-lg font-bold text-navy-900">Connect careers feeds</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">Share your official careers URL. Supported Greenhouse, Lever, Ashby, SmartRecruiters, Recruitee and Workable boards can be reviewed for automated imports.</p>
          </article>
          <article className="rounded-2xl border border-slate-200 bg-white p-6">
            <ShieldCheck className="h-6 w-6 text-violet-700" />
            <h2 className="mt-4 text-lg font-bold text-navy-900">Verified publishing</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">Company feed connections are reviewed before activation. Imported vacancies retain their original job and application links.</p>
          </article>
        </div>
      </section>

      <section id="company-onboarding" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 scroll-mt-24">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          {sent ? (
            <div className="py-8 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
              <h2 className="mt-4 text-2xl font-bold text-navy-900">Company request recorded</h2>
              <p className="mt-2 text-sm text-slate-600">Your onboarding details have been submitted to WorkGlobe. This is a request, not an automatic feed approval; the company source will be reviewed before activation.</p>
              <button type="button" onClick={() => setSent(false)} className="mt-6 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-navy-900">Submit another company</button>
            </div>
          ) : (
            <>
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-violet-50 p-3"><UploadCloud className="h-6 w-6 text-violet-700" /></div>
                <div>
                  <h2 className="text-2xl font-bold text-navy-900">Company onboarding request</h2>
                  <p className="mt-1 text-sm text-slate-600">For small businesses, shops, startups, recruitment teams and large employers. Direct job posting does not require an ATS integration.</p>
                </div>
              </div>
              <form onSubmit={submit} className="mt-7 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-slate-700">Company name<input required maxLength={160} value={company} onChange={e => setCompany(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-3 font-normal outline-none focus:border-violet-500" placeholder="Company legal or trading name" /></label>
                  <label className="block text-sm font-semibold text-slate-700">Contact person<input required maxLength={120} value={contactName} onChange={e => setContactName(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-3 font-normal outline-none focus:border-violet-500" placeholder="Your full name" /></label>
                  <label className="block text-sm font-semibold text-slate-700">Business email<input required type="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-3 font-normal outline-none focus:border-violet-500" placeholder="you@company.com" /></label>
                  <label className="block text-sm font-semibold text-slate-700">Company country<input required maxLength={100} value={country} onChange={e => setCountry(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-3 font-normal outline-none focus:border-violet-500" placeholder="Country" /></label>
                </div>
                <label className="block text-sm font-semibold text-slate-700">What would you like to do?
                  <select value={needs} onChange={e => setNeeds(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 font-normal outline-none focus:border-violet-500">
                    <option>Post jobs directly on WorkGlobe</option>
                    <option>Connect our company careers page / ATS feed</option>
                    <option>Discuss job distribution and partner integration</option>
                    <option>All of the above</option>
                  </select>
                </label>
                <label className="block text-sm font-semibold text-slate-700">Official careers page URL <span className="font-normal text-slate-400">(optional)</span><input type="url" value={careersUrl} onChange={e => setCareersUrl(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-3 font-normal outline-none focus:border-violet-500" placeholder="https://company.com/careers" /></label>
                <label className="block text-sm font-semibold text-slate-700">Additional details <span className="font-normal text-slate-400">(optional)</span><textarea rows={4} maxLength={3000} value={details} onChange={e => setDetails(e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-3 font-normal outline-none focus:border-violet-500" placeholder="Tell us about your hiring locations, job volume or ATS provider." /></label>
                <label className="flex items-start gap-2 text-sm leading-relaxed text-slate-600"><input required type="checkbox" checked={authorised} onChange={e => setAuthorised(e.target.checked)} className="mt-1 h-4 w-4 rounded border-slate-300 text-violet-600" /><span>I confirm that I represent this company or have permission to submit its company details and careers-page/feed information to WorkGlobe.</span></label>
                {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
                <button disabled={submitting} type="submit" className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 px-6 py-3 text-sm font-bold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60">{submitting ? 'Submitting…' : 'Submit company request'} <ArrowRight className="h-4 w-4" /></button>
                <p className="text-xs leading-relaxed text-slate-500">Open to businesses of every size and industry. You can post jobs directly without an ATS. Automated feed connections require company authorisation and technical review; submitting this form does not guarantee third-party platform approval.</p>
              </form>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
