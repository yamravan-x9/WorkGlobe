import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  Globe2,
  MapPin,
  MessageSquarePlus,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { SeoHead } from '../components/SeoHead.tsx';
import { AdSenseUnit } from '../components/AdSenseUnit.tsx';
import { PlatformReviewsSection } from '../components/PlatformReviewsSection.tsx';
import { JobCard } from '../components/JobCard.tsx';
import { BackendSetupNotice } from '../components/BackendSetupNotice.tsx';
import { AnimatedCounter, Reveal } from '../components/MotionPrimitives.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { CAREER_ADVICE_ARTICLES } from '../data/taxonomy.ts';
import { apiFetch } from '../lib/api.ts';
import { supabase } from '../lib/supabase.ts';
import { useMarketplaceTaxonomy } from '../lib/useMarketplaceTaxonomy.ts';
import { validateImageFile } from '../lib/uploadValidation.ts';
import type { JobListing, SuccessStory, VerifiedPlacementStats } from '../types/workglobe.ts';
import heroGlobalWorkplaceImage from '../assets/images/hero_global_workplace_1797058552282.jpg';
import remoteWorkspaceImage from '../assets/images/remote_workspace_editorial_1797058552258.jpg';
import internationalHubImage from '../assets/images/global_hub_singapore_1797058555082.jpg';
import careerAdviceImage from '../assets/images/career_advice_interview_1797058553385.jpg';

const LOCAL_HERO_IMAGE_PATHS: Record<string, string> = {
  '/src/assets/images/hero_global_workplace_1797058552282.jpg': heroGlobalWorkplaceImage,
  '/src/assets/images/remote_workspace_editorial_1797058552258.jpg': remoteWorkspaceImage,
  '/src/assets/images/global_hub_singapore_1797058555082.jpg': internationalHubImage,
  '/src/assets/images/career_advice_interview_1797058553385.jpg': careerAdviceImage,
};

function resolveHeroImageUrl(value: string): string {
  return LOCAL_HERO_IMAGE_PATHS[value] || value || heroGlobalWorkplaceImage;
}

const CATEGORY_IMAGE_MATCHERS: Array<[RegExp, string]> = [
  [/tech|software|data|artificial intelligence|cyber|information technology/i, 'photo-1518770660439-4636190af475'],
  [/health|medical|nurs|pharma|care/i, 'photo-1576091160399-112ba8d25d1d'],
  [/financ|bank|account|insurance/i, 'photo-1460925895917-afdab827c52f'],
  [/engineer|manufactur|industrial|mechanic/i, 'photo-1581091226825-a6a2a5aee158'],
  [/hospital|hotel|travel|tourism|restaurant|food/i, 'photo-1517248135467-4c7edcad34c4'],
  [/market|media|advertis|content|communication/i, 'photo-1552664730-d307ca884978'],
  [/logistic|supply|warehouse|transport|aviation/i, 'photo-1586528116311-ad8dd3c8310d'],
  [/educat|teach|train|research/i, 'photo-1503676260728-1c00da094a0b'],
  [/sales|business|management|human resource|hr/i, 'photo-1556761175-b413da4baf72'],
  [/construct|architect|real estate|property/i, 'photo-1504307651254-35680f356dfd'],
  [/design|creative|art|fashion/i, 'photo-1558655146-9f40138edfeb'],
  [/customer|support|service|admin|office/i, 'photo-1521737711867-e3b97375f902'],
];
function getCategoryImage(categoryName: string): string {
  const match = CATEGORY_IMAGE_MATCHERS.find(([pattern]) => pattern.test(categoryName));
  const photo = match?.[1] || 'photo-1521737711867-e3b97375f902';
  return `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=900&q=82`;
}

function StoryAvatar({ name, photoUrl }: { name: string; photoUrl: string | null }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (photoUrl && !imgFailed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="h-12 w-12 rounded-full object-cover border border-slate-200 shrink-0"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="h-12 w-12 rounded-full bg-navy-900 text-white text-sm font-bold flex items-center justify-center shrink-0"
    >
      {name
        .split(/\s+/)
        .map((part) => part[0] || '')
        .join('')
        .slice(0, 2)
        .toUpperCase() || 'WG'}
    </div>
  );
}

