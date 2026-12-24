-- PLAY2PLAY V0.1: tables and the rules they enforce on their own.
--
-- The app checks every rule first and explains it kindly. These constraints are the second lock:
-- they hold even if the app has a bug. There is no table or column for anything about a child.

create schema if not exists private;

create table public.organizations (
  id text primary key,
  name text not null check (char_length(name) between 2 and 60),
  kind text not null check (kind in ('nonprofit', 'school', 'public')),
  city text not null check (char_length(city) between 2 and 60),
  state text not null check (state ~ '^[A-Z]{2}$'),
  sports text[] not null check (cardinality(sports) > 0),
  coaches_checked boolean not null check (coaches_checked),
  accepts_gambling_money boolean not null,
  status text not null check (status in ('pending', 'verified', 'declined')),
  decline_reason text,
  created_at timestamptz not null,
  reviewed_at timestamptz,
  reviewed_by text,
  check ((status = 'pending') = (reviewed_by is null)),
  check ((status = 'declined') = (decline_reason is not null))
);

create table public.sponsors (
  id text primary key,
  key text not null unique check (key ~ '^[a-z][a-z0-9-]{2,30}$'),
  name text not null,
  category text not null check (category in ('gambling', 'games', 'entertainment')),
  created_at timestamptz not null
);

create table public.requests (
  id text primary key,
  organization_id text not null references public.organizations (id),
  sport text not null,
  season text not null check (season ~ '^(spring|summer|fall|winter)-\d{4}$'),
  spots integer not null check (spots between 5 and 500),
  cost_per_spot_cents bigint not null check (
    cost_per_spot_cents between 1000 and 150000 and cost_per_spot_cents % 100 = 0
  ),
  covers text[] not null check (cardinality(covers) > 0),
  status text not null check (
    status in ('submitted', 'approved', 'declined', 'funded', 'paid', 'reported', 'verified')
  ),
  decline_reason text,
  submitted_at timestamptz not null,
  approved_at timestamptz,
  approved_by text,
  unique (id, approved_by),
  check ((status in ('submitted', 'declined')) = (approved_by is null)),
  check ((status = 'declined') = (decline_reason is not null))
);

-- One live request per club, sport and season.
create unique index requests_one_per_season on public.requests (organization_id, sport, season)
  where status <> 'declined';

-- A commitment is a fixed amount. There is no column for bets, spend, losses or a percentage.
create table public.commitments (
  id text primary key,
  sponsor_id text not null references public.sponsors (id),
  sport text not null,
  state text not null check (state = 'any' or state ~ '^[A-Z]{2}$'),
  amount_cents bigint not null check (
    amount_cents between 50000 and 100000000 and amount_cents % 100 = 0
  ),
  created_at timestamptz not null
);
create index commitments_by_sponsor on public.commitments (sponsor_id);

create table public.allocations (
  id text primary key,
  commitment_id text not null references public.commitments (id),
  request_id text not null references public.requests (id),
  spots integer not null check (spots > 0),
  amount_cents bigint not null check (amount_cents > 0),
  verified_spots integer check (verified_spots between 0 and spots),
  returned_cents bigint not null default 0 check (returned_cents between 0 and amount_cents),
  created_at timestamptz not null
);
create index allocations_by_commitment on public.allocations (commitment_id);
create index allocations_by_request on public.allocations (request_id);

-- Two people for every payment: the approver on record can't be the one who pays.
create table public.payouts (
  id text primary key,
  request_id text not null unique,
  amount_cents bigint not null check (amount_cents > 0),
  approved_by text not null,
  paid_by text not null,
  paid_at timestamptz not null,
  simulated boolean not null check (simulated),
  foreign key (request_id, approved_by) references public.requests (id, approved_by),
  check (paid_by <> approved_by)
);

create table public.reports (
  id text primary key,
  request_id text not null references public.requests (id),
  spots_filled integer not null check (spots_filled >= 0),
  status text not null check (status in ('submitted', 'returned', 'verified')),
  return_reason text,
  submitted_at timestamptz not null,
  reviewed_at timestamptz,
  reviewed_by text,
  check ((status = 'returned') = (return_reason is not null))
);
create unique index reports_one_open on public.reports (request_id) where status <> 'returned';

-- Two books. A line must name an account that exists in its entry's own book, so an entry that
-- moves scholarship money into the business can't be written at all.
create table public.ledger_accounts (
  book text not null check (book in ('scholarship', 'operating')),
  account text not null,
  is_source boolean not null default false,
  primary key (book, account)
);

insert into public.ledger_accounts (book, account, is_source) values
  ('scholarship', 'sponsor_deposits', true),
  ('scholarship', 'unmatched', false),
  ('scholarship', 'reserved', false),
  ('scholarship', 'paid_to_clubs', false),
  ('operating', 'fees_invoiced', true),
  ('operating', 'operating_cash', false);

create table public.ledger_entries (
  id text primary key,
  at timestamptz not null,
  book text not null check (book in ('scholarship', 'operating')),
  kind text not null check (kind in ('deposit', 'reserve', 'payout', 'return', 'fee')),
  memo text not null,
  commitment_id text references public.commitments (id),
  request_id text references public.requests (id),
  unique (id, book),
  check ((book = 'operating') = (kind = 'fee')),
  check ((book = 'operating') = (commitment_id is null))
);

create table public.ledger_lines (
  entry_id text not null,
  book text not null,
  account text not null,
  amount_cents bigint not null check (amount_cents <> 0),
  primary key (entry_id, account),
  foreign key (entry_id, book) references public.ledger_entries (id, book),
  foreign key (book, account) references public.ledger_accounts (book, account)
);

create table public.audit_log (
  seq bigint primary key check (seq > 0),
  at timestamptz not null,
  actor_role text not null check (actor_role in ('organization', 'sponsor', 'admin', 'system')),
  actor_name text not null,
  action text not null,
  subject text not null,
  detail text not null,
  prev_hash text not null,
  hash text not null unique
);

-- Which signed-in person acts for which club or sponsor.
create table public.memberships (
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('organization', 'sponsor', 'admin')),
  organization_id text references public.organizations (id),
  sponsor_id text references public.sponsors (id),
  unique nulls not distinct (user_id, role, organization_id, sponsor_id),
  check ((role = 'organization') = (organization_id is not null)),
  check ((role = 'sponsor') = (sponsor_id is not null))
);
