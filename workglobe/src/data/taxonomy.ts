import type { CountryItem, JobCategory } from '../types/workglobe.ts';
import careerAdviceImage from '../assets/images/career_advice_interview_1797058553385.jpg';
import internationalHubImage from '../assets/images/global_hub_singapore_1797058555082.jpg';
import remoteWorkspaceImage from '../assets/images/remote_workspace_editorial_1797058552258.jpg';

export const JOB_CATEGORIES_TAXONOMY: JobCategory[] = [
  { id: 'cat-1', name: 'Technology', slug: 'technology', description: 'Software engineering, cloud infrastructure, data science, and cybersecurity.', sort_order: 1, is_active: true, subcategories: ['software engineer', 'frontend developer', 'backend developer', 'full stack developer', 'react developer', 'javascript', 'typescript', 'python developer', 'java developer', 'mobile app developer', 'ios developer', 'android developer', 'devops engineer', 'cloud engineer', 'aws', 'azure', 'google cloud', 'data scientist', 'data analyst', 'machine learning', 'AI engineer', 'cybersecurity', 'QA tester', 'automation tester', 'IT support', 'network engineer', 'database administrator', 'product manager', 'systems analyst'] },
  { id: 'cat-2', name: 'Healthcare', slug: 'healthcare', description: 'Clinical practice, nursing, medical research, and healthcare administration.', sort_order: 2, is_active: true, subcategories: ['doctor', 'physician', 'nurse', 'registered nurse', 'care assistant', 'medical assistant', 'pharmacist', 'lab technician', 'medical laboratory scientist', 'radiographer', 'physiotherapist', 'dentist', 'surgeon', 'healthcare administrator', 'medical coder', 'clinical researcher', 'mental health counselor', 'paramedic', 'veterinary doctor'] },
  { id: 'cat-3', name: 'Education', slug: 'education', description: 'University faculty, K-12 teaching, instructional design, and academic leadership.', sort_order: 3, is_active: true, subcategories: ['teacher', 'school teacher', 'primary teacher', 'secondary teacher', 'professor', 'lecturer', 'tutor', 'online tutor', 'teaching assistant', 'school administrator', 'academic coordinator', 'instructional designer', 'special education teacher', 'trainer', 'corporate trainer'] },
  { id: 'cat-4', name: 'Finance', slug: 'finance', description: 'Corporate finance, investment banking, accounting, fintech, and risk compliance.', sort_order: 4, is_active: true, subcategories: ['accountant', 'chartered accountant', 'bookkeeper', 'financial analyst', 'investment banker', 'auditor', 'tax consultant', 'payroll specialist', 'risk analyst', 'compliance officer', 'credit analyst', 'banking associate', 'finance manager', 'fintech analyst'] },
  { id: 'cat-5', name: 'Retail', slug: 'retail', description: 'Merchandising, store operations, omnichannel retail, and e-commerce.', sort_order: 5, is_active: true, subcategories: ['retail associate', 'store assistant', 'cashier', 'shop assistant', 'store manager', 'store supervisor', 'visual merchandiser', 'merchandiser', 'sales associate', 'inventory associate', 'ecommerce specialist', 'retail operations'] },
  { id: 'cat-6', name: 'Sales', slug: 'sales', description: 'Enterprise account executives, business development, and revenue operations.', sort_order: 6, is_active: true, subcategories: ['sales executive', 'sales representative', 'business development executive', 'business development manager', 'account executive', 'account manager', 'inside sales', 'field sales', 'sales manager', 'pre sales engineer', 'lead generation', 'sales consultant'] },
  { id: 'cat-7', name: 'Marketing', slug: 'marketing', description: 'Brand strategy, performance marketing, product marketing, and communications.', sort_order: 7, is_active: true, subcategories: ['digital marketer', 'SEO specialist', 'SEM specialist', 'social media manager', 'content marketer', 'content writer', 'email marketer', 'performance marketer', 'brand manager', 'marketing executive', 'growth marketer', 'marketing analyst', 'PR executive'] },
  { id: 'cat-8', name: 'Hospitality', slug: 'hospitality', description: 'Hotel management, culinary leadership, tourism, and guest experience.', sort_order: 8, is_active: true, subcategories: ['hotel receptionist', 'front desk agent', 'hotel manager', 'chef', 'cook', 'kitchen assistant', 'waiter', 'waitress', 'barista', 'housekeeping', 'restaurant manager', 'event coordinator', 'travel consultant', 'tour guide', 'guest relations'] },
  { id: 'cat-9', name: 'Construction', slug: 'construction', description: 'Site management, structural contracting, architecture, and civil works.', sort_order: 9, is_active: true, subcategories: ['construction worker', 'site engineer', 'site supervisor', 'civil contractor', 'quantity surveyor', 'safety officer', 'architect', 'construction manager', 'mason', 'electrician', 'plumber', 'carpenter', 'welder', 'HVAC technician'] },
  { id: 'cat-10', name: 'Manufacturing', slug: 'manufacturing', description: 'Production engineering, quality assurance, plant operations, and lean systems.', sort_order: 10, is_active: true, subcategories: ['production operator', 'production manager', 'factory worker', 'machine operator', 'quality control inspector', 'quality assurance engineer', 'maintenance technician', 'assembly line worker', 'process engineer', 'plant manager', 'CNC operator'] },
  { id: 'cat-11', name: 'Warehouse', slug: 'warehouse', description: 'Fulfillment operations, inventory management, and distribution supervision.', sort_order: 11, is_active: true, subcategories: ['warehouse associate', 'warehouse worker', 'picker packer', 'forklift operator', 'inventory controller', 'warehouse supervisor', 'dispatch assistant', 'stock controller', 'fulfillment associate', 'warehouse manager'] },
  { id: 'cat-12', name: 'Logistics', slug: 'logistics', description: 'Global supply chain, freight forwarding, customs compliance, and procurement.', sort_order: 12, is_active: true, subcategories: ['logistics coordinator', 'supply chain analyst', 'supply chain manager', 'procurement officer', 'purchasing manager', 'freight forwarder', 'customs broker', 'import export executive', 'shipping coordinator', 'operations planner'] },
  { id: 'cat-13', name: 'Transport', slug: 'transport', description: 'Fleet operations, aviation, maritime shipping, and commercial transit.', sort_order: 13, is_active: true, subcategories: ['truck driver', 'delivery driver', 'courier', 'bus driver', 'taxi driver', 'chauffeur', 'fleet manager', 'pilot', 'flight attendant', 'maritime officer', 'dispatcher', 'transport planner'] },
  { id: 'cat-14', name: 'Agriculture', slug: 'agriculture', description: 'Agronomy, food systems, sustainable farming, and agricultural technology.', sort_order: 14, is_active: true, subcategories: ['farm worker', 'farm manager', 'agronomist', 'agricultural engineer', 'horticulturist', 'agricultural technician', 'livestock assistant', 'irrigation specialist', 'food safety officer'] },
  { id: 'cat-15', name: 'Engineering', slug: 'engineering', description: 'Mechanical, electrical, civil, chemical, and industrial systems engineering.', sort_order: 15, is_active: true, subcategories: ['mechanical engineer', 'electrical engineer', 'civil engineer', 'chemical engineer', 'industrial engineer', 'automotive engineer', 'electronics engineer', 'design engineer', 'maintenance engineer', 'project engineer', 'structural engineer'] },
  { id: 'cat-16', name: 'Beauty', slug: 'beauty', description: 'Cosmetic formulation, salon management, aesthetics, and luxury beauty retail.', sort_order: 16, is_active: true, subcategories: ['beauty therapist', 'hair stylist', 'hairdresser', 'barber', 'makeup artist', 'nail technician', 'esthetician', 'spa therapist', 'salon manager', 'cosmetologist'] },
  { id: 'cat-17', name: 'Security', slug: 'security', description: 'Physical security operations, corporate risk, and protective services.', sort_order: 17, is_active: true, subcategories: ['security guard', 'security officer', 'CCTV operator', 'loss prevention officer', 'security supervisor', 'security manager', 'risk manager', 'safety and security coordinator'] },
  { id: 'cat-18', name: 'Customer Support', slug: 'customer-support', description: 'Technical support, client success, multilingual service desks, and operations.', sort_order: 18, is_active: true, subcategories: ['customer service representative', 'customer support agent', 'call center agent', 'contact center executive', 'technical support specialist', 'help desk analyst', 'client success manager', 'customer success associate', 'chat support', 'multilingual support'] },
  { id: 'cat-19', name: 'Media', slug: 'media', description: 'Journalism, broadcasting, video production, editorial, and publishing.', sort_order: 19, is_active: true, subcategories: ['journalist', 'reporter', 'video editor', 'photographer', 'videographer', 'news producer', 'broadcast technician', 'content producer', 'copywriter', 'editor', 'animator', 'podcast producer'] },
  { id: 'cat-20', name: 'Design', slug: 'design', description: 'Product design, UX research, brand identity, and industrial design.', sort_order: 20, is_active: true, subcategories: ['graphic designer', 'UI designer', 'UX designer', 'product designer', 'web designer', 'UX researcher', 'motion designer', '3D artist', 'interior designer', 'brand designer', 'illustrator'] },
  { id: 'cat-21', name: 'Administration', slug: 'administration', description: 'Executive operations, office management, HR coordination, and compliance.', sort_order: 21, is_active: true, subcategories: ['administrative assistant', 'office assistant', 'office manager', 'executive assistant', 'data entry operator', 'HR assistant', 'HR manager', 'recruiter', 'talent acquisition specialist', 'operations executive', 'project coordinator'] },
  { id: 'cat-22', name: 'Freelance', slug: 'freelance', description: 'Independent consulting, project-based contracts, and fractional leadership.', sort_order: 22, is_active: true, subcategories: ['freelance developer', 'freelance designer', 'independent consultant', 'virtual assistant', 'remote contractor', 'freelance writer', 'freelance translator', 'consultant', 'fractional executive', 'gig worker'] },
  { id: 'cat-23', name: 'Internships', slug: 'internships', description: 'Graduate fellowships, summer placements, and early-career rotational programs.', sort_order: 23, is_active: true, subcategories: ['intern', 'software engineering intern', 'marketing intern', 'finance intern', 'HR intern', 'design intern', 'research intern', 'summer internship', 'graduate trainee', 'management trainee', 'apprentice'] },
];

