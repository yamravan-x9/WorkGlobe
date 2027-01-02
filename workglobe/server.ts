import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  AUTHORIZED_ADMIN_EMAIL,
  getSupabasePublicClient,
  getSupabaseServerConfig,
  getSupabaseUserClient,
} from './server/supabaseClient.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface AuthenticatedRequest extends Request {
  supabase?: SupabaseClient;
  authUser?: {
    id: string;
    email: string;
    role: 'candidate' | 'employer' | 'admin';
    status: 'active' | 'suspended';
    full_name: string;
    userMetadata?: {
      company_name?: string;
      headquarters_country?: string;
      full_name?: string;
    };
  };
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function isSafeHttpUrl(value: string | null | undefined): boolean {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim())
  );
}

async function sendContactNotification(input: { name: string; email: string; subject: string; message: string }): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const to = process.env.ADMIN_EMAIL || AUTHORIZED_ADMIN_EMAIL;
  if (!apiKey || !from || !to) return;

  const text = [
    'A new WorkGlobe contact inquiry was submitted.',
    '',
    `Name: ${input.name}`,
    `Email: ${input.email}`,
    `Subject: ${input.subject}`,
    '',
    input.message,
  ].join('\\n');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject: `WorkGlobe contact: ${input.subject}`, text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      console.error(`WorkGlobe contact email delivery failed with status ${response.status}.`);
    }
  } catch (error) {
    console.error('WorkGlobe contact email delivery failed:', error instanceof Error ? error.message : 'Unknown error');
  }
}

function isValidSlug(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{1,120}$/i.test(value.trim());
}

