import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  Flag,
  Globe2,
  Inbox,
  LogOut,
  Search,
  Settings,
  Star,
  ShieldAlert,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { AdminContentCenter } from './AdminContentCenter.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { invalidateMarketplaceTaxonomyCache } from '../lib/useMarketplaceTaxonomy.ts';
import type {
  Application,
  Company,
  ContactMessageItem,
  CountryItem,
  JobCategory,
  JobListing,
  Profile,
  ReportItem,
  SuccessStory,
} from '../types/workglobe.ts';

type PlatformReview = { id: string; display_name: string; rating: number; title: string; feedback: string; status: 'pending' | 'approved' | 'rejected'; created_at: string; user_id: string };

type AdminTab =
  | 'analytics'
  | 'reviews'
  | 'jobs'
  | 'stories'
  | 'users'
  | 'companies'
  | 'applications'
  | 'taxonomy'
  | 'reports'
  | 'inbox'
  | 'settings'
  | 'content';

export function AdminDashboard() {
  const { profile, signOut } = useAuth();
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<Record<string, number>>({});
  const [users, setUsers] = useState<Profile[]>([]);
  const [userFilterRole, setUserFilterRole] = useState<'all' | 'candidate' | 'employer' | 'admin'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [companySearch, setCompanySearch] = useState('');
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [jobStatusFilter, setJobStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'closed'>('all');
  const [jobSearch, setJobSearch] = useState('');
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [applications, setApplications] = useState<Application[]>([]);
  const [categories, setCategories] = useState<JobCategory[]>([]);
  const [countries, setCountries] = useState<CountryItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});
  const [stories, setStories] = useState<SuccessStory[]>([]);
  const [platformReviews, setPlatformReviews] = useState<PlatformReview[]>([]);
  const [storyNotes, setStoryNotes] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<ContactMessageItem[]>([]);
  const [settings, setSettings] = useState<{
    require_job_approval: boolean;
    allow_candidate_signup: boolean;
    allow_employer_signup: boolean;
    support_email: string;
  }>({
    require_job_approval: true,
    allow_candidate_signup: true,
    allow_employer_signup: true,
    support_email: 'support@workglobe.io',
  });

  // New Category & Country Forms
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  const [newCountryName, setNewCountryName] = useState('');
  const [newCountryIso, setNewCountryIso] = useState('');
  const [newCountryRegion, setNewCountryRegion] = useState('');

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [
        analyticsRes,
        usersRes,
        companiesRes,
        jobsRes,
        appsRes,
        catsRes,
        countriesRes,
        reportsRes,
        storiesRes,
        messagesRes,
        settingsRes,
        reviewsRes,
      ] = await Promise.all([
        apiFetch<{ analytics: Record<string, number> }>('/api/admin/analytics', { requireAuth: true }),
        apiFetch<{ users: Profile[] }>('/api/admin/users', { requireAuth: true }),
        apiFetch<{ companies: Company[] }>('/api/admin/companies', { requireAuth: true }),
        apiFetch<{ jobs: JobListing[] }>('/api/admin/jobs', { requireAuth: true }),
        apiFetch<{ applications: Application[] }>('/api/admin/applications', { requireAuth: true }),
        apiFetch<{ categories: JobCategory[] }>('/api/admin/categories', { requireAuth: true }),
        apiFetch<{ countries: CountryItem[] }>('/api/admin/countries', { requireAuth: true }),
        apiFetch<{ reports: ReportItem[] }>('/api/admin/reports', { requireAuth: true }),
        apiFetch<{ stories: SuccessStory[] }>('/api/admin/success-stories', { requireAuth: true }),
        apiFetch<{ messages: ContactMessageItem[] }>('/api/admin/contact-messages', { requireAuth: true }),
        apiFetch<{ settings: typeof settings }>('/api/admin/settings', { requireAuth: true }),
        apiFetch<{ reviews: PlatformReview[] }>('/api/admin/platform-reviews', { requireAuth: true }),
      ]);
      setAnalytics(analyticsRes.analytics || {});
      setUsers(usersRes.users || []);
      setCompanies(companiesRes.companies || []);
      setJobs(jobsRes.jobs || []);
      setApplications(appsRes.applications || []);
      setCategories(catsRes.categories || []);
      setCountries(countriesRes.countries || []);
      const reportList = reportsRes.reports || [];
      setReports(reportList);
      const notesMap: Record<string, string> = {};
      for (const r of reportList) {
        notesMap[r.id] = r.admin_notes || '';
      }
      setReportNotes(notesMap);
      const storyList = storiesRes.stories || [];
      setStories(storyList);
      const storyNotesMap: Record<string, string> = {};
      for (const s of storyList) {
        storyNotesMap[s.id] = s.admin_notes || '';
      }
      setStoryNotes(storyNotesMap);
      setMessages(messagesRes.messages || []);
      setPlatformReviews(reviewsRes.reviews || []);
      if (settingsRes.settings) setSettings(settingsRes.settings);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleJobDecision = async (jobId: string, status: 'approved' | 'rejected') => {
    setErrorMessage(null);
    try {
      const reason =
        status === 'rejected'
          ? (rejectionReasons[jobId] || '').trim() || 'Did not meet marketplace listing guidelines.'
          : null;
      const res = await apiFetch<{ job: JobListing }>(`/api/admin/jobs/${jobId}`, {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ status, rejection_reason: reason }),
      });
      setJobs((prev) => prev.map((j) => (j.id === jobId ? res.job : j)));
      setStatusMessage(`Listing marked ${status}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update job status.');
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    setErrorMessage(null);
    try {
      await apiFetch(`/api/admin/jobs/${jobId}`, { method: 'DELETE', requireAuth: true });
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      setStatusMessage('Job listing deleted.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete job listing.');
    }
  };

  const handleToggleUserStatus = async (u: Profile) => {
    setErrorMessage(null);
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    try {
      const res = await apiFetch<{ user: Profile }>(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ status: nextStatus }),
      });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? res.user : x)));
      setStatusMessage(`User status updated to ${nextStatus}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update user status.');
    }
  };

  const handleUserRoleChange = async (u: Profile, role: Profile['role']) => {
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ user: Profile }>(`/api/admin/users/${u.id}`, {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ role }),
      });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? res.user : x)));
      setStatusMessage(`Updated role for ${u.email} to ${role}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update user role.');
    }
  };

  const handleCompanyUpdate = async (c: Company, patch: { verified?: boolean; status?: string }) => {
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ company: Company }>(`/api/admin/companies/${c.id}`, {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify(patch),
      });
      setCompanies((prev) => prev.map((x) => (x.id === c.id ? res.company : x)));
      setStatusMessage('Company record updated.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update company.');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ category: JobCategory }>('/api/admin/categories', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({ name: newCategoryName, description: newCategoryDesc }),
      });
      setCategories((prev) => [...prev, res.category]);
      setNewCategoryName('');
      setNewCategoryDesc('');
      invalidateMarketplaceTaxonomyCache();
      setStatusMessage('Category added.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to add category.');
    }
  };

  const handleToggleCategory = async (cat: JobCategory) => {
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ category: JobCategory }>(`/api/admin/categories/${cat.id}`, {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ is_active: !cat.is_active }),
      });
      setCategories((prev) => prev.map((c) => (c.id === cat.id ? res.category : c)));
      invalidateMarketplaceTaxonomyCache();
      setStatusMessage(`Category ${res.category.is_active ? 'enabled' : 'hidden'}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update category.');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    setErrorMessage(null);
    try {
      await apiFetch(`/api/admin/categories/${id}`, { method: 'DELETE', requireAuth: true });
      setCategories((prev) => prev.filter((c) => c.id !== id));
      invalidateMarketplaceTaxonomyCache();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete category.');
    }
  };

  const handleAddCountry = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ country: CountryItem }>('/api/admin/countries', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({ name: newCountryName, iso_code: newCountryIso, region: newCountryRegion }),
      });
      setCountries((prev) => [...prev, res.country]);
      setNewCountryName('');
      setNewCountryIso('');
      setNewCountryRegion('');
      invalidateMarketplaceTaxonomyCache();
      setStatusMessage('Country added.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to add country.');
    }
  };

  const handleToggleCountry = async (ctry: CountryItem) => {
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ country: CountryItem }>(`/api/admin/countries/${ctry.id}`, {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ is_active: !ctry.is_active }),
      });
      setCountries((prev) => prev.map((c) => (c.id === ctry.id ? res.country : c)));
      invalidateMarketplaceTaxonomyCache();
      setStatusMessage(`Country ${res.country.is_active ? 'enabled' : 'hidden'}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update country.');
    }
  };

  const handleDeleteCountry = async (id: string) => {
    setErrorMessage(null);
    try {
      await apiFetch(`/api/admin/countries/${id}`, { method: 'DELETE', requireAuth: true });
      setCountries((prev) => prev.filter((c) => c.id !== id));
      invalidateMarketplaceTaxonomyCache();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete country.');
    }
  };

  const handleReportUpdate = async (reportId: string, status: ReportItem['status']) => {
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ report: ReportItem }>(`/api/admin/reports/${reportId}`, {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ status, admin_notes: reportNotes[reportId] ?? '' }),
      });
      setReports((prev) => prev.map((r) => (r.id === reportId ? res.report : r)));
      setStatusMessage('Report moderation record updated.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update report.');
    }
  };

  const handlePlatformReviewModeration = async (reviewId: string, status: PlatformReview['status']) => {
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ review: { id: string; status: PlatformReview['status'] } }>(`/api/admin/platform-reviews/${reviewId}`, {
        method: 'PATCH', requireAuth: true, body: JSON.stringify({ status }),
      });
      setPlatformReviews((prev) => prev.map((review) => review.id === reviewId ? { ...review, status: res.review.status } : review));
      setStatusMessage(`Review marked ${res.review.status}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to moderate review.');
    }
  };

  const handleDeleteContactMessage = async (id: string) => {
    setErrorMessage(null);
    try {
      await apiFetch(`/api/admin/contact-messages/${id}`, { method: 'DELETE', requireAuth: true });
      setMessages((prev) => prev.filter((m) => m.id !== id));
      setStatusMessage('Support inquiry archived.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to remove support inquiry.');
    }
  };

  const handleStoryModeration = async (storyId: string, status: SuccessStory['status']) => {
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ story: SuccessStory }>(`/api/admin/success-stories/${storyId}`, {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ status, admin_notes: storyNotes[storyId] ?? '' }),
      });
      setStories((prev) => prev.map((s) => (s.id === storyId ? res.story : s)));
      setStatusMessage(`Success story marked ${status}.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to moderate success story.');
    }
  };

  const handleDeleteStory = async (storyId: string) => {
    setErrorMessage(null);
    try {
      await apiFetch(`/api/admin/success-stories/${storyId}`, { method: 'DELETE', requireAuth: true });
      setStories((prev) => prev.filter((s) => s.id !== storyId));
      setStatusMessage('Success story deleted.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete success story.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PUT',
        requireAuth: true,
        body: JSON.stringify({ settings }),
      });
      setStatusMessage('Platform settings updated.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save platform settings.');
    }
  };

  const filteredUsers = useMemo(() => {
    const term = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilterRole !== 'all' && u.role !== userFilterRole) return false;
      if (term && !u.email.toLowerCase().includes(term) && !(u.full_name || '').toLowerCase().includes(term)) {
        return false;
      }
      return true;
    });
  }, [users, userFilterRole, userSearch]);

  const filteredJobs = useMemo(() => {
    const term = jobSearch.trim().toLowerCase();
    return jobs.filter((job) => {
      if (jobStatusFilter !== 'all' && job.status !== jobStatusFilter) return false;
      if (
        term &&
        !job.title.toLowerCase().includes(term) &&
        !(job.company?.name || '').toLowerCase().includes(term) &&
        !job.country.toLowerCase().includes(term)
      ) {
        return false;
      }
      return true;
    });
  }, [jobs, jobStatusFilter, jobSearch]);

  const filteredCompanies = useMemo(() => {
    const term = companySearch.trim().toLowerCase();
    if (!term) return companies;
    return companies.filter(
      (c) =>
        c.name.toLowerCase().includes(term) ||
        c.industry.toLowerCase().includes(term) ||
        c.headquarters_country.toLowerCase().includes(term)
    );
  }, [companies, companySearch]);

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'jobs', label: 'Job Moderation', icon: Briefcase },
    { id: 'stories', label: `Success Stories (${stories.length})`, icon: Award },
    { id: 'reviews', label: `Member Reviews (${platformReviews.filter((r) => r.status === 'pending').length} pending)`, icon: Star },
    { id: 'users', label: 'Users & Roles', icon: Users },
    { id: 'companies', label: 'Companies', icon: Building2 },
    { id: 'applications', label: 'Applications', icon: ShieldAlert },
    { id: 'taxonomy', label: 'Categories & Countries', icon: Globe2 },
    { id: 'reports', label: 'Reports', icon: Flag },
    { id: 'inbox', label: `Support Inbox (${messages.length})`, icon: Inbox },
    { id: 'settings', label: 'Platform Settings', icon: Settings },
    { id: 'content', label: 'Website Content & Audit', icon: Settings },
  ];

  return (
    <div className="bg-slate-50 min-h-screen">
      <SeoHead
        title="Admin Console"
        description="WORKGLOBE protected platform administration and governance."
        path="/admin"
        noIndex
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col lg:flex-row gap-8 items-start">
        <aside className="w-full lg:w-64 shrink-0 rounded-xl border border-slate-200 bg-white p-4 space-y-2">
          <div className="px-3 py-3 border-b border-slate-100">
            <p className="text-xs font-semibold text-violet-700">Server-Verified Admin</p>
            <p className="text-sm font-bold text-navy-900 truncate">{profile?.email}</p>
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
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${
                    active ? 'bg-violet-50 text-violet-700 font-semibold' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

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
              {tab === 'analytics' && (
                <div className="space-y-6">
                  <h1 className="text-2xl font-extrabold text-navy-900">Platform Analytics</h1>
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: 'Total Users', value: analytics.totalUsers || 0 },
                      { label: 'Candidates', value: analytics.candidatesCount || 0 },
                      { label: 'Employers', value: analytics.employersCount || 0 },
                      { label: 'Companies', value: analytics.companiesCount || 0 },
                      { label: 'Approved Jobs', value: analytics.approvedJobs || 0 },
                      { label: 'Pending Approval', value: analytics.pendingJobs || 0 },
                      { label: 'Applications', value: analytics.applicationsCount || 0 },
                      { label: 'Verified Hires', value: analytics.verifiedPlacements || 0 },
                      { label: 'Open Reports', value: analytics.openReports || 0 },
                      { label: 'Pending Stories', value: analytics.pendingStories || 0 },
                    ].map((stat) => (
                      <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-5">
                        <p className="text-xs text-slate-500">{stat.label}</p>
                        <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-navy-900">
                          {stat.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'stories' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                  <div>
                    <h1 className="text-xl font-bold text-navy-900">Job-Seeker Success Stories ({stories.length})</h1>
                    <p className="mt-1 text-xs text-slate-600">
                      Only approve genuine candidate submissions where publish permission is verified. Photos only appear publicly when photo permission is granted.
                    </p>
                  </div>
                  {stories.length === 0 ? (
                    <p className="text-sm text-slate-600">No candidate success stories submitted yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {stories.map((st) => (
                        <div key={st.id} className="py-5 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                            <div className="flex items-start gap-3.5">
                              {st.photo_permission && st.photo_url ? (
                                <img
                                  src={st.photo_url}
                                  alt={st.author_name}
                                  referrerPolicy="no-referrer"
                                  className="h-11 w-11 rounded-full object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className="h-11 w-11 rounded-full bg-navy-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                                  {st.author_name.slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div className="space-y-1">
                                <p className="text-sm font-bold text-navy-900">
                                  {st.author_name} · {st.job_role}{st.company_name ? ` at ${st.company_name}` : ''}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {st.country} · Publish Consent: {st.publish_permission ? 'Yes' : 'No'} · Photo Consent: {st.photo_permission ? 'Yes' : 'No'} · Status:{' '}
                                  <span className="font-semibold uppercase text-violet-700">{st.status}</span>
                                </p>
                                <p className="text-sm text-slate-700 leading-relaxed">&ldquo;{st.quote}&rdquo;</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {st.status !== 'approved' && (
                                <button
                                  type="button"
                                  onClick={() => handleStoryModeration(st.id, 'approved')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>Approve</span>
                                </button>
                              )}
                              {st.status !== 'rejected' && (
                                <button
                                  type="button"
                                  onClick={() => handleStoryModeration(st.id, 'rejected')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  <span>Reject</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteStory(st.id)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                                aria-label="Delete story"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={storyNotes[st.id] ?? ''}
                              onChange={(e) => setStoryNotes((prev) => ({ ...prev, [st.id]: e.target.value }))}
                              placeholder="Optional moderation note visible to author..."
                              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleStoryModeration(st.id, st.status)}
                              className="px-3 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold whitespace-nowrap"
                            >
                              Save Note
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'jobs' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h1 className="text-xl font-bold text-navy-900">Job Approval &amp; Moderation ({filteredJobs.length})</h1>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50">
                        <Search className="h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={jobSearch}
                          onChange={(e) => setJobSearch(e.target.value)}
                          placeholder="Search title or company..."
                          className="bg-transparent text-xs focus:outline-none"
                        />
                      </div>
                      <select
                        value={jobStatusFilter}
                        onChange={(e) => setJobStatusFilter(e.target.value as typeof jobStatusFilter)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium"
                      >
                        <option value="all">All Statuses</option>
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                        <option value="closed">Closed</option>
                      </select>
                    </div>
                  </div>
                  {filteredJobs.length === 0 ? (
                    <p className="text-sm text-slate-600">No job listings match your filter.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {filteredJobs.map((job) => (
                        <div key={job.id} className="py-4 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                              <p className="text-base font-bold text-navy-900">{job.title}</p>
                              <p className="text-xs text-slate-500">
                                {job.company?.name} · {job.category} · {job.country} · Status:{' '}
                                <span className="font-semibold text-violet-700 uppercase">{job.status}</span>
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {job.status !== 'approved' && (
                                <button
                                  type="button"
                                  onClick={() => handleJobDecision(job.id, 'approved')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>Approve</span>
                                </button>
                              )}
                              {job.status !== 'rejected' && (
                                <button
                                  type="button"
                                  onClick={() => handleJobDecision(job.id, 'rejected')}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  <span>Reject</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteJob(job.id)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                                aria-label="Delete job"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                          {job.status !== 'rejected' && (
                            <input
                              type="text"
                              value={rejectionReasons[job.id] ?? job.rejection_reason ?? ''}
                              onChange={(e) =>
                                setRejectionReasons((prev) => ({ ...prev, [job.id]: e.target.value }))
                              }
                              placeholder="Optional moderator rejection note (shown to employer if rejected)"
                              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'reviews' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                  <div>
                    <h1 className="text-xl font-bold text-navy-900">Member Reviews ({platformReviews.length})</h1>
                    <p className="mt-1 text-sm text-slate-600">Review genuine member submissions. Only approved reviews appear publicly on the homepage.</p>
                  </div>
                  {platformReviews.length === 0 ? <p className="text-sm text-slate-600">No member reviews have been submitted yet.</p> : (
                    <div className="divide-y divide-slate-100">
                      {platformReviews.map((review) => (
                        <article key={review.id} className="py-4 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-1 text-amber-500">{[1,2,3,4,5].map((n) => <Star key={n} className="h-4 w-4" fill={n <= review.rating ? 'currentColor' : 'none'} />)}</div>
                              <h2 className="mt-2 font-semibold text-navy-900">{review.title}</h2>
                              <p className="mt-1 text-sm text-slate-600">{review.feedback}</p>
                              <p className="mt-2 text-xs text-slate-500">{review.display_name} · {new Date(review.created_at).toLocaleString()}</p>
                            </div>
                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${review.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : review.status === 'rejected' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>{review.status}</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => handlePlatformReviewModeration(review.id, 'approved')} disabled={review.status === 'approved'} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Approve &amp; Publish</button>
                            <button type="button" onClick={() => handlePlatformReviewModeration(review.id, 'rejected')} disabled={review.status === 'rejected'} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-40">Reject</button>
                            <button type="button" onClick={() => handlePlatformReviewModeration(review.id, 'pending')} disabled={review.status === 'pending'} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40">Return to Pending</button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'users' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-xl font-bold text-navy-900">User, Candidate &amp; Employer Management</h1>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50">
                        <Search className="h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          placeholder="Search email or name..."
                          className="bg-transparent text-xs focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                        {(['all', 'candidate', 'employer', 'admin'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setUserFilterRole(r)}
                            className={`px-3 py-1 text-xs font-medium rounded-md capitalize ${
                              userFilterRole === r ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs text-slate-500">
                        <tr>
                          <th className="py-3 pr-4">Name</th>
                          <th className="py-3 pr-4">Email</th>
                          <th className="py-3 pr-4">Role</th>
                          <th className="py-3 pr-4">Status</th>
                          <th className="py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredUsers.map((u) => (
                          <tr key={u.id}>
                            <td className="py-3 pr-4 font-semibold text-navy-900">{u.full_name || '—'}</td>
                            <td className="py-3 pr-4 font-mono text-xs text-slate-600">{u.email}</td>
                            <td className="py-3 pr-4">
                              <select
                                value={u.role}
                                onChange={(e) => handleUserRoleChange(u, e.target.value as Profile['role'])}
                                className="px-2 py-1 rounded border border-slate-200 bg-white text-xs capitalize"
                              >
                                <option value="candidate">candidate</option>
                                <option value="employer">employer</option>
                                <option value="admin">admin</option>
                              </select>
                            </td>
                            <td className="py-3 pr-4 capitalize">{u.status}</td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleToggleUserStatus(u)}
                                className="text-xs font-semibold text-violet-700 hover:underline"
                              >
                                {u.status === 'active' ? 'Suspend' : 'Activate'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === 'companies' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h1 className="text-xl font-bold text-navy-900">Company Management ({filteredCompanies.length})</h1>
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50">
                      <Search className="h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={companySearch}
                        onChange={(e) => setCompanySearch(e.target.value)}
                        placeholder="Search company or country..."
                        className="bg-transparent text-xs focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {filteredCompanies.map((c) => (
                      <div key={c.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <p className="text-base font-bold text-navy-900">{c.name}</p>
                          <p className="text-xs text-slate-500">
                            {c.industry} · {c.headquarters_country} · Verified: {c.verified ? 'Yes' : 'No'} · Status: {c.status}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleCompanyUpdate(c, { verified: !c.verified })}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-navy-900"
                          >
                            {c.verified ? 'Revoke Verification' : 'Verify Company'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCompanyUpdate(c, { status: c.status === 'active' ? 'suspended' : 'active' })}
                            className="text-xs font-semibold text-rose-600 hover:underline"
                          >
                            {c.status === 'active' ? 'Suspend' : 'Restore'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'applications' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                  <h1 className="text-xl font-bold text-navy-900">Global Applications ({applications.length})</h1>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs text-slate-500">
                        <tr>
                          <th className="py-3 pr-4">Job</th>
                          <th className="py-3 pr-4">Company</th>
                          <th className="py-3 pr-4">Status</th>
                          <th className="py-3">Submitted</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {applications.map((a) => (
                          <tr key={a.id}>
                            <td className="py-3 pr-4 font-semibold text-navy-900">{a.job?.title || a.job_id}</td>
                            <td className="py-3 pr-4 text-slate-600">{a.job?.company?.name || '—'}</td>
                            <td className="py-3 pr-4 capitalize font-semibold text-violet-700">{a.status}</td>
                            <td className="py-3 font-mono tabular-nums text-xs text-slate-500">
                              {new Date(a.created_at).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {tab === 'taxonomy' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                    <h2 className="text-lg font-bold text-navy-900">Categories ({categories.length})</h2>
                    <form onSubmit={handleAddCategory} className="space-y-2">
                      <input
                        required
                        placeholder="Category Name"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                      />
                      <input
                        placeholder="Short Description"
                        value={newCategoryDesc}
                        onChange={(e) => setNewCategoryDesc(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                      />
                      <button type="submit" className="px-4 py-2 rounded-lg bg-violet-600 text-white text-xs font-semibold">
                        Add Category
                      </button>
                    </form>
                    <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                      {categories.map((cat) => (
                        <div key={cat.id} className="py-2 flex items-center justify-between text-sm gap-2">
                          <span className={cat.is_active ? 'text-navy-900' : 'text-slate-400 line-through'}>
                            {cat.name}
                          </span>
                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleCategory(cat)}
                              className="text-xs font-medium text-violet-700 hover:underline"
                            >
                              {cat.is_active ? 'Disable' : 'Enable'}
                            </button>
                            <button type="button" onClick={() => handleDeleteCategory(cat.id)} className="text-xs text-rose-600 hover:underline">
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                    <h2 className="text-lg font-bold text-navy-900">Countries ({countries.length})</h2>
                    <form onSubmit={handleAddCountry} className="space-y-2">
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          required
                          placeholder="Country"
                          value={newCountryName}
                          onChange={(e) => setNewCountryName(e.target.value)}
                          className="col-span-2 px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                        <input
                          required
                          maxLength={3}
                          placeholder="ISO (US)"
                          value={newCountryIso}
                          onChange={(e) => setNewCountryIso(e.target.value)}
                          className="px-3 py-2 rounded-lg border border-slate-200 text-sm uppercase"
                        />
                      </div>
                      <input
                        placeholder="Region (e.g. Europe)"
                        value={newCountryRegion}
                        onChange={(e) => setNewCountryRegion(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                      />
                      <button type="submit" className="px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold">
                        Add Country
                      </button>
                    </form>
                    <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                      {countries.map((ctry) => (
                        <div key={ctry.id} className="py-2 flex items-center justify-between text-sm gap-2">
                          <span className={ctry.is_active ? 'text-navy-900' : 'text-slate-400 line-through'}>
                            {ctry.name} ({ctry.iso_code})
                          </span>
                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleCountry(ctry)}
                              className="text-xs font-medium text-violet-700 hover:underline"
                            >
                              {ctry.is_active ? 'Disable' : 'Enable'}
                            </button>
                            <button type="button" onClick={() => handleDeleteCountry(ctry.id)} className="text-xs text-rose-600 hover:underline">
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'reports' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                  <h1 className="text-xl font-bold text-navy-900">Reports &amp; Complaints ({reports.length})</h1>
                  {reports.length === 0 ? (
                    <p className="text-sm text-slate-600">No reports filed.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {reports.map((rep) => (
                        <div key={rep.id} className="py-4 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                              <p className="text-sm font-bold text-navy-900">
                                [{rep.target_type.toUpperCase()}] {rep.reason}
                              </p>
                              <p className="text-xs text-slate-600 mt-1">{rep.details}</p>
                            </div>
                            <select
                              value={rep.status}
                              onChange={(e) => handleReportUpdate(rep.id, e.target.value as ReportItem['status'])}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                            >
                              <option value="open">Open</option>
                              <option value="investigating">Investigating</option>
                              <option value="resolved">Resolved</option>
                              <option value="dismissed">Dismissed</option>
                            </select>
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={reportNotes[rep.id] ?? ''}
                              onChange={(e) => setReportNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))}
                              placeholder="Internal moderation notes..."
                              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleReportUpdate(rep.id, rep.status)}
                              className="px-3 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold whitespace-nowrap"
                            >
                              Save Note
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'inbox' && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                  <h1 className="text-xl font-bold text-navy-900">Support Contact Inbox ({messages.length})</h1>
                  {messages.length === 0 ? (
                    <p className="text-sm text-slate-600">No support contact inquiries yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {messages.map((msg) => (
                        <div key={msg.id} className="py-4 space-y-2">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-navy-900">{msg.subject}</p>
                              <p className="text-xs text-slate-500">
                                From <span className="font-semibold text-navy-900">{msg.name}</span> ({msg.email}) ·{' '}
                                {new Date(msg.created_at).toLocaleString()}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteContactMessage(msg.id)}
                              className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 self-start sm:self-center"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                          <p className="text-sm text-slate-700 bg-slate-50 rounded-lg p-3 whitespace-pre-line">
                            {msg.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {tab === 'content' && <AdminContentCenter />}

              {tab === 'settings' && (
                <form onSubmit={handleSaveSettings} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
                  <h1 className="text-xl font-bold text-navy-900">Platform Governance Settings</h1>
                  <div className="space-y-3">
                    <label className="flex items-center gap-2.5 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={settings.require_job_approval}
                        onChange={(e) => setSettings({ ...settings, require_job_approval: e.target.checked })}
                      />
                      <span>Require administrator approval before new job listings become public</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={settings.allow_candidate_signup}
                        onChange={(e) => setSettings({ ...settings, allow_candidate_signup: e.target.checked })}
                      />
                      <span>Allow public candidate registration</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={settings.allow_employer_signup}
                        onChange={(e) => setSettings({ ...settings, allow_employer_signup: e.target.checked })}
                      />
                      <span>Allow public employer registration</span>
                    </label>
                  </div>
                  <div className="max-w-md">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Support Email</label>
                    <input
                      type="email"
                      value={settings.support_email}
                      onChange={(e) => setSettings({ ...settings, support_email: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                    />
                  </div>
                  <button type="submit" className="px-5 py-2.5 rounded-lg bg-violet-600 text-white text-sm font-semibold">
                    Save Platform Settings
                  </button>
                </form>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
