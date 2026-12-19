import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronUp, ShieldCheck, Mail, FileText, Briefcase } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';

interface FaqItem {
  topic: 'Accounts & Verification' | 'Candidates & CVs' | 'Employers & Hiring' | 'Trust & Security';
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    topic: 'Accounts & Verification',
    question: 'How do I complete registration with the 6-digit verification code or email link?',
    answer:
      'After registering as a Candidate or Employer, check your inbox (and spam folder) for your WORKGLOBE confirmation email. You can either click the verification link directly or enter the 6-digit verification code on the registration confirmation screen to activate your session immediately.',
  },
  {
    topic: 'Accounts & Verification',
    question: 'Why did I not receive my verification or password reset email yet?',
    answer:
      'Verification emails can take up to 2 minutes depending on your mail provider. Check spam/promotions folders first, verify the email address you entered, and use the Resend Verification Email or Send Password Reset buttons on the Login or Registration page.',
  },
  {
    topic: 'Candidates & CVs',
    question: 'What resume file formats and sizes are accepted on WORKGLOBE?',
    answer:
      'Resumes must be PDF, DOC, or DOCX files up to 5 MB in size. Files are stored in a private candidate storage bucket protected by row-level access policies so only you and the employers whose roles you apply to can view your submitted CV.',
  },
  {
    topic: 'Candidates & CVs',
    question: 'Can I withdraw an application or delete my stored resume?',
    answer:
      'Yes. Open your Candidate Dashboard to preview, replace, or delete your master CV at any time, or withdraw an active job application with one click from the Applications tab.',
  },
  {
    topic: 'Employers & Hiring',
    question: 'Why are newly posted jobs marked Pending Approval before appearing publicly?',
    answer:
      'To protect candidates from fraudulent listings and spam, WORKGLOBE moderates new job postings by default. Once an administrator approves your vacancy, it appears in public search, category feeds, and dynamic XML sitemaps.',
  },
  {
    topic: 'Employers & Hiring',
    question: 'Can employers manage applicants, save internal review notes, and close filled roles?',
    answer:
      'Yes. Inside the Employer Portal, you can filter applicants by vacancy, move candidates through review stages (Submitted, Reviewing, Shortlisted, Interview, Offered, Rejected), record private internal reviewer notes visible only to your employer account, and close filled roles anytime.',
  },
  {
    topic: 'Candidates & CVs',
    question: 'Does a remote job mean I can work from any country?',
    answer:
      'Not always. Some remote roles are limited to specific countries, payroll regions, or time zones. Read the full listing and ask the employer to confirm that they can legally hire in your country before sharing sensitive documents or making plans.',
  },
  {
    topic: 'Candidates & CVs',
    question: 'How should I confirm visa sponsorship or relocation support?',
    answer:
      'Treat the sponsorship and relocation labels as information supplied in the job listing, not an immigration decision or guarantee. Ask the employer which visa route and nationalities are eligible, what costs are covered, and whether support applies to your role and family situation. Check official government guidance for the destination country.',
  },
  {
    topic: 'Trust & Security',
    question: 'Should I pay an employer or recruiter to secure a job?',
    answer:
      'Be cautious of requests for upfront recruitment, interview, offer-letter, or visa-processing fees sent to personal accounts. Verify the company through its official website and contact details, never share passwords or one-time codes, and report suspicious listings to WORKGLOBE.',
  },
  {
    topic: 'Trust & Security',
    question: 'Are internal employer reviewer notes shared with candidates?',
    answer:
      'No. Employer notes are strictly isolated on the server and database layers and are never exposed in candidate application endpoints or dashboards.',
  },
  {
    topic: 'Trust & Security',
    question: 'How do I report a suspicious job listing or company profile?',
    answer:
      'Every job page includes a "Report this listing" workflow for signed-in users. Reports are routed directly to the WORKGLOBE Admin Moderation Console for investigation.',
  },
];

const TOPICS = ['All', 'Accounts & Verification', 'Candidates & CVs', 'Employers & Hiring', 'Trust & Security'] as const;

export function HelpPage() {
  const [selectedTopic, setSelectedTopic] = useState<(typeof TOPICS)[number]>('All');
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const visibleItems =
    selectedTopic === 'All'
      ? FAQ_ITEMS
      : FAQ_ITEMS.filter((item) => item.topic === selectedTopic);

  return (
    <div className="bg-slate-50 min-h-screen">
      <SeoHead
        title="Help Center & FAQ"
        description="Answers on WORKGLOBE account verification, 6-digit email codes, resume privacy, employer job approval, and security."
        path="/help"
      />

      <section className="bg-navy-900 text-white border-b border-navy-800 py-14">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-violet-300">Support &amp; Documentation</p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight">
            WORKGLOBE Help Center
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-2xl">
            Guidance for candidates, international employers, cross-border eligibility, email verification, CV privacy, and marketplace safety.
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link
            to="/forgot-password"
            className="rounded-xl border border-slate-200 bg-white p-5 hover:border-violet-400 transition-colors"
          >
            <Mail className="h-5 w-5 text-violet-700" />
            <h2 className="mt-3 text-sm font-bold text-navy-900">Account &amp; Password Recovery</h2>
            <p className="mt-1 text-xs text-slate-600">
              Reset forgotten credentials using email links or 6-digit recovery codes.
            </p>
          </Link>
          <Link
            to="/candidate"
            className="rounded-xl border border-slate-200 bg-white p-5 hover:border-violet-400 transition-colors"
          >
            <FileText className="h-5 w-5 text-violet-700" />
            <h2 className="mt-3 text-sm font-bold text-navy-900">Candidate Resume &amp; Alerts</h2>
            <p className="mt-1 text-xs text-slate-600">
              Manage PDF/DOCX CVs, saved vacancies, and application tracking stages.
            </p>
          </Link>
          <Link
            to="/employer"
            className="rounded-xl border border-slate-200 bg-white p-5 hover:border-violet-400 transition-colors"
          >
            <Briefcase className="h-5 w-5 text-violet-700" />
            <h2 className="mt-3 text-sm font-bold text-navy-900">Employer Hiring Portal</h2>
            <p className="mt-1 text-xs text-slate-600">
              Publish international openings, review applicants, and manage company profiles.
            </p>
          </Link>
        </div>

        <section className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => {
                  setSelectedTopic(topic);
                  setOpenIndex(0);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  selectedTopic === topic
                    ? 'bg-navy-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                {topic}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {visibleItems.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div key={item.question} className="p-5 sm:p-6">
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full flex items-start justify-between gap-4 text-left"
                    aria-expanded={isOpen}
                  >
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-700">
                        {item.topic}
                      </span>
                      <h3 className="mt-1 text-base font-bold text-navy-900">{item.question}</h3>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-5 w-5 text-slate-400 shrink-0 mt-1" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-slate-400 shrink-0 mt-1" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="mt-3 text-sm text-slate-600 leading-relaxed">{item.answer}</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-violet-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-navy-900">Need direct assistance from our team?</h2>
              <p className="mt-1 text-sm text-slate-600">
                Submit a support request through our contact form. Messages are routed to the administrator inbox; response times may vary.
              </p>
            </div>
          </div>
          <Link
            to="/contact"
            className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold whitespace-nowrap shrink-0 text-center"
          >
            Contact Support
          </Link>
        </section>
      </div>
    </div>
  );
}
