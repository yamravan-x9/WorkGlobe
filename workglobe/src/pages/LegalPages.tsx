import { SeoHead } from '../components/SeoHead.tsx';

export function PrivacyPage() {
  return (
    <div className="bg-white min-h-screen py-14">
      <SeoHead
        title="Privacy Policy"
        description="WORKGLOBE Privacy Policy detailing candidate resume storage, PostgreSQL Row Level Security, and international data protection."
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold text-violet-700">Legal &amp; Governance</p>
          <h1 className="mt-1.5 text-3xl font-extrabold text-navy-900">Privacy Policy</h1>
          <p className="mt-2 text-sm text-slate-500">Effective Date: December 2026</p>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-navy-900">01. Information Collected</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            WORKGLOBE collects account credentials, candidate profile details (skills, education,
            work history, resumes), employer company profiles, and job application records strictly
            for facilitating cross-border recruitment.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-navy-900">02. Resume Storage &amp; Access Controls</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Uploaded resumes and CVs are stored in private Supabase Storage buckets protected by
            Row Level Security. Resumes are never publicly indexed and are shared only via
            short-lived signed URLs with the specific employer of a role you applied to.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-navy-900">03. User Rights &amp; Data Deletion</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Candidates and employers may update profile records, withdraw active applications, delete
            saved job alerts, or request account removal at any time through account settings or by
            contacting support@workglobe.io.
          </p>
        </section>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="bg-white min-h-screen py-14">
      <SeoHead
        title="Terms of Service"
        description="WORKGLOBE Terms of Service governing candidate applications, employer job listings, moderation, and acceptable platform use."
      />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <header className="border-b border-slate-200 pb-6">
          <p className="text-xs font-semibold text-violet-700">Legal &amp; Governance</p>
          <h1 className="mt-1.5 text-3xl font-extrabold text-navy-900">Terms of Service</h1>
          <p className="mt-2 text-sm text-slate-500">Effective Date: December 2026</p>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-navy-900">01. Authentic Job Postings</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Employers agree to publish genuine, non-discriminatory, and accurately compensated
            positions. WORKGLOBE administrators review listings and retain the authority to reject
            or remove fraudulent, misleading, or non-compliant vacancies.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-navy-900">02. Role Integrity &amp; Account Security</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Users must register accurately as either a Candidate or Employer. Attempting to bypass
            server-side role restrictions or scrape candidate personal data is strictly prohibited.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-bold text-navy-900">03. Reporting Violations</h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            Any user may submit a complaint or report regarding a listing or organization through
            the built-in reporting tool for prompt administrative review.
          </p>
        </section>
      </div>
    </div>
  );
}