function sanitizeSearchQuery(raw: string): string {
  return raw
    .replace(/[,()*%\:\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

function sanitizeOwnedStoragePath(
  rawPath: unknown,
  ownerId: string,
  allowedExtensions?: string[]
): string | null {
  if (typeof rawPath !== 'string') return null;
  const trimmed = rawPath.trim();
  if (!trimmed) return null;
  if (trimmed.includes('..') || trimmed.includes('\\') || trimmed.startsWith('/')) {
    return null;
  }
  const expectedPrefix = `${ownerId}/`;
  if (!trimmed.startsWith(expectedPrefix) || trimmed.length <= expectedPrefix.length) {
    return null;
  }
  if (allowedExtensions && allowedExtensions.length > 0) {
    const lower = trimmed.toLowerCase();
    if (!allowedExtensions.some((ext) => lower.endsWith(ext))) {
      return null;
    }
  }
  return trimmed.slice(0, 300);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isDisallowedRedirectHost(value: string): boolean {
  return /aistudio\.google\.com|accounts\.google\.com/i.test(value);
}

function isAiStudioPreviewHost(value: string): boolean {
  return /(?:^|\/\/)ais-(?:dev|pre)-[^/]+\.run\.app/i.test(value);
}

function resolvePublicBaseUrl(req: Request): string {
  const rawAppUrl = (process.env.APP_URL || '').trim();
  const forwardedProto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .split(',')[0]
    .trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || '')
    .split(',')[0]
    .trim();
  const hostLooksStandalone = Boolean(host) && !isAiStudioPreviewHost(host);

  // Always publish an origin, never an APP_URL path/query/hash. A malformed
  // APP_URL must not create sitemap entries such as /workglobe/jobs.
  const toPublicOrigin = (candidate: string): string | null => {
    try {
      const parsed = new URL(candidate);
      if (!['http:', 'https:'].includes(parsed.protocol)) return null;
      if (isDisallowedRedirectHost(parsed.hostname)) return null;
      return parsed.origin;
    } catch {
      return null;
    }
  };

  const configuredOrigin =
    rawAppUrl && !(isAiStudioPreviewHost(rawAppUrl) && hostLooksStandalone)
      ? toPublicOrigin(rawAppUrl)
      : null;
  if (configuredOrigin) return configuredOrigin;

  const requestOrigin = toPublicOrigin(`${forwardedProto}://${host}`);
  return requestOrigin || 'https://workglobe.onrender.com';
}

function createRateLimiter(options: { windowMs: number; maxRequests: number; message: string }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  // Periodic sweep prevents unbounded memory growth under sustained traffic
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, Math.max(options.windowMs, 60_000));
  cleanup.unref?.();

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = hits.get(ip);

    if (!existing || existing.resetAt <= now) {
      hits.set(ip, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({ error: options.message });
      return;
    }

    existing.count += 1;
    next();
  };
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const cfg = getSupabaseServerConfig();
  if (!cfg.isServerConfigured) {
    res.status(503).json({
      error: 'Supabase credentials are not configured.',
      code: 'SUPABASE_NOT_CONFIGURED',
    });
    return;
  }

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    res.status(401).json({ error: 'Authentication token is required.' });
    return;
  }

  const userClient = getSupabaseUserClient(token);
  if (!userClient) {
    res.status(503).json({ error: 'Unable to initialize Supabase session client.' });
    return;
  }

  const { data: userData, error: userError } = await userClient.auth.getUser(token);
  if (userError || !userData.user || !userData.user.email) {
    res.status(401).json({ error: 'Invalid or expired authentication session.' });
    return;
  }

  const email = userData.user.email.toLowerCase();
  let { data: profile } = await userClient
    .from('profiles')
    .select('id, email, role, status, full_name')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (!profile) {
    const requested = String(userData.user.user_metadata?.requested_role || 'candidate').toLowerCase();
    const safeRole: 'candidate' | 'employer' | 'admin' =
      email === AUTHORIZED_ADMIN_EMAIL
        ? 'admin'
        : requested === 'employer'
        ? 'employer'
        : 'candidate';

    const fullName = String(userData.user.user_metadata?.full_name || email.split('@')[0] || '');
    const { data: created, error: createErr } = await userClient
      .from('profiles')
      .insert({
        id: userData.user.id,
        email,
        full_name: fullName,
        role: safeRole,
        status: 'active',
      })
      .select('id, email, role, status, full_name')
      .single();

    if (createErr || !created) {
      res.status(500).json({ error: 'Unable to initialize user profile. Ensure supabase/schema.sql has been applied.' });
      return;
    }

    if (created.role === 'candidate') {
      await userClient
        .from('candidate_profiles')
        .upsert({ user_id: userData.user.id }, { onConflict: 'user_id' });
    }

    profile = created;
  } else if (email === AUTHORIZED_ADMIN_EMAIL && (profile.role !== 'admin' || profile.status !== 'active')) {
    // Locked PostgreSQL SECURITY DEFINER RPC ensures only JWT email yamravanx9@gmail.com can restore admin role
    await userClient.rpc('ensure_primary_admin_role');
    const { data: refreshed } = await userClient
      .from('profiles')
      .select('id, email, role, status, full_name')
      .eq('id', userData.user.id)
      .maybeSingle();
    if (refreshed) profile = refreshed;
  }

  if (profile.status === 'suspended') {
    res.status(403).json({ error: 'This account has been suspended by an administrator.' });
    return;
  }

  const rawMeta = userData.user.user_metadata || {};
  req.supabase = userClient;
  req.authUser = {
    id: profile.id,
    email: profile.email,
    role: profile.role,
    status: profile.status,
    full_name: profile.full_name,
    userMetadata: {
      company_name: typeof rawMeta.company_name === 'string' ? rawMeta.company_name : undefined,
      headquarters_country:
        typeof rawMeta.headquarters_country === 'string' ? rawMeta.headquarters_country : undefined,
      full_name: typeof rawMeta.full_name === 'string' ? rawMeta.full_name : undefined,
    },
  };
  next();
}

function requireRole(allowedRoles: Array<'candidate' | 'employer' | 'admin'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const isAuthorizedAdmin =
    req.authUser.role === 'admin' && req.authUser.status === 'active';
  if (!isAuthorizedAdmin) {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '2mb' }));

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (process.env.NODE_ENV === 'production' && req.secure) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  const apiGeneralLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 150,
    message: 'Too many requests. Please slow down and try again shortly.',
  });
  const strictWriteLimiter = createRateLimiter({
    windowMs: 10 * 60_000,
    maxRequests: 10,
    message: 'Submission rate limit reached. Please wait a few minutes before trying again.',
  });
  const authSyncLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
    message: 'Too many session verification attempts. Please wait a moment.',
  });

  app.use('/api', apiGeneralLimiter);

  // Health & Config Status (never leaks keys)
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'WORKGLOBE' });
  });

  app.get('/api/config-status', async (req, res) => {
    const cfg = getSupabaseServerConfig();
    let schemaReady = false;
    let probeError: string | null = null;
    let tablesStatus: Record<string, { exists: boolean; anonVisibleCount: number | null; error: string | null }> | undefined;
    let bucketsStatus: Record<string, { reachable: boolean; note: string }> | undefined;
    let adminRpcLockedFromAnon: boolean | undefined;
    let marketplaceSettings:
      | {
          allow_candidate_signup?: boolean;
          allow_employer_signup?: boolean;
          require_job_approval?: boolean;
        }
      | undefined;

    if (cfg.isServerConfigured) {
      const publicClient = getSupabasePublicClient();
      if (publicClient) {
        const { data: settingsRow } = await publicClient
          .from('platform_settings')
          .select('value')
          .eq('key', 'marketplace')
          .maybeSingle();

        if (settingsRow?.value && typeof settingsRow.value === 'object') {
          const val = settingsRow.value as Record<string, unknown>;
          marketplaceSettings = {
            allow_candidate_signup:
              typeof val.allow_candidate_signup === 'boolean' ? val.allow_candidate_signup : true,
            allow_employer_signup:
              typeof val.allow_employer_signup === 'boolean' ? val.allow_employer_signup : true,
            require_job_approval:
              typeof val.require_job_approval === 'boolean' ? val.require_job_approval : true,
          };
        }

        if (req.query.verify === 'true') {
          const expectedTables = [
            'profiles',
            'candidate_profiles',
            'companies',
            'categories',
            'countries',
            'jobs',
            'saved_jobs',
            'applications',
            'job_alerts',
            'reports',
            'platform_settings',
            'contact_messages',
          ];

          const tableChecks = await Promise.all(
            expectedTables.map(async (tableName) => {
              const { count, error } = await publicClient
                .from(tableName)
                .select('*', { count: 'exact', head: true });
              const message = error?.message || '';
              const missingTable = Boolean(error && (
                error.code === '42P01' ||
                error.code === 'PGRST205' ||
                /does not exist|could not find the table|schema cache.*table/i.test(message)
              ));
              const expectedProtectedAccess = Boolean(error && (
                error.code === '42501' ||
                /permission denied|insufficient privilege|not allowed/i.test(message)
              ));
              return [
                tableName,
                {
                  // A permission-denied response proves the table exists; anonymous visibility is not required.
                  exists: !missingTable && (!error || expectedProtectedAccess),
                  anonVisibleCount: error ? null : count ?? 0,
                  error: missingTable || (error && !expectedProtectedAccess) ? message : null,
                },
              ] as const;
            })
          );
          tablesStatus = Object.fromEntries(tableChecks);

          const expectedBuckets = ['resumes', 'avatars', 'company-logos'];
          const bucketChecks = await Promise.all(
            expectedBuckets.map(async (bucketName) => {
              const { data, error } = await publicClient.storage.from(bucketName).list('', { limit: 1 });
              const missing = Boolean(error && /not found/i.test(error.message));
              return [
                bucketName,
                {
                  reachable: !missing,
                  note: error
                    ? error.message
                    : `Accessible (${Array.isArray(data) ? data.length : 0} root item(s) listed)`,
                },
              ] as const;
            })
          );
          bucketsStatus = Object.fromEntries(bucketChecks);

          const { error: rpcErr } = await publicClient.rpc('ensure_primary_admin_role');
          adminRpcLockedFromAnon = Boolean(rpcErr);

          const catCheck = tablesStatus.categories;
          schemaReady = Object.values(tablesStatus).every((t) => t.exists);
          if (!catCheck?.exists) {
            probeError = catCheck?.error || 'Schema tables unavailable.';
          }
        }
      }
    }

    const rawAppUrl = (process.env.APP_URL || '').trim().replace(/\/$/, '');
    const hostHeader = String(req.headers['x-forwarded-host'] || req.get('host') || '');
    const hostLooksStandalone = Boolean(hostHeader) && !isAiStudioPreviewHost(hostHeader);
    const safeAppUrl =
      rawAppUrl &&
      !isDisallowedRedirectHost(rawAppUrl) &&
      !(isAiStudioPreviewHost(rawAppUrl) && hostLooksStandalone)
        ? rawAppUrl
        : hostLooksStandalone
        ? resolvePublicBaseUrl(req)
        : undefined;

    res.json({
      supabaseClientConfigured: cfg.isClientConfigured,
      supabaseServerConfigured: cfg.isServerConfigured,
      authMode: 'user-scoped-rls',
      schemaReady,
      ...(safeAppUrl ? { appUrl: safeAppUrl } : {}),
      ...(marketplaceSettings ? { marketplaceSettings } : {}),
      ...(req.query.verify === 'true'
        ? {
            diagnostics: {
              urlHostKind: cfg.urlHostKind,
              urlIssue: cfg.urlIssue,
              keyKind: cfg.keyKind,
              probeError,
              adminRpcLockedFromAnon,
              tables: tablesStatus,
              buckets: bucketsStatus,
            },
          }
        : {}),
    });
  });

  // Auth Profile Synchronization (uses user-scoped RLS client; role assignment enforced in PostgreSQL triggers)
  app.post('/api/auth/sync-profile', authSyncLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { full_name, company_name, headquarters_country } = req.body || {};

    const resolvedFullName =
      typeof full_name === 'string' && full_name.trim()
        ? full_name.trim()
        : typeof req.authUser?.userMetadata?.full_name === 'string' &&
          req.authUser.userMetadata.full_name.trim() &&
          !req.authUser.full_name
        ? req.authUser.userMetadata.full_name.trim()
        : '';

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (resolvedFullName) {
      updates.full_name = resolvedFullName.slice(0, 120);
    }

    const { data: updatedProfile, error: updateErr } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', req.authUser!.id)
      .select('*')
      .single();

    if (updateErr) {
      res.status(400).json({ error: updateErr.message });
      return;
    }

    // Bootstrap company for newly registered employers (supports both direct signup and post-confirmation login via userMetadata)
    const effectiveCompanyName =
      typeof company_name === 'string' && company_name.trim()
        ? company_name.trim()
        : typeof req.authUser?.userMetadata?.company_name === 'string' &&
          req.authUser.userMetadata.company_name.trim()
        ? req.authUser.userMetadata.company_name.trim()
        : '';
    const effectiveHqCountry =
      typeof headquarters_country === 'string' && headquarters_country.trim()
        ? headquarters_country.trim()
        : typeof req.authUser?.userMetadata?.headquarters_country === 'string'
        ? req.authUser.userMetadata.headquarters_country.trim()
        : '';

    if (updatedProfile.role === 'employer' && effectiveCompanyName) {
      const { data: existingCompany } = await supabase
        .from('companies')
        .select('id')
        .eq('owner_id', req.authUser!.id)
        .maybeSingle();

      if (!existingCompany) {
        const cleanName = effectiveCompanyName.slice(0, 140);
        const baseSlug = slugify(cleanName) || 'company';
        const uniqueSlug = `${baseSlug}-${req.authUser!.id.slice(0, 8)}`;
        const { error: companyErr } = await supabase.from('companies').insert({
          owner_id: req.authUser!.id,
          name: cleanName,
          slug: uniqueSlug,
          headquarters_country: effectiveHqCountry.slice(0, 100),
          description: '',
          verified: false,
          status: 'active',
        });
        if (companyErr) {
          // Handle concurrent sync-profile race idempotently if this owner's company row was just inserted
          if (companyErr.code === '23505') {
            const { data: racedCompany } = await supabase
              .from('companies')
              .select('id')
              .eq('owner_id', req.authUser!.id)
              .maybeSingle();
            if (racedCompany) {
              res.json({ profile: updatedProfile });
              return;
            }
          }
          res.status(400).json({ error: companyErr.message });
          return;
        }
      }
    }

    res.json({ profile: updatedProfile });
  });

  // PUBLIC MARKETPLACE ROUTES (publishable key governed by public RLS)
  app.get('/api/categories', async (_req, res) => {
    const supabase = getSupabasePublicClient();
    if (!supabase) {
      res.json({ categories: [], configured: false });
      return;
    }
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ categories: data || [], configured: true });
  });

  app.get('/api/countries', async (_req, res) => {
    const supabase = getSupabasePublicClient();
    if (!supabase) {
      res.json({ countries: [], configured: false });
      return;
    }
    const { data, error } = await supabase
      .from('countries')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ countries: data || [], configured: true });
  });

  // Public partner feed: approved, active WorkGlobe vacancies only.
  // Partners must explicitly onboard this feed URL before listings are syndicated.
  app.get('/feeds/jobs.xml', async (req, res) => {
    const supabase = getSupabasePublicClient();
    if (!supabase) {
      res.status(503).type('text/plain').send('WorkGlobe job feed is temporarily unavailable.');
      return;
    }

    const now = new Date().toISOString();
    const allJobs: Array<Record<string, any>> = [];
    const pageSize = 500;
    for (let offset = 0; offset < 5000; offset += pageSize) {
      const { data, error } = await supabase
        .from('jobs')
        .select('id, slug, title, category, country, city, workplace_type, employment_type, experience_level, salary_min, salary_max, salary_currency, salary_period, visa_sponsorship, relocation_assistance, description, responsibilities, requirements, benefits, created_at, updated_at, expires_at, company:companies(name, website, logo_url)')
        .eq('status', 'approved')
        .or(`expires_at.is.null,expires_at.gt.${now}`)
        .order('updated_at', { ascending: false })
        .range(offset, offset + pageSize - 1);

      if (error) {
        res.status(500).type('text/plain').send('Unable to generate WorkGlobe job feed.');
        return;
      }
      const batch = data || [];
      allJobs.push(...(batch as Array<Record<string, any>>));
      if (batch.length < pageSize) break;
    }

    const baseUrl = resolvePublicBaseUrl(req);
    const items = allJobs.map((job) => {
      const company = Array.isArray(job.company) ? job.company[0] : job.company;
      const jobUrl = `${baseUrl}/jobs/${encodeURIComponent(String(job.slug || job.id))}`;
      const location = [job.city, job.country].filter(Boolean).join(', ') || 'Location not specified';
      const description = [
        String(job.description || ''),
        ...(Array.isArray(job.responsibilities) ? job.responsibilities.map((v: unknown) => `Responsibility: ${String(v)}`) : []),
        ...(Array.isArray(job.requirements) ? job.requirements.map((v: unknown) => `Requirement: ${String(v)}`) : []),
        ...(Array.isArray(job.benefits) ? job.benefits.map((v: unknown) => `Benefit: ${String(v)}`) : []),
      ].join('\n\n');
      const salary = job.salary_min != null || job.salary_max != null
        ? `${job.salary_min ?? ''}-${job.salary_max ?? ''} ${job.salary_currency || 'USD'} per ${job.salary_period || 'year'}`
        : '';
      const companyName = String(company?.name || 'Employer');
      return `    <item>
      <guid isPermaLink="false">${escapeXml(String(job.id))}</guid>
      <title>${escapeXml(String(job.title || ''))}</title>
      <link>${escapeXml(jobUrl)}</link>
      <description>${escapeXml(description)}</description>
      <pubDate>${new Date(job.created_at || Date.now()).toUTCString()}</pubDate>
      <company>${escapeXml(companyName)}</company>
      <category>${escapeXml(String(job.category || ''))}</category>
      <location>${escapeXml(location)}</location>
      <country>${escapeXml(String(job.country || ''))}</country>
      <employmentType>${escapeXml(String(job.employment_type || ''))}</employmentType>
      <workplaceType>${escapeXml(String(job.workplace_type || ''))}</workplaceType>
      <experienceLevel>${escapeXml(String(job.experience_level || ''))}</experienceLevel>
      <salary>${escapeXml(salary)}</salary>
      <visaSponsorship>${job.visa_sponsorship ? 'true' : 'false'}</visaSponsorship>
      <relocationAssistance>${job.relocation_assistance ? 'true' : 'false'}</relocationAssistance>
      <companyWebsite>${escapeXml(String(company?.website || ''))}</companyWebsite>
      <companyLogo>${escapeXml(String(company?.logo_url || ''))}</companyLogo>
      <applyUrl>${escapeXml(jobUrl)}</applyUrl>
      <lastUpdated>${escapeXml(String(job.updated_at || job.created_at || ''))}</lastUpdated>
    </item>`;
    }).join('\n');

    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    res.type('application/rss+xml; charset=utf-8').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel>
  <title>WorkGlobe Worldwide Jobs</title>
  <link>${escapeXml(baseUrl)}</link>
  <description>Approved worldwide job opportunities published on WorkGlobe.</description>
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
  <ttl>5</ttl>
${items}
</channel></rss>`
    );
  });


  // Provider-specific publisher feeds. Each partner receives its documented XML schema.
  // Only approved, non-expired WorkGlobe jobs are eligible for external distribution.
  const loadPartnerFeedJobs = async () => {
    const supabase = getSupabasePublicClient();
    if (!supabase) return { error: true as const, jobs: [] as Array<Record<string, any>> };
    const now = new Date().toISOString();
    const jobs: Array<Record<string, any>> = [];
    for (let offset = 0; offset < 5000; offset += 500) {
      const { data, error } = await supabase
        .from('jobs')
        .select('id, slug, title, category, country, city, workplace_type, employment_type, experience_level, salary_min, salary_max, salary_currency, salary_period, description, responsibilities, requirements, benefits, created_at, updated_at, expires_at, company:companies(name, website)')
        .eq('status', 'approved')
        .or(`expires_at.is.null,expires_at.gt.${now}`)
        .order('updated_at', { ascending: false })
        .range(offset, offset + 499);
      if (error) return { error: true as const, jobs: [] as Array<Record<string, any>> };
      const batch = data || [];
      jobs.push(...(batch as Array<Record<string, any>>));
      if (batch.length < 500) break;
    }
    return { error: false as const, jobs };
  };
  const feedCdata = (value: unknown) =>
    `<![CDATA[${String(value ?? '').replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
  const feedDate = (value: unknown) => {
    const date = value ? new Date(String(value)) : new Date();
    const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
    return `${String(safeDate.getUTCDate()).padStart(2, '0')}.${String(safeDate.getUTCMonth() + 1).padStart(2, '0')}.${safeDate.getUTCFullYear()}`;
  };
  const partnerDescription = (job: Record<string, any>) => {
    const parts = [
      String(job.description || ''),
      ...(Array.isArray(job.responsibilities) ? job.responsibilities.map((v: unknown) => `Responsibility: ${String(v)}`) : []),
      ...(Array.isArray(job.requirements) ? job.requirements.map((v: unknown) => `Requirement: ${String(v)}`) : []),
      ...(Array.isArray(job.benefits) ? job.benefits.map((v: unknown) => `Benefit: ${String(v)}`) : []),
    ].filter(Boolean);
    return parts.join('\n\n');
  };

  app.get('/feeds/jooble.xml', async (req, res) => {
    const result = await loadPartnerFeedJobs();
    if (result.error) {
      res.status(503).type('text/plain').send('WorkGlobe Jooble feed is temporarily unavailable.');
      return;
    }
    const baseUrl = resolvePublicBaseUrl(req);
    const items = result.jobs.map((job) => {
      const company = Array.isArray(job.company) ? job.company[0] : job.company;
      const jobUrl = `${baseUrl}/jobs/${encodeURIComponent(String(job.slug || job.id))}`;
      const region = [job.city, job.country].filter(Boolean).join(', ') || 'Location not specified';
      const salary = job.salary_min != null || job.salary_max != null
        ? `${job.salary_min ?? ''}-${job.salary_max ?? ''} ${job.salary_currency || 'USD'} per ${job.salary_period || 'year'}`
        : '';
      const description = partnerDescription(job);
      const descriptionHtml = description.split(/\n+/).filter(Boolean)
        .map((paragraph) => `<p>${escapeXml(paragraph)}</p>`).join('');
      if (!job.title || !company?.name || description.length < 50) return '';
      return `  <job id="${escapeXml(String(job.id))}">
    <link>${feedCdata(jobUrl)}</link>
    <name>${feedCdata(job.title)}</name>
    <region>${feedCdata(region)}</region>
    <country>${feedCdata(job.country || '')}</country>
    <description>${feedCdata(descriptionHtml)}</description>
    <pubdate>${feedCdata(feedDate(job.created_at))}</pubdate>
    <updated>${feedCdata(feedDate(job.updated_at || job.created_at))}</updated>
    ${salary ? `<salary>${feedCdata(salary)}</salary>` : ''}
    <company>${feedCdata(company?.name || '')}</company>
    ${job.expires_at ? `<expire>${feedCdata(feedDate(job.expires_at))}</expire>` : ''}
    <jobtype>${feedCdata(job.employment_type || '')}</jobtype>
  </job>`;
    }).join('\n');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    res.type('application/xml; charset=utf-8').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<jobs>\n${items}\n</jobs>`
    );
  });

  app.get('/feeds/talent.xml', async (req, res) => {
    const result = await loadPartnerFeedJobs();
    if (result.error) {
      res.status(503).type('text/plain').send('WorkGlobe Talent.com feed is temporarily unavailable.');
      return;
    }
    const baseUrl = resolvePublicBaseUrl(req);
    const items = result.jobs.map((job) => {
      const company = Array.isArray(job.company) ? job.company[0] : job.company;
      const jobUrl = `${baseUrl}/jobs/${encodeURIComponent(String(job.slug || job.id))}`;
      const city = String(job.city || (job.workplace_type === 'remote' ? 'Remote' : ''));
      const description = partnerDescription(job);
      const descriptionHtml = description.split(/\n+/).filter(Boolean)
        .map((paragraph) => `<p>${escapeXml(paragraph)}</p>`).join('');
      if (!job.title || !company?.name || !city || !job.country || description.length < 50) return '';
      return `  <job>
    <referencenumber>${feedCdata(job.id)}</referencenumber>
    <title>${feedCdata(job.title)}</title>
    <company>${feedCdata(company?.name || '')}</company>
    <city>${feedCdata(city)}</city>
    <state>${feedCdata('')}</state>
    <country>${feedCdata(job.country || '')}</country>
    <dateposted>${feedCdata(new Date(job.created_at || Date.now()).toISOString())}</dateposted>
    <url>${feedCdata(jobUrl)}</url>
    <description>${feedCdata(descriptionHtml)}</description>
    <jobtype>${feedCdata(job.employment_type || '')}</jobtype>
    <category>${feedCdata(job.category || '')}</category>
    <salary>${feedCdata(job.salary_min != null || job.salary_max != null ? `${job.salary_min ?? ''}-${job.salary_max ?? ''} ${job.salary_currency || 'USD'}` : '')}</salary>
  </job>`;
    }).join('\n');
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    res.type('application/xml; charset=utf-8').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<source>\n  <publisher>WorkGlobe</publisher>\n  <publisherurl>${feedCdata(baseUrl)}</publisherurl>\n  <lastbuilddate>${new Date().toISOString()}</lastbuilddate>\n${items}\n</source>`
    );
  });

  // Public job-source network. All external listings retain their original apply URL and attribution.
  const externalJobsCache = new Map<string, { fetchedAt: number; jobs: Array<Record<string, any>> }>();
  const safeBoardId = (value: unknown) => /^[a-zA-Z0-9._-]{1,100}$/.test(String(value || ''));
  const normalizeExternalJob = (job: Record<string, any>, source: string) => ({
    id: String(job.id || job.guid || job.jobId || job.url || job.applyUrl || ''),
    title: String(job.title || job.jobTitle || job.name || 'Untitled role'),
    company: String(job.company || job.companyName || job.organization || job.company_name || 'Employer not listed'),
    location: String(job.location || job.jobGeo || job.locationName || job.city || 'Location not specified'),
    category: String(job.category || job.department || job.team || (Array.isArray(job.jobIndustry) ? job.jobIndustry.join(', ') : job.jobIndustry) || 'Not specified'),
    employmentType: String(job.employmentType || job.jobType || job.type || 'Not specified'),
    level: String(job.seniority || job.jobLevel || job.experienceLevel || 'Not specified'),
    description: String(job.description || job.jobDescription || job.jobExcerpt || job.content || ''),
    publishedAt: String(job.publishedAt || job.pubDate || job.createdAt || job.published || ''),
    salary: String(job.compensation || job.salary || (job.salaryMin || job.salaryMax
      ? [job.salaryMin, job.salaryMax].filter(value => value !== null && value !== undefined && value !== '').join(' - ') + ' ' + String(job.salaryCurrency || '') + (job.salaryPeriod ? ' / ' + String(job.salaryPeriod) : '')
      : (job.annualSalaryMin || job.annualSalaryMax
        ? [job.annualSalaryMin, job.annualSalaryMax].filter(Boolean).join(' - ') + ' ' + String(job.salaryCurrency || '')
        : ''))),
    source,
    sourceUrl: String(job.url || job.jobUrl || job.hostedUrl || job.absolute_url || job.applicationLink || job.applyUrl || ''),
    applyUrl: String(job.applicationLink || job.applyUrl || job.hostedUrl || job.absolute_url || job.url || job.jobUrl || ''),
  });

  // COMPANY CAREERS-SOURCE ONBOARDING (employer submissions; admin-reviewed; no arbitrary URL fetching)
  const detectCompanySourceProvider = (rawUrl: string) => {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const parts = parsed.pathname.split('/').filter(Boolean);
    if ((host === 'boards.greenhouse.io' || host === 'job-boards.greenhouse.io')) return { provider: 'greenhouse', boardKey: parts[0] || '' };
    if (host === 'jobs.lever.co' || host === 'jobs.eu.lever.co') return { provider: 'lever', boardKey: parts[0] || '' };
    if (host === 'jobs.ashbyhq.com') return { provider: 'ashby', boardKey: parts[0] || '' };
    if (host === 'careers.smartrecruiters.com' || host === 'jobs.smartrecruiters.com') return { provider: 'smartrecruiters', boardKey: parts[0] || '' };
    if (host.endsWith('.recruitee.com')) return { provider: 'recruitee', boardKey: host.slice(0, -'.recruitee.com'.length) };
    if (host === 'apply.workable.com') return { provider: 'workable', boardKey: parts[0] || '' };
    return { provider: 'direct', boardKey: '' };
  };

  app.get('/api/company-job-sources/mine', requireAuth, requireRole(['employer', 'admin']), async (req: AuthenticatedRequest, res) => {
    const { data, error } = await req.supabase!
      .from('company_job_sources')
      .select('id, company_name, careers_url, provider, board_key, country, status, review_notes, last_checked_at, last_sync_status, last_sync_error, created_at, updated_at')
      .eq('submitted_by', req.authUser!.id)
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ sources: data || [] });
  });

  app.post('/api/company-job-sources', strictWriteLimiter, requireAuth, requireRole(['employer', 'admin']), async (req: AuthenticatedRequest, res) => {
    const body = req.body || {};
    const companyName = typeof body.company_name === 'string' ? body.company_name.trim() : '';
    const careersUrl = typeof body.careers_url === 'string' ? body.careers_url.trim() : '';
    const country = typeof body.country === 'string' ? body.country.trim().slice(0, 100) : '';
    if (companyName.length < 2 || companyName.length > 160) {
      res.status(400).json({ error: 'Enter a company name between 2 and 160 characters.' });
      return;
    }
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(careersUrl);
    } catch {
      res.status(400).json({ error: 'Enter a valid public company careers-page URL.' });
      return;
    }
    const host = parsedUrl.hostname.toLowerCase();
    if (parsedUrl.protocol !== 'https:' || !host || host === 'localhost' || host.endsWith('.local') ||
      /^(127\.|10\.|192\.168\.|169\.254\.)/.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.includes('@') || parsedUrl.username || parsedUrl.password) {
      res.status(400).json({ error: 'Only public HTTPS careers pages are accepted.' });
      return;
    }
    const detected = detectCompanySourceProvider(parsedUrl.toString());
    if (detected.provider !== 'direct' && !detected.boardKey) {
      res.status(400).json({ error: 'Paste the full company careers board URL, including its company board identifier.' });
      return;
    }
    const supabase = req.supabase!;
    let companyId: string | null = null;
    if (req.authUser!.role === 'employer') {
      const { data: company } = await supabase.from('companies').select('id, name').eq('owner_id', req.authUser!.id).maybeSingle();
      companyId = company?.id || null;
    }
    const { data, error } = await supabase.from('company_job_sources').insert({
      submitted_by: req.authUser!.id,
      company_id: companyId,
      company_name: companyName,
      careers_url: parsedUrl.toString(),
      provider: detected.provider,
      board_key: detected.boardKey || null,
      country,
      status: 'pending',
    }).select('id, company_name, careers_url, provider, board_key, country, status, created_at').single();
    if (error) {
      if (error.code === '23505') {
        res.status(409).json({ error: 'This careers source has already been submitted to WorkGlobe.' });
        return;
      }
      res.status(400).json({ error: error.message });
      return;
    }
    res.status(201).json({ source: data, message: 'Careers source submitted for review. It will not publish jobs until verified.' });
  });

  app.get('/api/admin/company-job-sources', requireAuth, requireRole(['admin']), requireAdmin, async (req: AuthenticatedRequest, res) => {
    const status = String(req.query.status || 'pending');
    const allowed = ['pending', 'approved', 'rejected', 'paused'];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid source status filter.' });
      return;
    }
    const { data, error } = await req.supabase!
      .from('company_job_sources')
      .select('*')
      .eq('status', status)
      .order('created_at', { ascending: true })
      .limit(200);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ sources: data || [] });
  });

  app.patch('/api/admin/company-job-sources/:id', requireAuth, requireRole(['admin']), requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid source ID.' });
      return;
    }
    const status = String(req.body?.status || '');
    if (!['approved', 'rejected', 'paused'].includes(status)) {
      res.status(400).json({ error: 'Choose approved, rejected, or paused.' });
      return;
    }
    const notes = typeof req.body?.review_notes === 'string' ? req.body.review_notes.trim().slice(0, 2000) : '';
    if (status === 'approved') {
      const { data: existingSource, error: sourceLookupError } = await req.supabase!
        .from('company_job_sources')
        .select('provider, company_id, submitted_by, company_name')
        .eq('id', req.params.id)
        .maybeSingle();
      if (sourceLookupError) {
        res.status(500).json({ error: 'Unable to verify the company feed provider.' });
        return;
      }
      if (!existingSource) {
        res.status(404).json({ error: 'Company feed source not found.' });
        return;
      }
      if (existingSource.submitted_by !== req.authUser!.id) {
        if (!existingSource.company_id) {
          res.status(400).json({ error: 'This source is not linked to a verified company profile. Ask the employer to create and verify its company profile before source approval.' });
          return;
        }
        const { data: linkedCompany, error: companyError } = await req.supabase!
          .from('companies')
          .select('id, name, verified, status')
          .eq('id', existingSource.company_id)
          .maybeSingle();
        if (companyError || !linkedCompany) {
          res.status(500).json({ error: 'Unable to verify the company profile linked to this feed.' });
          return;
        }
        if (!linkedCompany.verified || linkedCompany.status !== 'active' ||
          linkedCompany.name.trim().toLowerCase() !== String(existingSource.company_name || '').trim().toLowerCase()) {
          res.status(400).json({ error: 'Verify and activate the linked company profile, and make sure its legal/display name matches the submitted source before approving its feed.' });
          return;
        }
      }
      const supportedProviders = ['greenhouse', 'lever', 'ashby', 'smartrecruiters', 'recruitee', 'workable'];
      if (!supportedProviders.includes(existingSource.provider)) {
        res.status(400).json({ error: 'This careers page is not on a supported automatic-import ATS. Do not approve it for automated syncing; request a supported public ATS feed or provider permission first.' });
        return;
      }
    }
    const { data, error } = await req.supabase!
      .from('company_job_sources')
      .update({ status, review_notes: notes, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    await req.supabase!.from('admin_audit_logs').insert({
      admin_id: req.authUser!.id,
      admin_email: req.authUser!.email,
      action: 'company_job_source_' + status,
      target_type: 'company_job_source',
      target_id: req.params.id,
      details: { company_name: data.company_name, provider: data.provider, review_notes: notes },
    });
    res.json({ source: data });
  });

  app.get('/api/imported-jobs', async (req, res) => {
    const supabase = getSupabasePublicClient();
    if (!supabase) {
      res.json({ jobs: [], total: 0, configured: false });
      return;
    }
    // Only show imported listings while their originating company feed remains approved.
    // Pausing or rejecting a feed must immediately remove its imported jobs from public results.
    const { data: approvedSources, error: sourceError } = await supabase
      .from('company_job_sources')
      .select('id')
      .eq('status', 'approved')
      .in('provider', ['greenhouse', 'lever', 'ashby', 'smartrecruiters', 'recruitee', 'workable'])
      .limit(500);
    if (sourceError) {
      res.status(500).json({ error: sourceError.message });
      return;
    }
    const approvedSourceIds = (approvedSources || []).map(source => source.id);
    if (!approvedSourceIds.length) {
      res.json({ jobs: [], total: 0, configured: true });
      return;
    }
    const { data, error } = await supabase
      .from('external_imported_jobs')
      .select('id, provider, title, company_name, location, country, category, employment_type, description, job_url, apply_url, salary, published_at')
      .eq('status', 'active')
      .in('source_id', approvedSourceIds)
      .order('published_at', { ascending: false, nullsFirst: false })
      .limit(300);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    const keyword = String(req.query.q || '').trim().toLowerCase();
    const geo = String(req.query.geo || '').trim().toLowerCase();
    const jobs = (data || []).filter(job => {
      const haystack = [job.title, job.company_name, job.category, job.description, job.employment_type].join(' ').toLowerCase();
      const location = [job.location, job.country].join(' ').toLowerCase();
      return (!keyword || haystack.includes(keyword)) && (!geo || location.includes(geo));
    }).map(job => ({
      id: job.id,
      title: job.title,
      company: job.company_name,
      location: job.location || job.country || 'Location not specified',
      category: job.category || 'Not specified',
      employmentType: job.employment_type || 'Not specified',
      level: 'Not specified',
      description: job.description || '',
      publishedAt: job.published_at || '',
      salary: job.salary || '',
      source: job.provider,
      sourceUrl: job.job_url,
      applyUrl: job.apply_url,
    }));
    res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=120');
    res.json({ jobs: jobs.slice(0, 150), total: jobs.length, configured: true });
  });

  app.get('/api/network-jobs', async (req, res) => {
    let provider = String(req.query.provider || 'all').trim().toLowerCase();
    let board = String(req.query.board || '').trim();
    const careerUrl = String(req.query.career_url || '').trim();
    if (careerUrl) {
      try {
        const parsed = new URL(careerUrl);
        const host = parsed.hostname.toLowerCase();
        const parts = parsed.pathname.split('/').filter(Boolean);
        if (parsed.protocol !== 'https:') throw new Error('Use a secure https careers-page URL.');
        if ((host === 'boards.greenhouse.io' || host === 'job-boards.greenhouse.io')) { provider = 'greenhouse'; board = parts[0] || ''; }
        else if (host === 'jobs.lever.co' || host === 'jobs.eu.lever.co') { provider = 'lever'; board = parts[0] || ''; }
        else if (host === 'jobs.ashbyhq.com') { provider = 'ashby'; board = parts[0] || ''; }
        else if (host === 'careers.smartrecruiters.com' || host === 'jobs.smartrecruiters.com') { provider = 'smartrecruiters'; board = parts[0] || ''; }
        else if (host.endsWith('.recruitee.com')) { provider = 'recruitee'; board = host.slice(0, -'.recruitee.com'.length); }
        else if (host === 'apply.workable.com') { provider = 'workable'; board = parts[0] || ''; }
        else throw new Error('This careers URL is not on a supported public ATS yet. Supported: Greenhouse, Lever, Ashby, SmartRecruiters, Recruitee and Workable.');
      } catch (error) {
        res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid careers URL.' });
        return;
      }
    }
    const allowedProviders = ['all', 'jobicy', 'remoteok', 'greenhouse', 'lever', 'ashby', 'smartrecruiters', 'recruitee', 'workable'];
    if (!allowedProviders.includes(provider)) {
      res.status(400).json({ error: 'Unsupported provider.' });
      return;
    }
    if (['greenhouse', 'lever', 'ashby', 'smartrecruiters', 'recruitee', 'workable'].includes(provider) && !safeBoardId(board)) {
      res.status(400).json({ error: 'Enter the public company board name or identifier from its careers URL.' });
      return;
    }

    const cacheKey = provider === 'all' ? 'all' : ['jobicy', 'remoteok'].includes(provider) ? provider : provider + ':' + board;
    const now = Date.now();
    let cached = externalJobsCache.get(cacheKey);
    let staleCacheUsed = false;
    if (!cached || now - cached.fetchedAt > 60 * 60 * 1000) {
      try {
        let sourceJobs: Array<{ source: string; jobs: Array<Record<string, any>> }> = [];
        if (provider === 'all') {
          // Public feeds are independent: a timeout or outage at one provider
          // must never prevent listings from the other available providers.
          const loadPublicFeed = async (
            source: string,
            url: string,
            headers: Record<string, string> = {},
          ): Promise<{ source: string; jobs: Array<Record<string, any>> } | null> => {
            const fetchPublicFeed = async (target: string) => {
              const options: RequestInit = {
                headers: { Accept: 'application/json', ...headers },
                signal: AbortSignal.timeout(30000),
              };
              let response = await fetch(target, options);
              // Public feeds can briefly rate-limit or return gateway errors.
              // Retry once, honoring a short numeric Retry-After when supplied.
              if ([429, 502, 503, 504].includes(response.status)) {
                const retryAfter = Number(response.headers.get('retry-after') || 0);
                const delay = Number.isFinite(retryAfter) && retryAfter > 0
                  ? Math.min(retryAfter * 1000, 5000)
                  : 1500;
                await new Promise(resolve => setTimeout(resolve, delay));
                response = await fetch(target, options);
              }
              return response;
            };
            try {
              if (source === 'Jobicy') {
                // Jobicy exposes a cursor-paginated seven-day feed. Read up to
                // three pages per hourly cache refresh so the network page is
                // not limited to the first 100 current listings.
                const jobs: Array<Record<string, any>> = [];
                let cursor: string | null = null;
                let pages = 0;
                do {
                  const pageUrl = new URL(url);
                  pageUrl.searchParams.set('count', '100');
                  if (cursor) pageUrl.searchParams.set('cursor', cursor);
                  const response = await fetchPublicFeed(pageUrl.toString());
                  if (!response.ok) throw new Error(source + ' returned ' + response.status);
                  const payload = await response.json() as any;
                  if (payload?.success === false) throw new Error(payload.error || source + ' feed request failed');
                  if (Array.isArray(payload?.jobs)) jobs.push(...payload.jobs);
                  pages += 1;
                  const nextCursor = typeof payload?.nextCursor === 'string' ? payload.nextCursor : null;
                  if (!nextCursor || pages >= 3) break;
                  cursor = nextCursor;
                } while (cursor);
                return { source, jobs };
              }
              const response = await fetchPublicFeed(url);
              if (!response.ok) throw new Error(source + ' returned ' + response.status);
              const payload = await response.json() as any;
              if (source === 'Remote OK') {
                const jobs = Array.isArray(payload) ? payload.filter((job: any) => job && job.id && job.position).map((job: any) => ({
                  ...job,
                  title: job.position,
                  company: job.company,
                  location: job.location || 'Remote',
                  category: Array.isArray(job.tags) ? job.tags.join(', ') : String(job.tags || ''),
                  employmentType: 'Remote',
                  description: job.description || '',
                  url: job.url,
                  applyUrl: job.apply_url || job.url,
                  publishedAt: job.date || '',
                  salary: job.salary || '',
                })) : [];
                return { source, jobs };
              }
              return { source, jobs: Array.isArray(payload?.jobs) ? payload.jobs : [] };
            } catch (feedError) {
              console.error('Public job feed unavailable:', source, feedError);
              return null;
            }
          };

          const feeds = await Promise.all([
            loadPublicFeed('Jobicy', 'https://jobicy.com/api/jobs?count=100'),
            loadPublicFeed('Remote OK', 'https://remoteok.com/api', {
              'User-Agent': 'WorkGlobeJobDiscovery/1.0 (+https://workglobe.onrender.com)',
            }),
          ]);
          sourceJobs = feeds.filter((feed): feed is { source: string; jobs: Array<Record<string, any>> } => feed !== null);
          if (sourceJobs.length === 0) {
            throw new Error('All public job feeds are temporarily unavailable. Please try again shortly.');
          }
        } else if (provider === 'jobicy') {
          const jobs: Array<Record<string, any>> = [];
          let cursor: string | null = null;
          let pages = 0;
          do {
            const url = new URL('https://jobicy.com/api/jobs');
            url.searchParams.set('count', '100');
            if (cursor) url.searchParams.set('cursor', cursor);
            const response = await fetch(url.toString(), { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
            if (!response.ok) throw new Error('Jobicy public API returned ' + response.status);
            const payload = await response.json() as { jobs?: Array<Record<string, any>>; nextCursor?: string | null; success?: boolean; error?: string };
            if (payload.success === false) throw new Error(payload.error || 'Jobicy public API request failed');
            if (Array.isArray(payload.jobs)) jobs.push(...payload.jobs);
            pages += 1;
            if (!payload.nextCursor || pages >= 3) break;
            cursor = payload.nextCursor;
          } while (cursor);
          sourceJobs.push({ source: 'Jobicy', jobs });
        } else if (provider === 'remoteok') {
          const response = await fetch('https://remoteok.com/api', {
            headers: { Accept: 'application/json', 'User-Agent': 'WorkGlobeJobDiscovery/1.0 (+https://workglobe.onrender.com)' },
            signal: AbortSignal.timeout(15000),
          });
          if (!response.ok) throw new Error('Remote OK public API returned ' + response.status);
          const payload = await response.json() as Array<Record<string, any>>;
          const remoteJobs = Array.isArray(payload) ? payload.filter(job => job && job.id && job.position).map(job => ({
            ...job,
            title: job.position,
            company: job.company,
            location: job.location || 'Remote',
            category: Array.isArray(job.tags) ? job.tags.join(', ') : String(job.tags || ''),
            employmentType: 'Remote',
            description: job.description || '',
            url: job.url,
            applyUrl: job.apply_url || job.url,
            publishedAt: job.date || '',
            salary: job.salary || '',
          })) : [];
          sourceJobs.push({ source: 'Remote OK', jobs: remoteJobs });
        }
        if (provider === 'greenhouse') {
          const response = await fetch('https://boards-api.greenhouse.io/v1/boards/' + encodeURIComponent(board) + '/jobs?content=true', { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
          if (!response.ok) throw new Error('Greenhouse board returned ' + response.status);
          const payload = await response.json() as { jobs?: Array<Record<string, any>> };
          sourceJobs.push({ source: 'Greenhouse', jobs: Array.isArray(payload.jobs) ? payload.jobs.map(j => ({ ...j, company: j.company_name, location: j.location?.name, description: j.content, url: j.absolute_url, publishedAt: j.first_published })) : [] });
        }
        if (provider === 'lever') {
          const response = await fetch('https://api.lever.co/v0/postings/' + encodeURIComponent(board) + '?mode=json', { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
          if (!response.ok) throw new Error('Lever board returned ' + response.status);
          const payload = await response.json() as Array<Record<string, any>>;
          sourceJobs.push({ source: 'Lever', jobs: Array.isArray(payload) ? payload.map(j => ({ ...j, company: j.categories?.team || board, location: j.categories?.location, category: j.categories?.department, employmentType: j.categories?.commitment, description: j.descriptionPlain || j.description, url: j.hostedUrl || j.applyUrl, publishedAt: j.createdAt })) : [] });
        }
        if (provider === 'ashby') {
          const response = await fetch('https://api.ashbyhq.com/posting-api/job-board/' + encodeURIComponent(board) + '?includeCompensation=true', { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
          if (!response.ok) throw new Error('Ashby board returned ' + response.status);
          const payload = await response.json() as { jobs?: Array<Record<string, any>> };
          sourceJobs.push({ source: 'Ashby', jobs: Array.isArray(payload.jobs) ? payload.jobs.map(j => ({ ...j, company: j.companyName || board, location: j.location, category: j.department, description: j.descriptionPlain || j.description, url: j.jobUrl || j.applyUrl, publishedAt: j.publishedAt, salary: j.compensation?.summary })) : [] });
        }
        if (provider === 'smartrecruiters') {
          const response = await fetch('https://api.smartrecruiters.com/v1/companies/' + encodeURIComponent(board) + '/postings?limit=100', { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
          if (!response.ok) throw new Error('SmartRecruiters board returned ' + response.status);
          const payload = await response.json() as { content?: Array<Record<string, any>> };
          sourceJobs.push({ source: 'SmartRecruiters', jobs: Array.isArray(payload.content) ? payload.content.map(j => ({ ...j, company: j.company?.name || board, location: [j.location?.city, j.location?.region, j.location?.country].filter(Boolean).join(', '), category: j.department?.label, url: j.ref || j.applyUrl, publishedAt: j.releasedDate })) : [] });
        }
        if (provider === 'recruitee') {
          const response = await fetch('https://' + encodeURIComponent(board) + '.recruitee.com/api/offers', { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
          if (!response.ok) throw new Error('Recruitee board returned ' + response.status);
          const payload = await response.json() as { offers?: Array<Record<string, any>> };
          sourceJobs.push({ source: 'Recruitee', jobs: Array.isArray(payload.offers) ? payload.offers.map(j => ({ ...j, company: j.company_name || board, location: j.location, category: j.department, url: j.careers_url || j.url, publishedAt: j.created_at })) : [] });
        }
        if (provider === 'workable') {
          const response = await fetch('https://apply.workable.com/api/v1/widget/accounts/' + encodeURIComponent(board), { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
          if (!response.ok) throw new Error('Workable board returned ' + response.status);
          const payload = await response.json() as { jobs?: Array<Record<string, any>> };
          sourceJobs.push({ source: 'Workable', jobs: Array.isArray(payload.jobs) ? payload.jobs.map(j => ({ ...j, company: j.company || board, location: j.location?.location_str || j.location, category: j.department, url: j.url || j.application_url, publishedAt: j.published_on })) : [] });
        }

        const staleCutoff = now - 180 * 24 * 60 * 60 * 1000;
        const normalized = sourceJobs.flatMap(group => group.jobs.map((job: any) => normalizeExternalJob(job, group.source)))
          .filter(job => {
            if (!job.title || !job.sourceUrl || !/^https:\/\//i.test(job.sourceUrl)) return false;
            const publishedTime = Date.parse(job.publishedAt);
            return !Number.isFinite(publishedTime) || publishedTime >= staleCutoff;
          });
        cached = { fetchedAt: now, jobs: normalized };
        externalJobsCache.set(cacheKey, cached);
      } catch (error) {
        console.error('External job source fetch failed:', provider, error);
        // Keep the last known good feed visible during a temporary provider outage.
        // Never replace a healthy cached snapshot with an empty/error response.
        if (cached?.jobs?.length) {
          staleCacheUsed = true;
        } else {
          res.status(502).json({ error: error instanceof Error ? error.message : 'Unable to load the selected public job source.' });
          return;
        }
      }
    }

    const keyword = String(req.query.q || '').trim().toLowerCase();
    const geo = String(req.query.geo || '').trim().toLowerCase();
    const filtered = (cached?.jobs || []).filter(job => {
      const haystack = [job.title, job.company, job.category, job.description, job.employmentType].join(' ').toLowerCase();
      return (!keyword || haystack.includes(keyword)) && (!geo || job.location.toLowerCase().includes(geo));
    });
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    res.json({ providers: provider === 'all' ? ['Jobicy', 'Remote OK'] : [provider], fetchedAt: new Date(cached?.fetchedAt || now).toISOString(), stale: staleCacheUsed, total: filtered.length, jobs: filtered.slice(0, 150) });
  });

  app.get('/api/jobs', async (req, res) => {
    const supabase = getSupabasePublicClient();
    if (!supabase) {
      res.json({ jobs: [], total: 0, page: 1, limit: 20, totalPages: 1, configured: false });
      return;
    }

    const q = String(req.query.q || '').trim();
    const country = String(req.query.country || '').trim();
    const city = String(req.query.city || '').trim();
    const category = String(req.query.category || '').trim();
    const experience = String(req.query.experience || '').trim();
    const employmentType = String(req.query.employment_type || '').trim();
    const workplaceType = String(req.query.workplace_type || '').trim();
    const salaryMin = Number(req.query.salary_min || 0);
    const postedWithin = String(req.query.posted_within || '').trim();
    const visaOnly = req.query.visa === 'true';
    const relocationOnly = req.query.relocation === 'true';
    const sort = String(req.query.sort || 'newest').trim();

    const parsedPage = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const parsedLimit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit || '20'), 10) || 20));
    const offset = (parsedPage - 1) * parsedLimit;

    let query = supabase
      .from('jobs')
      .select('*, company:companies(*)', { count: 'exact' })
      .eq('status', 'approved');

    const safeQ = sanitizeSearchQuery(q);
    if (safeQ) {
      const searchParts = [
        `title.ilike.%${safeQ}%`,
        `description.ilike.%${safeQ}%`,
        `category.ilike.%${safeQ}%`,
      ];
      // Employer-entered requirements and responsibilities are searchable too.
      // These are exact array-item matches, keeping keyword search relevant and avoiding
      // broad category-only matches that would return unrelated vacancies.
      const safeArrayTerm = safeQ.replace(/[{}"\\]/g, '').slice(0, 80);
      if (safeArrayTerm) {
        searchParts.push(`requirements.cs.{"${safeArrayTerm}"}`);
        searchParts.push(`responsibilities.cs.{"${safeArrayTerm}"}`);
      }
      query = query.or(searchParts.join(','));
    }
    if (country) query = query.eq('country', country);
    if (city) query = query.ilike('city', `%${sanitizeSearchQuery(city)}%`);
    if (category) query = query.eq('category', category);
    if (experience) query = query.eq('experience_level', experience);
    if (employmentType) query = query.eq('employment_type', employmentType);
    if (workplaceType) query = query.eq('workplace_type', workplaceType);
    if (Number.isFinite(salaryMin) && salaryMin > 0) {
      query = query.or(`salary_max.gte.${salaryMin},salary_min.gte.${salaryMin}`);
    }
    if (visaOnly) query = query.eq('visa_sponsorship', true);
    if (relocationOnly) query = query.eq('relocation_assistance', true);

    if (postedWithin === '24h') {
      query = query.gte('created_at', new Date(Date.now() - 86400_000).toISOString());
    } else if (postedWithin === '7d') {
      query = query.gte('created_at', new Date(Date.now() - 7 * 86400_000).toISOString());
    } else if (postedWithin === '30d') {
      query = query.gte('created_at', new Date(Date.now() - 30 * 86400_000).toISOString());
    }

    if (sort === 'salary_desc') {
      query = query
        .order('salary_max', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
    } else if (sort === 'salary_asc') {
      query = query
        .order('salary_min', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    const { data, count, error } = await query.range(offset, offset + parsedLimit - 1);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    const total = count || 0;
    const totalPages = Math.max(1, Math.ceil(total / parsedLimit));
    res.json({
      jobs: data || [],
      total,
      page: parsedPage,
      limit: parsedLimit,
      totalPages,
      configured: true,
    });
  });

  app.get('/api/jobs/:id', async (req, res) => {
    const supabase = getSupabasePublicClient();
    if (!supabase) {
      res.status(503).json({ error: 'Supabase is not configured.', code: 'SUPABASE_NOT_CONFIGURED' });
      return;
    }

    const idOrSlug = req.params.id.trim();
    if (!isUuid(idOrSlug) && !isValidSlug(idOrSlug)) {
      res.status(404).json({ error: 'Job listing not found.' });
      return;
    }

    let query = supabase
      .from('jobs')
      .select('*, company:companies(*)')
      .eq('status', 'approved');

    query = isUuid(idOrSlug) ? query.eq('id', idOrSlug) : query.eq('slug', idOrSlug);

    const { data, error } = await query.maybeSingle();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    if (!data || data.status !== 'approved') {
      res.status(404).json({ error: 'Job listing not found.' });
      return;
    }
    res.json({ job: data });
  });

  app.get('/api/companies', async (req, res) => {
    const supabase = getSupabasePublicClient();
    if (!supabase) {
      res.json({ companies: [], total: 0, page: 1, totalPages: 1, configured: false });
      return;
    }

    const q = String(req.query.q || '').trim();
    const country = String(req.query.country || '').trim();
    const industry = String(req.query.industry || '').trim();
    const parsedPage = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
    const parsedLimit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit || '24'), 10) || 24));
    const offset = (parsedPage - 1) * parsedLimit;

    let query = supabase
      .from('companies')
      .select('*', { count: 'exact' })
      .eq('status', 'active')
      .order('verified', { ascending: false })
      .order('name', { ascending: true });

    const safeQ = sanitizeSearchQuery(q);
    if (safeQ) query = query.or(`name.ilike.%${safeQ}%,description.ilike.%${safeQ}%`);
    if (country) query = query.eq('headquarters_country', country);
    if (industry) query = query.eq('industry', industry);

    const { data, count, error } = await query.range(offset, offset + parsedLimit - 1);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    const total = count || 0;
    res.json({
      companies: data || [],
      total,
      page: parsedPage,
      totalPages: Math.max(1, Math.ceil(total / parsedLimit)),
      configured: true,
    });
  });

  app.get('/api/companies/:id', async (req, res) => {
    const supabase = getSupabasePublicClient();
    if (!supabase) {
      res.status(503).json({ error: 'Supabase is not configured.', code: 'SUPABASE_NOT_CONFIGURED' });
      return;
    }

    const idOrSlug = req.params.id.trim();
    if (!isUuid(idOrSlug) && !isValidSlug(idOrSlug)) {
      res.status(404).json({ error: 'Company not found.' });
      return;
    }

    let companyQuery = supabase
      .from('companies')
      .select('*')
      .eq('status', 'active');

    companyQuery = isUuid(idOrSlug)
      ? companyQuery.eq('id', idOrSlug)
      : companyQuery.eq('slug', idOrSlug);

    const { data: company, error } = await companyQuery.maybeSingle();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    if (!company) {
      res.status(404).json({ error: 'Company not found.' });
      return;
    }

    const { data: jobs } = await supabase
      .from('jobs')
      .select('*, company:companies(*)')
      .eq('company_id', company.id)
      .eq('status', 'approved')
      .order('created_at', { ascending: false });

    res.json({ company, jobs: jobs || [] });
  });

  app.get('/api/success-stories', async (_req, res) => {
    const supabase = getSupabasePublicClient();
    if (!supabase) {
      res.json({
        stories: [],
        placementStats: { totalVerifiedPlacements: 0, countriesCount: 0, countryBreakdown: [] },
        configured: false,
      });
      return;
    }

    const [storiesRes, statsRes] = await Promise.all([
      supabase
        .from('success_stories')
        .select('id, author_name, country, job_role, company_name, quote, photo_url, photo_permission, publish_permission, status, approved_at, created_at')
        .eq('status', 'approved')
        .eq('publish_permission', true)
        .order('approved_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false })
        .limit(12),
      supabase.rpc('get_verified_placement_stats'),
    ]);

    const stories = Array.isArray(storiesRes.data)
      ? storiesRes.data.map((row) => ({
          id: row.id,
          author_name: row.author_name,
          country: row.country,
          job_role: row.job_role,
          company_name: row.company_name || '',
          quote: row.quote,
          photo_url: row.photo_permission && isSafeHttpUrl(row.photo_url) ? row.photo_url : null,
          photo_permission: Boolean(row.photo_permission),
          publish_permission: Boolean(row.publish_permission),
          status: row.status,
          approved_at: row.approved_at || null,
          created_at: row.created_at,
        }))
      : [];

    const rawStats =
      statsRes.data && typeof statsRes.data === 'object'
        ? (statsRes.data as Record<string, unknown>)
        : {};
    const breakdownRaw = Array.isArray(rawStats.country_breakdown) ? rawStats.country_breakdown : [];

    res.json({
      stories,
      placementStats: {
        totalVerifiedPlacements: Number(rawStats.total_verified_placements || 0),
        countriesCount: Number(rawStats.countries_count || 0),
        countryBreakdown: breakdownRaw
          .map((entry) => {
            const item = entry as Record<string, unknown>;
            return {
              country: String(item.country || ''),
              placements: Number(item.placements || 0),
            };
          })
          .filter((item) => item.country && item.placements > 0),
      },
      configured: true,
    });
  });

  app.get('/api/my/success-stories', requireAuth, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('success_stories')
      .select('*')
      .eq('user_id', req.authUser!.id)
      .order('created_at', { ascending: false });

    if (error) {
      if (/does not exist|could not find the table/i.test(error.message)) {
        res.json({ stories: [], migrationPending: true });
        return;
      }
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ stories: data || [] });
  });

  app.post('/api/success-stories', strictWriteLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const {
      author_name,
      country,
      job_role,
      company_name,
      quote,
      photo_url,
      photo_permission,
      publish_permission,
    } = req.body || {};

    if (publish_permission !== true) {
      res.status(400).json({ error: 'Explicit permission to publish your feedback is required.' });
      return;
    }
    if (
      typeof author_name !== 'string' ||
      author_name.trim().length < 2 ||
      typeof country !== 'string' ||
      !country.trim() ||
      typeof job_role !== 'string' ||
      job_role.trim().length < 2
    ) {
      res.status(400).json({ error: 'Please provide your name, country, and hired job role.' });
      return;
    }
    const cleanQuote = typeof quote === 'string' ? quote.trim() : '';
    if (cleanQuote.length < 20 || cleanQuote.length > 600) {
      res.status(400).json({ error: 'Your story must be between 20 and 600 characters.' });
      return;
    }

    const allowPhoto = photo_permission === true;
    const cleanPhotoUrl =
      allowPhoto && typeof photo_url === 'string' && photo_url.trim()
        ? photo_url.trim()
        : null;
    if (cleanPhotoUrl && !isSafeHttpUrl(cleanPhotoUrl)) {
      res.status(400).json({ error: 'Invalid profile photo URL.' });
      return;
    }

    const { data, error } = await supabase
      .from('success_stories')
      .insert({
        user_id: req.authUser!.id,
        author_name: author_name.trim().slice(0, 120),
        country: country.trim().slice(0, 100),
        job_role: job_role.trim().slice(0, 120),
        company_name: typeof company_name === 'string' ? company_name.trim().slice(0, 120) : '',
        quote: cleanQuote,
        photo_url: cleanPhotoUrl,
        photo_permission: allowPhoto,
        publish_permission: true,
        status: 'pending',
      })
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ story: data });
  });

  app.delete('/api/my/success-stories/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid story ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { data: existing } = await supabase
      .from('success_stories')
      .select('id, user_id')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!existing) {
      res.status(404).json({ error: 'Success story not found.' });
      return;
    }
    if (existing.user_id !== req.authUser!.id && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const { error } = await supabase.from('success_stories').delete().eq('id', req.params.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  app.post('/api/contact', strictWriteLimiter, async (req, res) => {
    const { name, email, subject, message } = req.body || {};
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof subject !== 'string' ||
      !subject.trim() ||
      typeof message !== 'string' ||
      message.trim().length < 10
    ) {
      res.status(400).json({ error: 'Please provide a valid name, email, subject, and message (at least 10 characters).' });
      return;
    }

    const supabase = getSupabasePublicClient();
    if (!supabase) {
      res.status(503).json({ error: 'Supabase backend is not configured yet. Configure credentials to store inquiries.' });
      return;
    }

    const { error } = await supabase.from('contact_messages').insert({
      name: name.trim().slice(0, 120),
      email: email.trim().toLowerCase(),
      subject: subject.trim().slice(0, 200),
      message: message.trim().slice(0, 4000),
    });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    await sendContactNotification({
      name: name.trim().slice(0, 120),
      email: email.trim().toLowerCase(),
      subject: subject.trim().slice(0, 200),
      message: message.trim().slice(0, 4000),
    });
    res.json({ ok: true, message: 'Inquiry recorded successfully.' });
  });

  app.post('/api/reports', strictWriteLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { target_type, target_id, reason, details } = req.body || {};
    if (!['job', 'company', 'user', 'other'].includes(target_type) || typeof reason !== 'string' || !reason.trim()) {
      res.status(400).json({ error: 'Invalid report payload.' });
      return;
    }
    if (target_id !== undefined && target_id !== null && target_id !== '' && !isUuid(target_id)) {
      res.status(400).json({ error: 'Invalid target reference.' });
      return;
    }

    const { data, error } = await supabase
      .from('reports')
      .insert({
        reporter_id: req.authUser!.id,
        target_type,
        target_id: isUuid(target_id) ? target_id : null,
        reason: reason.trim().slice(0, 200),
        details: String(details || '').trim().slice(0, 2000),
      })
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ report: data });
  });

  // CANDIDATE ROUTES (User-scoped RLS)
  app.get('/api/candidate/profile', requireAuth, requireRole(['candidate', 'admin']), async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data } = await supabase
      .from('candidate_profiles')
      .select('*')
      .eq('user_id', req.authUser!.id)
      .maybeSingle();
    res.json({ candidateProfile: data });
  });

  app.put('/api/candidate/profile', requireAuth, requireRole(['candidate', 'admin']), async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const body = req.body || {};

    if (!isSafeHttpUrl(body.linkedin_url) || !isSafeHttpUrl(body.portfolio_url) || !isSafeHttpUrl(body.avatar_url)) {
      res.status(400).json({ error: 'Profile URLs must start with http:// or https://.' });
      return;
    }

    const profileUpdates: Record<string, unknown> = {};
    if (typeof body.full_name === 'string' && body.full_name.trim()) {
      profileUpdates.full_name = body.full_name.trim().slice(0, 120);
    }
    if (body.avatar_url !== undefined) {
      profileUpdates.avatar_url = body.avatar_url ? String(body.avatar_url).trim().slice(0, 500) : null;
    }
    if (Object.keys(profileUpdates).length > 0) {
      profileUpdates.updated_at = new Date().toISOString();
      await supabase
        .from('profiles')
        .update(profileUpdates)
        .eq('id', req.authUser!.id);
    }

    const sanitizedResumePath = sanitizeOwnedStoragePath(body.resume_path, req.authUser!.id, ['.pdf', '.doc', '.docx']);
    if (body.resume_path && !sanitizedResumePath) {
      res.status(400).json({ error: 'Resume must be a PDF, DOC, or DOCX uploaded to your private account folder.' });
      return;
    }

    const payload = {
      user_id: req.authUser!.id,
      headline: String(body.headline || '').slice(0, 160),
      bio: String(body.bio || '').slice(0, 3000),
      country: String(body.country || '').slice(0, 100),
      city: String(body.city || '').slice(0, 100),
      phone: String(body.phone || '').slice(0, 40),
      linkedin_url: String(body.linkedin_url || '').slice(0, 300),
      portfolio_url: String(body.portfolio_url || '').slice(0, 300),
      resume_path: sanitizedResumePath,
      resume_filename: sanitizedResumePath && body.resume_filename ? String(body.resume_filename).slice(0, 180) : null,
      skills: Array.isArray(body.skills) ? body.skills.map(String).slice(0, 40) : [],
      experience: Array.isArray(body.experience) ? body.experience.slice(0, 20) : [],
      education: Array.isArray(body.education) ? body.education.slice(0, 10) : [],
      preferred_categories: Array.isArray(body.preferred_categories) ? body.preferred_categories.map(String).slice(0, 10) : [],
      visa_sponsorship_needed: Boolean(body.visa_sponsorship_needed),
      open_to_relocation: body.open_to_relocation !== false,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('candidate_profiles')
      .upsert(payload, { onConflict: 'user_id' })
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ candidateProfile: data });
  });

  app.get('/api/candidate/resume-url', requireAuth, requireRole(['candidate', 'admin']), async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data: candProfile } = await supabase
      .from('candidate_profiles')
      .select('resume_path')
      .eq('user_id', req.authUser!.id)
      .maybeSingle();

    const safePath = sanitizeOwnedStoragePath(candProfile?.resume_path, req.authUser!.id, ['.pdf', '.doc', '.docx']);
    if (!safePath) {
      res.status(404).json({ error: 'No uploaded resume found.' });
      return;
    }

    const { data: signed, error } = await supabase.storage
      .from('resumes')
      .createSignedUrl(safePath, 300);

    if (error || !signed?.signedUrl) {
      res.status(500).json({ error: error?.message || 'Unable to generate download link.' });
      return;
    }
    res.json({ url: signed.signedUrl });
  });

  app.delete('/api/candidate/resume', requireAuth, requireRole(['candidate', 'admin']), async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data: candProfile } = await supabase
      .from('candidate_profiles')
      .select('resume_path')
      .eq('user_id', req.authUser!.id)
      .maybeSingle();

    const safePath = sanitizeOwnedStoragePath(candProfile?.resume_path, req.authUser!.id);
    if (safePath) {
      await supabase.storage.from('resumes').remove([safePath]);
    }

    const { data, error } = await supabase
      .from('candidate_profiles')
      .update({
        resume_path: null,
        resume_filename: null,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', req.authUser!.id)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ candidateProfile: data });
  });

  app.get('/api/candidate/saved-jobs', requireAuth, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('saved_jobs')
      .select('*, job:jobs(*, company:companies(*))')
      .eq('candidate_id', req.authUser!.id)
      .order('created_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ savedJobs: data || [] });
  });

  app.post('/api/candidate/saved-jobs', requireAuth, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { job_id } = req.body || {};
    if (!isUuid(job_id)) {
      res.status(400).json({ error: 'Valid job_id is required.' });
      return;
    }

    const { data, error } = await supabase
      .from('saved_jobs')
      .upsert({ candidate_id: req.authUser!.id, job_id }, { onConflict: 'candidate_id,job_id' })
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ savedJob: data });
  });

  app.delete('/api/candidate/saved-jobs/:jobId', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.jobId)) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { error } = await supabase
      .from('saved_jobs')
      .delete()
      .eq('candidate_id', req.authUser!.id)
      .eq('job_id', req.params.jobId);

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/candidate/applications', requireAuth, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    // Omit private employer_notes when returning applications to candidates
    const { data, error } = await supabase
      .from('applications')
      .select('id, job_id, candidate_id, employer_id, cover_letter, resume_path, resume_filename, status, created_at, updated_at, job:jobs(*, company:companies(*))')
      .eq('candidate_id', req.authUser!.id)
      .order('created_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ applications: data || [] });
  });

  app.post('/api/candidate/applications', requireAuth, requireRole(['candidate', 'admin']), async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { job_id, cover_letter, resume_path, resume_filename } = req.body || {};
    if (!isUuid(job_id)) {
      res.status(400).json({ error: 'Valid job_id is required.' });
      return;
    }

    const sanitizedResumePath = sanitizeOwnedStoragePath(resume_path, req.authUser!.id, ['.pdf', '.doc', '.docx']);
    if (resume_path && !sanitizedResumePath) {
      res.status(400).json({ error: 'Resume must be a PDF, DOC, or DOCX uploaded to your private account folder.' });
      return;
    }

    const { data: job } = await supabase
      .from('jobs')
      .select('id, employer_id, status')
      .eq('id', job_id)
      .maybeSingle();

    if (!job || job.status !== 'approved') {
      res.status(404).json({ error: 'This job listing is not accepting applications.' });
      return;
    }

    const { data, error } = await supabase
      .from('applications')
      .insert({
        job_id: job.id,
        candidate_id: req.authUser!.id,
        employer_id: job.employer_id,
        cover_letter: String(cover_letter || '').slice(0, 4000),
        resume_path: sanitizedResumePath,
        resume_filename: sanitizedResumePath && resume_filename ? String(resume_filename).slice(0, 180) : null,
        status: 'submitted',
      })
      .select('id, job_id, candidate_id, employer_id, cover_letter, resume_path, resume_filename, status, created_at, updated_at')
      .single();

    if (error) {
      res.status(400).json({ error: error.message.includes('duplicate') ? 'You have already applied to this job.' : error.message });
      return;
    }
    res.json({ application: data });
  });

  app.patch('/api/candidate/applications/:id/withdraw', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid application ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('applications')
      .update({ status: 'withdrawn', updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('candidate_id', req.authUser!.id)
      .select('id, job_id, candidate_id, employer_id, cover_letter, resume_path, resume_filename, status, created_at, updated_at')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ application: data });
  });

  app.get('/api/candidate/alerts', requireAuth, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('job_alerts')
      .select('*')
      .eq('candidate_id', req.authUser!.id)
      .order('created_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ alerts: data || [] });
  });

  app.post('/api/candidate/alerts', requireAuth, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { title, keyword, category, country, workplace_type, frequency } = req.body || {};
    if (!title?.trim()) {
      res.status(400).json({ error: 'Alert title is required.' });
      return;
    }

    const { data, error } = await supabase
      .from('job_alerts')
      .insert({
        candidate_id: req.authUser!.id,
        title: String(title).trim().slice(0, 120),
        keyword: String(keyword || '').trim().slice(0, 100),
        category: String(category || '').trim(),
        country: String(country || '').trim(),
        workplace_type: String(workplace_type || '').trim(),
        frequency: frequency === 'weekly' ? 'weekly' : 'daily',
      })
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ alert: data });
  });

  app.delete('/api/candidate/alerts/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid alert ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { error } = await supabase
      .from('job_alerts')
      .delete()
      .eq('id', req.params.id)
      .eq('candidate_id', req.authUser!.id);

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  // EMPLOYER ROUTES (User-scoped RLS)
  app.get('/api/employer/company', requireAuth, requireRole(['employer', 'admin']), async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data } = await supabase
      .from('companies')
      .select('*')
      .eq('owner_id', req.authUser!.id)
      .maybeSingle();
    res.json({ company: data });
  });

  app.put('/api/employer/company', requireAuth, requireRole(['employer', 'admin']), async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const body = req.body || {};
    if (!body.name?.trim()) {
      res.status(400).json({ error: 'Company name is required.' });
      return;
    }
    if (!isSafeHttpUrl(body.website) || !isSafeHttpUrl(body.logo_url)) {
      res.status(400).json({ error: 'Website and logo URLs must start with http:// or https://.' });
      return;
    }

    const { data: existing } = await supabase
      .from('companies')
      .select('id, slug')
      .eq('owner_id', req.authUser!.id)
      .maybeSingle();

    const payload = {
      owner_id: req.authUser!.id,
      name: String(body.name).trim().slice(0, 140),
      slug: existing?.slug || `${slugify(String(body.name))}-${req.authUser!.id.slice(0, 6)}`,
      logo_url: body.logo_url ? String(body.logo_url).trim().slice(0, 500) : null,
      website: body.website ? String(body.website).trim().slice(0, 500) : null,
      industry: String(body.industry || 'Technology').slice(0, 80),
      company_size: String(body.company_size || '51-200').slice(0, 40),
      headquarters_country: String(body.headquarters_country || '').slice(0, 100),
      headquarters_city: String(body.headquarters_city || '').slice(0, 100),
      founded_year: body.founded_year ? Number(body.founded_year) : null,
      description: String(body.description || '').slice(0, 4000),
      updated_at: new Date().toISOString(),
    };

    const query = existing
      ? supabase.from('companies').update(payload).eq('id', existing.id).select('*').single()
      : supabase.from('companies').insert(payload).select('*').single();

    const { data, error } = await query;
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ company: data });
  });

  app.get('/api/employer/jobs', requireAuth, requireRole(['employer', 'admin']), async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('jobs')
      .select('*, company:companies(*)')
      .eq('employer_id', req.authUser!.id)
      .order('created_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ jobs: data || [] });
  });

  app.post('/api/employer/jobs', requireAuth, requireRole(['employer', 'admin']), async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data: company } = await supabase
      .from('companies')
      .select('id, status')
      .eq('owner_id', req.authUser!.id)
      .maybeSingle();

    if (!company) {
      res.status(400).json({ error: 'Please complete your company profile before posting a job.' });
      return;
    }
    if (company.status === 'suspended') {
      res.status(403).json({ error: 'Your company profile is currently suspended.' });
      return;
    }

    const body = req.body || {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const country = typeof body.country === 'string' ? body.country.trim() : '';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (!title || !category || !country || !description) {
      res.status(400).json({ error: 'Title, category, country, and description are required.' });
      return;
    }
    if (title.length > 160 || category.length > 80 || country.length > 80 || description.length > 12000) {
      res.status(400).json({ error: 'Title, category, country, or description exceeds the allowed length.' });
      return;
    }
    const workplaceTypes = ['remote', 'on-site', 'hybrid'];
    const employmentTypes = ['full-time', 'part-time', 'contract', 'freelance', 'internship'];
    const experienceLevels = ['entry', 'mid', 'senior', 'lead', 'executive'];
    if (body.workplace_type !== undefined && !workplaceTypes.includes(body.workplace_type)) {
      res.status(400).json({ error: 'Choose remote, on-site, or hybrid workplace type.' });
      return;
    }
    if (body.employment_type !== undefined && !employmentTypes.includes(body.employment_type)) {
      res.status(400).json({ error: 'Choose a valid employment type.' });
      return;
    }
    if (body.experience_level !== undefined && !experienceLevels.includes(body.experience_level)) {
      res.status(400).json({ error: 'Choose a valid experience level.' });
      return;
    }
    const parseSalary = (value: unknown, field: string): number | null => {
      if (value === undefined || value === null || value === '') return null;
      const amount = Number(value);
      if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000) {
        throw new Error(field + ' must be a valid non-negative amount.');
      }
      return amount;
    };
    let salaryMin: number | null;
    let salaryMax: number | null;
    try {
      salaryMin = parseSalary(body.salary_min, 'Minimum salary');
      salaryMax = parseSalary(body.salary_max, 'Maximum salary');
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid salary amount.' });
      return;
    }
    if (salaryMin !== null && salaryMax !== null && salaryMin > salaryMax) {
      res.status(400).json({ error: 'Minimum salary cannot exceed maximum salary.' });
      return;
    }
    const salaryCurrency = String(body.salary_currency || 'USD').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(salaryCurrency)) {
      res.status(400).json({ error: 'Salary currency must be a three-letter currency code.' });
      return;
    }
    if (body.salary_period !== undefined && !['year', 'month', 'hour'].includes(body.salary_period)) {
      res.status(400).json({ error: 'Choose year, month, or hour for the salary period.' });
      return;
    }
    const cleanList = (value: unknown): string[] => Array.isArray(value)
      ? value.map((item) => String(item).trim()).filter(Boolean).slice(0, 50).map((item) => item.slice(0, 500))
      : [];

    const { data: settingsRow } = await supabase
      .from('platform_settings')
      .select('value')
      .eq('key', 'marketplace')
      .maybeSingle();

    const requireApproval = settingsRow?.value?.require_job_approval !== false;
    const initialStatus = req.authUser!.role === 'admin' || !requireApproval ? 'approved' : 'pending';

    const { data, error } = await supabase
      .from('jobs')
      .insert({
        company_id: company.id,
        employer_id: req.authUser!.id,
        title,
        slug: `${slugify(title)}-${Date.now().toString(36)}`,
        category,
        country,
        city: String(body.city || '').trim().slice(0, 100),
        workplace_type: body.workplace_type || 'remote',
        employment_type: body.employment_type || 'full-time',
        experience_level: body.experience_level || 'mid',
        salary_min: salaryMin,
        salary_max: salaryMax,
        salary_currency: salaryCurrency,
        salary_period: ['year', 'month', 'hour'].includes(body.salary_period) ? body.salary_period : 'year',
        visa_sponsorship: Boolean(body.visa_sponsorship),
        relocation_assistance: Boolean(body.relocation_assistance),
        description: String(body.description).trim().slice(0, 12000),
        responsibilities: cleanList(body.responsibilities),
        requirements: cleanList(body.requirements),
        benefits: cleanList(body.benefits),
        status: initialStatus,
      })
      .select('*, company:companies(*)')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ job: data });
  });

  app.put('/api/employer/jobs/:id', requireAuth, requireRole(['employer', 'admin']), async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }
    const supabase = req.supabase!;
    const body = req.body || {};
    const { data: existing } = await supabase
      .from('jobs')
      .select('id, employer_id, salary_min, salary_max')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!existing) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    if (existing.employer_id !== req.authUser!.id && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.title !== undefined) {
      const cleanTitle = String(body.title).trim();
      if (!cleanTitle) {
        res.status(400).json({ error: 'Job title cannot be empty.' });
        return;
      }
      updates.title = cleanTitle.slice(0, 160);
    }
    if (body.category !== undefined) {
      const cleanCategory = String(body.category).trim();
      if (!cleanCategory) {
        res.status(400).json({ error: 'Category cannot be empty.' });
        return;
      }
      updates.category = cleanCategory.slice(0, 80);
    }
    if (body.country !== undefined) {
      const cleanCountry = String(body.country).trim();
      if (!cleanCountry) {
        res.status(400).json({ error: 'Country cannot be empty.' });
        return;
      }
      updates.country = cleanCountry.slice(0, 80);
    }
    if (body.city !== undefined) {
      updates.city = String(body.city || '').trim().slice(0, 100);
    }
    if (body.workplace_type !== undefined) {
      if (!['remote', 'on-site', 'hybrid'].includes(body.workplace_type)) {
        res.status(400).json({ error: 'Invalid workplace_type.' });
        return;
      }
      updates.workplace_type = body.workplace_type;
    }
    if (body.employment_type !== undefined) {
      if (!['full-time', 'part-time', 'contract', 'freelance', 'internship'].includes(body.employment_type)) {
        res.status(400).json({ error: 'Invalid employment_type.' });
        return;
      }
      updates.employment_type = body.employment_type;
    }
    if (body.experience_level !== undefined) {
      if (!['entry', 'mid', 'senior', 'lead', 'executive'].includes(body.experience_level)) {
        res.status(400).json({ error: 'Invalid experience_level.' });
        return;
      }
      updates.experience_level = body.experience_level;
    }

    let parsedMin: number | null | undefined;
    let parsedMax: number | null | undefined;
    if (body.salary_min !== undefined) {
      if (body.salary_min === null || body.salary_min === '') {
        parsedMin = null;
      } else {
        const num = Number(body.salary_min);
        if (!Number.isFinite(num) || num < 0) {
          res.status(400).json({ error: 'Invalid salary_min value.' });
          return;
        }
        parsedMin = num;
      }
      updates.salary_min = parsedMin;
    }
    if (body.salary_max !== undefined) {
      if (body.salary_max === null || body.salary_max === '') {
        parsedMax = null;
      } else {
        const num = Number(body.salary_max);
        if (!Number.isFinite(num) || num < 0) {
          res.status(400).json({ error: 'Invalid salary_max value.' });
          return;
        }
        parsedMax = num;
      }
      updates.salary_max = parsedMax;
    }
    if (typeof parsedMin === 'number' && typeof parsedMax === 'number' && parsedMin > parsedMax) {
      res.status(400).json({ error: 'Minimum salary cannot exceed maximum salary.' });
      return;
    }

    if (body.salary_currency !== undefined) {
      updates.salary_currency = String(body.salary_currency || 'USD').trim().slice(0, 8) || 'USD';
    }
    if (body.salary_period !== undefined) {
      if (!['year', 'month', 'hour'].includes(body.salary_period)) {
        res.status(400).json({ error: 'Invalid salary_period.' });
        return;
      }
      updates.salary_period = body.salary_period;
    }
    if (body.visa_sponsorship !== undefined) {
      updates.visa_sponsorship = Boolean(body.visa_sponsorship);
    }
    if (body.relocation_assistance !== undefined) {
      updates.relocation_assistance = Boolean(body.relocation_assistance);
    }
    if (body.description !== undefined) {
      const cleanDesc = String(body.description).trim();
      if (!cleanDesc) {
        res.status(400).json({ error: 'Job description cannot be empty.' });
        return;
      }
      updates.description = cleanDesc.slice(0, 12000);
    }
    if (body.responsibilities !== undefined) {
      updates.responsibilities = Array.isArray(body.responsibilities)
        ? body.responsibilities.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 50)
        : [];
    }
    if (body.requirements !== undefined) {
      updates.requirements = Array.isArray(body.requirements)
        ? body.requirements.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 50)
        : [];
    }
    if (body.benefits !== undefined) {
      updates.benefits = Array.isArray(body.benefits)
        ? body.benefits.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 50)
        : [];
    }
    if (body.status === 'closed') {
      updates.status = 'closed';
    }

    const { data, error } = await supabase
      .from('jobs')
      .update(updates)
      .eq('id', req.params.id)
      .select('*, company:companies(*)')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ job: data });
  });

  app.delete('/api/employer/jobs/:id', requireAuth, requireRole(['employer', 'admin']), async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { data: existing } = await supabase
      .from('jobs')
      .select('id, employer_id')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!existing) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    if (existing.employer_id !== req.authUser!.id && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const { error } = await supabase.from('jobs').delete().eq('id', req.params.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/employer/applicants', requireAuth, requireRole(['employer', 'admin']), async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data: apps, error } = await supabase
      .from('applications')
      .select('id, job_id, candidate_id, employer_id, cover_letter, resume_path, resume_filename, status, created_at, updated_at, job:jobs(id, title, country, city, category)')
      .eq('employer_id', req.authUser!.id)
      .order('created_at', { ascending: false });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    const { data: employerNotes } = await supabase.rpc('get_employer_application_notes');
    const notesByApplication = (employerNotes && typeof employerNotes === 'object')
      ? employerNotes as Record<string, string>
      : {};
    const candidateIds = Array.from(new Set((apps || []).map((a) => a.candidate_id)));
    let profilesById: Record<string, unknown> = {};
    let candidateMetaById: Record<string, unknown> = {};

    if (candidateIds.length > 0) {
      const [{ data: profiles }, { data: candidateProfiles }] = await Promise.all([
        supabase.from('profiles').select('id, email, full_name, avatar_url').in('id', candidateIds),
        supabase.from('candidate_profiles').select('*').in('user_id', candidateIds),
      ]);
      profilesById = Object.fromEntries((profiles || []).map((p) => [p.id, p]));
      candidateMetaById = Object.fromEntries((candidateProfiles || []).map((c) => [c.user_id, c]));
    }

    const enriched = (apps || []).map((app) => ({
      ...app,
      employer_notes: notesByApplication[app.id] || '',
      candidate: {
        ...(profilesById[app.candidate_id] as Record<string, unknown> || {}),
        candidate_profile: candidateMetaById[app.candidate_id] || null,
      },
    }));

    res.json({ applicants: enriched });
  });

  app.patch('/api/employer/applications/:id/status', requireAuth, requireRole(['employer', 'admin']), async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid application ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { status, employer_notes } = req.body || {};
    const validStatuses = ['submitted', 'reviewing', 'shortlisted', 'interview', 'offered', 'hired', 'rejected'];
    if (!validStatuses.includes(status)) {
      res.status(400).json({ error: 'Invalid application status.' });
      return;
    }

    const { data: existing } = await supabase
      .from('applications')
      .select('id, employer_id')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!existing) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (existing.employer_id !== req.authUser!.id && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const { data, error } = await supabase
      .from('applications')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('id, job_id, candidate_id, employer_id, cover_letter, resume_path, resume_filename, status, created_at, updated_at')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    if (typeof employer_notes === 'string') {
      const { error: noteError } = await supabase.rpc('set_employer_application_note', {
        p_application_id: req.params.id,
        p_notes: employer_notes.slice(0, 2000),
      });
      if (noteError) {
        res.status(400).json({ error: noteError.message });
        return;
      }
    }
    const { data: allNotes } = await supabase.rpc('get_employer_application_notes');
    const noteMap = allNotes && typeof allNotes === 'object' ? allNotes as Record<string, string> : {};
    res.json({ application: { ...data, employer_notes: noteMap[req.params.id] || '' } });
  });

  app.get('/api/employer/resumes/:applicationId', requireAuth, requireRole(['employer', 'admin']), async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.applicationId)) {
      res.status(400).json({ error: 'Invalid application ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { data: appRow } = await supabase
      .from('applications')
      .select('id, employer_id, resume_path')
      .eq('id', req.params.applicationId)
      .maybeSingle();

    if (!appRow) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (appRow.employer_id !== req.authUser!.id && req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (
      !appRow.resume_path ||
      appRow.resume_path.includes('..') ||
      appRow.resume_path.includes('\\') ||
      appRow.resume_path.startsWith('/')
    ) {
      res.status(404).json({ error: 'No valid resume file attached to this application.' });
      return;
    }

    // Signed URL is created under the authenticated employer's JWT and Storage RLS policy
    const { data: signed, error } = await supabase.storage
      .from('resumes')
      .createSignedUrl(appRow.resume_path, 300);

    if (error || !signed?.signedUrl) {
      res.status(500).json({ error: error?.message || 'Unable to generate resume link.' });
      return;
    }
    res.json({ url: signed.signedUrl });
  });

  // ADMIN ROUTES (Server-verified admin + PostgreSQL is_admin() RLS)
  app.get('/api/admin/analytics', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const [usersRes, companiesRes, jobsRes, pendingJobsRes, appsRes, hiredAppsRes, reportsRes, pendingStoriesRes] = await Promise.all([
      supabase.from('profiles').select('id, role', { count: 'exact' }),
      supabase.from('companies').select('id', { count: 'exact' }),
      supabase.from('jobs').select('id, status', { count: 'exact' }),
      supabase.from('jobs').select('id', { count: 'exact' }).eq('status', 'pending'),
      supabase.from('applications').select('id', { count: 'exact' }),
      supabase.from('applications').select('id', { count: 'exact' }).eq('status', 'hired'),
      supabase.from('reports').select('id', { count: 'exact' }).eq('status', 'open'),
      supabase.from('success_stories').select('id', { count: 'exact' }).eq('status', 'pending'),
    ]);

    const profiles = usersRes.data || [];
    const jobs = jobsRes.data || [];

    res.json({
      analytics: {
        totalUsers: usersRes.count || 0,
        candidatesCount: profiles.filter((p) => p.role === 'candidate').length,
        employersCount: profiles.filter((p) => p.role === 'employer').length,
        companiesCount: companiesRes.count || 0,
        totalJobs: jobsRes.count || 0,
        approvedJobs: jobs.filter((j) => j.status === 'approved').length,
        pendingJobs: pendingJobsRes.count || 0,
        applicationsCount: appsRes.count || 0,
        verifiedPlacements: hiredAppsRes.count || 0,
        openReports: reportsRes.count || 0,
        pendingStories: pendingStoriesRes.error ? 0 : pendingStoriesRes.count || 0,
      },
    });
  });

  app.get('/api/admin/users', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ users: data || [] });
  });

  app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { status, role } = req.body || {};

    const { data: targetUser } = await supabase
      .from('profiles')
      .select('id, email')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!targetUser) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (targetUser.email.toLowerCase() === AUTHORIZED_ADMIN_EMAIL) {
      if (status === 'suspended' || (role && role !== 'admin')) {
        res.status(400).json({ error: 'The primary administrator account cannot be suspended or downgraded.' });
        return;
      }
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (['active', 'suspended'].includes(status)) updates.status = status;
    if (['candidate', 'employer', 'admin'].includes(role)) updates.role = role;

    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ user: data });
  });

  app.get('/api/admin/companies', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('companies')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ companies: data || [] });
  });

  app.patch('/api/admin/companies/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid company ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { verified, status } = req.body || {};
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof verified === 'boolean') updates.verified = verified;
    if (['active', 'suspended'].includes(status)) updates.status = status;

    const { data, error } = await supabase
      .from('companies')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ company: data });
  });

  app.get('/api/admin/jobs', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('jobs')
      .select('*, company:companies(*)')
      .order('created_at', { ascending: false });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ jobs: data || [] });
  });

  app.patch('/api/admin/jobs/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { status, rejection_reason } = req.body || {};
    if (!['pending', 'approved', 'rejected', 'closed'].includes(status)) {
      res.status(400).json({ error: 'Invalid job status.' });
      return;
    }

    const { data, error } = await supabase
      .from('jobs')
      .update({
        status,
        rejection_reason: status === 'rejected' ? String(rejection_reason || '').slice(0, 500) : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*, company:companies(*)')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ job: data });
  });

  app.delete('/api/admin/jobs/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { error } = await supabase.from('jobs').delete().eq('id', req.params.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/applications', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('applications')
      .select('id, job_id, candidate_id, employer_id, cover_letter, resume_path, resume_filename, status, created_at, updated_at, job:jobs(id, title, country, company:companies(name))')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ applications: data || [] });
  });

  app.get('/api/admin/categories', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase.from('categories').select('*').order('sort_order');
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ categories: data || [] });
  });

  app.post('/api/admin/categories', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { name, description } = req.body || {};
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const { data, error } = await supabase
      .from('categories')
      .insert({
        name: name.trim().slice(0, 80),
        slug: slugify(name),
        description: String(description || '').trim().slice(0, 300),
      })
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ category: data });
  });

  app.patch('/api/admin/categories/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid category ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { is_active, name, description } = req.body || {};
    const updates: Record<string, unknown> = {};
    if (typeof is_active === 'boolean') updates.is_active = is_active;
    if (typeof name === 'string' && name.trim()) {
      updates.name = name.trim().slice(0, 80);
      updates.slug = slugify(name);
    }
    if (typeof description === 'string') updates.description = description.trim().slice(0, 300);

    const { data, error } = await supabase
      .from('categories')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ category: data });
  });

  app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid category ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { error } = await supabase.from('categories').delete().eq('id', req.params.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/countries', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase.from('countries').select('*').order('name');
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ countries: data || [] });
  });

  app.post('/api/admin/countries', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { name, iso_code, region, currency_code } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || typeof iso_code !== 'string' || !iso_code.trim()) {
      res.status(400).json({ error: 'Country name and ISO code are required.' });
      return;
    }
    const { data, error } = await supabase
      .from('countries')
      .insert({
        name: name.trim().slice(0, 80),
        iso_code: iso_code.trim().toUpperCase().slice(0, 4),
        region: String(region || '').trim().slice(0, 60),
        currency_code: String(currency_code || 'USD').trim().toUpperCase().slice(0, 6),
      })
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ country: data });
  });

  app.patch('/api/admin/countries/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid country ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { is_active } = req.body || {};
    if (typeof is_active !== 'boolean') {
      res.status(400).json({ error: 'is_active boolean is required.' });
      return;
    }
    const { data, error } = await supabase
      .from('countries')
      .update({ is_active })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ country: data });
  });

  app.delete('/api/admin/countries/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid country ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { error } = await supabase.from('countries').delete().eq('id', req.params.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/reports', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('reports')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ reports: data || [] });
  });

  app.patch('/api/admin/reports/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid report ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { status, admin_notes } = req.body || {};
    if (!['open', 'investigating', 'resolved', 'dismissed'].includes(status)) {
      res.status(400).json({ error: 'Invalid report status.' });
      return;
    }
    const { data, error } = await supabase
      .from('reports')
      .update({
        status,
        admin_notes: typeof admin_notes === 'string' ? admin_notes.slice(0, 2000) : undefined,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ report: data });
  });

  app.get('/api/admin/success-stories', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('success_stories')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      if (/does not exist|could not find the table/i.test(error.message)) {
        res.json({ stories: [], migrationPending: true });
        return;
      }
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ stories: data || [] });
  });

  app.patch('/api/admin/success-stories/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid story ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { status, admin_notes } = req.body || {};
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid story moderation status.' });
      return;
    }

    const { data: existing } = await supabase
      .from('success_stories')
      .select('id, publish_permission')
      .eq('id', req.params.id)
      .maybeSingle();

    if (!existing) {
      res.status(404).json({ error: 'Success story not found.' });
      return;
    }
    if (status === 'approved' && !existing.publish_permission) {
      res.status(400).json({ error: 'Story cannot be approved without candidate consent to publish.' });
      return;
    }

    const { data, error } = await supabase
      .from('success_stories')
      .update({
        status,
        admin_notes: typeof admin_notes === 'string' ? admin_notes.slice(0, 1000) : undefined,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ story: data });
  });

  app.delete('/api/admin/success-stories/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid story ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { error } = await supabase.from('success_stories').delete().eq('id', req.params.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/contact-messages', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ messages: data || [] });
  });

  app.delete('/api/admin/contact-messages/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid message ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { error } = await supabase.from('contact_messages').delete().eq('id', req.params.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data } = await supabase
      .from('platform_settings')
      .select('*')
      .eq('key', 'marketplace')
      .maybeSingle();
    res.json({ settings: data?.value || { require_job_approval: true, allow_candidate_signup: true, allow_employer_signup: true, support_email: 'support@workglobe.io' } });
  });

  app.put('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const raw = req.body?.settings || {};
    const supportEmail =
      typeof raw.support_email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.support_email.trim())
        ? raw.support_email.trim().toLowerCase().slice(0, 120)
        : 'support@workglobe.io';
    const sanitizedValue = {
      require_job_approval: raw.require_job_approval !== false,
      allow_candidate_signup: raw.allow_candidate_signup !== false,
      allow_employer_signup: raw.allow_employer_signup !== false,
      support_email: supportEmail,
    };

    const { data, error } = await supabase
      .from('platform_settings')
      .upsert(
        {
          key: 'marketplace',
          value: sanitizedValue,
          updated_by: req.authUser!.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      )
      .select('*')
      .single();

    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ settings: data.value });
  });




  app.get('/ads.txt', async (_req, res) => {
    const supabase = getSupabasePublicClient();
    if (!supabase) { res.type('text/plain').send(''); return; }
    const { data } = await supabase.from('platform_settings').select('value').eq('key', 'ads').maybeSingle();
    const rawId = data?.value?.adsense_publisher_id;
    const match = typeof rawId === 'string' ? rawId.match(/^ca-pub-(\d{10,25})$/) : null;
    if (!match) { res.type('text/plain').send(''); return; }
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.type('text/plain').send(`google.com, pub-${match[1]}, DIRECT, f08c47fec0942fa0\n`);
  });


  // Public, moderated platform feedback. Only approved reviews are visible.
  app.get('/api/public/reviews', async (_req, res) => {
    const supabase = getSupabasePublicClient();
    if (!supabase) { res.json({ reviews: [], count: 0, averageRating: null }); return; }
    const [{ data, error }, { count: totalCount }] = await Promise.all([
      supabase.from('platform_reviews')
        .select('id, display_name, rating, title, feedback, created_at')
        .eq('status', 'approved').order('created_at', { ascending: false }).limit(12),
      supabase.from('platform_reviews').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
    ]);
    if (error) {
      if (/does not exist|could not find the table/i.test(error.message)) {
        res.json({ reviews: [], count: 0, averageRating: null, migrationPending: true }); return;
      }
      res.status(500).json({ error: 'Unable to load platform reviews.' }); return;
    }
    const reviews = data || [];
    res.json({ reviews, count: totalCount || 0, averageRating: reviews.length ? Number((reviews.reduce((n, x) => n + x.rating, 0) / reviews.length).toFixed(1)) : null, averageSampleSize: reviews.length });
  });

  app.post('/api/platform-reviews', strictWriteLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
    const displayName = String(req.body?.display_name || req.authUser!.full_name || '').trim().slice(0, 100);
    const title = String(req.body?.title || '').trim();
    const feedback = String(req.body?.feedback || '').trim();
    const rating = Number(req.body?.rating);
    if (displayName.length < 2 || !Number.isInteger(rating) || rating < 1 || rating > 5 || title.length < 5 || title.length > 100 || feedback.length < 20 || feedback.length > 600) {
      res.status(400).json({ error: 'Please provide a name, a 1–5 star rating, a 5–100 character title and 20–600 characters of feedback.' }); return;
    }
    const { data, error } = await req.supabase!.from('platform_reviews').insert({
      user_id: req.authUser!.id, display_name: displayName, rating, title, feedback, status: 'pending',
    }).select('id, status').single();
    if (error) { res.status(400).json({ error: error.message }); return; }
    res.status(201).json({ review: data, message: 'Thank you. Your review has been submitted for moderation.' });
  });

  app.get('/api/admin/platform-reviews', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { data, error } = await req.supabase!.from('platform_reviews')
      .select('id, display_name, rating, title, feedback, status, created_at, user_id')
      .order('created_at', { ascending: false }).limit(200);
    if (error) { res.status(400).json({ error: error.message }); return; }
    res.json({ reviews: data || [] });
  });

  app.patch('/api/admin/platform-reviews/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) { res.status(400).json({ error: 'Invalid review ID.' }); return; }
    const status = req.body?.status;
    if (!['approved', 'rejected', 'pending'].includes(status)) { res.status(400).json({ error: 'Invalid moderation status.' }); return; }
    const { data, error } = await req.supabase!.from('platform_reviews')
      .update({ status, updated_at: new Date().toISOString() }).eq('id', req.params.id)
      .select('id, status, title').single();
    if (error) { res.status(400).json({ error: error.message }); return; }
    await req.supabase!.from('admin_audit_logs').insert({
      admin_id: req.authUser!.id, admin_email: req.authUser!.email, action: 'platform_review.moderated',
      target_type: 'platform_review', target_id: req.params.id, details: { status },
    });
    res.json({ review: data });
  });

  app.get('/api/public/ads', async (_req, res) => {
    const supabase = getSupabasePublicClient();
    if (!supabase) { res.json({ enabled: false, publisherId: '', placements: {} }); return; }
    const { data, error } = await supabase.from('platform_settings').select('value').eq('key', 'ads').maybeSingle();
    if (error || !data?.value) { res.json({ enabled: false, publisherId: '', placements: {} }); return; }
    const config = data.value as Record<string, any>;
    const publisherId = typeof config.adsense_publisher_id === 'string' && /^ca-pub-\d{10,25}$/.test(config.adsense_publisher_id) ? config.adsense_publisher_id : '';
    const placements: Record<string, any> = {};
    for (const [key, raw] of Object.entries(config.placements || {})) {
      const p = raw as Record<string, any>;
      const slotId = typeof p.slot_id === 'string' && /^\d{5,20}$/.test(p.slot_id) ? p.slot_id : '';
      placements[key] = { enabled: config.adsense_enabled === true && p.enabled === true && !!(publisherId && slotId), slotId, format: ['horizontal','rectangle','auto'].includes(p.format) ? p.format : 'auto' };
    }
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({ enabled: config.adsense_enabled === true && !!publisherId, publisherId, placements });
  });

  app.get('/api/admin/ads-settings', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { data, error } = await req.supabase!.from('platform_settings').select('value').eq('key', 'ads').maybeSingle();
    if (error) { res.status(400).json({ error: error.message }); return; }
    res.json({ settings: data?.value || { adsense_enabled: false, adsense_publisher_id: '', auto_ads_enabled: false, placements: {} } });
  });

  app.put('/api/admin/ads-settings', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const raw = req.body?.settings || {};
    const publisherId = String(raw.adsense_publisher_id || '').trim();
    if (publisherId && !/^ca-pub-\d{10,25}$/.test(publisherId)) { res.status(400).json({ error: 'Invalid AdSense publisher ID.' }); return; }
    const allowed = ['homepage_mid','jobs_sidebar','jobs_feed','job_details_sidebar','companies_top','categories_top'];
    const placements: Record<string, unknown> = {};
    for (const key of allowed) {
      const p = raw.placements?.[key] || {};
      const slotId = String(p.slot_id || '').trim();
      if (slotId && !/^\d{5,20}$/.test(slotId)) { res.status(400).json({ error: 'Ad slot IDs must contain 5–20 digits.' }); return; }
      placements[key] = { enabled: p.enabled === true && !!(publisherId && slotId), slot_id: slotId, format: ['horizontal','rectangle','auto'].includes(p.format) ? p.format : 'auto' };
    }
    const value = { adsense_enabled: raw.adsense_enabled === true && !!publisherId, adsense_publisher_id: publisherId, auto_ads_enabled: raw.auto_ads_enabled === true && !!publisherId, placements };
    const { data, error } = await req.supabase!.from('platform_settings').upsert({ key: 'ads', value, updated_by: req.authUser!.id, updated_at: new Date().toISOString() }, { onConflict: 'key' }).select('value').single();
    if (error) { res.status(400).json({ error: error.message }); return; }
    await req.supabase!.from('admin_audit_logs').insert({ admin_id: req.authUser!.id, admin_email: req.authUser!.email, action: 'ads.settings_updated', target_type: 'platform_settings', details: { adsense_enabled: value.adsense_enabled } });
    res.json({ settings: data.value });
  });

  // Public homepage settings; only allow-listed content fields are returned.
  app.get('/api/public/site-config', async (_req, res) => {
    const defaults = { seo_title: 'WORKGLOBE – Jobs Without Borders | International Job Marketplace', seo_description: 'Discover remote, international and local job opportunities worldwide. Employers can create profiles and submit vacancies for review; candidates can explore roles and apply.', hero_eyebrow: 'Jobs Without Borders.', hero_title: 'Global job opportunities, without borders.', hero_description: 'Explore remote, international and local career opportunities. Employers can create a company profile and submit jobs for review; candidates can discover roles and apply.', hero_image_url: '/src/assets/images/hero_global_workplace_1797058552282.jpg', hero_image_alt: 'International corporate atrium with global professionals collaborating', default_robots: 'index, follow', global_og_image: '' };
    const supabase = getSupabasePublicClient();
    if (!supabase) { res.json({ homepage: defaults }); return; }
    const { data, error } = await supabase.from('platform_settings').select('value').eq('key', 'homepage').maybeSingle();
    if (error) { res.json({ homepage: defaults }); return; }
    const raw = data?.value && typeof data.value === 'object' ? data.value as Record<string, unknown> : {};
    if (typeof raw.hero_title !== 'string' && typeof raw.hero_heading === 'string') raw.hero_title = raw.hero_heading;
    const limits: Record<string, number> = { seo_title: 180, seo_description: 320, hero_eyebrow: 90, hero_title: 180, hero_description: 500, hero_image_url: 1000, hero_image_alt: 180, default_robots: 32, global_og_image: 1000 };
    const homepage: Record<string, string> = {};
    for (const [key, fallback] of Object.entries(defaults)) homepage[key] = typeof raw[key] === 'string' && String(raw[key]).trim() ? String(raw[key]).trim().slice(0, limits[key]) : fallback;
    if (!isSafeHttpUrl(homepage.hero_image_url) && !(homepage.hero_image_url.startsWith('/') && !homepage.hero_image_url.startsWith('//'))) homepage.hero_image_url = defaults.hero_image_url;
    if (!['index, follow', 'noindex, nofollow'].includes(homepage.default_robots)) homepage.default_robots = defaults.default_robots;
    if (homepage.global_og_image && !isSafeHttpUrl(homepage.global_og_image) && !(homepage.global_og_image.startsWith('/') && !homepage.global_og_image.startsWith('//'))) homepage.global_og_image = '';
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({ homepage });
  });

  app.get('/api/admin/site-config', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { data, error } = await req.supabase!.from('platform_settings').select('value').eq('key', 'homepage').maybeSingle();
    if (error) { res.status(400).json({ error: error.message }); return; }
    const defaults = { seo_title: 'WORKGLOBE – Jobs Without Borders | International Job Marketplace', seo_description: 'Discover remote, international and local job opportunities worldwide. Employers can create profiles and submit vacancies for review; candidates can explore roles and apply.', hero_eyebrow: 'Jobs Without Borders.', hero_title: 'Global job opportunities, without borders.', hero_description: 'Explore remote, international and local career opportunities. Employers can create a company profile and submit jobs for review; candidates can discover roles and apply.', hero_image_url: '/src/assets/images/hero_global_workplace_1797058552282.jpg', hero_image_alt: 'International corporate atrium with global professionals collaborating', default_robots: 'index, follow', global_og_image: '' };
    res.json({ homepage: { ...defaults, ...(data?.value || {}) } });
  });

  app.put('/api/admin/site-config', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const raw = req.body?.homepage || {};
    const defaults = { seo_title: 'WORKGLOBE – Jobs Without Borders | International Job Marketplace', seo_description: 'Discover remote, international and local job opportunities worldwide. Employers can create profiles and submit vacancies for review; candidates can explore roles and apply.', hero_eyebrow: 'Jobs Without Borders.', hero_title: 'Global job opportunities, without borders.', hero_description: 'Explore remote, international and local career opportunities. Employers can create a company profile and submit jobs for review; candidates can discover roles and apply.', hero_image_url: '/src/assets/images/hero_global_workplace_1797058552282.jpg', hero_image_alt: 'International corporate atrium with global professionals collaborating', default_robots: 'index, follow', global_og_image: '' };
    const limits: Record<string, number> = { seo_title: 180, seo_description: 320, hero_eyebrow: 90, hero_title: 180, hero_description: 500, hero_image_url: 1000, hero_image_alt: 180, default_robots: 32, global_og_image: 1000 };
    const value: Record<string, string> = {};
    for (const [key, fallback] of Object.entries(defaults)) { value[key] = typeof raw[key] === 'string' ? raw[key].trim().slice(0, limits[key]) : fallback; if (!value[key]) value[key] = fallback; }
    if (!isSafeHttpUrl(value.hero_image_url) && !(value.hero_image_url.startsWith('/') && !value.hero_image_url.startsWith('//'))) { res.status(400).json({ error: 'Hero image must be a relative path or valid HTTP(S) URL.' }); return; }
    if (!['index, follow', 'noindex, nofollow'].includes(value.default_robots)) { res.status(400).json({ error: 'Choose a supported default robots policy.' }); return; }
    if (value.global_og_image && !isSafeHttpUrl(value.global_og_image) && !(value.global_og_image.startsWith('/') && !value.global_og_image.startsWith('//'))) { res.status(400).json({ error: 'Social preview image must be a relative path or valid HTTP(S) URL.' }); return; }
    const { data: existingRow, error: readError } = await req.supabase!.from('platform_settings').select('value').eq('key', 'homepage').maybeSingle();
    if (readError) { res.status(400).json({ error: readError.message }); return; }
    const existingValue = existingRow?.value && typeof existingRow.value === 'object' ? existingRow.value as Record<string, unknown> : {};
    const mergedValue = { ...existingValue, ...value, hero_heading: value.hero_title };
    const { data, error } = await req.supabase!.from('platform_settings').upsert({ key: 'homepage', value: mergedValue, updated_by: req.authUser!.id, updated_at: new Date().toISOString() }, { onConflict: 'key' }).select('value').single();
    if (error) { res.status(400).json({ error: error.message }); return; }
    await req.supabase!.from('admin_audit_logs').insert({ admin_id: req.authUser!.id, admin_email: req.authUser!.email, action: 'homepage.content_updated', target_type: 'platform_settings', details: { seo_title: value.seo_title } });
    res.json({ homepage: { ...value } });
  });

  // Public CMS page endpoint: only published pages are exposed.
  app.get('/api/public/pages/:slug', async (req, res) => {
    const slug = slugify(String(req.params.slug || ''));
    if (!isValidSlug(slug)) {
      res.status(400).json({ error: 'Invalid page slug.' });
      return;
    }
    const supabase = getSupabasePublicClient();
    if (!supabase) {
      res.status(503).json({ error: 'Website content is temporarily unavailable.' });
      return;
    }
    const { data, error } = await supabase.from('site_pages')
      .select('slug, title, page_type, summary, sections, status, seo_title, seo_description, updated_at')
      .eq('slug', slug).eq('status', 'published').maybeSingle();
    if (error) {
      res.status(500).json({ error: 'Unable to load this page.' });
      return;
    }
    if (!data) {
      res.status(404).json({ error: 'Page not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json({ page: data });
  });

  // ADMIN CONTENT MANAGEMENT (user-scoped JWT + RLS; no service-role key)
  app.get('/api/admin/site-pages', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase
      .from('site_pages')
      .select('*')
      .order('updated_at', { ascending: false });
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ pages: data || [] });
  });

  app.post('/api/admin/site-pages', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const body = req.body || {};
    const slug = typeof body.slug === 'string' ? slugify(body.slug) : '';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : '';
    const allowedTypes = ['about', 'contact', 'help', 'faq', 'privacy', 'terms', 'custom'];
    const allowedStatuses = ['draft', 'published', 'unpublished'];
    if (!isValidSlug(slug) || !title || !allowedTypes.includes(body.page_type) || !allowedStatuses.includes(body.status)) {
      res.status(400).json({ error: 'Valid slug, title, page type, and publication status are required.' });
      return;
    }
    const sections = Array.isArray(body.sections) ? body.sections.slice(0, 40) : [];
    const { data, error } = await supabase.from('site_pages').insert({
      slug,
      title,
      page_type: body.page_type,
      summary: String(body.summary || '').trim().slice(0, 500),
      sections,
      status: body.status,
      seo_title: String(body.seo_title || '').trim().slice(0, 180),
      seo_description: String(body.seo_description || '').trim().slice(0, 320),
      updated_by: req.authUser!.id,
    }).select('*').single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    await supabase.from('site_page_revisions').insert({
      page_id: data.id, version_number: 1, title: data.title, summary: data.summary,
      sections: data.sections, status: data.status, change_note: 'Page created', edited_by: req.authUser!.id,
    });
    await supabase.from('admin_audit_logs').insert({
      admin_id: req.authUser!.id, admin_email: req.authUser!.email, action: 'page.created',
      target_type: 'site_page', target_id: data.id, details: { slug: data.slug, title: data.title },
    });
    res.json({ page: data });
  });

  app.patch('/api/admin/site-pages/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid page ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { data: current, error: currentError } = await supabase
      .from('site_pages').select('*').eq('id', req.params.id).maybeSingle();
    if (currentError || !current) {
      res.status(404).json({ error: currentError?.message || 'Page not found.' });
      return;
    }
    const body = req.body || {};
    const allowedTypes = ['about', 'contact', 'help', 'faq', 'privacy', 'terms', 'custom'];
    const allowedStatuses = ['draft', 'published', 'unpublished'];
    const updates: Record<string, unknown> = { updated_by: req.authUser!.id, updated_at: new Date().toISOString() };
    if (body.slug !== undefined) {
      const slug = slugify(String(body.slug));
      if (!isValidSlug(slug)) {
        res.status(400).json({ error: 'Invalid page slug.' });
        return;
      }
      updates.slug = slug;
    }
    if (body.title !== undefined) updates.title = String(body.title).trim().slice(0, 160);
    if (body.page_type !== undefined && allowedTypes.includes(body.page_type)) updates.page_type = body.page_type;
    if (body.summary !== undefined) updates.summary = String(body.summary).trim().slice(0, 500);
    if (body.sections !== undefined) {
      if (!Array.isArray(body.sections) || body.sections.length > 40) {
        res.status(400).json({ error: 'Page sections must be a list of up to 40 sections.' });
        return;
      }
      updates.sections = body.sections;
    }
    if (body.status !== undefined && allowedStatuses.includes(body.status)) updates.status = body.status;
    if (body.seo_title !== undefined) updates.seo_title = String(body.seo_title).trim().slice(0, 180);
    if (body.seo_description !== undefined) updates.seo_description = String(body.seo_description).trim().slice(0, 320);
    if (!String(updates.title ?? current.title).trim()) {
      res.status(400).json({ error: 'Page title cannot be empty.' });
      return;
    }
    const { data, error } = await supabase.from('site_pages')
      .update(updates).eq('id', req.params.id).select('*').single();
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    const { data: latestRevision } = await supabase.from('site_page_revisions')
      .select('version_number').eq('page_id', data.id)
      .order('version_number', { ascending: false }).limit(1).maybeSingle();
    await supabase.from('site_page_revisions').insert({
      page_id: data.id, version_number: Number(latestRevision?.version_number || 0) + 1,
      title: data.title, summary: data.summary, sections: data.sections, status: data.status,
      change_note: String(body.change_note || 'Page updated').trim().slice(0, 240),
      edited_by: req.authUser!.id,
    });
    await supabase.from('admin_audit_logs').insert({
      admin_id: req.authUser!.id, admin_email: req.authUser!.email, action: 'page.updated',
      target_type: 'site_page', target_id: data.id, details: { slug: data.slug, title: data.title },
    });
    res.json({ page: data });
  });

  app.delete('/api/admin/site-pages/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    if (!isUuid(req.params.id)) {
      res.status(400).json({ error: 'Invalid page ID.' });
      return;
    }
    const supabase = req.supabase!;
    const { data: page } = await supabase.from('site_pages').select('id, slug, title').eq('id', req.params.id).maybeSingle();
    if (!page) {
      res.status(404).json({ error: 'Page not found.' });
      return;
    }
    const { error } = await supabase.from('site_pages').delete().eq('id', req.params.id);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    await supabase.from('admin_audit_logs').insert({
      admin_id: req.authUser!.id, admin_email: req.authUser!.email, action: 'page.deleted',
      target_type: 'site_page', target_id: page.id, details: { slug: page.slug, title: page.title },
    });
    res.json({ ok: true });
  });

  app.get('/api/admin/audit-logs', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    const supabase = req.supabase!;
    const { data, error } = await supabase.from('admin_audit_logs').select('*')
      .order('created_at', { ascending: false }).limit(100);
    if (error) {
      res.status(400).json({ error: error.message });
      return;
    }
    res.json({ logs: data || [] });
  });

  // Robots.txt blocks private account areas while keeping public employer and company pages crawlable.
  app.get('/robots.txt', (_req, res) => {
    // Keep the published sitemap reference on the one verified production origin.
    const baseUrl = 'https://workglobe.onrender.com';
    const directives = [
      'User-agent: *',
      'Allow: /',
      'Allow: /employers/',
      'Allow: /companies/',
      'Disallow: /candidate$',
      'Disallow: /candidate/',
      'Disallow: /employer$',
      'Disallow: /employer/',
      'Disallow: /company-sources',
      'Disallow: /admin$',
      'Disallow: /admin/',
      'Disallow: /login',
      'Disallow: /register',
      'Disallow: /forgot-password',
      'Disallow: /api/',
      'Sitemap: ' + baseUrl + '/sitemap.xml',
    ];
    res
      .type('text/plain')
      .set('Cache-Control', 'public, max-age=3600')
      .send(directives.join('\n') + '\n');
  });

  // Dynamic Sitemap XML (uses canonical slug URLs for jobs & companies)
  const taxonomySeoSlug = (value: string) => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  app.get('/sitemap.xml', async (_req, res) => {
    // Never let proxy/forwarded-host headers or APP_URL variations create
    // non-canonical sitemap URLs. Search engines should see one stable origin.
    const baseUrl = 'https://workglobe.onrender.com';
    const staticPaths = [
      '/',
      '/jobs',
      '/countries',
      '/employers',
      '/network-jobs',
      '/external-jobs',
      '/companies',
      '/categories',
      '/remote-jobs',
      '/international-jobs',
      '/career-advice',
      '/about',
      '/help',
      '/contact',
      '/privacy',
      '/terms',
    ];

    const entries: Array<{ loc: string; lastmod?: string }> = staticPaths.map((p) => ({
      loc: `${baseUrl}${p}`,
    }));
    const supabase = getSupabasePublicClient();
    if (supabase) {
      let sitemapTimeout: ReturnType<typeof setTimeout> | undefined;
      try {
        const queryPromise = Promise.all([
          supabase
            .from('jobs')
            .select('id, slug, updated_at')
            .eq('status', 'approved')
            .order('created_at', { ascending: false })
            .limit(500),
          supabase
            .from('companies')
            .select('id, slug, updated_at')
            .eq('status', 'active')
            .order('updated_at', { ascending: false })
            .limit(500),
          supabase
            .from('site_pages')
            .select('slug, updated_at')
            .eq('status', 'published')
            .order('updated_at', { ascending: false })
            .limit(500),
          supabase.from('categories').select('name').eq('is_active', true).order('name').limit(500),
          supabase.from('countries').select('name').eq('is_active', true).order('name').limit(500),
        ]);
        const [jobsResult, companiesResult, pagesResult, categoriesResult, countriesResult] = await Promise.race([
          queryPromise,
          new Promise<never>((_resolve, reject) => {
            sitemapTimeout = setTimeout(() => reject(new Error('Sitemap database lookup timed out')), 2500);
            sitemapTimeout.unref?.();
          }),
        ]);
        if (sitemapTimeout) clearTimeout(sitemapTimeout);

        if (jobsResult.error) console.warn('Sitemap jobs lookup failed:', jobsResult.error.message);
        if (companiesResult.error) console.warn('Sitemap companies lookup failed:', companiesResult.error.message);
        if (pagesResult.error) console.warn('Sitemap CMS pages lookup failed:', pagesResult.error.message);
        if (categoriesResult.error) console.warn('Sitemap categories lookup failed:', categoriesResult.error.message);
        if (countriesResult.error) console.warn('Sitemap countries lookup failed:', countriesResult.error.message);

        for (const j of jobsResult.data || []) {
          entries.push({
            loc: `${baseUrl}/jobs/${encodeURIComponent(j.slug || j.id)}`,
            lastmod: j.updated_at ? new Date(j.updated_at).toISOString().split('T')[0] : undefined,
          });
        }
        for (const c of companiesResult.data || []) {
          entries.push({
            loc: `${baseUrl}/companies/${encodeURIComponent(c.slug || c.id)}`,
            lastmod: c.updated_at ? new Date(c.updated_at).toISOString().split('T')[0] : undefined,
          });
        }
        for (const category of categoriesResult.data || []) {
          entries.push({ loc: `${baseUrl}/jobs/category/${encodeURIComponent(taxonomySeoSlug(category.name))}` });
        }
        for (const country of countriesResult.data || []) {
          entries.push({ loc: `${baseUrl}/jobs/country/${encodeURIComponent(taxonomySeoSlug(country.name))}` });
        }
        for (const page of pagesResult.data || []) {
          entries.push({
            loc: `${baseUrl}/pages/${encodeURIComponent(page.slug)}`,
            lastmod: page.updated_at ? new Date(page.updated_at).toISOString().split('T')[0] : undefined,
          });
        }
      } catch (error) {
        if (sitemapTimeout) clearTimeout(sitemapTimeout);
        console.error('Sitemap dynamic URL lookup failed; serving the static sitemap:', error instanceof Error ? error.message : 'Unknown error');
      }
    }

    // Keep only unique, valid URLs on the canonical WorkGlobe origin.
    const canonicalOrigin = new URL(baseUrl).origin;
    const uniqueEntries = Array.from(new Map(entries
      .filter((entry) => {
        try {
          return new URL(entry.loc).origin === canonicalOrigin;
        } catch {
          return false;
        }
      })
      .map((entry) => [entry.loc, entry])).values());

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${uniqueEntries
  .map(
    (entry) =>
      `  <url><loc>${escapeXml(entry.loc)}</loc>${entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : ''}</url>`
  )
  .join('\n')}
</urlset>`;

    res.status(200);
    res.header('Content-Type', 'application/xml; charset=utf-8');
    res.header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.send(xml);
  });

  // Ensure unknown API routes always return JSON 404 rather than HTML SPA fallback
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite dev middleware or production static build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=3600');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`WORKGLOBE server running on http://0.0.0.0:${port}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down WORKGLOBE server gracefully...`);
    server.close((err) => {
      if (err) {
        console.error('Error during WORKGLOBE server shutdown:', err);
        process.exit(1);
      }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start WORKGLOBE server:', err);
  process.exit(1);
});
