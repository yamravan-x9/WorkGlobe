# Security Summary

**Reviewed Files**: 22
**Issues Resolved**: 10

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Cross-User Resume Path Validation | `server.ts` | 55, 557, 673, 1086 | Candidate profile and job application routes stored client-supplied `resume_path` values without verifying folder ownership. | High | Fixed | Added `sanitizeOwnedStoragePath()` to enforce `<userId>/...` prefix ownership and block traversal (`..`, `\`, leading `/`) before saving and before generating signed URLs. |
| Direct-Client RLS Column Escalation | `supabase/schema.sql` | 435–525 | Row Level Security `UPDATE` policies on `companies`, `jobs`, and `applications` allowed row owners to update privileged moderation/status columns (`verified`, `status`, `employer_notes`) if calling Supabase directly with the publishable anon key. | High | Fixed | Added `BEFORE INSERT` and `BEFORE UPDATE` triggers (`enforce_initial_job_fields`, `protect_company_moderation_fields`, `protect_job_moderation_fields`, `protect_application_workflow_fields`) so non-admins cannot self-approve jobs, self-verify companies, hijack `company_id`, or alter hiring statuses. |
| Primary Admin Promotion Trigger Conflict & Email Spoofing | `supabase/schema.sql` | 132–195 | `ensure_primary_admin_role()` attempted to update `profiles.role` to `'admin'`, which was blocked by `prevent_role_escalation()` when `public.is_admin()` was false; `prevent_role_escalation()` also did not lock `profiles.email` against non-admin updates. | High | Fixed | Scoped a transaction-local promotion guard inside `ensure_primary_admin_role()`, restricted RPC execution to `authenticated`, locked `id` and `email` on non-admin profile updates, and required a non-empty JWT email on profile insert. |
| Applications Insert Subquery & Storage Resume Ownership | `supabase/schema.sql` | 562–572, 632–660, 740–766 | The `applications` `INSERT` RLS check referenced unqualified `employer_id` inside the `jobs` subquery (resolving to `j.employer_id`), did not enforce `resume_path` prefix ownership at the database layer, and `resumes` lacked an `UPDATE` storage policy for `upsert: true`. | High | Fixed | Qualified `applications.job_id` and `applications.employer_id`, enforced `<auth.uid()>/...` prefix checks on `applications` and `candidate_profiles`, qualified `storage.objects.name` in `resumes` `SELECT`, and added `UPDATE`/`DELETE` storage policies for `resumes`, `avatars`, and `company-logos`. |
| Unscoped Company & Job Inserts Under Direct Client Calls | `supabase/schema.sql` | 578–616 | Direct client inserts into `companies` and `jobs` did not verify `verified = false`, active company ownership (`c.owner_id = auth.uid()`), or active user profile status. | Medium | Fixed | Tightened `INSERT` policies on `companies`, `jobs`, `saved_jobs`, and `reports`, and added `enforce_initial_job_fields()` to enforce `require_job_approval` at the database layer. |
| Schema Re-Run Idempotency | `supabase/schema.sql` | 530–857 | `CREATE POLICY` statements did not have preceding `DROP POLICY IF EXISTS` statements, causing errors when running `supabase/schema.sql` more than once. | Medium | Fixed | Added `drop policy if exists ...` before every table and storage policy and normalized `on conflict do nothing` across all seed inserts so `supabase/schema.sql` executes cleanly multiple times. |
| Search Filter Grammar Injection | `server.ts` | 47, 339, 411 | User search strings (`q` and `city`) were interpolated directly into PostgREST `.or()` and `.ilike()` filter strings without stripping filter control characters. | Medium | Fixed | Added `sanitizeSearchQuery()` to strip PostgREST control characters (`,`, `(`, `)`, `*`, `%`, `:`, `\`) and cap query length prior to building filter strings. |
| Company Logo URL Validation & Admin Protection | `server.ts` | 781, 1165 | `PUT /api/employer/company` validated `website` URLs but accepted `logo_url` without scheme checks, and `PATCH /api/admin/users/:id` did not explicitly block role downgrade of `yamravanx9@gmail.com`. | Medium | Fixed | Enforced `isSafeHttpUrl(body.logo_url)` (`http:`/`https:` only) and blocked both suspension and role downgrade on `AUTHORIZED_ADMIN_EMAIL`. |
| Missing Environment Credentials & Live Database Verification | `.env.example`, `supabase/schema.sql` | 1–21 | Supabase environment variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`) are not yet configured in the runtime and `supabase/schema.sql` has not been executed against a live Supabase project. | Incomplete Config | Needs Follow-Up | User must add Supabase publishable credentials in runtime environment settings and execute `supabase/schema.sql` in the Supabase SQL Editor before verifying live persistence. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Least-Privilege Client Scope | `server/supabaseClient.ts` | `SUPABASE_SERVICE_ROLE_KEY` is not used anywhere in the codebase. Server routes use `getSupabasePublicClient()` or `getSupabaseUserClient(token)` with only the publishable anon key + caller JWT, so PostgreSQL RLS governs every query. |
| Browser Client Key Scope | `src/lib/supabase.ts` | Browser client uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (publishable key), relying on RLS for all direct storage and auth operations. |
| Git Ignore Rules | `.gitignore` | `.env*` files are excluded from version control while `!.env.example` keeps only empty credential placeholders. |
| Initial Admin Role Lock | `supabase/schema.sql`, `server.ts` | Database triggers (`handle_new_user()`, `enforce_initial_profile_role()`, `prevent_role_escalation()`) and `ensure_primary_admin_role()` enforce that only `yamravanx9@gmail.com` receives the initial `admin` role; public registration accepts only `candidate` or `employer`. |
| Server-Side Admin Enforcement | `server.ts` | All `/api/admin/*` endpoints require `requireAuth` (JWT verified via `supabase.auth.getUser(token)`) followed by `requireAdmin` (`role === 'admin' && status === 'active'`), paired with PostgreSQL `is_admin()` RLS checks. |

