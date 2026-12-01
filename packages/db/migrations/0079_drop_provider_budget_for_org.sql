-- 0079 — drop provider_budget_for_org(), which nothing calls
--
-- 0011 added it as the member-facing wrapper around `provider_budget_state()`
-- for "the cost screen". That screen (`/analytics`, `lib/data/spend.ts`) was
-- built on `provider_calls` instead, and the engine calls
-- `provider_budget_state()` as service_role directly. No app code, engine
-- code, test, view, policy or other function calls the wrapper. Listed in
-- the project inventory of 26 Nov 2026 (section 6); the owner asked for it
-- to be dropped on 1 Dec 2026.
--
-- Kept: `provider_budget_state()`, the budget check every provider call
-- makes, still service-role only.

drop function if exists public.provider_budget_for_org(uuid, text);

create or replace function public.migration_0079_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
