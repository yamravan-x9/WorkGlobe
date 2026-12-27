import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type Source = { id: string; provider: string; board_key: string; company_name: string; country: string };
type NormalizedJob = {
  source_id: string; provider_job_id: string; provider: string; title: string; company_name: string;
  location: string; country: string; category: string; employment_type: string; description: string;
  job_url: string; apply_url: string; salary: string; published_at: string | null; expires_at: string | null; last_seen_at: string; status: 'active'; raw_data: unknown;
};

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const isHttps = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  try { return new URL(value).protocol === "https:"; } catch { return false; }
};
const str = (value: unknown) => value == null ? "" : String(value).trim();
const iso = (value: unknown): string | null => {
  if (!value) return null;
  const date = new Date(typeof value === "number" ? value : String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
};
const clean = (value: unknown, max = 20000) => str(value).replace(/\u0000/g, "").slice(0, max);

async function loadBoard(source: Source): Promise<Record<string, unknown>[]> {
  const board = encodeURIComponent(source.board_key || "");
  const options = { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) };
  let response: Response;
  if (source.provider === "greenhouse") {
    response = await fetch("https://boards-api.greenhouse.io/v1/boards/" + board + "/jobs?content=true", options);
    if (!response.ok) throw new Error("Greenhouse returned HTTP " + response.status);
    const payload = await response.json();
    return Array.isArray(payload.jobs) ? payload.jobs : [];
  }
  if (source.provider === "lever") {
    response = await fetch("https://api.lever.co/v0/postings/" + board + "?mode=json", options);
    if (!response.ok) throw new Error("Lever returned HTTP " + response.status);
    const payload = await response.json();
    return Array.isArray(payload) ? payload : [];
  }
  if (source.provider === "ashby") {
    response = await fetch("https://api.ashbyhq.com/posting-api/job-board/" + board + "?includeCompensation=true", options);
    if (!response.ok) throw new Error("Ashby returned HTTP " + response.status);
    const payload = await response.json();
    return Array.isArray(payload.jobs) ? payload.jobs : [];
  }
  if (source.provider === "smartrecruiters") {
    response = await fetch("https://api.smartrecruiters.com/v1/companies/" + board + "/postings?limit=100", options);
    if (!response.ok) throw new Error("SmartRecruiters returned HTTP " + response.status);
    const payload = await response.json();
    return Array.isArray(payload.content) ? payload.content : [];
  }
  if (source.provider === "recruitee") {
    response = await fetch("https://" + board + ".recruitee.com/api/offers", options);
    if (!response.ok) throw new Error("Recruitee returned HTTP " + response.status);
    const payload = await response.json();
    return Array.isArray(payload.offers) ? payload.offers : [];
  }
  if (source.provider === "workable") {
    response = await fetch("https://apply.workable.com/api/v1/widget/accounts/" + board, options);
    if (!response.ok) throw new Error("Workable returned HTTP " + response.status);
    const payload = await response.json();
    return Array.isArray(payload.jobs) ? payload.jobs : [];
  }
  throw new Error("Unsupported provider: " + source.provider);
}

