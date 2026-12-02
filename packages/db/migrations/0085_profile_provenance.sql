-- ============================================================================
-- 0085 — Provenance on business knowledge
--
-- Redesign (SPEC §8.1, screens 40–41). Learn → AI Assistant → Business
-- knowledge shows, for every fact Huntloop holds about the business, where it
-- came from: "You said", "Read from your site", or "Learned". The schema only
-- knows whether research was live (`products.research_is_live`, 0026), so a
-- confirmed answer and an untouched model guess look the same today.
--
--   provenance    'stated' (the person typed or confirmed it), 'researched'
--                 (read from their site, not yet confirmed), 'learned'
--                 (inferred from outcomes), 'assumed' (a default).
--   source_ref    What it was read from: a URL, an evidence id, an experiment.
--   confirmed_by  Who confirmed it, when someone did.
--
-- On products, icps and competitors, as a whole row. Per-field provenance
-- lives inside `products.research.findings[]`, which already carries a `kind`
-- per finding; this column is the row-level summary the screens filter on.
--
-- NOT APPLIED. Written for the owner to apply (project rule). Until it runs
-- the screens show "Read from your site" for live research and "Example" for
-- the worked example, which is what `research_is_live` can honestly support.
-- ============================================================================

do $$
declare t text;
begin
  foreach t in array array['products', 'icps', 'competitors'] loop
    execute format('alter table public.%I add column if not exists provenance text not null default %L', t, 'researched');
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_provenance_known');
    execute format(
      'alter table public.%I add constraint %I check (provenance in (%L, %L, %L, %L))',
      t, t || '_provenance_known', 'stated', 'researched', 'learned', 'assumed'
    );
    execute format('alter table public.%I add column if not exists source_ref text', t);
    execute format('alter table public.%I add column if not exists confirmed_by uuid references auth.users(id) on delete set null', t);
    execute format('alter table public.%I add column if not exists confirmed_at timestamptz', t);
    execute format('create index if not exists %I on public.%I (confirmed_by) where confirmed_by is not null',
      t || '_confirmed_by_fk_idx', t);
  end loop;
end $$;

-- Rows a person already saved through onboarding were confirmed on screen.
update public.products set provenance = 'stated' where provenance = 'researched' and research_is_live is not null;
update public.icps set provenance = 'stated' where provenance = 'researched';

create or replace function public.migration_0085_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
