-- Private schema tables are intentionally inaccessible to anon/authenticated roles.
-- Enable RLS as defense in depth while preserving owner/service-role access.
ALTER TABLE private.application_employer_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.workglobe_cron_secrets ENABLE ROW LEVEL SECURITY;
