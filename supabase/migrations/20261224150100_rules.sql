-- PLAY2PLAY V0.1: rules that span rows, and the only way to write.

-- Entries balance ---------------------------------------------------------------------------

create function private.check_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  entry text := case tg_table_name when 'ledger_entries' then to_jsonb(new) ->> 'id' else to_jsonb(new) ->> 'entry_id' end;
  line_count integer;
  total bigint;
begin
  select count(*), coalesce(sum(amount_cents), 0) into line_count, total
    from public.ledger_lines where entry_id = entry;
  if line_count < 2 or total <> 0 then
    raise exception 'ledger entry % does not balance', entry using errcode = 'check_violation';
  end if;
  return null;
end $$;

create constraint trigger entry_balances after insert on public.ledger_entries
  deferrable initially deferred for each row execute function private.check_entry();
create constraint trigger lines_balance after insert on public.ledger_lines
  deferrable initially deferred for each row execute function private.check_entry();

-- History can't be rewritten ----------------------------------------------------------------

create function private.refuse_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% can only be added to', tg_table_name using errcode = 'restrict_violation';
end $$;

do $$
declare
  history text;
begin
  foreach history in array array['ledger_entries', 'ledger_lines', 'payouts', 'commitments', 'audit_log'] loop
    execute format(
      'create trigger keep_history before update or delete on public.%I
         for each row execute function private.refuse_change()', history);
    execute format(
      'create trigger keep_history_whole before truncate on public.%I
         for each statement execute function private.refuse_change()', history);
  end loop;
end $$;

-- Audit records form a chain ----------------------------------------------------------------

-- The same text as auditPayload() in src/domain/audit.ts: "<bytes>:<value>," for every field.
create function private.audit_payload(record public.audit_log) returns text
language sql stable set search_path = '' as $$
  select string_agg(octet_length(value) || ':' || value || ',', '' order by position)
  from unnest(array[
    record.prev_hash,
    record.seq::text,
    to_char(record.at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    record.actor_role,
    record.actor_name,
    record.action,
    record.subject,
    record.detail
  ]) with ordinality as field (value, position)
$$;

create function private.audit_hash(record public.audit_log) returns text
language sql stable set search_path = '' as $$
  select encode(sha256(convert_to(private.audit_payload(record), 'UTF8')), 'hex')
$$;

create function private.check_audit_record() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  last public.audit_log;
begin
  select * into last from public.audit_log order by seq desc limit 1;
  if new.seq <> coalesce(last.seq, 0) + 1 or new.prev_hash <> coalesce(last.hash, repeat('0', 64)) then
    raise exception 'audit record % does not follow the last one', new.seq using errcode = 'check_violation';
  end if;
  if new.hash <> private.audit_hash(new) then
    raise exception 'audit record % does not match its hash', new.seq using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger audit_chain before insert on public.audit_log
  for each row execute function private.check_audit_record();

-- Totals across the whole fund --------------------------------------------------------------

create function private.check_fund() returns void
language plpgsql security definer set search_path = '' as $$
declare
  culprit text;
begin
  select line.account into culprit
    from public.ledger_lines line
    join public.ledger_accounts account using (book, account)
    where not account.is_source
    group by line.book, line.account having sum(line.amount_cents) < 0 limit 1;
  if found then
    raise exception 'account % is overdrawn', culprit using errcode = 'check_violation';
  end if;

  select commitment.id into culprit
    from public.commitments commitment
    join public.allocations allocation on allocation.commitment_id = commitment.id
    group by commitment.id
    having sum(allocation.amount_cents - allocation.returned_cents) > commitment.amount_cents limit 1;
  if found then
    raise exception 'commitment % is overspent', culprit using errcode = 'check_violation';
  end if;

  select request.id into culprit
    from public.requests request
    join public.allocations allocation on allocation.request_id = request.id
    group by request.id having sum(allocation.spots) > request.spots limit 1;
  if found then
    raise exception 'request % has more spots than were approved', culprit using errcode = 'check_violation';
  end if;

  -- The rule clubs trust us with.
  select organization.id into culprit
    from public.allocations allocation
    join public.commitments commitment on commitment.id = allocation.commitment_id
    join public.sponsors sponsor on sponsor.id = commitment.sponsor_id
    join public.requests request on request.id = allocation.request_id
    join public.organizations organization on organization.id = request.organization_id
    where sponsor.category = 'gambling' and not organization.accepts_gambling_money limit 1;
  if found then
    raise exception 'club % does not accept gambling money', culprit using errcode = 'check_violation';
  end if;
end $$;

-- The only way to write ---------------------------------------------------------------------

-- Saves everything one command changed, or none of it. `expected_seq` is the last audit record
-- the caller had seen. If someone else got there first, this fails with 40001 and the caller
-- reloads and tries again, so two people can never spend the same dollar.
create function public.apply_changes(expected_seq bigint, changes jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  current_seq bigint;
begin
  lock table public.audit_log in share row exclusive mode;
  select coalesce(max(seq), 0) into current_seq from public.audit_log;
  if current_seq <> expected_seq then
    raise exception 'out of date: expected record %, but the log is at %', expected_seq, current_seq
      using errcode = 'serialization_failure';
  end if;
  if coalesce(jsonb_array_length(changes -> 'audit_log'), 0) = 0 then
    raise exception 'a change must say who made it' using errcode = 'check_violation';
  end if;

  insert into public.organizations
    select * from jsonb_populate_recordset(null::public.organizations, changes -> 'organizations')
    on conflict (id) do update set
      status = excluded.status, decline_reason = excluded.decline_reason,
      reviewed_at = excluded.reviewed_at, reviewed_by = excluded.reviewed_by;

  insert into public.sponsors
    select * from jsonb_populate_recordset(null::public.sponsors, changes -> 'sponsors');

  insert into public.requests
    select * from jsonb_populate_recordset(null::public.requests, changes -> 'requests')
    on conflict (id) do update set
      status = excluded.status, decline_reason = excluded.decline_reason,
      approved_at = excluded.approved_at, approved_by = excluded.approved_by;

  insert into public.commitments
    select * from jsonb_populate_recordset(null::public.commitments, changes -> 'commitments');

  insert into public.allocations
    select * from jsonb_populate_recordset(null::public.allocations, changes -> 'allocations')
    on conflict (id) do update set
      verified_spots = excluded.verified_spots, returned_cents = excluded.returned_cents;

  insert into public.payouts
    select * from jsonb_populate_recordset(null::public.payouts, changes -> 'payouts');

  insert into public.reports
    select * from jsonb_populate_recordset(null::public.reports, changes -> 'reports')
    on conflict (id) do update set
      status = excluded.status, return_reason = excluded.return_reason,
      reviewed_at = excluded.reviewed_at, reviewed_by = excluded.reviewed_by;

  insert into public.ledger_entries
    select * from jsonb_populate_recordset(null::public.ledger_entries, changes -> 'ledger_entries');
  insert into public.ledger_lines
    select * from jsonb_populate_recordset(null::public.ledger_lines, changes -> 'ledger_lines');

  insert into public.audit_log
    select * from jsonb_populate_recordset(null::public.audit_log, changes -> 'audit_log') order by seq;

  set constraints all immediate;
  perform private.check_fund();
  return (select max(seq) from public.audit_log);
end $$;
