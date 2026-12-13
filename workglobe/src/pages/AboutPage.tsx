import { Link } from 'react-router-dom';
import { Globe2, ShieldCheck, Lock } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';

export function AboutPage() {
  return (
    <div className="bg-white min-h-screen">
      <SeoHead
        title="About WORKGLOBE"
        description="Learn how WORKGLOBE connects international talent and verified global employers across 23 industry categories."
      />

      <section className="bg-navy-900 text-white py-16 border-b border-navy-800">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <p className="text-xs font-semibold text-violet-300">Jobs Without Borders.</p>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
            Built for Cross-Border Careers
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-3xl leading-relaxed">
            WORKGLOBE is an international job marketplace designed to remove geographic opacity from
            hiring. Candidates evaluate roles with clear compensation bands, workplace modes, and
            visa sponsorship terms; employers manage structured hiring pipelines with verified
            candidate profiles.
          </p>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="rounded-xl border border-slate-200 p-6 space-y-3">
          <Globe2 className="h-6 w-6 text-violet-700" />
          <h2 className="text-lg font-bold text-navy-900">01. Borderless Reach</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Indexed across 23 employment verticals—from software engineering and healthcare to
            logistics, manufacturing, hospitality, and internships.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 p-6 space-y-3">
          <ShieldCheck className="h-6 w-6 text-violet-700" />
          <h2 className="text-lg font-bold text-navy-900">02. Moderation &amp; Integrity</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Every employer listing routes through administrative review queues and community
            reporting channels to protect candidate trust.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 p-6 space-y-3">
          <Lock className="h-6 w-6 text-violet-700" />
          <h2 className="text-lg font-bold text-navy-900">03. Row-Level Data Security</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Candidate resumes live in private encrypted storage buckets accessed strictly through
            server-verified signed URLs for active applications.
          </p>
        </div>
      </section>

      <section className="bg-slate-50 border-t border-slate-200 py-14">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <h2 className="text-2xl font-bold text-navy-900">Start Using WORKGLOBE</h2>
            <p className="mt-1 text-sm text-slate-600">
              Browse live listings or register an employer organization today.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/jobs" className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold">
              Find Jobs
            </Link>
            <Link to="/contact" className="px-5 py-2.5 rounded-lg border border-slate-200 bg-white text-navy-900 text-sm font-semibold">
              Contact Team
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
