-- ============================================================================
-- 0091 — Product profiles
--
-- A project can sell several products (0090 put `project_id` on products).
-- Each product gets the profile the AI needs to write and qualify for it on
-- its own terms: who it is for, how it is positioned against the
-- alternatives, and standing notes. They are read, with the product's value
-- props and proof points, only for work about that product.
--
-- NOT APPLIED. Written for the owner to apply (project rule).
-- ============================================================================

alter table public.products
  add column if not exists audience    text,
  add column if not exists positioning text,
  add column if not exists ai_notes    text,
  add column if not exists archived_at timestamptz;

alter table public.products drop constraint if exists products_profile_length;
alter table public.products
  add constraint products_profile_length check (
    coalesce(length(audience), 0) <= 2000
    and coalesce(length(positioning), 0) <= 2000
    and coalesce(length(ai_notes), 0) <= 4000
  );

comment on column public.products.audience is 'Who this product is for, in the user''s words (0091).';
comment on column public.products.positioning is 'How it is positioned against the alternatives (0091).';
comment on column public.products.ai_notes is 'Standing notes for the AI about this product (0091). Read only for work about it.';
comment on column public.products.archived_at is 'Set when a product is no longer sold (0091). Kept for the history that refers to it.';

create or replace function public.migration_0091_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
