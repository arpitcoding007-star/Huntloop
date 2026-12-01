-- 0076 — email for the usage-limit notices (ML-38)
--
-- 0073 puts `quota_warning` (four fifths used) and `quota_reached` in each
-- owner's and admin's feed. Those two are the notices whose cost of being
-- missed outlasts a visit to the app: a reached limit stops the engine for
-- the rest of the month. The engine's `send_notifications` sweep now emails
-- them, and needs to know which ones it already has.
--
-- `emailed_at` is the marker, set after the send is attempted (sent, or
-- skipped because the person muted "system" or left the workspace), the same
-- rule `join_requests.admins_notified_at` follows: one email per notice,
-- never one per tick. A deployment with no email provider sets nothing, so
-- the week's notices go out once one is configured.
--
-- Only the engine writes it; sessions keep their select-only access (0073).

alter table public.notifications add column if not exists emailed_at timestamptz;

comment on column public.notifications.emailed_at is
  'When send_notifications emailed (or decided not to email) this notice (0076). Only usage-limit notices are emailed.';

-- The sweep's read: recent usage notices not yet handled.
create index if not exists notifications_quota_unemailed_idx
  on public.notifications (created_at)
  where emailed_at is null and kind in ('quota_warning', 'quota_reached');

create or replace function public.migration_0076_applied()
returns boolean
language sql
immutable
set search_path = public, pg_catalog
as $$ select true $$;