function GlobalGlobeVisual({ countriesCount, categoriesCount }: { countriesCount: number; categoriesCount: number }) {
  return (
    <div className="wg-globe-panel relative isolate flex min-h-[390px] items-center justify-center overflow-hidden rounded-[2rem] border border-cyan-200/15 bg-[#06111f] px-5 py-8 shadow-[0_35px_100px_-35px_rgba(6,182,212,.45)] sm:min-h-[450px]">
      <div className="wg-globe-aurora" aria-hidden="true" />
      <div className="wg-globe-grid" aria-hidden="true" />
      <div className="wg-globe-stage" aria-label="Animated illustration of a connected global job marketplace" role="img">
        <div className="wg-globe-orbit wg-globe-orbit-one" />
        <div className="wg-globe-orbit wg-globe-orbit-two" />
        <div className="wg-globe-sphere">
          <svg viewBox="0 0 320 320" className="h-full w-full" aria-hidden="true">
            <defs>
              <radialGradient id="wgEarthFill" cx="34%" cy="28%" r="76%">
                <stop offset="0%" stopColor="#1e7890" />
                <stop offset="48%" stopColor="#10506e" />
                <stop offset="100%" stopColor="#071a35" />
              </radialGradient>
              <linearGradient id="wgLandFill" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#9af4e8" />
                <stop offset="100%" stopColor="#22a6c4" />
              </linearGradient>
              <clipPath id="wgEarthClip"><circle cx="160" cy="160" r="148" /></clipPath>
              <filter id="wgGlow"><feGaussianBlur stdDeviation="3.5" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            </defs>
            <circle cx="160" cy="160" r="150" fill="url(#wgEarthFill)" stroke="#65e6ed" strokeOpacity=".75" strokeWidth="1.4" />
            <g clipPath="url(#wgEarthClip)" fill="none" stroke="#8debf2" strokeOpacity=".25">
              <ellipse cx="160" cy="160" rx="72" ry="148" />
              <ellipse cx="160" cy="160" rx="125" ry="148" />
              <ellipse cx="160" cy="160" rx="148" ry="52" />
              <ellipse cx="160" cy="160" rx="148" ry="103" />
              <path d="M12 160h296M22 105h276M22 215h276" />
            </g>
            <g clipPath="url(#wgEarthClip)" fill="url(#wgLandFill)" stroke="#b9fff4" strokeOpacity=".55" strokeWidth="1.2">
              <path d="M53 75l18-19 22-8 18 9 7 16-11 13-5 20-17 9-6 20-14 5-8-20-16-9-7-20zM112 137l17 3 15 19-4 25-11 17-7 36-13 20-10-21 1-28-12-21 4-28z" />
              <path d="M151 55l24-12 34 6 18 16 28 4 20 19-8 15-27 2-13 15-22-6-14 14-18-8-13 12-18-9-4-20-18-12 8-22zM190 143l24-8 19 12 10 22-11 17-5 34-16 31-15-12-8-28-13-17 3-27z" />
              <path d="M246 232l20-8 15 10-4 17-20 10-13-13z" />
            </g>
            <g fill="#c8fff7" filter="url(#wgGlow)">
              <circle cx="86" cy="100" r="4" /><circle cx="171" cy="105" r="4" /><circle cx="226" cy="144" r="4" /><circle cx="204" cy="213" r="4" /><circle cx="125" cy="180" r="3.5" />
            </g>
          </svg>
        </div>
        <span className="wg-globe-satellite wg-satellite-a" />
        <span className="wg-globe-satellite wg-satellite-b" />
        <span className="wg-globe-satellite wg-satellite-c" />
      </div>
      <div className="wg-globe-chip wg-globe-chip-top"><span className="wg-live-dot" /> GLOBAL NETWORK LIVE</div>
      <div className="wg-globe-chip wg-globe-chip-left"><strong>{countriesCount}+</strong><span>Markets</span></div>
      <div className="wg-globe-chip wg-globe-chip-right"><strong>{categoriesCount}+</strong><span>Career fields</span></div>
      <div className="absolute bottom-5 left-5 right-5 z-10 flex items-end justify-between gap-3 sm:bottom-7 sm:left-7 sm:right-7">
        <div><p className="text-[10px] font-bold uppercase tracking-[.24em] text-cyan-200">One planet. More possibilities.</p><p className="mt-1 text-lg font-bold text-white sm:text-xl">Your next move can be anywhere.</p></div>
        <Globe2 className="mb-1 h-7 w-7 shrink-0 text-cyan-200" />
      </div>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const { categories, countries } = useMarketplaceTaxonomy();
  const [keyword, setKeyword] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('');
  const [workplace, setWorkplace] = useState('');
  const [readinessCountry, setReadinessCountry] = useState('');
  const [readinessChecks, setReadinessChecks] = useState({
    resume: false,
    profile: false,
    passport: false,
    documents: false,
    workRights: false,
  });
  const readinessScore = Math.round((Object.values(readinessChecks).filter(Boolean).length / 5) * 100);
  const [siteContent, setSiteContent] = useState({ seo_title: 'WORKGLOBE – Jobs Without Borders | International Job Marketplace', seo_description: 'Discover verified international, remote, and visa-sponsored careers worldwide on WORKGLOBE. Connect with global employers and track applications.', hero_eyebrow: 'Jobs Without Borders.', hero_title: 'Global careers across international employers.', hero_description: 'Search remote roles, visa-sponsored opportunities, and regional careers in one structured marketplace.', hero_image_url: heroGlobalWorkplaceImage, hero_image_alt: 'International corporate atrium with global professionals collaborating', default_robots: 'index, follow', global_og_image: '' });

  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [totalApprovedJobs, setTotalApprovedJobs] = useState(0);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [configured, setConfigured] = useState(true);

  const [stories, setStories] = useState<SuccessStory[]>([]);
  const [placementStats, setPlacementStats] = useState<VerifiedPlacementStats>({
    totalVerifiedPlacements: 0,
    countriesCount: 0,
    countryBreakdown: [],
  });
  const [loadingStories, setLoadingStories] = useState(true);

  // Story submission modal state (available to authenticated users; guests route to sign-in)
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [storyAuthorName, setStoryAuthorName] = useState('');
  const [storyCountry, setStoryCountry] = useState('');
  const [storyJobRole, setStoryJobRole] = useState('');
  const [storyCompanyName, setStoryCompanyName] = useState('');
  const [storyQuote, setStoryQuote] = useState('');
  const [storyPhotoUrl, setStoryPhotoUrl] = useState<string | null>(null);
  const [storyPhotoPermission, setStoryPhotoPermission] = useState(false);
  const [storyPublishPermission, setStoryPublishPermission] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [submittingStory, setSubmittingStory] = useState(false);
  const [storyFeedback, setStoryFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (profile) {
      setStoryAuthorName((prev) => prev || profile.full_name || '');
      setStoryPhotoUrl((prev) => prev ?? profile.avatar_url ?? null);
    }
  }, [profile]);

  useEffect(() => {
    let active = true;

    fetch('/api/public/site-config').then(r => r.ok ? r.json() : Promise.reject()).then(data => { if (active && data.homepage) setSiteContent(prev => ({ ...prev, ...data.homepage })); }).catch(() => undefined);

    fetch('/api/jobs?limit=6')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setJobs((data.jobs || []).slice(0, 6));
        setTotalApprovedJobs(Number(data.total || 0));
        setConfigured(Boolean(data.configured));
      })
      .catch(() => {
        if (active) setJobs([]);
      })
      .finally(() => {
        if (active) setLoadingJobs(false);
      });

    fetch('/api/success-stories')
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setStories(Array.isArray(data.stories) ? data.stories : []);
        if (data.placementStats) {
          setPlacementStats({
            totalVerifiedPlacements: Number(data.placementStats.totalVerifiedPlacements || 0),
            countriesCount: Number(data.placementStats.countriesCount || 0),
            countryBreakdown: Array.isArray(data.placementStats.countryBreakdown)
              ? data.placementStats.countryBreakdown
              : [],
          });
        }
      })
      .catch(() => {
        if (active) setStories([]);
      })
      .finally(() => {
        if (active) setLoadingStories(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('q', keyword.trim());
    if (country) params.set('country', country);
    if (city.trim()) params.set('city', city.trim());
    if (category) params.set('category', category);
    if (workplace) params.set('workplace_type', workplace);
    navigate(`/jobs${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const handleOpenShareStory = () => {
    if (!user) {
      navigate('/login');
      return;
    }
    setStoryFeedback(null);
    setStoryModalOpen(true);
  };

  const handleStoryPhotoUpload = async (file: File) => {
    if (!supabase || !user) return;
    const validation = validateImageFile(file, 'Profile photo');
    if (!validation.valid) {
      setStoryFeedback({ type: 'error', text: validation.error || 'Invalid profile photo.' });
      return;
    }

    setUploadingPhoto(true);
    setStoryFeedback(null);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${user.id}/${Date.now()}-${safeName}`;
      const { error } = await supabase.storage.from('avatars').upload(path, file);
      if (error) throw new Error(error.message);
      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path);
      setStoryPhotoUrl(pub.publicUrl);
      setStoryPhotoPermission(true);
      await refreshProfile();
    } catch (err) {
      setStoryFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to upload profile photo.',
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmitStory = async (e: React.FormEvent) => {
    e.preventDefault();
    setStoryFeedback(null);
    setSubmittingStory(true);
    try {
      await apiFetch('/api/success-stories', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          author_name: storyAuthorName,
          country: storyCountry,
          job_role: storyJobRole,
          company_name: storyCompanyName,
          quote: storyQuote,
          photo_url: storyPhotoPermission ? storyPhotoUrl : null,
          photo_permission: storyPhotoPermission,
          publish_permission: storyPublishPermission,
        }),
      });
      setStoryFeedback({
        type: 'success',
        text: 'Thank you. Your story has been submitted for administrator review before publication.',
      });
      setStoryJobRole('');
      setStoryCompanyName('');
      setStoryQuote('');
      setStoryPublishPermission(false);
    } catch (err) {
      setStoryFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit your success story.',
      });
    } finally {
      setSubmittingStory(false);
    }
  };

  return (
    <div>
      <SeoHead
        title={siteContent.seo_title}
        description={siteContent.seo_description}
        path="/"
        siteSchema
      />
      <AdSenseUnit placement="homepage_mid" />

      {/* Hero Section: Balanced two-column architecture */}
      <section className="wg-home-hero relative bg-gradient-to-br from-navy-950 via-navy-950 to-[#12334a] text-white border-b border-navy-800 overflow-hidden">
        <img src={heroGlobalWorkplaceImage} alt="" aria-hidden="true" className="wg-home-hero-photo" />
        <div className="wg-home-hero-glow" aria-hidden="true" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16 lg:py-22">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
              <div className="space-y-5">
                <p className="wg-hero-eyebrow text-sm font-semibold text-cyan-200 tracking-wide">
                  {siteContent.hero_eyebrow}
                </p>
                <h1
                  className="font-extrabold tracking-tight text-white leading-[1.07]"
                  style={{ fontSize: 'clamp(2.65rem, 5.1vw, 5.1rem)', textWrap: 'balance', letterSpacing: '-0.055em' }}
                >
                  {siteContent.hero_title}
                </h1>
                <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                  {siteContent.hero_description}
                </p>
              </div>

              {/* Search Bar */}
              <div className="space-y-3.5">
                <form
                  onSubmit={handleSearch}
                  className="wg-home-search bg-white rounded-xl p-2.5 sm:p-3 text-slate-900 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 border border-slate-200/90 shadow-lg shadow-navy-950/30"
                >
                  <div className="lg:col-span-4 flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 focus-within:border-violet-600 focus-within:bg-white transition-colors">
                    <Search className="h-4 w-4 text-slate-400 shrink-0" />
                    <input
                      type="text"
                      value={keyword}
                      onChange={(e) => setKeyword(e.target.value)}
                      placeholder="Role, skill, or job title"
                      aria-label="Job keyword"
                      className="w-full bg-transparent text-sm text-navy-900 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      aria-label="Country"
                      className="w-full h-full min-h-11 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-navy-900 focus:outline-none focus:border-cyan-500 focus:bg-white transition-colors"
                    >
                      <option value="">All Countries</option>
                      {countries.map((c) => (
                        <option key={c.iso_code || c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-2">
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Any city"
                      aria-label="City or location"
                      className="w-full h-full min-h-11 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-navy-900 placeholder:text-slate-400 focus:outline-none focus:border-violet-600 focus:bg-white transition-colors"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      aria-label="Job category"
                      className="w-full h-full min-h-11 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-navy-900 focus:outline-none focus:border-violet-600 focus:bg-white transition-colors"
                    >
                      <option value="">All job types</option>
                      {categories.map((item) => (
                        <option key={item.id} value={item.name}>{item.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-1">
                    <select
                      value={workplace}
                      onChange={(e) => setWorkplace(e.target.value)}
                      aria-label="Workplace type"
                      className="w-full h-full min-h-11 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-navy-900 focus:outline-none focus:border-violet-600 focus:bg-white transition-colors"
                    >
                      <option value="">Any mode</option>
                      <option value="remote">Remote</option>
                      <option value="hybrid">Hybrid</option>
                      <option value="on-site">On-site</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="lg:col-span-1 px-3 py-2.5 rounded-lg bg-gradient-to-r from-cyan-300 via-cyan-200 to-violet-300 hover:brightness-105 active:scale-[0.99] text-slate-950 text-sm font-bold transition-[background-color,transform] duration-150 whitespace-nowrap cursor-pointer"
                  >
                    Search
                  </button>
                </form>

                {/* Quiet Quick Discovery Links */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
                  <span className="text-slate-400">Quick pathways:</span>
                  <Link to="/remote-jobs" className="hover:text-cyan-200 underline decoration-slate-600 underline-offset-4 transition-colors">
                    Remote Worldwide
                  </Link>
                  <span aria-hidden="true" className="text-navy-700">·</span>
                  <Link to="/jobs?visa=true" className="hover:text-white underline decoration-slate-600 underline-offset-4 transition-colors">
                    Visa Sponsored
                  </Link>
                  <span aria-hidden="true" className="text-navy-700">·</span>
                  <Link to="/international-jobs" className="hover:text-white underline decoration-slate-600 underline-offset-4 transition-colors">
                    Relocation Hubs
                  </Link>
                  <span aria-hidden="true" className="text-navy-700">·</span>
                  <Link to="/countries" className="hover:text-cyan-200 underline decoration-slate-600 underline-offset-4 transition-colors">Browse Countries</Link>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-1 text-sm">
                <Link
                  to="/register/candidate"
                  className="inline-flex items-center gap-2 font-semibold text-white hover:text-cyan-200 transition-colors group"
                >
                  <span>Create Candidate Profile</span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform duration-150" />
                </Link>
                <span className="text-navy-700 hidden sm:inline" aria-hidden="true">|</span>
                <Link
                  to="/register/employer"
                  className="inline-flex items-center gap-2 font-semibold text-slate-300 hover:text-white transition-colors group"
                >
                  <span>Hire International Talent</span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform duration-150" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <GlobalGlobeVisual countriesCount={countries.length} categoriesCount={categories.length} />
            </div>
          </div>
        </div>
      </section>

      {/* Live Marketplace Scope & Capability Strip */}
      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            <Reveal delayMs={0}>
              <div className="h-full rounded-xl border border-slate-200/80 bg-white p-6 flex items-start gap-3.5 hover:border-violet-300 transition-colors">
                <Globe2 className="h-5 w-5 text-violet-700 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-bold text-navy-900">01. Cross-Border Transparency</h2>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Filter directly by visa sponsorship, relocation assistance, currency, and workplace mode.
                  </p>
                </div>
              </div>
            </Reveal>
            <Reveal delayMs={70}>
              <div className="h-full rounded-xl border border-slate-200/80 bg-white p-6 flex items-start gap-3.5 hover:border-violet-300 transition-colors">
                <ShieldCheck className="h-5 w-5 text-violet-700 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-bold text-navy-900">02. Moderated Job Listings</h2>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Employers submit openings for review before approved roles appear in the public marketplace.
                  </p>
                </div>
              </div>
            </Reveal>
            <Reveal delayMs={140}>
              <div className="h-full rounded-xl border border-slate-200/80 bg-white p-6 flex items-start gap-3.5 hover:border-violet-300 transition-colors">
                <Briefcase className="h-5 w-5 text-violet-700 shrink-0 mt-0.5" />
                <div>
                  <h2 className="text-sm font-bold text-navy-900">03. Structured Application Tracking</h2>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    Keep CV access restricted, receive relevant alerts, and review application updates from your dashboard.
                  </p>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Real Database Taxonomy & Live Metrics Row */}
          <div className="pt-6 border-t border-slate-200/80 grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <p className="text-xs font-medium text-slate-500">Indexed Industries</p>
              <p className="mt-1 text-2xl font-extrabold font-mono text-navy-900">
                <AnimatedCounter value={categories.length} />
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Hiring Countries &amp; Regions</p>
              <p className="mt-1 text-2xl font-extrabold font-mono text-navy-900">
                <AnimatedCounter value={countries.length} />
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Approved Open Roles</p>
              <p className="mt-1 text-2xl font-extrabold font-mono text-navy-900">
                {loadingJobs ? '—' : <AnimatedCounter value={totalApprovedJobs} />}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">
                {placementStats.totalVerifiedPlacements > 0
                  ? 'Verified Hired Placements'
                  : 'Private CV Storage'}
              </p>
              <p className="mt-1 text-2xl font-extrabold font-mono text-navy-900">
                {placementStats.totalVerifiedPlacements > 0 ? (
                  <AnimatedCounter value={placementStats.totalVerifiedPlacements} />
                ) : (
                  <span className="text-base font-sans font-bold text-violet-700">RLS-Signed Access</span>
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Animated Global Opportunity Network */}
      <section className="relative overflow-hidden border-y border-slate-200 bg-[#071725] py-16 text-white sm:py-20 lg:py-24">
        <div className="pointer-events-none absolute inset-0 opacity-40" style={{ backgroundImage: 'radial-gradient(circle at 18% 22%, rgba(22,184,196,.22), transparent 32%), radial-gradient(circle at 85% 78%, rgba(59,130,246,.18), transparent 30%)' }} />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12 lg:px-8">
          <div className="relative z-10">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-200">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-300" />
              One connected world
            </div>
            <h2 className="max-w-xl text-3xl font-bold leading-[1.08] tracking-tight text-white sm:text-4xl lg:text-5xl">
              Opportunity has <span className="text-cyan-300">no borders.</span>
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-7 text-slate-300 sm:text-base">
              Explore careers across regions, discover remote-first teams, and find employers open to international talent — all from one global marketplace.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/international-jobs" className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-bold text-[#071725] shadow-lg shadow-cyan-950/30 transition-all hover:-translate-y-0.5 hover:bg-cyan-300">
                Explore global jobs <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/remote-jobs" className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-5 py-3 text-sm font-semibold text-white transition-colors hover:border-cyan-200/60 hover:bg-white/5">
                Find remote work
              </Link>
            </div>
            <div className="mt-9 grid max-w-sm grid-cols-2 gap-4 border-t border-white/10 pt-6">
              <div>
                <p className="font-display text-3xl font-bold text-white"><AnimatedCounter value={countries.length} /></p>
                <p className="mt-1 text-xs text-slate-400">Countries &amp; regions indexed</p>
              </div>
              <div>
                <p className="font-display text-3xl font-bold text-white">24/7</p>
                <p className="mt-1 text-xs text-slate-400">Global opportunity discovery</p>
              </div>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[760px]">
            <div className="absolute left-1/2 top-1/2 h-[72%] w-[72%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-300/10 shadow-[0_0_90px_rgba(34,211,238,0.12)]" />
            <div className="absolute left-1/2 top-1/2 h-[88%] w-[88%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-cyan-100/10 global-orbit" />
            <svg viewBox="0 0 900 470" role="img" aria-label="Illustrated world map with animated connections between global regions" className="relative z-10 w-full overflow-visible drop-shadow-[0_0_24px_rgba(34,211,238,0.12)]">
              <defs>
                <linearGradient id="wg-land" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#1b526b" />
                  <stop offset="100%" stopColor="#123348" />
                </linearGradient>
                <linearGradient id="wg-route" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#22d3ee" stopOpacity=".18" />
                  <stop offset="50%" stopColor="#67e8f9" stopOpacity=".95" />
                  <stop offset="100%" stopColor="#22d3ee" stopOpacity=".18" />
                </linearGradient>
                <pattern id="wg-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                  <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#8be8f2" strokeOpacity=".08" strokeWidth="1" />
                </pattern>
              </defs>
              <rect x="15" y="12" width="870" height="440" rx="26" fill="url(#wg-grid)" opacity=".65" />
              <g fill="url(#wg-land)" stroke="#5ee7f5" strokeOpacity=".26" strokeWidth="1.4">
                <path d="M92 112l25-30 42-9 28 13 23-5 26 17 35 4 22 23-13 18-31 3-14 18-26 5-7 23-21 10-10 33-18 7-17-27-22-13-12-29-24-17-13-30z" />
                <path d="M235 258l25 8 20 25-4 31-17 29-8 42-20 34-13-19 5-35-14-25 6-36z" />
                <path d="M389 111l26-17 42 2 24 14 33-4 27 18-8 17-35 4-16 20-30-3-16 17-23-7-21-24-17-4-8-20z" />
                <path d="M431 184l34-14 33 13 22 33-5 38-22 29-14 45-23 27-18-16-8-39-18-32 4-39z" />
                <path d="M525 105l31-18 46 8 22-9 49 15 32 21 41 6 30 27-18 21-34-8-23 19-30-4-18 23-26-5-19-22-24 4-18-21-31-5-20-25z" />
                <path d="M702 292l27-12 34 9 17 26-19 25-34-2-27-19z" />
                <path d="M343 85l16-13 20 5 6 17-16 13-20-5z" />
              </g>
              <g fill="none" stroke="url(#wg-route)" strokeWidth="2.4" strokeLinecap="round" className="global-routes">
                <path d="M190 185 Q330 12 480 158" />
                <path d="M480 158 Q585 68 720 165" />
                <path d="M480 158 Q530 285 720 315" />
                <path d="M190 185 Q250 340 450 230" />
                <path d="M450 230 Q600 360 720 315" />
                <path d="M480 158 Q350 120 190 185" />
              </g>
              <g className="global-nodes">
                <circle cx="190" cy="185" r="5" fill="#a5f3fc" /><circle cx="190" cy="185" r="14" fill="none" stroke="#67e8f9" strokeWidth="1.5" />
                <circle cx="480" cy="158" r="5.5" fill="#a5f3fc" /><circle cx="480" cy="158" r="16" fill="none" stroke="#67e8f9" strokeWidth="1.5" />
                <circle cx="720" cy="165" r="5" fill="#a5f3fc" /><circle cx="720" cy="165" r="14" fill="none" stroke="#67e8f9" strokeWidth="1.5" />
                <circle cx="450" cy="230" r="4.5" fill="#a5f3fc" /><circle cx="720" cy="315" r="5" fill="#a5f3fc" /><circle cx="720" cy="315" r="14" fill="none" stroke="#67e8f9" strokeWidth="1.5" />
              </g>
              <g fill="#d7fbff" fontSize="13" fontWeight="700" letterSpacing="1.8">
                <text x="130" y="160">AMERICAS</text>
                <text x="423" y="128">EUROPE</text>
                <text x="680" y="135">ASIA</text>
                <text x="680" y="352">OCEANIA</text>
              </g>
              <g fill="#8be8f2" fontSize="10" fontWeight="600" letterSpacing="1.3" opacity=".8">
                <text x="130" y="178">NORTH + SOUTH</text>
                <text x="423" y="145">EMEA</text>
                <text x="680" y="151">PACIFIC HUBS</text>
              </g>
            </svg>
            <div className="relative z-10 mt-2 flex flex-wrap justify-center gap-2 sm:gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-2 text-[10px] font-semibold tracking-wide text-slate-200 backdrop-blur"><span className="h-1.5 w-1.5 rounded-full bg-cyan-300 animate-pulse" /> Remote opportunities</span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-2 text-[10px] font-semibold tracking-wide text-slate-200 backdrop-blur"><span className="h-1.5 w-1.5 rounded-full bg-sky-300 animate-pulse" /> International hiring</span>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-2 text-[10px] font-semibold tracking-wide text-slate-200 backdrop-blur"><span className="h-1.5 w-1.5 rounded-full bg-teal-300 animate-pulse" /> Relocation pathways</span>
            </div>
          </div>
        </div>
      </section>

      {/* Candidate journey: explain the next steps clearly */}
      <section className="border-b border-slate-200 bg-slate-50 py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Reveal>
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">Your next move starts here</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-navy-950 sm:text-4xl">From discovery to your next opportunity.</h2>
              <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">A simple path to explore roles across borders, understand the requirements, and manage your applications.</p>
            </div>
          </Reveal>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              { number: '01', title: 'Discover the right role', description: 'Search by skill, industry, country, and work mode. Narrow the results to remote, hybrid, or on-site opportunities.', icon: Search },
              { number: '02', title: 'Check the details', description: 'Review experience, location, salary, visa sponsorship, and relocation information provided in each listing.', icon: Globe2 },
              { number: '03', title: 'Apply and stay organised', description: 'Create your candidate profile, submit your application, and follow available status updates from your dashboard.', icon: Briefcase },
            ].map((step, index) => {
              const StepIcon = step.icon;
              return (
                <Reveal key={step.number} delayMs={index * 80}>
                  <div className="group relative h-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-violet-300 hover:shadow-xl hover:shadow-slate-900/5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold tracking-[0.2em] text-violet-700">{step.number} / 03</span>
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-violet-700 transition-colors group-hover:bg-violet-600 group-hover:text-white"><StepIcon className="h-5 w-5" /></span>
                    </div>
                    <h3 className="mt-6 text-lg font-bold text-navy-950">{step.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{step.description}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
          <div className="mt-8 flex justify-center">
            <Link to="/register/candidate" className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-violet-900/10 transition-all hover:-translate-y-0.5 hover:bg-violet-700">
              Build your candidate profile <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <p className="mt-4 text-center text-xs text-slate-500">Visa, salary, and relocation details depend on what each employer provides. Always confirm eligibility before accepting an offer.</p>
        </div>
      </section>

      {/* Employer conversion section: make the posting path obvious */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-navy-950 via-navy-900 to-violet-950 px-6 py-8 sm:px-9 sm:py-10 text-white shadow-xl">
            <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl" aria-hidden="true" />
            <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
              <div className="lg:col-span-8">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-violet-300">For employers & recruiters</p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight">Hiring worldwide? Find your next great candidate on WorkGlobe.</h2>
                <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-300">Create your employer account, add your company profile, and submit job openings for review. Reach candidates looking for remote, local and international opportunities.</p>
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-200">
                  <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-300" /> Company profile</span>
                  <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-300" /> Structured job posting</span>
                  <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-300" /> Applicant management</span>
                </div>
              </div>
              <div className="lg:col-span-4 flex flex-col gap-3 lg:items-stretch">
                <Link to={profile?.role === 'employer' ? '/employer' : profile?.role === 'admin' ? '/admin' : '/register/employer'} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-500 hover:bg-violet-400 px-5 py-3.5 text-sm font-bold text-white transition-colors shadow-lg shadow-black/20">
                  {profile?.role === 'employer' ? 'Post a Job Now' : profile?.role === 'admin' ? 'Open Admin Console' : 'Create Employer Account'}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <p className="text-center text-xs text-slate-400">Job listings are reviewed before appearing publicly.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Work Passport: practical cross-border preparation planner */}
      <section className="border-y border-slate-200 bg-gradient-to-br from-[#f7f8ff] via-white to-cyan-50/70 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-9 items-center px-4 sm:px-6 lg:px-8">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-700">A WorkGlobe exclusive</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-navy-950">Build your Work Passport.</h2>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-600">
              Prepare for opportunities across borders with a simple readiness checklist. Your progress stays in this browser session; it is not a visa assessment or a promise of work authorisation.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/international-jobs" className="inline-flex items-center gap-2 rounded-xl bg-navy-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-navy-800">
                Explore global careers <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/career-advice" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-navy-900 transition hover:border-violet-400">
                Cross-border career tips
              </Link>
            </div>
          </div>
          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-900/5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-navy-950">Your preparation checklist</p>
                  <p className="mt-1 text-xs text-slate-500">Tick off what you already have ready.</p>
                </div>
                <div className="rounded-2xl bg-violet-50 px-4 py-2 text-right">
                  <p className="text-2xl font-extrabold tabular-nums text-violet-700">{readinessScore}%</p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-violet-600">Prepared</p>
                </div>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-500 transition-all duration-300" style={{ width: `${readinessScore}%` }} />
              </div>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  ['resume', 'Current CV or resume', 'Updated for the roles you want'],
                  ['profile', 'Complete candidate profile', 'Skills, experience and contact details'],
                  ['passport', 'Passport validity checked', 'Check destination entry requirements'],
                  ['documents', 'Key documents organised', 'Certificates, references and portfolio'],
                  ['workRights', 'Work-permit rules researched', 'Use official government guidance'],
                ] as const).map(([key, title, hint]) => (
                  <label key={key} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${readinessChecks[key] ? 'border-violet-300 bg-violet-50/70' : 'border-slate-200 hover:border-slate-300'}`}>
                    <input
                      type="checkbox"
                      checked={readinessChecks[key]}
                      onChange={(event) => setReadinessChecks((previous) => ({ ...previous, [key]: event.target.checked }))}
                      className="mt-0.5 h-4 w-4 accent-violet-600"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-navy-950">{title}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{hint}</span>
                    </span>
                  </label>
                ))}
              </div>
              <div className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-end">
                <label className="flex-1">
                  <span className="mb-1.5 block text-xs font-bold text-slate-700">Where would you like to work?</span>
                  <select value={readinessCountry} onChange={(event) => setReadinessCountry(event.target.value)} className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-navy-950 focus:border-violet-500 focus:outline-none">
                    <option value="">Choose a destination country</option>
                    {countries.map((item) => <option key={item.iso_code || item.id} value={item.name}>{item.name}</option>)}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => navigate(readinessCountry ? `/jobs?country=${encodeURIComponent(readinessCountry)}` : '/international-jobs')}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-700"
                >
                  Find matching jobs <ArrowRight className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-500">The progress score measures checklist completion only. It does not determine visa eligibility, immigration status, or an employer's sponsorship decision.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Live Job Openings */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 space-y-8">
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-violet-700">Live Marketplace Feed</p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                Latest Approved Positions
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Moderated openings fetched directly from WORKGLOBE&apos;s PostgreSQL directory.
              </p>
            </div>
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-800 whitespace-nowrap shrink-0 group"
            >
              <span>Explore All Openings</span>
              <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform duration-150" />
            </Link>
          </div>
        </Reveal>

        {!configured && <BackendSetupNotice />}

        {loadingJobs ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-48 rounded-xl border border-slate-200 bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : jobs.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {jobs.map((job, idx) => (
              <Reveal key={job.id} delayMs={Math.min(idx * 50, 200)}>
                <JobCard job={job} />
              </Reveal>
            ))}
          </div>
        ) : (
          <Reveal>
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <h3 className="text-lg font-bold text-navy-900">No Approved Job Listings Yet</h3>
              <p className="mt-2 text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                {configured
                  ? 'Your Supabase marketplace is connected. Employers can post openings from the Employer Portal, and administrators approve them in the Admin Console.'
                  : 'Once Supabase credentials are connected and employers publish listings, approved roles will render here with JobPosting structured data.'}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  to="/register/employer"
                  className="px-4 py-2 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-lg transition-colors"
                >
                  Register as Employer
                </Link>
                <Link
                  to="/categories"
                  className="px-4 py-2 text-sm font-semibold text-navy-900 border border-slate-200 hover:border-slate-300 rounded-lg transition-colors"
                >
                  Browse {categories.length} Categories
                </Link>
              </div>
            </div>
          </Reveal>
        )}
      </section>

      <PlatformReviewsSection />

      {/* Genuine Job-Seeker Success Stories & Verified Placements */}
      <section className="bg-slate-50 border-y border-slate-200 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold text-violet-700">Verified Candidate Outcomes</p>
                <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                  Job-Seeker Success Stories
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                  Every story published here comes from a real candidate, is reviewed by an administrator,
                  and includes explicit permission to display their feedback and photo.
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenShareStory}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-navy-900 hover:bg-violet-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquarePlus className="h-4 w-4" />
                <span>Share Your Success Story</span>
              </button>
            </div>
          </Reveal>

          {/* Verified Hired Placement Stats — rendered strictly when real hired outcomes exist */}
          {placementStats.totalVerifiedPlacements > 0 && (
            <Reveal>
              <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Award className="h-5 w-5 text-violet-700 shrink-0" />
                    <h3 className="text-base font-bold text-navy-900">
                      Verified Hired Placements Across {placementStats.countriesCount}{' '}
                      {placementStats.countriesCount === 1 ? 'Country' : 'Countries'}
                    </h3>
                  </div>
                  <p className="text-sm font-semibold text-navy-900">
                    Total Verified Hires:{' '}
                    <span className="font-mono text-violet-700">
                      <AnimatedCounter value={placementStats.totalVerifiedPlacements} />
                    </span>
                  </p>
                </div>

                {placementStats.countryBreakdown.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {placementStats.countryBreakdown.map((item) => (
                      <div
                        key={item.country}
                        className="rounded-lg border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between gap-2"
                      >
                        <span className="text-xs font-medium text-navy-900 truncate flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-violet-700 shrink-0" />
                          <span className="truncate">{item.country}</span>
                        </span>
                        <span className="text-sm font-bold font-mono tabular-nums text-violet-700 shrink-0">
                          {item.placements}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Reveal>
          )}

          {loadingStories ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-52 rounded-xl border border-slate-200 bg-white animate-pulse" />
              ))}
            </div>
          ) : stories.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {stories.map((story, idx) => (
                <Reveal key={story.id} delayMs={Math.min(idx * 60, 240)}>
                  <article className="h-full rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-5 hover:border-violet-300 transition-colors">
                    <blockquote className="text-sm text-slate-700 leading-relaxed">
                      &ldquo;{story.quote}&rdquo;
                    </blockquote>

                    <div className="pt-4 border-t border-slate-100 flex items-center gap-3.5">
                      <StoryAvatar
                        name={story.author_name}
                        photoUrl={story.photo_permission ? story.photo_url : null}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-navy-900 truncate">{story.author_name}</p>
                        <p className="text-xs text-slate-600 truncate">
                          {story.job_role}
                          {story.company_name ? ` · ${story.company_name}` : ''}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 flex items-center gap-1.5">
                          <span>{story.country}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-violet-700 font-medium inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                            <span>Verified Story</span>
                          </span>
                        </p>
                      </div>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          ) : (
            <Reveal>
              <div className="rounded-xl border border-slate-200 bg-white p-8 sm:p-10">
                <div className="max-w-2xl mx-auto text-center space-y-4">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-violet-50 text-violet-700 border border-violet-100 mx-auto">
                    <Award className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-navy-900">
                    Verified Stories From Real Global Hires
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    WORKGLOBE never displays invented testimonials, stock headshots, or unverified placement numbers.
                    As candidates secure international and remote roles and grant consent to publish their experience,
                    admin-approved stories will appear here.
                  </p>
                  {placementStats.totalVerifiedPlacements === 0 && (
                    <p className="text-xs text-slate-500">
                      Country-wise placement statistics will appear automatically once employers mark verified hires.
                    </p>
                  )}
                  <div className="pt-2 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleOpenShareStory}
                      className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                      {user ? 'Submit Your Success Story' : 'Sign In to Share Your Story'}
                    </button>
                    <Link
                      to="/jobs"
                      className="px-4 py-2 rounded-lg border border-slate-200 hover:border-slate-300 text-navy-900 text-sm font-semibold transition-colors"
                    >
                      Explore Open Positions
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* Dual Pathways: Remote & International */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Reveal delayMs={0}>
            <Link
              to="/remote-jobs"
              className="group h-full rounded-xl border border-slate-200 bg-white overflow-hidden hover:border-violet-400 hover:-translate-y-0.5 hover:shadow-md hover:shadow-slate-200/60 transition-[transform,border-color,box-shadow] duration-200 flex flex-col"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                <img
                  src={remoteWorkspaceImage}
                  alt="Sunlit remote workspace overlooking European rooftops"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-7 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold text-violet-700">Distributed &amp; Async Teams</p>
                  <h3 className="mt-1.5 text-xl font-bold text-navy-900">Remote Jobs Worldwide</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Filter roles engineered for distributed collaboration, flexible time zones, and
                    direct international contractor or EOR hiring.
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 group-hover:text-violet-700 transition-colors">
                  <span>Browse Remote Positions</span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform duration-150" />
                </span>
              </div>
            </Link>
          </Reveal>

          <Reveal delayMs={80}>
            <Link
              to="/international-jobs"
              className="group h-full rounded-xl border border-slate-200 bg-white overflow-hidden hover:border-violet-400 hover:-translate-y-0.5 hover:shadow-md hover:shadow-slate-200/60 transition-[transform,border-color,box-shadow] duration-200 flex flex-col"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                <img
                  src={internationalHubImage}
                  alt="Modern international corporate campus courtyard"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-7 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-semibold text-violet-700">Relocation &amp; Visa Pathways</p>
                  <h3 className="mt-1.5 text-xl font-bold text-navy-900">International &amp; Sponsored Hubs</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Explore on-site and hybrid roles across North America, Europe, and APAC with
                    verified work permit sponsorship and relocation packages.
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-navy-900 group-hover:text-violet-700 transition-colors">
                  <span>Explore International Hubs</span>
                  <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform duration-150" />
                </span>
              </div>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Categories Directory Preview */}
      <section className="bg-slate-50 border-t border-slate-200 py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <Reveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-violet-700">Structured Taxonomy</p>
                <h2 className="mt-1 text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
                  Browse by Industry
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  All {categories.length} global employment categories indexed for candidate search and job alerts.
                </p>
              </div>
              <Link
                to="/categories"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-800 whitespace-nowrap shrink-0 group"
              >
                <span>View All {categories.length} Categories</span>
                <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform duration-150" />
              </Link>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {categories.slice(0, 12).map((cat, idx) => (
              <Reveal key={cat.id} delayMs={Math.min(idx * 25, 200)}>
                <Link to={`/jobs?category=${encodeURIComponent(cat.name)}`} className="wg-category-card group block h-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm hover:-translate-y-1 hover:border-violet-400 hover:shadow-xl hover:shadow-slate-900/10 transition-all duration-300">
                  <div className="wg-category-card-media relative h-36 overflow-hidden bg-navy-900">
                    <img src={getCategoryImage(cat.name)} alt={`${cat.name} workplace and careers`} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
                    <div className="absolute inset-0 bg-gradient-to-t from-navy-950/75 via-navy-950/10 to-transparent" />
                    <span className="absolute bottom-3 left-4 text-[10px] font-bold uppercase tracking-[0.18em] text-white/80">Explore industry</span>
                    <span className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-white/30 bg-white/15 text-white backdrop-blur-md transition-all group-hover:bg-violet-500 group-hover:border-violet-400">
                      <ArrowRight className="h-4 w-4 -rotate-45 transition-transform group-hover:rotate-0" />
                    </span>
                  </div>
                  <div className="p-5">
                    <p className="text-base font-bold text-navy-900 group-hover:text-violet-700 transition-colors">{cat.name}</p>
                    <p className="mt-1.5 text-xs text-slate-500 line-clamp-2 leading-relaxed">{cat.description}</p>
                    <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-violet-700">Discover opportunities</p>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Career Advice Editorial Preview */}
      <section className="bg-navy-900 text-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5">
            <Reveal>
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-navy-700 bg-navy-800 group">
                <img
                  src={careerAdviceImage}
                  alt="Professionals conducting a career mentoring session in a modern office"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </div>
            </Reveal>
          </div>
          <div className="lg:col-span-7 space-y-6">
            <Reveal delayMs={60}>
              <div>
                <p className="text-xs font-semibold text-violet-300">WORKGLOBE Editorial</p>
                <h2 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight" style={{ textWrap: 'balance' }}>
                  Practical Guides for Cross-Border Hiring
                </h2>
              </div>
            </Reveal>
            <div className="divide-y divide-navy-800 border-y border-navy-800">
              {CAREER_ADVICE_ARTICLES.map((article) => (
                <Link
                  key={article.slug}
                  to={`/career-advice#${article.slug}`}
                  className="block py-4 group"
                >
                  <div className="text-xs text-slate-400">
                    {article.category} · {article.readTime}
                  </div>
                  <h3 className="mt-1 text-base font-semibold text-white group-hover:text-violet-300 transition-colors">
                    {article.title}
                  </h3>
                </Link>
              ))}
            </div>
            <Link
              to="/career-advice"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-sm font-semibold text-white transition-colors group"
            >
              <span>Read Career Advice</span>
              <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform duration-150" />
            </Link>
          </div>
        </div>
      </section>

      {/* Authenticated Success Story Submission Modal */}
      {storyModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="story-modal-title"
          className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 sm:p-7 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="story-modal-title" className="text-lg font-bold text-navy-900">
                  Share Your WORKGLOBE Success Story
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Submissions are reviewed by an administrator and published only with your explicit consent.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStoryModalOpen(false)}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-navy-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {storyFeedback && (
              <div
                className={`rounded-lg border px-4 py-3 text-xs ${
                  storyFeedback.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                {storyFeedback.text}
              </div>
            )}

            <form onSubmit={handleSubmitStory} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={storyAuthorName}
                    onChange={(e) => setStoryAuthorName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                  <select
                    required
                    value={storyCountry}
                    onChange={(e) => setStoryCountry(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:border-violet-600"
                  >
                    <option value="">Select Country</option>
                    {countries.map((c) => (
                      <option key={c.iso_code || c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hired Job Role</label>
                  <input
                    type="text"
                    required
                    value={storyJobRole}
                    onChange={(e) => setStoryJobRole(e.target.value)}
                    placeholder="e.g. Staff Backend Engineer"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Company (Optional)</label>
                  <input
                    type="text"
                    value={storyCompanyName}
                    onChange={(e) => setStoryCompanyName(e.target.value)}
                    placeholder="Employer name"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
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
                  placeholder="Describe how you found your role or completed relocation through WORKGLOBE..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-violet-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <StoryAvatar name={storyAuthorName || 'WG'} photoUrl={storyPhotoUrl} />
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-navy-900 hover:border-violet-500 cursor-pointer">
                  <Upload className="h-3.5 w-3.5 text-violet-700" />
                  <span>{uploadingPhoto ? 'Uploading Photo...' : 'Upload Profile Photo (Optional, max 2 MB)'}</span>
                  <input
                    type="file"
                    disabled={uploadingPhoto}
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleStoryPhotoUpload(f);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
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
                    I confirm this story reflects my genuine experience and grant WORKGLOBE permission to publish my name, role, country, and feedback if approved by an administrator.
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
                    I grant WORKGLOBE permission to publish my profile photo alongside my approved story.
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStoryModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={submittingStory}
                  className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {submittingStory ? 'Submitting...' : 'Submit for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