---

## PoC Verification

### 1. Cross-User Resume Access via Forged `resume_path`

#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Object-Level Authorization on Private Storage |
| Impact | High |
| Affected File | `server.ts:55,673,1086`, `supabase/schema.sql:640-650` |
| Test Scenario | Authenticated Candidate A (`user-a`) submits an application with `resume_path: "user-b/secret-cv.pdf"` either through `POST /api/candidate/applications` or directly via Supabase REST with the publishable key. |

#### How It Was Fixed
Added `sanitizeOwnedStoragePath(rawPath, req.authUser.id)` on server routes AND enforced `split_part(resume_path, '/', 1) = auth.uid()::text` plus traversal checks directly inside the `applications` and `candidate_profiles` PostgreSQL RLS policies and `protect_application_workflow_fields()`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Forged payload arrives at `POST /api/candidate/applications` (`server.ts:647`) or directly at PostgreSQL `applications` `INSERT`. | Request enters handler / RLS check |
| 2 | Server calls `sanitizeOwnedStoragePath("user-b/secret-cv.pdf", "user-a")` (`server.ts:673`) and RLS checks `split_part(resume_path, '/', 1) = auth.uid()::text` (`supabase/schema.sql:645`). | Prefix `"user-a"` does not match `"user-b"` |
| 3 | Server strips invalid path and PostgreSQL RLS rejects direct forged inserts; even on reads, `storage.objects` requires `a.resume_path = storage.objects.name` for a valid employer (`supabase/schema.sql:747`). | **Handled Safely** |

#### Conclusion
**Fix Verified** - Neither the Express API nor direct Supabase REST calls allow attaching another user's private resume path.

---

### 2. Direct Browser RLS Privilege Escalation & Unqualified Subquery in `applications`

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Column-Level Guards & Unqualified Subquery Column Reference |
| Impact | High |
| Affected File | `supabase/schema.sql:464-525, 581-660` |
| Test Scenario | Authenticated Employer calls Supabase REST directly using `VITE_SUPABASE_ANON_KEY` to run `supabase.from('jobs').insert({ status: 'approved', company_id: '<other-company>' })` or `supabase.from('companies').insert({ verified: true })`, or a Candidate inserts an application with a spoofed `employer_id`. |

#### How It Was Fixed
Added `enforce_initial_job_fields()` (`BEFORE INSERT`), strengthened `protect_job_moderation_fields()` to lock `company_id`, tightened `companies` and `jobs` `INSERT` `WITH CHECK` rules, and qualified `j.id = applications.job_id and j.employer_id = applications.employer_id`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Direct Supabase client insert/update arrives with `VITE_SUPABASE_ANON_KEY` + user JWT. | Enters RLS `WITH CHECK` & `BEFORE` triggers |
| 2 | `jobs` `INSERT` requires `c.owner_id = auth.uid()` (`supabase/schema.sql:608`) and `enforce_initial_job_fields()` forces `status := 'pending'` when `require_job_approval` is enabled (`supabase/schema.sql:482`). | Forged `company_id` rejected; forced `approved` overridden |
| 3 | `applications` `INSERT` checks `j.employer_id = applications.employer_id` (`supabase/schema.sql:658`). | Spoofed `employer_id` rejected by RLS |

#### Conclusion
**Fix Verified** - Direct client calls using the publishable key cannot spoof company ownership, bypass job moderation, self-verify companies, or misroute applications.

---

### 3. Primary Admin Promotion & Non-Admin Email Tampering on `profiles`

#### Summary
| Field | Value |
|---|---|
| Issue Type | Trigger Deadlock on Primary Admin Recovery & Unprotected Email Column |
| Impact | High |
| Affected File | `supabase/schema.sql:132-195` |
| Test Scenario | Primary admin `yamravanx9@gmail.com` invokes `ensure_primary_admin_role()` while `role` is not `'admin'`, OR a normal user updates `profiles.email` to `'yamravanx9@gmail.com'`. |

#### How It Was Fixed
Added a transaction-local GUC (`app.promoting_primary_admin`) set exclusively inside `ensure_primary_admin_role()` (restricted to `authenticated` JWTs where `auth.jwt()->>'email' = 'yamravanx9@gmail.com'`), and locked `new.email := old.email` and `new.id := old.id` inside `prevent_role_escalation()` for all non-admin updates.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Normal user sends `supabase.from('profiles').update({ email: 'yamravanx9@gmail.com' }).eq('id', uid)`. | Enters `prevent_role_escalation()` (`supabase/schema.sql:151`) |
| 2 | `not (is_sql_owner or public.is_admin())` evaluates to `true`, restoring `new.email := old.email` (`supabase/schema.sql:169`). | Email spoof neutralized |
| 3 | Verified `yamravanx9@gmail.com` calls `ensure_primary_admin_role()`, which sets `app.promoting_primary_admin = 'true'` and satisfies `is_primary_admin_promotion` (`supabase/schema.sql:156`). | **Handled Safely** |

#### Conclusion
**Fix Verified** - Only the verified JWT for `yamravanx9@gmail.com` can restore primary admin privileges, and non-admins cannot tamper with profile email or role fields.
