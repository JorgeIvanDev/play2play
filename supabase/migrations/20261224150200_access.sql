-- PLAY2PLAY V0.1: who can see what.
--
-- Reading: signed-in people see their own club or sponsor, admins see everything, and the public
-- sees only widget_summary(). Writing: nobody writes to a table. Changes go
-- through apply_changes(), which only the server can call.

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships where user_id = (select auth.uid()) and role = 'admin'
  )
$$;

create function private.my_organizations() returns setof text
language sql stable security definer set search_path = '' as $$
  select organization_id from public.memberships
  where user_id = (select auth.uid()) and role = 'organization'
$$;

create function private.my_sponsors() returns setof text
language sql stable security definer set search_path = '' as $$
  select sponsor_id from public.memberships
  where user_id = (select auth.uid()) and role = 'sponsor'
$$;

create function private.my_requests() returns setof text
language sql stable security definer set search_path = '' as $$
  select id from public.requests where organization_id in (select private.my_organizations())
$$;

create function private.requests_i_fund() returns setof text
language sql stable security definer set search_path = '' as $$
  select allocation.request_id
  from public.allocations allocation
  join public.commitments commitment on commitment.id = allocation.commitment_id
  where commitment.sponsor_id in (select private.my_sponsors())
$$;

create function private.organizations_i_fund() returns setof text
language sql stable security definer set search_path = '' as $$
  select organization_id from public.requests where id in (select private.requests_i_fund())
$$;

-- Public numbers ----------------------------------------------------------------------------

-- Small counts could point to one child, so they are withheld. Same as publicCount() in the app.
create function private.public_count(count bigint) returns bigint
language sql immutable set search_path = '' as $$
  select case when count between 1 and 4 then null else count end
$$;
create function private.public_count_label(count bigint) returns text
language sql immutable set search_path = '' as $$
  select case when count between 1 and 4 then 'Fewer than 5' else to_char(count, 'FM999,999,999,990') end
$$;

-- Adds up counts without giving away the withheld ones. An exact total next to a list with one
-- hidden number would let anyone find it by subtracting. Same as publicTotal() in the app.
create function private.public_total(counts bigint[]) returns jsonb
language sql immutable set search_path = '' as $$
  with parts as (
    select
      coalesce(sum(private.public_count(count)), 0) as at_least,
      count(*) filter (where private.public_count(count) is null) as withheld
    from unnest(counts) as part (count)
  )
  select jsonb_build_object(
    'verifiedSpots', at_least,
    'verifiedSpotsExact', withheld = 0,
    'verifiedSpotsLabel', case
      when withheld = 0 then to_char(at_least, 'FM999,999,999,990')
      when at_least > 0 then 'At least ' || to_char(at_least, 'FM999,999,999,990')
      else 'Fewer than ' || withheld * 5
    end
  )
  from parts
$$;

-- Everything a widget shows, and nothing else. No club names, towns or people.
-- Same result as widgetSummary() in src/domain/impact.ts. The tests compare them.
create function public.widget_summary(widget_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with sponsor as (
    select * from public.sponsors where key = widget_key
  ),
  funded as (
    select
      request.id, request.sport, organization.state, request.season, request.approved_at,
      case
        when request.status = 'verified' then 'verified'
        when request.status in ('paid', 'reported') then 'paid'
        else 'reserved'
      end as stage,
      sum(allocation.spots) as spots,
      sum(coalesce(allocation.verified_spots, 0)) as verified_spots,
      sum(allocation.amount_cents - allocation.returned_cents) as amount_cents
    from sponsor
    join public.commitments commitment on commitment.sponsor_id = sponsor.id
    join public.allocations allocation on allocation.commitment_id = commitment.id
    join public.requests request on request.id = allocation.request_id
    join public.organizations organization on organization.id = request.organization_id
    group by request.id, organization.state
  ),
  totals as (
    select
      coalesce(sum(amount_cents) filter (where stage in ('paid', 'verified')), 0) as paid_cents,
      private.public_total(coalesce(array_agg(verified_spots::bigint), '{}')) as verified,
      coalesce(sum(spots) filter (where stage = 'paid'), 0) as awaiting_spots
    from funded
  )
  select jsonb_build_object(
    'version', 1,
    'key', sponsor.key,
    'sponsor', sponsor.name,
    'simulated', true,
    'committedCents', coalesce(
      (select sum(amount_cents) from public.commitments where sponsor_id = sponsor.id), 0),
    'paidCents', totals.paid_cents,
    'awaitingSpots', totals.awaiting_spots,
    'programs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'sport', sport, 'state', state, 'season', season, 'stage', stage, 'spots', spots,
        'verifiedSpots', private.public_count(verified_spots),
        'verifiedSpotsLabel', private.public_count_label(verified_spots)
      ) order by approved_at desc, id collate "C")
      from funded), '[]'::jsonb),
    'updatedAt', (
      select to_char(at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
      from public.audit_log order by seq desc limit 1)
  ) || totals.verified
  from sponsor, totals