export const GLOBAL_COUNTRIES_REFERENCE: CountryItem[] = [
  { id: 'ctry-1', name: 'United States', iso_code: 'US', region: 'North America', currency_code: 'USD', is_active: true },
  { id: 'ctry-2', name: 'United Kingdom', iso_code: 'GB', region: 'Europe', currency_code: 'GBP', is_active: true },
  { id: 'ctry-3', name: 'Germany', iso_code: 'DE', region: 'Europe', currency_code: 'EUR', is_active: true },
  { id: 'ctry-4', name: 'Canada', iso_code: 'CA', region: 'North America', currency_code: 'CAD', is_active: true },
  { id: 'ctry-5', name: 'Singapore', iso_code: 'SG', region: 'Asia-Pacific', currency_code: 'SGD', is_active: true },
  { id: 'ctry-6', name: 'Australia', iso_code: 'AU', region: 'Asia-Pacific', currency_code: 'AUD', is_active: true },
  { id: 'ctry-7', name: 'Netherlands', iso_code: 'NL', region: 'Europe', currency_code: 'EUR', is_active: true },
  { id: 'ctry-8', name: 'Switzerland', iso_code: 'CH', region: 'Europe', currency_code: 'CHF', is_active: true },
  { id: 'ctry-9', name: 'Japan', iso_code: 'JP', region: 'Asia-Pacific', currency_code: 'JPY', is_active: true },
  { id: 'ctry-10', name: 'United Arab Emirates', iso_code: 'AE', region: 'Middle East', currency_code: 'AED', is_active: true },
  { id: 'ctry-11', name: 'France', iso_code: 'FR', region: 'Europe', currency_code: 'EUR', is_active: true },
  { id: 'ctry-12', name: 'Ireland', iso_code: 'IE', region: 'Europe', currency_code: 'EUR', is_active: true },
  { id: 'ctry-13', name: 'India', iso_code: 'IN', region: 'Asia-Pacific', currency_code: 'INR', is_active: true },
  { id: 'ctry-14', name: 'Portugal', iso_code: 'PT', region: 'Europe', currency_code: 'EUR', is_active: true },
  { id: 'ctry-15', name: 'Spain', iso_code: 'ES', region: 'Europe', currency_code: 'EUR', is_active: true },
  { id: 'ctry-16', name: 'Sweden', iso_code: 'SE', region: 'Europe', currency_code: 'SEK', is_active: true },
  { id: 'ctry-17', name: 'Poland', iso_code: 'PL', region: 'Europe', currency_code: 'PLN', is_active: true },
  { id: 'ctry-18', name: 'Brazil', iso_code: 'BR', region: 'Latin America', currency_code: 'BRL', is_active: true },
  { id: 'ctry-19', name: 'South Korea', iso_code: 'KR', region: 'Asia-Pacific', currency_code: 'KRW', is_active: true },
  { id: 'ctry-20', name: 'New Zealand', iso_code: 'NZ', region: 'Asia-Pacific', currency_code: 'NZD', is_active: true },
];

