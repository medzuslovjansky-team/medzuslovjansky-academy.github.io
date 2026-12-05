# Supabase setup

Apply the migration in `migrations/` to project `kfepmajcmodnzlskrnym`. The SQL creates a private per-user progress table and a read-only public dictionary table. RLS is enabled. The existing managed event-trigger function `public.rls_auto_enable()` has direct EXECUTE grants revoked from API roles; PostgreSQL event triggers continue to fire as event triggers.

AI provider secrets are not configured by this migration. The local Slovo tutor remains available even when no AI provider is configured.