function normalize(source: Source, job: Record<string, unknown>): NormalizedJob | null {
  const nestedLocation = job.location && typeof job.location === "object" ? job.location as Record<string, unknown> : {};
  let location = "";
  let title = str(job.title || job.name || job.jobTitle);
  let id = str(job.id || job.requisitionId || job.shortlink || job.slug);
  let category = str(job.department || job.team || job.category);
  let employment = str(job.commitment || job.employmentType || job.type);
  let description = str(job.content || job.descriptionPlain || job.description || job.jobDescription);
  let jobUrl = "";
  let applyUrl = "";
  let salary = str(job.salary || job.compensation || (job.compensation && typeof job.compensation === "object" ? (job.compensation as Record<string, unknown>).summary : ""));
  let published = iso(job.first_published || job.createdAt || job.publishedAt || job.created_at || job.published_on);
  let expires = iso(job.expiresAt || job.expirationDate || job.expires_at);

  switch (source.provider) {
    case "greenhouse":
      location = str((job.location as Record<string, unknown> | undefined)?.name);
      jobUrl = str(job.absolute_url);
      applyUrl = str(job.absolute_url);
      category = category || str(job.department);
      break;
    case "lever": {
      const categories = job.categories && typeof job.categories === "object" ? job.categories as Record<string, unknown> : {};
      location = str(categories.location);
      category = str(categories.department || categories.team || category);
      employment = str(categories.commitment || employment);
      description = str(job.descriptionPlain || job.description || job.additional);
      jobUrl = str(job.hostedUrl);
      applyUrl = str(job.applyUrl || job.hostedUrl);
      published = iso(job.createdAt);
      break;
    }
    case "ashby":
      location = str(job.location);
      category = str(job.department || job.team);
      jobUrl = str(job.jobUrl);
      applyUrl = str(job.applyUrl || job.jobUrl);
      salary = str((job.compensation && typeof job.compensation === "object" ? (job.compensation as Record<string, unknown>).summary : "") || job.compensation);
      published = iso(job.publishedAt);
      break;
    case "smartrecruiters": {
      const loc = job.location && typeof job.location === "object" ? job.location as Record<string, unknown> : {};
      location = [loc.city, loc.region, loc.country].map(str).filter(Boolean).join(", ");
      category = str((job.department as Record<string, unknown> | undefined)?.label || category);
      jobUrl = str(job.jobUrl || job.url);
      applyUrl = str(job.applyUrl || job.jobUrl || job.url);
      published = iso(job.releasedDate);
      break;
    }
    case "recruitee":
      location = str(job.location);
      category = str(job.department || category);
      jobUrl = str(job.careers_url || job.url);
      applyUrl = str(job.careers_url || job.url);
      published = iso(job.created_at);
      break;
    case "workable":
      location = str(nestedLocation.location_str || job.location);
      category = str(job.department || category);
      jobUrl = str(job.url || job.application_url);
      applyUrl = str(job.application_url || job.url);
      published = iso(job.published_on);
      break;
  }

  if (!id) id = jobUrl || applyUrl;
  if (!title || !id || !isHttps(jobUrl) || !isHttps(applyUrl)) return null;
  return {
    source_id: source.id, provider_job_id: clean(id, 300), provider: source.provider,
    title: clean(title, 200), company_name: clean(source.company_name, 160),
    location: clean(location || source.country || "Location not specified", 250), country: clean(source.country, 100),
    category: clean(category, 120), employment_type: clean(employment, 80),
    description: clean(description), job_url: jobUrl, apply_url: applyUrl,
    salary: clean(salary, 200), published_at: published, expires_at: expires,
    last_seen_at: new Date().toISOString(), status: 'active', raw_data: job,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return json({ error: "Sync service is not configured" }, 500);
  const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const cronSecret = req.headers.get("x-workglobe-cron-secret") || "";
  const { data: authorized, error: authError } = await supabase.rpc("workglobe_validate_cron_secret", { p_secret: cronSecret });
  if (authError || authorized !== true) return json({ error: "Unauthorized scheduler request" }, 401);

  // This public trigger accepts no user-supplied jobs or URLs. It only reads admin-approved,
  // allowlisted ATS boards, and each board is claimed at most once per 50 minutes.
  const { data: sources, error: sourceError } = await supabase.from("company_job_sources")
    .select("id, provider, board_key, company_name, country, sync_claimed_at")
    .eq("status", "approved")
    .in("provider", ["greenhouse", "lever", "ashby", "smartrecruiters", "recruitee", "workable"])
    .order("created_at", { ascending: true })
    .limit(250);
  if (sourceError) return json({ error: "Unable to load approved sources", detail: sourceError.message }, 500);

  const results: Array<{ company: string; provider: string; imported?: number; skipped?: boolean; error?: string }> = [];
  const cutoff = new Date(Date.now() - 50 * 60 * 1000).toISOString();
  for (const source of (sources || []) as Source[]) {
    const { data: claimed, error: claimError } = await supabase.from("company_job_sources")
      .update({ sync_claimed_at: new Date().toISOString(), last_sync_status: "not_started", last_sync_error: "" })
      .eq("id", source.id)
      .eq("status", "approved")
      .or("sync_claimed_at.is.null,sync_claimed_at.lt." + cutoff)
      .select("id")
      .maybeSingle();
    if (claimError || !claimed) { results.push({ company: source.company_name, provider: source.provider, skipped: true }); continue; }

    try {
      const rows = await loadBoard(source);
      const normalized = rows.slice(0, 500).map(row => normalize(source, row)).filter((row): row is NormalizedJob => Boolean(row));
      let imported = 0;
      if (normalized.length) {
        const { error: upsertError } = await supabase.from("external_imported_jobs")
          .upsert(normalized, { onConflict: "source_id,provider_job_id" });
        if (upsertError) throw new Error(upsertError.message);
        imported = normalized.length;
      }
      await supabase.from("company_job_sources").update({
        last_checked_at: new Date().toISOString(), last_sync_status: "ok", last_sync_error: "", updated_at: new Date().toISOString(),
      }).eq("id", source.id);
      results.push({ company: source.company_name, provider: source.provider, imported });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Source sync failed";
      await supabase.from("company_job_sources").update({
        last_checked_at: new Date().toISOString(), last_sync_status: "error", last_sync_error: message.slice(0, 1000), updated_at: new Date().toISOString(),
      }).eq("id", source.id);
      results.push({ company: source.company_name, provider: source.provider, error: message });
    }
  }

  const now = new Date().toISOString();
  const stale = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString();
  const { error: expiryError } = await supabase.from("external_imported_jobs").update({ status: "expired", updated_at: now })
    .eq("status", "active").or("expires_at.lte." + now + ",last_seen_at.lt." + stale);
  return json({
    ok: !expiryError,
    sourcesChecked: results.filter(r => !r.skipped).length,
    importedOrUpdated: results.reduce((sum, r) => sum + (r.imported || 0), 0),
    expiredCleaned: !expiryError,
    results,
    ...(expiryError ? { expiryError: expiryError.message } : {}),
    completedAt: now,
  });
});
