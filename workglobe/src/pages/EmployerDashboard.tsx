import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Briefcase, Download, LogOut, PlusCircle, Search, Trash2, Upload, Users, XCircle } from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { supabase } from '../lib/supabase.ts';
import { useMarketplaceTaxonomy } from '../lib/useMarketplaceTaxonomy.ts';
import { validateImageFile } from '../lib/uploadValidation.ts';
import type { Application, Company, EmploymentType, ExperienceLevel, JobListing, WorkplaceType } from '../types/workglobe.ts';

type EmployerTab = 'overview' | 'company' | 'post-job' | 'vacancies' | 'applicants';

export function EmployerDashboard() {
  const { user, profile, signOut } = useAuth();
  const { categories, countries } = useMarketplaceTaxonomy();
  const [tab, setTab] = useState<EmployerTab>('overview');
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingCompany, setSavingCompany] = useState(false);
  const [submittingJob, setSubmittingJob] = useState(false);

  const [company, setCompany] = useState<Partial<Company>>({
    name: '',
    industry: 'Technology',
    company_size: '1-10',
    headquarters_country: 'United States',
    headquarters_city: '',
    founded_year: null,
    website: '',
    description: '',
    logo_url: null,
  });
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [applicants, setApplicants] = useState<Application[]>([]);

  // Filters & Reviewer Notes
  const [vacancySearch, setVacancySearch] = useState('');
  const [vacancyStatusFilter, setVacancyStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'closed'>('all');
  const [applicantSearch, setApplicantSearch] = useState('');
  const [applicantJobFilter, setApplicantJobFilter] = useState('');
  const [notesDrafts, setNotesDrafts] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  // Job Editor State
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [jobCategory, setJobCategory] = useState('Technology');
  const [jobCountry, setJobCountry] = useState('United States');
  const [jobCity, setJobCity] = useState('');
  const [workplaceType, setWorkplaceType] = useState<WorkplaceType>('remote');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('full-time');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('mid');
  const [salaryMin, setSalaryMin] = useState('');
  const [salaryMax, setSalaryMax] = useState('');
  const [salaryCurrency, setSalaryCurrency] = useState('USD');
  const [visaSponsorship, setVisaSponsorship] = useState(false);
  const [relocationAssistance, setRelocationAssistance] = useState(false);
  const [jobDescription, setJobDescription] = useState('');
  const [responsibilitiesText, setResponsibilitiesText] = useState('');
  const [requirementsText, setRequirementsText] = useState('');
  const [benefitsText, setBenefitsText] = useState('');

  const loadEmployerData = useCallback(async () => {
    setLoading(true);
    try {
      const [compRes, jobsRes, appRes] = await Promise.all([
        apiFetch<{ company: Company | null }>('/api/employer/company', { requireAuth: true }),
        apiFetch<{ jobs: JobListing[] }>('/api/employer/jobs', { requireAuth: true }),
        apiFetch<{ applicants: Application[] }>('/api/employer/applicants', { requireAuth: true }),
      ]);
      if (compRes.company) setCompany(compRes.company);
      setJobs(jobsRes.jobs || []);
      const appList = appRes.applicants || [];
      setApplicants(appList);
      const initialDrafts: Record<string, string> = {};
      for (const app of appList) {
        initialDrafts[app.id] = app.employer_notes || '';
      }
      setNotesDrafts(initialDrafts);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to load employer workspace.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEmployerData();
  }, [loadEmployerData]);

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);
    setSavingCompany(true);
    try {
      const res = await apiFetch<{ company: Company }>('/api/employer/company', {
        method: 'PUT',
        requireAuth: true,
        body: JSON.stringify(company),
      });
      setCompany(res.company);
      setStatusMessage('Company profile saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save company profile.');
    } finally {
      setSavingCompany(false);
    }
  };

  const handleLogoUpload = async (file: File) => {
    if (!supabase || !user) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const check = validateImageFile(file, 'Company logo');
    if (!check.valid) {
      setErrorMessage(check.error || 'Invalid company logo file.');
      return;
    }

    setUploadingLogo(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${user.id}/${Date.now()}-${safeName}`;
      const { error } = await supabase.storage.from('company-logos').upload(path, file);
      if (error) throw new Error(error.message);
      const { data: pub } = supabase.storage.from('company-logos').getPublicUrl(path);
      setCompany((prev) => ({ ...prev, logo_url: pub.publicUrl }));
      setStatusMessage('Logo uploaded. Click Save Company Profile to publish.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to upload company logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const resetJobForm = () => {
    setEditingJobId(null);
    setJobTitle('');
    setJobCategory('Technology');
    setJobCountry('United States');
    setJobCity('');
    setWorkplaceType('remote');
    setEmploymentType('full-time');
    setExperienceLevel('mid');
    setSalaryMin('');
    setSalaryMax('');
    setSalaryCurrency('USD');
    setVisaSponsorship(false);
    setRelocationAssistance(false);
    setJobDescription('');
    setResponsibilitiesText('');
    setRequirementsText('');
    setBenefitsText('');
  };

  const startEditJob = (j: JobListing) => {
    setEditingJobId(j.id);
    setJobTitle(j.title);
    setJobCategory(j.category);
    setJobCountry(j.country);
    setJobCity(j.city);
    setWorkplaceType(j.workplace_type);
    setEmploymentType(j.employment_type);
    setExperienceLevel(j.experience_level);
    setSalaryMin(j.salary_min ? String(j.salary_min) : '');
    setSalaryMax(j.salary_max ? String(j.salary_max) : '');
    setSalaryCurrency(j.salary_currency);
    setVisaSponsorship(j.visa_sponsorship);
    setRelocationAssistance(j.relocation_assistance);
    setJobDescription(j.description);
    setResponsibilitiesText((j.responsibilities || []).join('\n'));
    setRequirementsText((j.requirements || []).join('\n'));
    setBenefitsText((j.benefits || []).join('\n'));
    setTab('post-job');
  };

  const handleSubmitJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    setErrorMessage(null);

    if (!company.name?.trim() || !company.description?.trim() || !company.headquarters_country?.trim()) {
      setErrorMessage('Before posting a vacancy, complete and save your company name, headquarters country, and organization description.');
      setTab('company');
      return;
    }
    if (salaryMin && salaryMax && Number(salaryMax) < Number(salaryMin)) {
      setErrorMessage('Maximum salary must be greater than or equal to minimum salary.');
      return;
    }

    setSubmittingJob(true);

    const payload = {
      title: jobTitle,
      category: jobCategory,
      country: jobCountry,
      city: jobCity,
      workplace_type: workplaceType,
      employment_type: employmentType,
      experience_level: experienceLevel,
      salary_min: salaryMin ? Number(salaryMin) : null,
      salary_max: salaryMax ? Number(salaryMax) : null,
      salary_currency: salaryCurrency,
      salary_period: 'year',
      visa_sponsorship: visaSponsorship,
      relocation_assistance: relocationAssistance,
      description: jobDescription,
      responsibilities: responsibilitiesText.split('\n').map((s) => s.trim()).filter(Boolean),
      requirements: requirementsText.split('\n').map((s) => s.trim()).filter(Boolean),
      benefits: benefitsText.split('\n').map((s) => s.trim()).filter(Boolean),
    };

    try {
      if (editingJobId) {
        const res = await apiFetch<{ job: JobListing }>(`/api/employer/jobs/${editingJobId}`, {
          method: 'PUT',
          requireAuth: true,
          body: JSON.stringify(payload),
        });
        setJobs((prev) => prev.map((j) => (j.id === editingJobId ? res.job : j)));
        setStatusMessage('Vacancy updated.');
      } else {
        const res = await apiFetch<{ job: JobListing }>('/api/employer/jobs', {
          method: 'POST',
          requireAuth: true,
          body: JSON.stringify(payload),
        });
        setJobs((prev) => [res.job, ...prev]);
        setStatusMessage(
          res.job.status === 'approved'
            ? 'Job published live to WORKGLOBE.'
            : 'Job submitted for administrator review.'
        );
      }
      resetJobForm();
      setTab('vacancies');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save job.');
    } finally {
      setSubmittingJob(false);
    }
  };

  const handleCloseJob = async (jobId: string) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await apiFetch<{ job: JobListing }>(`/api/employer/jobs/${jobId}`, {
        method: 'PUT',
        requireAuth: true,
        body: JSON.stringify({ status: 'closed' }),
      });
      setJobs((prev) => prev.map((j) => (j.id === jobId ? res.job : j)));
      setStatusMessage('Vacancy closed. It no longer appears in public job search.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to close vacancy.');
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    setErrorMessage(null);
    try {
      await apiFetch(`/api/employer/jobs/${jobId}`, { method: 'DELETE', requireAuth: true });
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      setStatusMessage('Vacancy deleted.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete vacancy.');
    }
  };

  const handleApplicantStatus = async (appId: string, status: string) => {
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ application: Application }>(`/api/employer/applications/${appId}/status`, {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ status }),
      });
      setApplicants((prev) => prev.map((a) => (a.id === appId ? { ...a, status: res.application.status } : a)));
      setStatusMessage(`Applicant status updated to ${res.application.status}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update applicant status.');
    }
  };

  const handleSaveApplicantNotes = async (app: Application) => {
    setErrorMessage(null);
    setSavingNoteId(app.id);
    try {
      const res = await apiFetch<{ application: Application }>(`/api/employer/applications/${app.id}/status`, {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({
          status: app.status,
          employer_notes: notesDrafts[app.id] ?? '',
        }),
      });
      setApplicants((prev) =>
        prev.map((a) => (a.id === app.id ? { ...a, employer_notes: res.application.employer_notes } : a))
      );
      setStatusMessage('Private reviewer notes saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save reviewer notes.');
    } finally {
      setSavingNoteId(null);
    }
  };

  const handleDownloadResume = async (appId: string) => {
    try {
      const res = await apiFetch<{ url: string }>(`/api/employer/resumes/${appId}`, { requireAuth: true });
      const link = document.createElement('a');
      link.href = res.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to fetch signed resume link.');
    }
  };

  const filteredJobs = useMemo(() => {
    const term = vacancySearch.trim().toLowerCase();
    return jobs.filter((job) => {
      if (vacancyStatusFilter !== 'all' && job.status !== vacancyStatusFilter) return false;
      if (
        term &&
        !job.title.toLowerCase().includes(term) &&
        !job.country.toLowerCase().includes(term) &&
        !job.category.toLowerCase().includes(term)
      ) {
        return false;
      }
      return true;
    });
  }, [jobs, vacancySearch, vacancyStatusFilter]);

  const filteredApplicants = useMemo(() => {
    const term = applicantSearch.trim().toLowerCase();
    return applicants.filter((app) => {
      if (applicantJobFilter && app.job_id !== applicantJobFilter) return false;
      if (term) {
        const name = (app.candidate?.full_name || '').toLowerCase();
        const email = (app.candidate?.email || '').toLowerCase();
        const jobTitleMatch = (app.job?.title || '').toLowerCase();
        if (!name.includes(term) && !email.includes(term) && !jobTitleMatch.includes(term)) {
          return false;
        }
      }
      return true;
    });
  }, [applicants, applicantSearch, applicantJobFilter]);

  const navItems: { id: EmployerTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: Briefcase },
    { id: 'company', label: 'Company Profile', icon: Building2 },
    { id: 'post-job', label: editingJobId ? 'Edit Vacancy' : 'Post New Job', icon: PlusCircle },
    { id: 'vacancies', label: 'Manage Vacancies', icon: Briefcase },
    { id: 'applicants', label: 'Applicants', icon: Users },
  ];

  return (
    <div className="bg-slate-50 min-h-screen">
      <SeoHead
        title="Employer Dashboard"
        description="Manage your company profile, international job listings, and candidate applications."
        path="/employer"
        noIndex
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row gap-8 items-start">
        <aside className="w-full lg:w-64 shrink-0 rounded-xl border border-slate-200 bg-white p-4 space-y-2">
          <div className="px-3 py-3 border-b border-slate-100">
            <p className="text-sm font-bold text-navy-900 truncate">{company.name || 'Employer Organization'}</p>
            <p className="text-xs text-slate-500 truncate">{profile?.email}</p>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active ? 'bg-violet-50 text-violet-700 font-semibold' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <Link
            to="/company-sources"
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100"
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>Connect Careers Feed</span>
          </Link>

          <div className="pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={signOut}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        <main className="flex-1 min-w-0 w-full space-y-6">
          {statusMessage && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              {statusMessage}
            </div>
          )}
          {errorMessage && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
              {errorMessage}
            </div>
          )}

          {loading ? (
            <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ) : (
            <>
              {tab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <p className="text-xs text-slate-500">Total Vacancies</p>
                      <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-navy-900">{jobs.length}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <p className="text-xs text-slate-500">Live Approved Roles</p>
                      <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-navy-900">
                        {jobs.filter((j) => j.status === 'approved').length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5">
                      <p className="text-xs text-slate-500">Total Applicants</p>
                      <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-navy-900">{applicants.length}</p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                    <h1 className="text-xl font-bold text-navy-900">Employer Hiring Console</h1>
                    <p className="text-sm text-slate-600">
                      Complete your company profile, publish international vacancies, and inspect candidate resumes directly from your dashboard.
                    </p>
                    {(!company.name?.trim() || !company.description?.trim() || !company.headquarters_country?.trim()) && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-2">
                        <p className="text-sm font-semibold text-amber-900">Complete your company profile to start hiring</p>
                        <p className="text-xs text-amber-800">Add your company name, headquarters country, and a short organization description, then save the profile. This helps candidates understand who is hiring.</p>
                        <button type="button" onClick={() => setTab('company')} className="text-sm font-semibold text-violet-700 hover:underline">Complete Company Profile →</button>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          resetJobForm();
                          setTab('post-job');
                        }}
                        className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-semibold"
                      >
                        Post New Job
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('company')}
                        className="px-4 py-2 rounded-lg border border-slate-200 text-navy-900 text-sm font-semibold"
                      >
                        Edit Company Profile
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {tab === 'company' && (
                <form onSubmit={handleSaveCompany} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
                  <h1 className="text-xl font-bold text-navy-900">Company Profile &amp; Logo</h1>

                  <div className="flex items-center gap-4">
                    {company.logo_url && (
                      <img src={company.logo_url} alt="Company logo" referrerPolicy="no-referrer" className="h-14 w-14 rounded-lg object-cover border border-slate-200" />
                    )}
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium cursor-pointer hover:border-violet-500">
                      <Upload className="h-4 w-4 text-violet-700" />
                      <span>{uploadingLogo ? 'Uploading Logo...' : 'Upload Logo (JPG/PNG/WEBP, max 2 MB)'}</span>
                      <input
                        type="file"
                        disabled={uploadingLogo}
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleLogoUpload(f);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name</label>
                      <input
                        required
                        value={company.name || ''}
                        onChange={(e) => setCompany({ ...company, name: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Website</label>
                      <input
                        type="url"
                        placeholder="https://company.com"
                        value={company.website || ''}
                        onChange={(e) => setCompany({ ...company, website: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Industry</label>
                      <select
                        value={company.industry || 'Technology'}
                        onChange={(e) => setCompany({ ...company, industry: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Team Size</label>
                      <select
                        value={company.company_size || '1-10'}
                        onChange={(e) => setCompany({ ...company, company_size: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                      >
                        <option value="1-10">1-10</option>
                        <option value="11-50">11-50</option>
                        <option value="51-200">51-200</option>
                        <option value="201-1000">201-1000</option>
                        <option value="1000+">1000+</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Headquarters Country</label>
                      <select
                        value={company.headquarters_country || ''}
                        onChange={(e) => setCompany({ ...company, headquarters_country: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                      >
                        {countries.map((c) => (
                          <option key={c.iso_code || c.id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">City / District / Town</label>
                      <input
                        value={company.headquarters_city || ''}
                        placeholder="Enter your local city, district or town"
                        onChange={(e) => setCompany({ ...company, headquarters_city: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Founded Year (Optional)</label>
                      <input
                        type="number"
                        min={1800}
                        max={2030}
                        placeholder="e.g. 2019"
                        value={company.founded_year ?? ''}
                        onChange={(e) =>
                          setCompany({
                            ...company,
                            founded_year: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">About the Organization</label>
                    <textarea
                      rows={4}
                      value={company.description || ''}
                      onChange={(e) => setCompany({ ...company, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingCompany}
                    className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold"
                  >
                    {savingCompany ? 'Saving Company Profile...' : 'Save Company Profile'}
                  </button>
                </form>
              )}

              {tab === 'post-job' && (
                <form onSubmit={handleSubmitJob} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <h1 className="text-xl font-bold text-navy-900">
                      {editingJobId ? 'Edit Job Vacancy' : 'Post a New International Job'}
                    </h1>
                    {editingJobId && (
                      <button type="button" onClick={resetJobForm} className="text-xs font-semibold text-slate-500 hover:underline">
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
                    <p className="text-xs text-slate-600">Your vacancy is submitted for administrator review before it appears in public job search. Use accurate role details and genuine company information.</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Job Title</label>
                      <input
                        required
                        value={jobTitle}
                        onChange={(e) => setJobTitle(e.target.value)}
                        placeholder="e.g. Principal Platform Engineer"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                      <select
                        value={jobCategory}
                        onChange={(e) => setJobCategory(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                      {(() => {
                        const suggestions = (categories.find((c) => c.name === jobCategory)?.subcategories || []).slice(0, 10);
                        return suggestions.length ? (
                          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                            Suggested job keywords (add relevant terms to Requirements): {suggestions.join(' · ')}
                          </p>
                        ) : null;
                      })()}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                      <select
                        value={jobCountry}
                        onChange={(e) => setJobCountry(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                      >
                        {countries.map((c) => (
                          <option key={c.iso_code || c.id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">City / District / Town</label>
                      <input
                        value={jobCity}
                        onChange={(e) => setJobCity(e.target.value)}
                        placeholder="e.g. district, town, village or city"
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Workplace Mode</label>
                      <select
                        value={workplaceType}
                        onChange={(e) => setWorkplaceType(e.target.value as WorkplaceType)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                      >
                        <option value="remote">Remote</option>
                        <option value="hybrid">Hybrid</option>
                        <option value="on-site">On-site</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Employment Type</label>
                      <select
                        value={employmentType}
                        onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                      >
                        <option value="full-time">Full-time</option>
                        <option value="part-time">Part-time</option>
                        <option value="contract">Contract</option>
                        <option value="freelance">Freelance</option>
                        <option value="internship">Internship</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Experience Level</label>
                      <select
                        value={experienceLevel}
                        onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                      >
                        <option value="entry">Entry</option>
                        <option value="mid">Mid</option>
                        <option value="senior">Senior</option>
                        <option value="lead">Lead</option>
                        <option value="executive">Executive</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Min Salary</label>
                        <input
                          type="number"
                          min={0}
                          value={salaryMin}
                          onChange={(e) => setSalaryMin(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Max Salary</label>
                        <input
                          type="number"
                          min={0}
                          value={salaryMax}
                          onChange={(e) => setSalaryMax(e.target.value)}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Currency</label>
                        <input
                          maxLength={6}
                          value={salaryCurrency}
                          onChange={(e) => setSalaryCurrency(e.target.value.toUpperCase())}
                          className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-sm font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6">
                    <label className="flex items-center gap-2 text-sm text-slate-700">
                      <input type="checkbox" checked={visaSponsorship} onChange={(e) => setVisaSponsorship(e.target.checked)} />
                      <span>Provides Visa Sponsorship</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm text-slate-700">
                      <input type="checkbox" checked={relocationAssistance} onChange={(e) => setRelocationAssistance(e.target.checked)} />
                      <span>Provides Relocation Assistance</span>
                    </label>
                  </div>

                  <div className="rounded-xl border border-cyan-100 bg-cyan-50/60 px-4 py-3">
                    <p className="text-xs font-bold text-cyan-950">Make your vacancy globally clear</p>
                    <p className="mt-1 text-xs leading-5 text-cyan-900/80">For remote roles, state exactly which countries you can hire in and the expected time-zone overlap. For international roles, explain work-authorisation requirements, visa sponsorship, relocation coverage, and salary currency.</p>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Role Description</label>
                    <textarea
                      required
                      rows={5}
                      value={jobDescription}
                      onChange={(e) => setJobDescription(e.target.value)}
                      placeholder="Explain the role, hiring location, eligible countries (if remote), time-zone expectations, work authorisation, and any visa or relocation details."
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Responsibilities (one per line)</label>
                      <textarea rows={4} value={responsibilitiesText} onChange={(e) => setResponsibilitiesText(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Requirements (one per line)</label>
                      <textarea rows={4} value={requirementsText} onChange={(e) => setRequirementsText(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Benefits (one per line)</label>
                      <textarea rows={4} value={benefitsText} onChange={(e) => setBenefitsText(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm" />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submittingJob}
                    className="px-6 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold"
                  >
                    {submittingJob ? 'Submitting...' : editingJobId ? 'Update Vacancy' : 'Publish Vacancy'}
                  </button>
                </form>
              )}

              {tab === 'vacancies' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h1 className="text-xl font-bold text-navy-900">Manage Vacancies ({filteredJobs.length})</h1>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50">
                        <Search className="h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={vacancySearch}
                          onChange={(e) => setVacancySearch(e.target.value)}
                          placeholder="Search role or country..."
                          className="bg-transparent text-xs focus:outline-none"
                        />
                      </div>
                      <select
                        value={vacancyStatusFilter}
                        onChange={(e) => setVacancyStatusFilter(e.target.value as typeof vacancyStatusFilter)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium"
                      >
                        <option value="all">All Statuses</option>
                        <option value="approved">Approved</option>
                        <option value="pending">Pending</option>
                        <option value="closed">Closed</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </div>
                  </div>

                  {filteredJobs.length === 0 ? (
                    <p className="text-sm text-slate-600">No vacancies match your filter.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {filteredJobs.map((job) => (
                        <div key={job.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div>
                            <p className="text-base font-bold text-navy-900">{job.title}</p>
                            <p className="text-xs text-slate-500">
                              {job.category} · {job.country} · {job.workplace_type} · Moderation:{' '}
                              <span className="font-semibold text-violet-700 uppercase">{job.status}</span>
                            </p>
                            {job.rejection_reason && (
                              <p className="mt-1 text-xs text-rose-600">Admin note: {job.rejection_reason}</p>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 shrink-0">
                            {job.status === 'approved' && (
                              <Link
                                to={`/jobs/${job.slug || job.id}`}
                                className="text-xs font-semibold text-navy-900 hover:text-violet-700 hover:underline"
                              >
                                View Live
                              </Link>
                            )}
                            <button type="button" onClick={() => startEditJob(job)} className="text-xs font-semibold text-violet-700 hover:underline">
                              Edit
                            </button>
                            {(job.status === 'approved' || job.status === 'pending') && (
                              <button
                                type="button"
                                onClick={() => handleCloseJob(job.id)}
                                className="text-xs font-semibold text-amber-700 hover:underline inline-flex items-center gap-1"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                <span>Close</span>
                              </button>
                            )}
                            <button type="button" onClick={() => handleDeleteJob(job.id)} className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1">
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'applicants' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h1 className="text-xl font-bold text-navy-900">Applicants &amp; Candidate Profiles ({filteredApplicants.length})</h1>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50">
                        <Search className="h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={applicantSearch}
                          onChange={(e) => setApplicantSearch(e.target.value)}
                          placeholder="Search name, email, role..."
                          className="bg-transparent text-xs focus:outline-none"
                        />
                      </div>
                      <select
                        value={applicantJobFilter}
                        onChange={(e) => setApplicantJobFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium max-w-[200px]"
                      >
                        <option value="">All Vacancies</option>
                        {jobs.map((j) => (
                          <option key={j.id} value={j.id}>{j.title}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {filteredApplicants.length === 0 ? (
                    <p className="text-sm text-slate-600">No candidate applications match your filter.</p>
                  ) : (
                    <div className="space-y-4">
                      {filteredApplicants.map((app) => (
                        <div key={app.id} className="rounded-xl border border-slate-200 p-5 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <h2 className="text-base font-bold text-navy-900">
                                {app.candidate?.full_name || 'Candidate'}
                              </h2>
                              <p className="text-xs text-slate-500">
                                Applied for <span className="font-semibold text-navy-900">{app.job?.title}</span> · {app.candidate?.email}
                              </p>
                              {app.candidate?.candidate_profile?.headline && (
                                <p className="mt-1 text-xs text-slate-600">{app.candidate.candidate_profile.headline}</p>
                              )}
                              {(app.candidate?.candidate_profile?.country ||
                                app.candidate?.candidate_profile?.linkedin_url ||
                                app.candidate?.candidate_profile?.portfolio_url) && (
                                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                                  {app.candidate.candidate_profile.country && (
                                    <span>
                                      {app.candidate.candidate_profile.city
                                        ? `${app.candidate.candidate_profile.city}, ${app.candidate.candidate_profile.country}`
                                        : app.candidate.candidate_profile.country}
                                    </span>
                                  )}
                                  {app.candidate.candidate_profile.linkedin_url?.startsWith('http') && (
                                    <a
                                      href={app.candidate.candidate_profile.linkedin_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-violet-700 hover:underline font-medium"
                                    >
                                      LinkedIn
                                    </a>
                                  )}
                                  {app.candidate.candidate_profile.portfolio_url?.startsWith('http') && (
                                    <a
                                      href={app.candidate.candidate_profile.portfolio_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-violet-700 hover:underline font-medium"
                                    >
                                      Portfolio
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-3">
                              {app.resume_path && (
                                <button
                                  type="button"
                                  onClick={() => handleDownloadResume(app.id)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-navy-900 hover:border-violet-500"
                                >
                                  <Download className="h-3.5 w-3.5 text-violet-700" />
                                  <span>Download CV</span>
                                </button>
                              )}
                              <select
                                value={app.status}
                                onChange={(e) => handleApplicantStatus(app.id, e.target.value)}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-navy-900"
                              >
                                <option value="submitted">Submitted</option>
                                <option value="reviewing">Reviewing</option>
                                <option value="shortlisted">Shortlisted</option>
                                <option value="interview">Interview</option>
                                <option value="offered">Offered</option>
                                <option value="hired">Hired (Verified Placement)</option>
                                <option value="rejected">Rejected</option>
                              </select>
                            </div>
                          </div>

                          {app.candidate?.candidate_profile?.skills?.length ? (
                            <p className="text-xs text-slate-600">
                              <span className="font-semibold">Skills:</span>{' '}
                              {app.candidate.candidate_profile.skills.join(' · ')}
                            </p>
                          ) : null}

                          {app.cover_letter && (
                            <p className="text-sm text-slate-700 bg-slate-50 rounded-lg p-3 whitespace-pre-line">
                              {app.cover_letter}
                            </p>
                          )}

                          {/* Private Employer Reviewer Notes */}
                          <div className="pt-2 border-t border-slate-100 space-y-2">
                            <label className="block text-xs font-semibold text-slate-700">
                              Private Reviewer Notes (only visible to your hiring team)
                            </label>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={notesDrafts[app.id] ?? ''}
                                onChange={(e) =>
                                  setNotesDrafts((prev) => ({ ...prev, [app.id]: e.target.value }))
                                }
                                placeholder="Interview feedback, availability, compensation alignment..."
                                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-violet-600"
                              />
                              <button
                                type="button"
                                disabled={savingNoteId === app.id}
                                onClick={() => handleSaveApplicantNotes(app)}
                                className="px-3.5 py-1.5 rounded-lg bg-navy-900 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                              >
                                {savingNoteId === app.id ? 'Saving...' : 'Save Notes'}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