export interface CareerGuideArticle {
  slug: string;
  category: string;
  title: string;
  readTime: string;
  publishedDate: string;
  summary: string;
  image?: string;
  sections: { heading: string; body: string }[];
}

export const CAREER_ADVICE_ARTICLES: CareerGuideArticle[] = [
  {
    slug: 'international-cv-standards',
    category: 'Global Applications',
    title: 'How to Format Your CV for European, North American, and APAC Employers',
    readTime: '6 min read',
    publishedDate: 'November 2026',
    image: careerAdviceImage,
    summary: 'Regional hiring committees evaluate resumes differently. Learn when to omit photos, how to translate degree credentials, and how to quantify cross-border impact.',
    sections: [
      {
        heading: '01. Standardize Dates, Currencies, and Credentials',
        body: 'When applying across borders, avoid region-specific abbreviations or unexplained grading scales. Spell out months (e.g., March 2023 – October 2026), clarify degree equivalents (such as MSc in Computer Science), and express commercial outcomes in globally recognized currencies like USD or EUR alongside local figures.'
      },
      {
        heading: '02. Tailor Photo and Personal Detail Norms',
        body: 'In the United States, United Kingdom, and Canada, anti-discrimination standards strongly discourage including headshots, birth dates, or marital status on a CV. In contrast, DACH region and parts of APAC often accept concise executive profiles. Maintain a clean two-page master CV free of personal identifiers for international applications unless explicitly requested.'
      },
      {
        heading: '03. Highlight Asynchronous and Cross-Cultural Execution',
        body: 'International employers prioritize candidates who can coordinate across time zones without heavy hand-holding. Document concrete examples of leading distributed teams, writing architectural specifications, or managing multi-country compliance.'
      }
    ]
  },
  {
    slug: 'visa-sponsorship-negotiation',
    category: 'Relocation & Visas',
    title: 'Navigating Employer Visa Sponsorship and Relocation Packages',
    readTime: '8 min read',
    publishedDate: 'November 2026',
    image: internationalHubImage,
    summary: 'A structured checklist for evaluating work permit timelines, EU Blue Card thresholds, and relocation allowances before signing an international offer.',
    sections: [
      {
        heading: '01. Clarify Permit Eligibility Early in the Process',
        body: 'Verify whether the hiring entity holds an active sponsor license in the target jurisdiction. In markets such as the UK, Germany, Singapore, and Australia, recognized sponsors can expedite skilled worker visas within 4 to 8 weeks when salary thresholds and degree recognitions are prepared in advance.'
      },
      {
        heading: '02. Understand Total Relocation Support',
        body: 'Strong international offers separate base salary from one-time relocation logistics: flight reimbursement, 30 to 60 days of temporary corporate housing, tax advisory during the transition year, and dependent visa filing fees.'
      },
      {
        heading: '03. Protect Start Dates with Contingency Language',
        body: 'Ensure your employment contract ties your official start date to visa issuance rather than a rigid calendar day, preventing administrative delays at consulates from jeopardizing your offer.'
      }
    ]
  },
  {
    slug: 'async-remote-interviews',
    category: 'Remote Work',
    title: 'Mastering Asynchronous Technical and Executive Interviews Across Time Zones',
    readTime: '5 min read',
    publishedDate: 'October 2026',
    image: remoteWorkspaceImage,
    summary: 'How distributed organizations evaluate written communication, structured thinking, and reliable ownership during remote hiring loops.',
    sections: [
      {
        heading: '01. Treat Written Take-Homes as Production Artifacts',
        body: 'Remote-first organizations run on written documentation. When completing a case study or architecture memo, open with an executive summary, state assumptions clearly, and highlight trade-offs rather than burying conclusions at the bottom.'
      },
      {
        heading: '02. Establish Calendar Overlap Hygiene',
        body: 'Confirm time zones explicitly with UTC offsets when scheduling live panels. Prepare concise portfolio walkthroughs that demonstrate your ability to run crisp 25-minute synchronous reviews.'
      },
      {
        heading: '03. Verify Employer-of-Record and Payroll Compliance',
        body: 'Before accepting a borderless remote contract, confirm whether the company hires via a local subsidiary, an Employer of Record (EOR), or an independent contractor agreement—and how statutory leave, healthcare, and tax withholding are handled.'
      }
    ]
  }
];