$$;

-- What sponsors can choose from: the need, not the club. Same as openNeeds() in the app.
create function public.open_needs() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'requestId', request.id, 'sport', request.sport, 'state', organization.state,
    'season', request.season, 'spots', request.spots - funded.spots,
    'amountCents', (request.spots - funded.spots) * request.cost_per_spot_cents,
    'acceptsGamblingMoney', organization.accepts_gambling_money
  ) order by request.approved_at, request.id collate "C"), '[]'::jsonb)
  from public.requests request
  join public.organizations organization on organization.id = request.organization_id
  cross join lateral (
    select coalesce(sum(spots), 0) as spots from public.allocations where request_id = request.id
  ) funded
  where request.status = 'approved'
$$;

-- Permissions ------------------------------------------------------------------------------

-- Supabase opens new tables and functions to everyone by default. Start from nothing instead.
revoke all on all tables in schema public from anon, authenticated, service_role;
revoke all on all functions in schema public from public, anon, authenticated, service_role;
revoke all on all functions in schema private from public;
grant usage on schema public to anon, authenticated, service_role;
grant usage on schema private to authenticated;
grant execute on function
  private.is_admin(), private.my_organizations(), private.my_sponsors(), private.my_requests(),
  private.requests_i_fund(), private.organizations_i_fund() to authenticated;
grant select on all tables in schema public to authenticated, service_role;
grant insert, delete on public.memberships to service_role;
grant execute on function public.apply_changes(bigint, jsonb) to service_role;
grant execute on function public.widget_summary(text) to anon, authenticated, service_role;
grant execute on function public.open_needs() to authenticated, service_role;

alter table public.organizations enable row level security;
alter table public.sponsors enable row level security;
alter table public.requests enable row level security;
alter table public.commitments enable row level security;
alter table public.allocations enable row level security;
alter table public.payouts enable row level security;
alter table public.reports enable row level security;
alter table public.ledger_accounts enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.ledger_lines enable row level security;
alter table public.audit_log enable row level security;
alter table public.memberships enable row level security;

create policy "own club, clubs you fund, or admin" on public.organizations for select to authenticated
  using (
    id in (select private.my_organizations())
    or id in (select private.organizations_i_fund())
    or (select private.is_admin())
  );
create policy "own sponsor or admin" on public.sponsors for select to authenticated
  using (id in (select private.my_sponsors()) or (select private.is_admin()));
create policy "own requests, requests you fund, or admin" on public.requests for select to authenticated
  using (
    organization_id in (select private.my_organizations())
    or id in (select private.requests_i_fund())
    or (select private.is_admin())
  );
create policy "own commitments or admin" on public.commitments for select to authenticated
  using (sponsor_id in (select private.my_sponsors()) or (select private.is_admin()));
create policy "own side of the grant, or admin" on public.allocations for select to authenticated
  using (
    request_id in (select private.my_requests())
    or commitment_id in (
      select id from public.commitments where sponsor_id in (select private.my_sponsors())
    )
    or (select private.is_admin())
  );
create policy "own payouts or admin" on public.payouts for select to authenticated
  using (request_id in (select private.my_requests()) or (select private.is_admin()));
create policy "own counts, counts you fund, or admin" on public.reports for select to authenticated
  using (
    request_id in (select private.my_requests())
    or request_id in (select private.requests_i_fund())
    or (select private.is_admin())
  );
create policy "admin only" on public.ledger_accounts for select to authenticated
  using ((select private.is_admin()));
create policy "admin only" on public.ledger_entries for select to authenticated
  using ((select private.is_admin()));
create policy "admin only" on public.ledger_lines for select to authenticated
  using ((select private.is_admin()));
create policy "admin only" on public.audit_log for select to authenticated
  using ((select private.is_admin()));
create policy "own membership or admin" on public.memberships for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
