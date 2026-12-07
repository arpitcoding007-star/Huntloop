-- 0102 — the professional profile: any job title, and the facts a title and a
-- company site imply (onboarding redesign, docs/product/professional-profile.md)
--
-- `profiles.role` held one of seven sales roles, so a recruiter, a buyer, an
-- engineer or a partnerships lead had no true answer. Onboarding now asks for
-- a job title (searchable, anything may be typed) and derives the rest in code:
--
--   · job_title         what the person typed, verbatim
--   · department        derived from the title, editable (closed set)
--   · seniority         derived from the title, editable (closed set)
--   · employment_type   optional, asked later on Settings → You
--   · specializations   optional, at most 8 short phrases
--   · network_consent   false until the person turns it on: whether their
--                       title, department and seniority may be used, without
--                       their name or email, to improve matching across
--                       workspaces. Nothing reads it across workspaces yet;
--                       the column exists so consent is asked before anything
--                       does, never retrofitted.
--
-- `role` keeps its meaning (the Home layout, never a permission) and gains
-- four layouts: recruiting, partnerships, procurement, operations.
--
-- On `organizations`, three company facts, prefilled from the company's own
-- site and confirmed by a person: industry, company_size, business_type.
-- Columns rather than `settings` keys because matching queries filter on them.
--
-- Every closed set matches `apps/web/lib/onboarding/profile-taxonomy.ts`.
-- RLS: `profile_self_write` (0007) already covers new profile columns;
-- organization columns are written through the existing admin `org_write`
-- policy. No new grants.

-- ── profiles ───────────────────────────────────────────────────────────────

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role is null or role in (
    'founder', 'sales', 'sdr', 'gtm_generalist', 'revops', 'marketing', 'agency',
    'recruiting', 'partnerships', 'procurement', 'operations'
  ));

alter table public.profiles
  add column if not exists job_title text
    check (job_title is null or char_length(job_title) between 1 and 120),
  add column if not exists department text
    check (department is null or department in (
      'executive', 'sales', 'business_development', 'marketing', 'revenue_operations',
      'customer_success', 'partnerships', 'product', 'engineering', 'design', 'data',
      'operations', 'procurement', 'supply_chain', 'finance', 'human_resources',
      'recruiting', 'legal', 'it_security', 'consulting', 'research', 'investing',
      'education', 'healthcare', 'other'
    )),
  add column if not exists seniority text
    check (seniority is null or seniority in (
      'owner', 'c_level', 'vp', 'head', 'director', 'manager', 'senior', 'individual',
      'entry', 'intern'
    )),
  add column if not exists employment_type text
    check (employment_type is null or employment_type in (
      'full_time', 'part_time', 'contract', 'freelance', 'self_employed', 'advisor',
      'student', 'between_roles'
    )),
  add column if not exists specializations text[] not null default '{}'
    check (cardinality(specializations) <= 8),
  add column if not exists network_consent boolean not null default false,
  add column if not exists network_consent_at timestamptz;

comment on column public.profiles.job_title is
  'The title the person typed, verbatim. Department and seniority are derived from it in code and editable.';
comment on column public.profiles.network_consent is
  'Whether title, department and seniority (never name or email) may improve matching across workspaces. Off by default.';

-- ── organizations ──────────────────────────────────────────────────────────

alter table public.organizations
  add column if not exists industry text
    check (industry is null or industry in (
      'software', 'fintech', 'crypto', 'cybersecurity', 'ai_ml', 'electronics',
      'semiconductors', 'telecom', 'ecommerce_retail', 'consumer_goods', 'manufacturing',
      'industrial_automation', 'automotive', 'aerospace_defense', 'energy', 'climate',
      'logistics', 'real_estate', 'construction', 'healthcare', 'biotech_pharma',
      'medical_devices', 'financial_services', 'insurance', 'education', 'media', 'gaming',
      'travel_hospitality', 'food_agriculture', 'professional_services', 'staffing_hr',
      'legal', 'government', 'nonprofit', 'other'
    )),
  add column if not exists company_size text
    check (company_size is null or company_size in (
      '1', '2-10', '11-50', '51-200', '201-500', '501-1000', '1001-5000', '5001+'
    )),
  add column if not exists business_type text
    check (business_type is null or business_type in (
      'saas', 'manufacturer', 'distributor', 'reseller', 'marketplace', 'agency',
      'consultancy', 'professional_services', 'hardware', 'ecommerce', 'retail',
      'staffing', 'nonprofit', 'public_sector', 'investor', 'other'
    ));

create or replace function public.migration_0102_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
