-- Restrict public-bucket object listing without breaking public asset URLs.
-- Public buckets do not require a SELECT policy for public URL downloads.
drop policy if exists "Public read avatars and logos" on storage.objects;
