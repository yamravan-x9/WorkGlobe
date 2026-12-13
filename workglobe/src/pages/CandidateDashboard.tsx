import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Bell,
  Bookmark,
  Briefcase,
  Download,
  FileText,
  LogOut,
  Plus,
  Settings,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { supabase } from '../lib/supabase.ts';
import { useMarketplaceTaxonomy } from '../lib/useMarketplaceTaxonomy.ts';
import { validateImageFile, validateResumeFile } from '../lib/uploadValidation.ts';
import type {
  Application,
  CandidateProfile,
  EducationItem,
  ExperienceItem,
  JobAlert,
  SavedJob,
  SuccessStory,
} from '../types/workglobe.ts';

type CandidateTab = 'overview' | 'profile' | 'resume' | 'experience' | 'saved' | 'applications' | 'alerts' | 'story' | 'settings';

export function CandidateDashboard() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { categories, countries } = useMarketplaceTaxonomy();
  const [tab, setTab] = useState<CandidateTab>('overview');
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [deletingResume, setDeletingResume] = useState(false);

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [cand, setCand] = useState<CandidateProfile>({
    user_id: user?.id || '',
    headline: '',
    bio: '',
    country: '',
    city: '',
    phone: '',
    linkedin_url: '',
    portfolio_url: '',
    resume_path: null,
    resume_filename: null,
    skills: [],
    experience: [],
    education: [],
    preferred_categories: [],
    visa_sponsorship_needed: false,
    open_to_relocation: true,
    updated_at: '',
  });
  const [skillInput, setSkillInput] = useState('');
  const [savedJobs, setSavedJobs] = useState<SavedJob[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [alerts, setAlerts] = useState<JobAlert[]>([]);

  // New Alert Form
  const [alertTitle, setAlertTitle] = useState('');
  const [alertKeyword, setAlertKeyword] = useState('');
  const [alertCategory, setAlertCategory] = useState('');
  const [alertCountry, setAlertCountry] = useState('');
  const [alertWorkplace, setAlertWorkplace] = useState('');
  const [alertFrequency, setAlertFrequency] = useState<'daily' | 'weekly'>('daily');

  // Password Change
  const [newPassword, setNewPassword] = useState('');

  // Success Story Submission
  const [myStories, setMyStories] = useState<SuccessStory[]>([]);
  const [storyAuthorName, setStoryAuthorName] = useState(profile?.full_name || '');
  const [storyCountry, setStoryCountry] = useState('');
  const [storyJobRole, setStoryJobRole] = useState('');
  const [storyCompanyName, setStoryCompanyName] = useState('');
  const [storyQuote, setStoryQuote] = useState('');
  const [storyPhotoPermission, setStoryPhotoPermission] = useState(false);
  const [storyPublishPermission, setStoryPublishPermission] = useState(false);
  const [submittingStory, setSubmittingStory] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [profRes, savedRes, appsRes, alertsRes, storiesRes] = await Promise.all([
        apiFetch<{ candidateProfile: CandidateProfile | null }>('/api/candidate/profile', { requireAuth: true }),
        apiFetch<{ savedJobs: SavedJob[] }>('/api/candidate/saved-jobs', { requireAuth: true }),
        apiFetch<{ applications: Application[] }>('/api/candidate/applications', { requireAuth: true }),
        apiFetch<{ alerts: JobAlert[] }>('/api/candidate/alerts', { requireAuth: true }),
        apiFetch<{ stories: SuccessStory[] }>('/api/my/success-stories', { requireAuth: true }),
      ]);
      if (profRes.candidateProfile) {
        setCand(profRes.candidateProfile);
        setStoryCountry((prev) => prev || profRes.candidateProfile?.country || '');
      }
      setSavedJobs(savedRes.savedJobs || []);
      setApplications(appsRes.applications || []);
      setAlerts(alertsRes.alerts || []);
      setMyStories(storiesRes.stories || []);
      setFullName(profile?.full_name || '');
      setStoryAuthorName((prev) => prev || profile?.full_name || '');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to load candidate data.');
    } finally {
      setLoading(false);
    }
  }, [profile?.full_name]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const saveCandidateProfile = async (nextState?: Partial<CandidateProfile>, customNotice?: string) => {
    setStatusMessage(null);
    setErrorMessage(null);
    setSavingProfile(true);
    try {
      const merged = { ...cand, ...nextState, full_name: fullName };
      const res = await apiFetch<{ candidateProfile: CandidateProfile }>('/api/candidate/profile', {
        method: 'PUT',
        requireAuth: true,
        body: JSON.stringify(merged),
      });
      setCand(res.candidateProfile);
      await refreshProfile();
      setStatusMessage(customNotice || 'Candidate profile saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (file: File) => {
    if (!supabase || !user) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const check = validateImageFile(file, 'Profile photo');
    if (!check.valid) {
      setErrorMessage(check.error || 'Invalid profile photo.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${user.id}/${Date.now()}-${safeName}`;
      const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true });
      if (error) throw new Error(error.message);
      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path);
      await apiFetch('/api/candidate/profile', {
        method: 'PUT',
        requireAuth: true,
        body: JSON.stringify({ ...cand, full_name: fullName, avatar_url: pub.publicUrl }),
      });
      await refreshProfile();
      setStatusMessage('Profile photo updated.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to upload profile photo.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleResumeUpload = async (file: File) => {
    if (!supabase || !user) return;
    setErrorMessage(null);
    setStatusMessage(null);
    const check = validateResumeFile(file);
    if (!check.valid) {
      setErrorMessage(check.error || 'Invalid resume file.');
      return;
    }

    setUploadingResume(true);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${user.id}/${Date.now()}-${safeName}`;
      const { error } = await supabase.storage.from('resumes').upload(path, file, { upsert: true });
      if (error) throw new Error(error.message);
      await saveCandidateProfile({ resume_path: path, resume_filename: file.name }, 'Resume uploaded and saved.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to upload resume.');
    } finally {
      setUploadingResume(false);
    }
  };

  const handlePreviewResume = async () => {
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ url: string }>('/api/candidate/resume-url', { requireAuth: true });
      const link = document.createElement('a');
      link.href = res.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to generate download link.');
    }
  };

  const handleDeleteResume = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setDeletingResume(true);
    try {
      const res = await apiFetch<{ candidateProfile: CandidateProfile }>('/api/candidate/resume', {
        method: 'DELETE',
        requireAuth: true,
      });
      if (res.candidateProfile) {
        setCand(res.candidateProfile);
      } else {
        setCand((prev) => ({ ...prev, resume_path: null, resume_filename: null }));
      }
      setStatusMessage('Stored resume deleted.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete stored resume.');
    } finally {
      setDeletingResume(false);
    }
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ alert: JobAlert }>('/api/candidate/alerts', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          title: alertTitle,
          keyword: alertKeyword,
          category: alertCategory,
          country: alertCountry,
          workplace_type: alertWorkplace,
          frequency: alertFrequency,
        }),
      });
      setAlerts((prev) => [res.alert, ...prev]);
      setAlertTitle('');
      setAlertKeyword('');
      setStatusMessage('Job alert created.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to create job alert.');
    }
  };

  const handleDeleteAlert = async (id: string) => {
    setErrorMessage(null);
    try {
      await apiFetch(`/api/candidate/alerts/${id}`, { method: 'DELETE', requireAuth: true });
      setAlerts((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete job alert.');
    }
  };

  const handleWithdrawApp = async (id: string) => {
    setErrorMessage(null);
    try {
      const res = await apiFetch<{ application: Application }>(`/api/candidate/applications/${id}/withdraw`, {
        method: 'PATCH',
        requireAuth: true,
      });
      setApplications((prev) => prev.map((a) => (a.id === id ? { ...a, status: res.application.status } : a)));
      setStatusMessage('Application withdrawn.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to withdraw application.');
    }
  };

  const handleRemoveSaved = async (jobId: string) => {
    setErrorMessage(null);
    try {
      await apiFetch(`/api/candidate/saved-jobs/${jobId}`, { method: 'DELETE', requireAuth: true });
      setSavedJobs((prev) => prev.filter((s) => s.job_id !== jobId));
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to remove saved job.');
    }
  };

  const addExperience = () => {
    const item: ExperienceItem = {
      id: crypto.randomUUID(),
      title: '',
      company: '',
      location: '',
      startDate: '',
      endDate: '',
      current: false,
      description: '',
    };
    setCand((prev) => ({ ...prev, experience: [...prev.experience, item] }));
  };

  const addEducation = () => {
    const item: EducationItem = {
      id: crypto.randomUUID(),
      school: '',
      degree: '',
      field: '',
      startYear: '',
      endYear: '',
    };
    setCand((prev) => ({ ...prev, education: [...prev.education, item] }));
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || newPassword.length < 8) {
      setErrorMessage('Password must be at least 8 characters.');
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) setErrorMessage(error.message);
    else {
      setNewPassword('');
      setStatusMessage('Password updated successfully.');
    }
  };

  const togglePreferredCategory = (categoryName: string) => {
    setCand((prev) => {
      const current = prev.preferred_categories || [];
      const exists = current.includes(categoryName);
      return {
        ...prev,
        preferred_categories: exists
          ? current.filter((c) => c !== categoryName)
          : [...current, categoryName],
      };
    });
  };

  const handleSubmitStory = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setSubmittingStory(true);
    try {
      const res = await apiFetch<{ story: SuccessStory }>('/api/success-stories', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          author_name: storyAuthorName,
          country: storyCountry,
          job_role: storyJobRole,
          company_name: storyCompanyName,
          quote: storyQuote,
          photo_url: storyPhotoPermission ? profile?.avatar_url || null : null,
          photo_permission: storyPhotoPermission,
          publish_permission: storyPublishPermission,
        }),
      });
      setMyStories((prev) => [res.story, ...prev]);
      setStoryJobRole('');
      setStoryCompanyName('');
      setStoryQuote('');
      setStoryPublishPermission(false);
      setStatusMessage('Success story submitted for admin review.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to submit success story.');
    } finally {
      setSubmittingStory(false);
    }
  };

  const handleDeleteStory = async (id: string) => {
    setErrorMessage(null);
    try {
      await apiFetch(`/api/my/success-stories/${id}`, { method: 'DELETE', requireAuth: true });
      setMyStories((prev) => prev.filter((s) => s.id !== id));
      setStatusMessage('Success story removed.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to delete success story.');
    }
  };

  const navItems: { id: CandidateTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: Briefcase },
    { id: 'profile', label: 'Profile & Photo', icon: User },
    { id: 'resume', label: 'Resume / CV', icon: FileText },
    { id: 'experience', label: 'Skills & History', icon: Plus },
    { id: 'saved', label: 'Saved Jobs', icon: Bookmark },
    { id: 'applications', label: 'Applications', icon: Briefcase },
    { id: 'alerts', label: 'Job Alerts', icon: Bell },
    { id: 'story', label: 'Success Story', icon: Award },
    { id: 'settings', label: 'Account Settings', icon: Settings },
  ];

  return (
    <div className="bg-slate-50 min-h-screen">
      <SeoHead
        title="Candidate Dashboard"
        description="Manage your international candidate profile, resume, saved jobs, applications, and job alerts."
        path="/candidate"
        noIndex
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8 items-start">
          {/* Sidebar */}
          <aside className="w-full lg:w-64 shrink-0 rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="px-3 py-3 border-b border-slate-100 flex items-center gap-3">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={profile.full_name} referrerPolicy="no-referrer" className="h-10 w-10 rounded-full object-cover border border-slate-200" />
              ) : (
                <div className="h-10 w-10 rounded-full bg-navy-900 text-white text-xs font-bold flex items-center justify-center">
                  {(profile?.full_name || 'CN').slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-navy-900 truncate">{profile?.full_name || 'Candidate'}</p>
                <p className="text-xs text-slate-500 truncate">{profile?.email}</p>
              </div>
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
                      active ? 'bg-violet-50 text-violet-700 font-semibold' : 'text-slate-600 hover:bg-slate-50 hover:text-navy-900'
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
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>

          {/* Main Workspace */}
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
                        <p className="text-xs font-medium text-slate-500">Applications Submitted</p>
                        <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-navy-900">
                          {applications.length}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-white p-5">
                        <p className="text-xs font-medium text-slate-500">Saved Vacancies</p>
                        <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-navy-900">
                          {savedJobs.length}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-200 bg-white p-5">
                        <p className="text-xs font-medium text-slate-500">Active Job Alerts</p>
                        <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-navy-900">
                          {alerts.length}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                      <h1 className="text-xl font-bold text-navy-900">Profile Readiness</h1>
                      <p className="text-sm text-slate-600">
                        Keep your headline, CV, skills, and relocation preferences updated so employers reviewing your applications have complete context.
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => setTab('profile')}
                          className="px-4 py-2 rounded-lg bg-violet-600 text-white text-sm font-semibold"
                        >
                          Edit Profile
                        </button>
                        <button
                          type="button"
                          onClick={() => setTab('resume')}
                          className="px-4 py-2 rounded-lg border border-slate-200 text-navy-900 text-sm font-semibold"
                        >
                          {cand.resume_filename ? 'Manage CV' : 'Upload CV'}
                        </button>
                        <Link
                          to="/jobs"
                          className="px-4 py-2 rounded-lg border border-slate-200 text-navy-900 text-sm font-semibold"
                        >
                          Browse Open Jobs
                        </Link>
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'profile' && (
                  <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
                    <h1 className="text-xl font-bold text-navy-900">Candidate Profile &amp; Photo</h1>

                    <div className="flex items-center gap-4">
                      <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-navy-900 cursor-pointer hover:border-violet-500">
                        <Upload className="h-4 w-4 text-violet-700" />
                        <span>{uploadingAvatar ? 'Uploading Photo...' : 'Upload Profile Photo (JPG/PNG/WEBP, max 2 MB)'}</span>
                        <input
                          type="file"
                          disabled={uploadingAvatar}
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleAvatarUpload(f);
                            e.target.value = '';
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Professional Headline</label>
                        <input
                          type="text"
                          value={cand.headline}
                          onChange={(e) => setCand({ ...cand, headline: e.target.value })}
                          placeholder="e.g. Senior Cloud Infrastructure Engineer"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                        <select
                          value={cand.country}
                          onChange={(e) => setCand({ ...cand, country: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                        >
                          <option value="">Select Country</option>
                          {countries.map((c) => (
                            <option key={c.iso_code || c.id} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                        <input
                          type="text"
                          value={cand.city}
                          onChange={(e) => setCand({ ...cand, city: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Phone (Optional)</label>
                        <input
                          type="tel"
                          value={cand.phone}
                          onChange={(e) => setCand({ ...cand, phone: e.target.value })}
                          placeholder="+44 ..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">LinkedIn URL</label>
                        <input
                          type="url"
                          value={cand.linkedin_url}
                          onChange={(e) => setCand({ ...cand, linkedin_url: e.target.value })}
                          placeholder="https://linkedin.com/in/..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Portfolio / Website</label>
                        <input
                          type="url"
                          value={cand.portfolio_url}
                          onChange={(e) => setCand({ ...cand, portfolio_url: e.target.value })}
                          placeholder="https://..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Summary / Bio</label>
                      <textarea
                        rows={4}
                        value={cand.bio}
                        onChange={(e) => setCand({ ...cand, bio: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                      />
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-700">Preferred Industries</p>
                      <div className="flex flex-wrap gap-2">
                        {categories.map((cat) => {
                          const selected = (cand.preferred_categories || []).includes(cat.name);
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => togglePreferredCategory(cat.name)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                                selected
                                  ? 'border-violet-600 bg-violet-50 text-violet-700 font-semibold'
                                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                              }`}
                            >
                              {cat.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-6">
                      <label className="flex items-center gap-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={cand.open_to_relocation}
                          onChange={(e) => setCand({ ...cand, open_to_relocation: e.target.checked })}
                        />
                        <span>Open to international relocation</span>
                      </label>
                      <label className="flex items-center gap-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={cand.visa_sponsorship_needed}
                          onChange={(e) => setCand({ ...cand, visa_sponsorship_needed: e.target.checked })}
                        />
                        <span>Require visa sponsorship for relocation</span>
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={savingProfile}
                      onClick={() => saveCandidateProfile()}
                      className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold"
                    >
                      {savingProfile ? 'Saving Profile...' : 'Save Profile'}
                    </button>
                  </div>
                )}

                {tab === 'resume' && (
                  <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
                    <h1 className="text-xl font-bold text-navy-900">Resume / CV Management</h1>
                    <p className="text-sm text-slate-600">
                      Accepted formats: PDF, DOC, or DOCX up to 5 MB. Files are stored privately in Supabase Storage and shared via time-limited signed links only when you apply.
                    </p>
                    {cand.resume_filename ? (
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-navy-900">{cand.resume_filename}</p>
                          <p className="text-xs text-slate-500">Ready for one-click job applications</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handlePreviewResume}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-navy-900 hover:border-violet-500"
                          >
                            <Download className="h-3.5 w-3.5 text-violet-700" />
                            <span>Download / View</span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingResume}
                            onClick={handleDeleteResume}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-white text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>{deletingResume ? 'Removing...' : 'Delete CV'}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">No resume uploaded yet.</p>
                    )}

                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold cursor-pointer">
                      <Upload className="h-4 w-4" />
                      <span>
                        {uploadingResume
                          ? 'Uploading Resume...'
                          : cand.resume_filename
                          ? 'Replace Resume / CV'
                          : 'Upload Resume / CV'}
                      </span>
                      <input
                        type="file"
                        disabled={uploadingResume}
                        accept=".pdf,.doc,.docx"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleResumeUpload(f);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}

                {tab === 'experience' && (
                  <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-8">
                    <div className="space-y-4">
                      <h1 className="text-xl font-bold text-navy-900">Skills, Experience &amp; Education</h1>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={skillInput}
                          onChange={(e) => setSkillInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (!skillInput.trim()) return;
                              setCand((p) => ({ ...p, skills: Array.from(new Set([...p.skills, skillInput.trim()])) }));
                              setSkillInput('');
                            }
                          }}
                          placeholder="Add a skill (e.g. TypeScript, IFRS Accounting, Supply Chain)"
                          className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!skillInput.trim()) return;
                            setCand((p) => ({ ...p, skills: Array.from(new Set([...p.skills, skillInput.trim()])) }));
                            setSkillInput('');
                          }}
                          className="px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold"
                        >
                          Add Skill
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {cand.skills.map((skill) => (
                          <button
                            key={skill}
                            type="button"
                            onClick={() => setCand((p) => ({ ...p, skills: p.skills.filter((s) => s !== skill) }))}
                            className="px-3 py-1 rounded-md border border-slate-200 bg-slate-50 text-xs font-medium text-navy-900 hover:border-rose-300"
                          >
                            {skill} ×
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4 pt-6 border-t border-slate-100">
                      <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-navy-900">Work Experience</h2>
                        <button type="button" onClick={addExperience} className="text-xs font-semibold text-violet-700 hover:underline">
                          + Add Role
                        </button>
                      </div>
                      {cand.experience.map((exp, idx) => (
                        <div key={exp.id} className="rounded-lg border border-slate-200 p-4 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              placeholder="Job Title"
                              value={exp.title}
                              onChange={(e) => {
                                const next = [...cand.experience];
                                next[idx] = { ...exp, title: e.target.value };
                                setCand({ ...cand, experience: next });
                              }}
                              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
                            />
                            <input
                              placeholder="Company"
                              value={exp.company}
                              onChange={(e) => {
                                const next = [...cand.experience];
                                next[idx] = { ...exp, company: e.target.value };
                                setCand({ ...cand, experience: next });
                              }}
                              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
                            />
                            <input
                              placeholder="Location"
                              value={exp.location}
                              onChange={(e) => {
                                const next = [...cand.experience];
                                next[idx] = { ...exp, location: e.target.value };
                                setCand({ ...cand, experience: next });
                              }}
                              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
                            />
                            <div className="flex gap-2 items-center">
                              <input
                                placeholder="Start (e.g. 2022)"
                                value={exp.startDate}
                                onChange={(e) => {
                                  const next = [...cand.experience];
                                  next[idx] = { ...exp, startDate: e.target.value };
                                  setCand({ ...cand, experience: next });
                                }}
                                className="w-1/2 px-3 py-2 rounded-lg border border-slate-200 text-sm"
                              />
                              <input
                                placeholder={exp.current ? 'Present' : 'End'}
                                disabled={exp.current}
                                value={exp.current ? 'Present' : exp.endDate}
                                onChange={(e) => {
                                  const next = [...cand.experience];
                                  next[idx] = { ...exp, endDate: e.target.value };
                                  setCand({ ...cand, experience: next });
                                }}
                                className="w-1/2 px-3 py-2 rounded-lg border border-slate-200 text-sm disabled:bg-slate-50"
                              />
                            </div>
                          </div>
                          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                            <input
                              type="checkbox"
                              checked={Boolean(exp.current)}
                              onChange={(e) => {
                                const next = [...cand.experience];
                                next[idx] = { ...exp, current: e.target.checked };
                                setCand({ ...cand, experience: next });
                              }}
                            />
                            <span>I currently work in this role</span>
                          </label>
                          <textarea
                            rows={2}
                            placeholder="Key achievements and scope..."
                            value={exp.description}
                            onChange={(e) => {
                              const next = [...cand.experience];
                              next[idx] = { ...exp, description: e.target.value };
                              setCand({ ...cand, experience: next });
                            }}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => setCand({ ...cand, experience: cand.experience.filter((x) => x.id !== exp.id) })}
                            className="text-xs text-rose-600 hover:underline"
                          >
                            Remove Entry
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-4 pt-6 border-t border-slate-100">
                      <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-navy-900">Education</h2>
                        <button type="button" onClick={addEducation} className="text-xs font-semibold text-violet-700 hover:underline">
                          + Add Degree
                        </button>
                      </div>
                      {cand.education.map((edu, idx) => (
                        <div key={edu.id} className="rounded-lg border border-slate-200 p-4 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <input
                              placeholder="Institution"
                              value={edu.school}
                              onChange={(e) => {
                                const next = [...cand.education];
                                next[idx] = { ...edu, school: e.target.value };
                                setCand({ ...cand, education: next });
                              }}
                              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
                            />
                            <input
                              placeholder="Degree (e.g. MSc, BSc)"
                              value={edu.degree}
                              onChange={(e) => {
                                const next = [...cand.education];
                                next[idx] = { ...edu, degree: e.target.value };
                                setCand({ ...cand, education: next });
                              }}
                              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
                            />
                            <input
                              placeholder="Field of Study"
                              value={edu.field}
                              onChange={(e) => {
                                const next = [...cand.education];
                                next[idx] = { ...edu, field: e.target.value };
                                setCand({ ...cand, education: next });
                              }}
                              className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
                            />
                            <div className="flex gap-2">
                              <input
                                placeholder="Start Year"
                                value={edu.startYear}
                                onChange={(e) => {
                                  const next = [...cand.education];
                                  next[idx] = { ...edu, startYear: e.target.value };
                                  setCand({ ...cand, education: next });
                                }}
                                className="w-1/2 px-3 py-2 rounded-lg border border-slate-200 text-sm"
                              />
                              <input
                                placeholder="End Year"
                                value={edu.endYear}
                                onChange={(e) => {
                                  const next = [...cand.education];
                                  next[idx] = { ...edu, endYear: e.target.value };
                                  setCand({ ...cand, education: next });
                                }}
                                className="w-1/2 px-3 py-2 rounded-lg border border-slate-200 text-sm"
                              />
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setCand({ ...cand, education: cand.education.filter((x) => x.id !== edu.id) })}
                            className="text-xs text-rose-600 hover:underline"
                          >
                            Remove Education
                          </button>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={savingProfile}
                      onClick={() => saveCandidateProfile(undefined, 'Qualifications saved.')}
                      className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold"
                    >
                      {savingProfile ? 'Saving Qualifications...' : 'Save Qualifications'}
                    </button>
                  </div>
                )}

                {tab === 'saved' && (
                  <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                    <h1 className="text-xl font-bold text-navy-900">Saved Jobs ({savedJobs.length})</h1>
                    {savedJobs.length === 0 ? (
                      <p className="text-sm text-slate-600">
                        You have not bookmarked any roles yet.{' '}
                        <Link to="/jobs" className="text-violet-700 font-semibold underline">
                          Browse jobs
                        </Link>
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {savedJobs.map((s) => (
                          <div key={s.id} className="py-4 flex items-center justify-between gap-4">
                            <div>
                              <Link
                                to={`/jobs/${s.job?.slug || s.job_id}`}
                                className="text-base font-bold text-navy-900 hover:text-violet-700"
                              >
                                {s.job?.title || 'Job Opening'}
                              </Link>
                              <p className="text-xs text-slate-500">
                                {s.job?.company?.name} · {s.job?.country} · {s.job?.workplace_type}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveSaved(s.job_id)}
                              className="text-xs font-medium text-rose-600 hover:underline"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {tab === 'applications' && (
                  <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                    <h1 className="text-xl font-bold text-navy-900">Application Tracker ({applications.length})</h1>
                    {applications.length === 0 ? (
                      <p className="text-sm text-slate-600">No applications submitted yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-slate-200 text-xs text-slate-500">
                            <tr>
                              <th className="py-3 pr-4">Role</th>
                              <th className="py-3 pr-4">Company</th>
                              <th className="py-3 pr-4">Applied</th>
                              <th className="py-3 pr-4">Status</th>
                              <th className="py-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {applications.map((app) => (
                              <tr key={app.id}>
                                <td className="py-3 pr-4 font-semibold text-navy-900">
                                  <Link to={`/jobs/${app.job?.slug || app.job_id}`} className="hover:text-violet-700">
                                    {app.job?.title || 'Role'}
                                  </Link>
                                </td>
                                <td className="py-3 pr-4 text-slate-600">{app.job?.company?.name || 'Employer'}</td>
                                <td className="py-3 pr-4 font-mono tabular-nums text-xs text-slate-500">
                                  {new Date(app.created_at).toLocaleDateString()}
                                </td>
                                <td className="py-3 pr-4 capitalize font-semibold text-violet-700">{app.status}</td>
                                <td className="py-3 text-right">
                                  {app.status !== 'withdrawn' && (
                                    <button
                                      type="button"
                                      onClick={() => handleWithdrawApp(app.id)}
                                      className="text-xs font-medium text-rose-600 hover:underline"
                                    >
                                      Withdraw
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {tab === 'alerts' && (
                  <div className="space-y-6">
                    <form onSubmit={handleCreateAlert} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                      <h1 className="text-xl font-bold text-navy-900">Create Job Alert</h1>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <input
                          required
                          placeholder="Alert Name (e.g. Remote Design EU)"
                          value={alertTitle}
                          onChange={(e) => setAlertTitle(e.target.value)}
                          className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                        <input
                          placeholder="Keyword"
                          value={alertKeyword}
                          onChange={(e) => setAlertKeyword(e.target.value)}
                          className="px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                        <select
                          value={alertCategory}
                          onChange={(e) => setAlertCategory(e.target.value)}
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                        >
                          <option value="">Any Category</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                        <select
                          value={alertCountry}
                          onChange={(e) => setAlertCountry(e.target.value)}
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                        >
                          <option value="">Any Country</option>
                          {countries.map((c) => (
                            <option key={c.iso_code || c.id} value={c.name}>{c.name}</option>
                          ))}
                        </select>
                        <select
                          value={alertWorkplace}
                          onChange={(e) => setAlertWorkplace(e.target.value)}
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                        >
                          <option value="">Any Mode</option>
                          <option value="remote">Remote</option>
                          <option value="hybrid">Hybrid</option>
                          <option value="on-site">On-site</option>
                        </select>
                        <select
                          value={alertFrequency}
                          onChange={(e) => setAlertFrequency(e.target.value as 'daily' | 'weekly')}
                          className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                        >
                          <option value="daily">Daily Digest</option>
                          <option value="weekly">Weekly Digest</option>
                        </select>
                      </div>
                      <button type="submit" className="px-5 py-2 rounded-lg bg-violet-600 text-white text-sm font-semibold">
                        Save Job Alert
                      </button>
                    </form>

                    <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
                      <h2 className="text-base font-bold text-navy-900">Active Alerts ({alerts.length})</h2>
                      {alerts.length === 0 ? (
                        <p className="text-sm text-slate-600">No active alerts configured.</p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {alerts.map((al) => (
                            <div key={al.id} className="py-3 flex items-center justify-between gap-4">
                              <div>
                                <p className="text-sm font-bold text-navy-900">{al.title}</p>
                                <p className="text-xs text-slate-500">
                                  {al.category || 'All Categories'} · {al.country || 'Worldwide'} · {al.frequency}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteAlert(al.id)}
                                className="text-rose-600 hover:text-rose-700"
                                aria-label="Delete alert"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {tab === 'story' && (
                  <div className="space-y-6">
                    <form onSubmit={handleSubmitStory} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
                      <div>
                        <h1 className="text-xl font-bold text-navy-900">Share Your Hiring Success Story</h1>
                        <p className="mt-1 text-sm text-slate-600">
                          Landed an international or remote role through WORKGLOBE? Submit your experience for admin verification.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Display Name</label>
                          <input
                            type="text"
                            required
                            value={storyAuthorName}
                            onChange={(e) => setStoryAuthorName(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                          <select
                            required
                            value={storyCountry}
                            onChange={(e) => setStoryCountry(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
                          >
                            <option value="">Select Country</option>
                            {countries.map((c) => (
                              <option key={c.iso_code || c.id} value={c.name}>{c.name}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Hired Job Role</label>
                          <input
                            type="text"
                            required
                            value={storyJobRole}
                            onChange={(e) => setStoryJobRole(e.target.value)}
                            placeholder="e.g. Product Manager"
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Company (Optional)</label>
                          <input
                            type="text"
                            value={storyCompanyName}
                            onChange={(e) => setStoryCompanyName(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Your Experience (20–600 characters)
                        </label>
                        <textarea
                          rows={4}
                          required
                          minLength={20}
                          maxLength={600}
                          value={storyQuote}
                          onChange={(e) => setStoryQuote(e.target.value)}
                          placeholder="Share how your cross-border search or application worked..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                      </div>

                      <div className="space-y-2.5 pt-2 border-t border-slate-100">
                        <label className="flex items-start gap-2.5 text-xs text-slate-700">
                          <input
                            type="checkbox"
                            required
                            checked={storyPublishPermission}
                            onChange={(e) => setStoryPublishPermission(e.target.checked)}
                            className="mt-0.5"
                          />
                          <span>
                            I confirm this story is genuine and grant permission for WORKGLOBE to publish my name, role, country, and feedback once approved by an administrator.
                          </span>
                        </label>
                        <label className="flex items-start gap-2.5 text-xs text-slate-700">
                          <input
                            type="checkbox"
                            checked={storyPhotoPermission}
                            onChange={(e) => setStoryPhotoPermission(e.target.checked)}
                            className="mt-0.5"
                          />
                          <span>
                            Also publish my uploaded Supabase profile photo ({profile?.avatar_url ? 'photo ready' : 'upload one in Profile & Photo first'}) alongside my story.
                          </span>
                        </label>
                      </div>

                      <button
                        type="submit"
                        disabled={submittingStory}
                        className="px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-semibold"
                      >
                        {submittingStory ? 'Submitting...' : 'Submit Story for Approval'}
                      </button>
                    </form>

                    <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
                      <h2 className="text-base font-bold text-navy-900">Your Submitted Stories ({myStories.length})</h2>
                      {myStories.length === 0 ? (
                        <p className="text-sm text-slate-600">You have not submitted a success story yet.</p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {myStories.map((st) => (
                            <div key={st.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                              <div className="space-y-1">
                                <p className="text-sm font-bold text-navy-900">
                                  {st.job_role}{st.company_name ? ` at ${st.company_name}` : ''} · {st.country}
                                </p>
                                <p className="text-xs text-slate-600">&ldquo;{st.quote}&rdquo;</p>
                                <p className="text-xs text-slate-500">
                                  Status: <span className="font-semibold uppercase text-violet-700">{st.status}</span>
                                  {st.admin_notes ? ` · Note: ${st.admin_notes}` : ''}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleDeleteStory(st.id)}
                                className="text-xs font-semibold text-rose-600 hover:underline self-start shrink-0"
                              >
                                Delete
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {tab === 'settings' && (
                  <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
                    <h1 className="text-xl font-bold text-navy-900">Account Settings</h1>
                    <form onSubmit={handlePasswordUpdate} className="max-w-md space-y-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Update Password (min 8 characters)
                        </label>
                        <input
                          type="password"
                          minLength={8}
                          required
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                        />
                      </div>
                      <button type="submit" className="px-4 py-2 rounded-lg bg-navy-900 text-white text-sm font-semibold">
                        Change Password
                      </button>
                    </form>
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
