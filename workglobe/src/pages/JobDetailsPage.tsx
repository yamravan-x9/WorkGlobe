import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, CheckCircle2, Flag, ShieldCheck, Upload } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { formatSalaryRange } from '../components/JobCard.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { supabase } from '../lib/supabase.ts';
import { validateResumeFile } from '../lib/uploadValidation.ts';
import type { CandidateProfile, JobListing } from '../types/workglobe.ts';

export function JobDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();

  const [job, setJob] = useState<JobListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [candidateProfile, setCandidateProfile] = useState<CandidateProfile | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(false);
  const [applyMessage, setApplyMessage] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportStatus, setReportStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetch(`/api/jobs/${id}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Job not found');
        setJob(data.job);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load job listing'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!user || profile?.role !== 'candidate' || !job?.id) return;
    apiFetch<{ candidateProfile: CandidateProfile | null }>('/api/candidate/profile', { requireAuth: true })
      .then((res) => setCandidateProfile(res.candidateProfile))
      .catch(() => {});
    apiFetch<{ savedJobs: { job_id: string }[] }>('/api/candidate/saved-jobs', { requireAuth: true })
      .then((res) => setIsSaved(res.savedJobs.some((s) => s.job_id === job.id)))
      .catch(() => {});
    apiFetch<{ applications: { job_id: string }[] }>('/api/candidate/applications', { requireAuth: true })
      .then((res) => setApplied(res.applications.some((a) => a.job_id === job.id)))
      .catch(() => {});
  }, [user, profile, job?.id]);

  const handleToggleSave = async () => {
    if (!user || !job) return;
    try {
      if (isSaved) {
        await apiFetch(`/api/candidate/saved-jobs/${job.id}`, { method: 'DELETE', requireAuth: true });
        setIsSaved(false);
      } else {
        await apiFetch('/api/candidate/saved-jobs', {
          method: 'POST',
          requireAuth: true,
          body: JSON.stringify({ job_id: job.id }),
        });
        setIsSaved(true);
      }
    } catch (err) {
      setApplyMessage(err instanceof Error ? err.message : 'Unable to update saved status.');
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job || !user) return;
    setApplying(true);
    setApplyMessage(null);

    try {
      let resumePath = candidateProfile?.resume_path || null;
      let resumeFilename = candidateProfile?.resume_filename || null;

      if (resumeFile && supabase) {
        const validation = validateResumeFile(resumeFile);
        if (!validation.valid) {
          throw new Error(validation.error || 'Invalid resume file.');
        }
        const safeName = resumeFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `${user.id}/${Date.now()}-${safeName}`;
        const { error: uploadErr } = await supabase.storage
          .from('resumes')
          .upload(path, resumeFile, { upsert: true });
        if (uploadErr) throw new Error(uploadErr.message);
        resumePath = path;
        resumeFilename = resumeFile.name;
      }

      await apiFetch('/api/candidate/applications', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          job_id: job.id,
          cover_letter: coverLetter,
          resume_path: resumePath,
          resume_filename: resumeFilename,
        }),
      });
      setApplied(true);
      setApplyMessage('Your application has been submitted and recorded.');
    } catch (err) {
      setApplyMessage(err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setApplying(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          target_type: 'job',
          target_id: job.id,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      setReportStatus('Report submitted for administrator review.');
      setReportReason('');
      setReportDetails('');
    } catch (err) {
      setReportStatus(err instanceof Error ? err.message : 'Please sign in to submit a report.');
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16">
        <div className="h-64 rounded-xl bg-slate-100 animate-pulse" />
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <SeoHead
          title="Job Listing Not Available"
          description="This job listing is unavailable or requires a live Supabase database connection."
        />
        <div className="rounded-xl border border-slate-200 bg-white p-10">
          <h1 className="text-2xl font-bold text-navy-900">Job Listing Unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{error || 'This position could not be found.'}</p>
          <Link
            to="/jobs"
            className="mt-6 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Find Jobs</span>
          </Link>
        </div>
      </div>
    );
  }

  const companyName = job.company?.name || 'Employer';

  return (
    <div className="bg-slate-50 min-h-screen py-10">
      <SeoHead
        title={`${job.title} at ${companyName}`}
        description={`${job.title} (${job.workplace_type}) in ${job.city ? `${job.city}, ` : ''}${job.country}. Apply directly on WORKGLOBE.`}
        path={`/jobs/${job.slug || job.id}`}
        jobPosting={job}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <Link
          to="/jobs"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All Jobs</span>
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Job Content */}
          <article className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-8 space-y-8">
            <header className="border-b border-slate-100 pb-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Link to={`/companies/${job.company?.slug || job.company_id}`} className="font-semibold text-navy-900 hover:text-violet-700">
                      {companyName}
                    </Link>
                    {job.company?.verified && <ShieldCheck className="h-4 w-4 text-violet-600" />}
                    <span aria-hidden="true">·</span>
                    <span>{job.city ? `${job.city}, ${job.country}` : job.country}</span>
                  </div>
                  <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-navy-900 tracking-tight">
                    {job.title}
                  </h1>
                  <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-500">
                    <span>{job.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{job.workplace_type}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{job.employment_type.replace('-', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{job.experience_level} level</span>
                    {job.visa_sponsorship && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-violet-700 font-semibold">Visa Sponsorship</span>
                      </>
                    )}
                    {job.relocation_assistance && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-violet-700 font-semibold">Relocation Assistance</span>
                      </>
                    )}
                  </div>
                </div>

                {user && profile?.role === 'candidate' && (
                  <button
                    type="button"
                    onClick={handleToggleSave}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold ${
                      isSaved
                        ? 'border-violet-600 bg-violet-50 text-violet-700'
                        : 'border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                    <span>{isSaved ? 'Saved' : 'Save Role'}</span>
                  </button>
                )}
              </div>

              <div className="mt-5 font-mono tabular-nums text-base font-semibold text-navy-900">
                {formatSalaryRange(job)}
              </div>
            </header>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-navy-900">Role Overview</h2>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                {job.description}
              </p>
            </section>

            <section className="rounded-2xl border border-cyan-100 bg-gradient-to-br from-cyan-50/70 to-white p-5 sm:p-6 space-y-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-800">WorkGlobe global fit check</p>
                <h2 className="mt-1 text-lg font-bold text-navy-950">Know the cross-border details before applying</h2>
                <p className="mt-1 text-xs leading-5 text-slate-600">Use these listing signals as a starting point. Confirm your personal eligibility and final terms directly with the employer.</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white bg-white/90 p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">Work arrangement</p>
                  <p className="mt-1 text-sm font-bold capitalize text-navy-900">{job.workplace_type.replace('-', ' ')}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">{job.workplace_type === 'remote' ? 'Remote does not always mean worldwide. Ask which countries and time zones are eligible.' : 'Confirm local work authorisation and any on-site attendance requirements.'}</p>
                </div>
                <div className="rounded-xl border border-white bg-white/90 p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">Visa sponsorship</p>
                  <p className="mt-1 text-sm font-bold text-navy-900">{job.visa_sponsorship ? 'Listed by employer' : 'Not listed for this role'}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">Confirm eligible nationalities, visa route, timing, and who pays application costs.</p>
                </div>
                <div className="rounded-xl border border-white bg-white/90 p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">Relocation assistance</p>
                  <p className="mt-1 text-sm font-bold text-navy-900">{job.relocation_assistance ? 'Support listed' : 'Not listed for this role'}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">Ask what is covered, including travel, temporary housing, and family support.</p>
                </div>
                <div className="rounded-xl border border-white bg-white/90 p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">Compensation</p>
                  <p className="mt-1 text-sm font-bold text-navy-900">{job.salary_min || job.salary_max ? 'Pay range disclosed' : 'Pay not disclosed'}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">Confirm gross or net pay, currency, pay period, and local tax treatment.</p>
                </div>
              </div>
              <p className="text-[11px] leading-5 text-slate-500">WorkGlobe does not determine immigration eligibility or guarantee an employer's claims. Verify the details before sharing sensitive documents or paying any fee.</p>
            </section>

            {job.responsibilities?.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-bold text-navy-900">Key Responsibilities</h2>
                <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700">
                  {job.responsibilities.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>
            )}

            {job.requirements?.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-bold text-navy-900">Qualifications &amp; Requirements</h2>
                <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700">
                  {job.requirements.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>
            )}

            {job.benefits?.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-bold text-navy-900">Benefits &amp; Support</h2>
                <ul className="list-disc pl-5 space-y-2 text-sm text-slate-700">
                  {job.benefits.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>
            )}

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setReportOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-600"
              >
                <Flag className="h-3.5 w-3.5" />
                <span>Report this listing</span>
              </button>
              <time className="text-xs text-slate-400 tabular-nums" dateTime={job.created_at}>
                Published {new Date(job.created_at).toLocaleDateString()}
              </time>
            </div>

            {reportOpen && (
              <form onSubmit={handleReportSubmit} className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                <h3 className="text-sm font-bold text-navy-900">Report Listing</h3>
                <input
                  type="text"
                  required
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="Reason (e.g. misleading compensation, spam)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                />
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Additional details for moderators"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold"
                >
                  Submit Report
                </button>
                {reportStatus && <p className="text-xs text-violet-700">{reportStatus}</p>}
              </form>
            )}
          </article>

          {/* Application Sidebar */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
              <h2 className="text-lg font-bold text-navy-900">Apply for this Position</h2>

              {!user ? (
                <div className="space-y-4">
                  <p className="text-sm text-slate-600">
                    Sign in with a candidate account to submit your CV and track application updates.
                  </p>
                  <Link
                    to="/login"
                    className="block w-full text-center px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold"
                  >
                    Sign In to Apply
                  </Link>
                  <Link
                    to="/register/candidate"
                    className="block w-full text-center px-4 py-2.5 rounded-lg border border-slate-200 text-navy-900 text-sm font-semibold hover:border-slate-300"
                  >
                    Create Candidate Account
                  </Link>
                </div>
              ) : profile?.role !== 'candidate' ? (
                <p className="text-sm text-slate-600">
                  You are signed in as <span className="font-semibold">{profile?.role}</span>. Only candidate accounts submit job applications.
                </p>
              ) : applied ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
                  <div className="text-sm text-emerald-900">
                    <p className="font-semibold">Application Submitted</p>
                    <p className="mt-1 text-xs">
                      Track status updates inside your{' '}
                      <Link to="/candidate" className="underline font-semibold">
                        Candidate Dashboard
                      </Link>.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleApply} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Resume / CV (PDF or DOCX)
                    </label>
                    {candidateProfile?.resume_filename && !resumeFile && (
                      <p className="text-xs text-slate-600 mb-2">
                        Saved CV: <span className="font-medium text-navy-900">{candidateProfile.resume_filename}</span>
                      </p>
                    )}
                    <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-dashed border-slate-300 hover:border-violet-500 bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer">
                      <Upload className="h-4 w-4 text-violet-700" />
                      <span>{resumeFile ? resumeFile.name : 'Upload new CV (optional if saved)'}</span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx"
                        onChange={(e) => {
                          const picked = e.target.files?.[0] || null;
                          if (picked) {
                            const check = validateResumeFile(picked);
                            if (!check.valid) {
                              setApplyMessage(check.error || 'Invalid CV file.');
                              setResumeFile(null);
                              return;
                            }
                            setApplyMessage(null);
                          }
                          setResumeFile(picked);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Cover Letter / Note to Hiring Team
                    </label>
                    <textarea
                      rows={5}
                      required
                      value={coverLetter}
                      onChange={(e) => setCoverLetter(e.target.value)}
                      placeholder="Summarize your relevant international experience and availability..."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                    />
                  </div>

                  {applyMessage && (
                    <p className="text-xs text-rose-600">{applyMessage}</p>
                  )}

                  <button
                    type="submit"
                    disabled={applying}
                    className="w-full px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
                  >
                    {applying ? 'Submitting Application...' : 'Submit Application'}
                  </button>
                </form>
              )}
            </div>

            {job.company && (
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
                <h3 className="text-sm font-bold text-navy-900">About {job.company.name}</h3>
                <p className="text-xs text-slate-500">
                  {job.company.industry} · {job.company.company_size} employees · {job.company.headquarters_country}
                </p>
                {job.company.description && (
                  <p className="text-sm text-slate-600 line-clamp-4">{job.company.description}</p>
                )}
                <Link
                  to={`/companies/${job.company.slug || job.company.id}`}
                  className="inline-block text-xs font-semibold text-violet-700 hover:text-violet-800"
                >
                  View Company Profile →
                </Link>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
