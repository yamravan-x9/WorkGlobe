export type UserRole = 'candidate' | 'employer' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type WorkplaceType = 'remote' | 'on-site' | 'hybrid';
export type EmploymentType = 'full-time' | 'part-time' | 'contract' | 'freelance' | 'internship';
export type ExperienceLevel = 'entry' | 'mid' | 'senior' | 'lead' | 'executive';
export type JobStatus = 'pending' | 'approved' | 'rejected' | 'closed';
export type ApplicationStatus =
  | 'submitted'
  | 'reviewing'
  | 'shortlisted'
  | 'interview'
  | 'offered'
  | 'hired'
  | 'rejected'
  | 'withdrawn';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  avatar_url: string | null;
  status: AccountStatus;
  created_at: string;
  updated_at: string;
}

export interface ExperienceItem {
  id: string;
  title: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  description: string;
}

export interface EducationItem {
  id: string;
  school: string;
  degree: string;
  field: string;
  startYear: string;
  endYear: string;
}

export interface CandidateProfile {
  user_id: string;
  headline: string;
  bio: string;
  country: string;
  city: string;
  phone: string;
  linkedin_url: string;
  portfolio_url: string;
  resume_path: string | null;
  resume_filename: string | null;
  skills: string[];
  experience: ExperienceItem[];
  education: EducationItem[];
  preferred_categories: string[];
  visa_sponsorship_needed: boolean;
  open_to_relocation: boolean;
  updated_at: string;
  profile?: Pick<Profile, 'id' | 'email' | 'full_name' | 'avatar_url'>;
}

export interface Company {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  website: string | null;
  industry: string;
  company_size: string;
  headquarters_country: string;
  headquarters_city: string;
  founded_year: number | null;
  description: string;
  verified: boolean;
  status: AccountStatus;
  created_at: string;
  updated_at: string;
  open_jobs_count?: number;
}

export interface JobCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  subcategories?: string[];
}

export interface CountryItem {
  id: string;
  name: string;
  iso_code: string;
  region: string;
  currency_code: string;
  is_active: boolean;
}

export interface JobListing {
  id: string;
  company_id: string;
  employer_id: string;
  title: string;
  slug: string;
  category: string;
  country: string;
  city: string;
  workplace_type: WorkplaceType;
  employment_type: EmploymentType;
  experience_level: ExperienceLevel;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  salary_period: 'year' | 'month' | 'hour';
  visa_sponsorship: boolean;
  relocation_assistance: boolean;
  description: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  status: JobStatus;
  rejection_reason: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
  company?: Company;
}

export interface SavedJob {
  id: string;
  candidate_id: string;
  job_id: string;
  created_at: string;
  job?: JobListing;
}

export interface Application {
  id: string;
  job_id: string;
  candidate_id: string;
  employer_id: string;
  cover_letter: string;
  resume_path: string | null;
  resume_filename: string | null;
  status: ApplicationStatus;
  employer_notes: string;
  created_at: string;
  updated_at: string;
  job?: JobListing;
  candidate?: Profile & { candidate_profile?: CandidateProfile };
}

export interface JobAlert {
  id: string;
  candidate_id: string;
  title: string;
  keyword: string;
  category: string;
  country: string;
  workplace_type: string;
  frequency: 'daily' | 'weekly';
  is_active: boolean;
  created_at: string;
}

export interface ReportItem {
  id: string;
  reporter_id: string | null;
  target_type: 'job' | 'company' | 'user' | 'other';
  target_id: string | null;
  reason: string;
  details: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  admin_notes: string;
  created_at: string;
  updated_at: string;
}

export interface ContactMessageItem {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
}

export interface SuccessStory {
  id: string;
  user_id?: string;
  author_name: string;
  country: string;
  job_role: string;
  company_name: string;
  quote: string;
  photo_url: string | null;
  photo_permission: boolean;
  publish_permission: boolean;
  status: 'pending' | 'approved' | 'rejected';
  admin_notes?: string;
  approved_at: string | null;
  created_at: string;
  updated_at?: string;
}

export interface VerifiedPlacementStats {
  totalVerifiedPlacements: number;
  countriesCount: number;
  countryBreakdown: Array<{
    country: string;
    placements: number;
  }>;
}

export interface BackendConfigStatus {
  supabaseClientConfigured: boolean;
  supabaseServerConfigured: boolean;
  adminEmail: string;
  appUrl?: string;
  marketplaceSettings?: {
    allow_candidate_signup?: boolean;
    allow_employer_signup?: boolean;
    require_job_approval?: boolean;
  };
}

