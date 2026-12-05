-- 0092 · Guard every project_id against another workspace's project
--
-- 0090 added `project_id → projects` to thirteen session-writable tables.
-- The shared 0047 guard (`enforce_same_org_refs`) did not know about them,
-- so a member could set a row's project_id to a project in a workspace they
-- are not in: the foreign key only checks that the project exists.
-- `scripts/verify-security-leads.ts` (lead 3b) caught it.
--
-- Each table already has, or now gets, one `<table>_same_org` trigger with
-- its references as arguments. This appends ('project_id', 'projects') to
-- the arguments it has, rather than restating every table's list here, so a
-- later migration that adds a reference to one of these tables cannot be
-- undone by this one. Found by the catalogue, not by name: any column called
-- project_id that references projects, on a table with org_id.

do $$
declare
  r      record;
  v_args text;
begin
  for r in
    select c.conrelid::regclass::text as tbl, c.conrelid
      from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
     where c.contype = 'f'
       and c.connamespace = 'public'::regnamespace
       and array_length(c.conkey, 1) = 1
       and c.confrelid = 'public.projects'::regclass
       and a.attname = 'project_id'
       and exists (select 1 from pg_attribute o where o.attrelid = c.conrelid and o.attname = 'org_id' and not o.attisdropped)
  loop
    -- The trigger's current arguments, quoted again, without project_id.
    select string_agg(quote_literal(x.arg), ', ' order by x.n)
      into v_args
      from pg_trigger t,
           unnest(array_remove(string_to_array(encode(t.tgargs, 'escape'), E'\\000'), '')) with ordinality as x(arg, n)
     where t.tgrelid = r.conrelid
       and t.tgname = r.tbl || '_same_org'
       and t.tgnargs > 0;

    -- Already guarded (a rerun, or a later migration that listed it): leave it.
    if v_args is not null and position(quote_literal('project_id') in v_args) > 0 then
      continue;
    end if;

    v_args := coalesce(v_args || ', ', '') || quote_literal('project_id') || ', ' || quote_literal('projects');

    execute format('drop trigger if exists %I on public.%I', r.tbl || '_same_org', r.tbl);
    execute format(
      'create trigger %I before insert or update on public.%I '
      'for each row execute function public.enforce_same_org_refs(%s)',
      r.tbl || '_same_org', r.tbl, v_args
    );
  end loop;
end
$$;

create or replace function public.migration_0092_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
