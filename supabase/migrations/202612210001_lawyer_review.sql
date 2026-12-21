begin;

-- Lawyer review for AI reports.
-- Every report saved by the server joins the lawyer queue. Citizens see the AI
-- version straight away; once a lawyer approves, they see the reviewed version.
-- All state changes go through the functions below, which check the caller's
-- role, so API routes and browsers cannot skip a step.

-- Roles come from app_metadata in the caller's token, which users cannot set.
create function private.lease_has_role(wanted text) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt()->'app_metadata'->>'role' = wanted, false)
      or coalesce((auth.jwt()->'app_metadata'->'roles') ? wanted, false)
$$;
revoke all on function private.lease_has_role(text) from public, anon;
grant execute on function private.lease_has_role(text) to authenticated, service_role;

-- Lawyers ------------------------------------------------------------------

create table public.lease_lawyers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  license_number text not null unique check (length(trim(license_number)) between 1 and 40),
  verified boolean not null default false,
  suspended boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.lease_lawyers enable row level security;
revoke all on public.lease_lawyers from public, anon, authenticated;
grant select on public.lease_lawyers to authenticated;
grant all on public.lease_lawyers to service_role;
create policy lawyer_self_or_admin on public.lease_lawyers for select to authenticated
  using (user_id = (select auth.uid()) or (select private.lease_has_role('admin')));

-- True when the caller is a verified, active lawyer.
create function private.lease_is_active_lawyer() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.lease_has_role('lawyer') and exists (
    select 1 from public.lease_lawyers
     where user_id = auth.uid() and verified and not suspended)
$$;
revoke all on function private.lease_is_active_lawyer() from public, anon;
grant execute on function private.lease_is_active_lawyer() to authenticated;

-- Review state on reports and findings -------------------------------------

alter table public.lease_ai_reports
  add column question text not null default '' check (length(question) <= 500),
  -- The masked contract text the AI reviewed; reports saved before this
  -- migration have none and are not reviewable (review_status stays null).
  add column contract_text text check (contract_text is null or length(contract_text) between 30 and 80000),
  add column review_status text check (review_status in ('queued', 'in_review', 'approved')),
  add column sla_due_at timestamptz,
  add column lawyer_id uuid references public.lease_lawyers(user_id),
  add column claimed_at timestamptz,
  add column approved_at timestamptz,
  add column lawyer_note text not null default '' check (length(lawyer_note) <= 4000),
  add column reviewer_name text,
  add column reviewer_license text,
  add constraint review_needs_text check (review_status is null or contract_text is not null),
  add constraint in_review_has_lawyer check (review_status is distinct from 'in_review' or lawyer_id is not null),
  add constraint queued_has_no_lawyer check (review_status is distinct from 'queued' or lawyer_id is null),
  add constraint approved_is_signed check (review_status is distinct from 'approved'
    or (approved_at is not null and reviewer_name is not null and reviewer_license is not null));
create index lease_ai_reports_queue on public.lease_ai_reports(review_status, sla_due_at)
  where review_status in ('queued', 'in_review');
create index lease_ai_reports_lawyer on public.lease_ai_reports(lawyer_id) where lawyer_id is not null;

alter table public.lease_ai_findings
  add column source text not null default 'ai' check (source in ('ai', 'lawyer')),
  add column review_state text not null default 'pending'
    check (review_state in ('pending', 'approved', 'edited', 'rejected')),
  add column law_reference text not null default '' check (length(law_reference) <= 200),
  add column lawyer_note text not null default '' check (length(lawyer_note) <= 2000),
  -- The AI's own wording, kept when a lawyer edits a finding (for accuracy tracking).
  add column ai_original jsonb;

-- A lawyer leaving or being suspended must not strand reports they had claimed.
create function private.lease_requeue_lawyer_reports(lawyer uuid) returns void
language sql security definer set search_path = '' as $$
  update public.lease_ai_reports
     set review_status = 'queued', lawyer_id = null, claimed_at = null
   where lawyer_id = lawyer and review_status = 'in_review';
  -- Approved reports keep the reviewer's name and licence; only the link goes.
  update public.lease_ai_reports set lawyer_id = null
   where lawyer_id = lawyer and review_status = 'approved';
$$;
revoke all on function private.lease_requeue_lawyer_reports(uuid) from public, anon, authenticated;

create function private.lease_lawyer_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.lease_requeue_lawyer_reports(old.user_id);
  return old;
end;
$$;
create trigger lease_lawyer_removed before delete on public.lease_lawyers
  for each row execute function private.lease_lawyer_removed();

-- Who can read what ----------------------------------------------------------

drop policy own_reports on public.lease_ai_reports;
drop policy own_findings on public.lease_ai_findings;

create policy report_read on public.lease_ai_reports for select to authenticated using (
  owner_id = (select auth.uid())
  or (select private.lease_has_role('admin'))
  or ((select private.lease_is_active_lawyer())
      and (review_status = 'queued' or lawyer_id = (select auth.uid())))
);

-- Citizens see the AI findings until approval, then the reviewed set:
-- lawyer-added findings appear and rejected ones disappear.
create policy finding_read on public.lease_ai_findings for select to authenticated using (
  exists (
    select 1 from public.lease_ai_reports r
     where r.id = report_id
       and (
         (r.owner_id = (select auth.uid())
           and case when r.review_status = 'approved'
                    then review_state <> 'rejected'
                    else source = 'ai' end)
         or (select private.lease_has_role('admin'))
         or ((select private.lease_is_active_lawyer())
             and (r.review_status = 'queued' or r.lawyer_id = (select auth.uid())))
       )
  )
);

-- Audit trail ----------------------------------------------------------------

create table public.lease_review_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null,
  action text not null,
  report_id uuid,
  detail jsonb not null default '{}'::jsonb,
  at timestamptz not null default now()
);
create index lease_review_audit_report on public.lease_review_audit(report_id, at);
alter table public.lease_review_audit enable row level security;
revoke all on public.lease_review_audit from public, anon, authenticated;
grant select on public.lease_review_audit to authenticated;
grant all on public.lease_review_audit to service_role;
create policy audit_admin_read on public.lease_review_audit for select to authenticated
  using ((select private.lease_has_role('admin')));

create function private.lease_audit(actor uuid, act text, report uuid, info jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.lease_review_audit(actor_id, action, report_id, detail) values (actor, act, report, info);
$$;
revoke all on function private.lease_audit(uuid, text, uuid, jsonb) from public, anon, authenticated;

-- Saving an AI review (server only) ------------------------------------------

-- Called by /api/contract-review with the server's secret key, right after the
-- AI output passed its checks, so citizens cannot put invented reports in the queue.
create function private.record_ai_review(
  owner uuid, review_id uuid, kind text, lang text, asked text, contract text, report jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare
  entry jsonb;
begin
  if owner is null or review_id is null then raise exception 'Missing owner or report id'; end if;
  if jsonb_typeof(report->'findings') is distinct from 'array' or octet_length(report::text) > 1000000 then
    raise exception 'Invalid report';
  end if;
  for entry in select value from jsonb_array_elements(report->'findings') loop
    if strpos(contract, entry->>'quote') = 0 or length(trim(coalesce(entry->>'quote', ''))) = 0 then
      raise exception 'A finding does not quote the contract';
    end if;
  end loop;
  insert into public.lease_ai_reports
    (id, owner_id, contract_type, language, summary, question, contract_text, review_status, sla_due_at)
  values (review_id, owner, kind, lang, report->>'summary', coalesce(asked, ''), contract, 'queued',
          now() + interval '24 hours')
  on conflict (id) do nothing;
  if not found then
    -- A retry of the same save is fine; anything else is a clash.
    if exists (select 1 from public.lease_ai_reports where id = review_id and owner_id = owner) then return; end if;
    raise exception 'Invalid report identifier';
  end if;
  insert into public.lease_ai_findings (report_id, position, topic, risk, quote, explanation, suggestion)
  select review_id, ordinality, (f.entry->>'topic')::public.lease_finding_topic, f.entry->>'risk',
         f.entry->>'quote', f.entry->>'explanation', f.entry->>'suggestion'
    from jsonb_array_elements(report->'findings') with ordinality as f(entry, ordinality);
  perform private.lease_audit(owner, 'review_queued', review_id);
end;
$$;
revoke all on function private.record_ai_review(uuid, uuid, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function private.record_ai_review(uuid, uuid, text, text, text, text, jsonb) to service_role;

-- Lawyer actions ---------------------------------------------------------------

-- Locks and returns the report the calling lawyer is reviewing, or raises.
create function private.lease_my_review(report uuid) returns public.lease_ai_reports
language plpgsql security definer set search_path = '' as $$
declare
  row public.lease_ai_reports;
begin
  if not private.lease_is_active_lawyer() then raise insufficient_privilege using message = 'Not an active lawyer'; end if;
  select * into row from public.lease_ai_reports where id = report for update;
  if not found then raise no_data_found using message = 'Report not found'; end if;
  if row.review_status <> 'in_review' or row.lawyer_id <> auth.uid() then
    raise exception 'This report is not in your review' using errcode = 'P0409';
  end if;
  return row;
end;
$$;
revoke all on function private.lease_my_review(uuid) from public, anon, authenticated;

create function private.claim_review(report uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.lease_is_active_lawyer() then raise insufficient_privilege using message = 'Not an active lawyer'; end if;
  update public.lease_ai_reports
     set review_status = 'in_review', lawyer_id = auth.uid(), claimed_at = now()
   where id = report and review_status = 'queued';
  if found then
    perform private.lease_audit(auth.uid(), 'review_claimed', report);
    return;
  end if;
  if exists (select 1 from public.lease_ai_reports
              where id = report and review_status = 'in_review' and lawyer_id = auth.uid()) then
    return; -- already yours
  end if;
  if not exists (select 1 from public.lease_ai_reports where id = report and review_status is not null) then
    raise no_data_found using message = 'Report not found';
  end if;
  raise exception 'Another lawyer has this report' using errcode = 'P0409';
end;
$$;

create function private.review_finding(
  report uuid, pos integer, decision text, new_risk text default null,
  new_explanation text default null, new_suggestion text default null, note text default ''
) returns void language plpgsql security definer set search_path = '' as $$
declare
  f public.lease_ai_findings;
begin
  perform private.lease_my_review(report);
  if decision not in ('approve', 'edit', 'reject') then raise exception 'Unknown decision' using errcode = '22023'; end if;
  select * into f from public.lease_ai_findings where report_id = report and position = pos for update;
  if not found then raise no_data_found using message = 'Finding not found'; end if;
  if decision = 'edit' then
    if new_risk is not null and new_risk not in ('high', 'mid', 'low') then
      raise exception 'Unknown risk level' using errcode = '22023';
    end if;
    update public.lease_ai_findings
       set ai_original = case when source = 'ai' then coalesce(ai_original,
             jsonb_build_object('risk', risk, 'explanation', explanation, 'suggestion', suggestion)) end,
           risk = coalesce(new_risk, risk),
           explanation = coalesce(nullif(trim(new_explanation), ''), explanation),
           suggestion = coalesce(nullif(trim(new_suggestion), ''), suggestion),
           lawyer_note = coalesce(note, ''),
           review_state = 'edited'
     where report_id = report and position = pos;
  else
    update public.lease_ai_findings
       set review_state = case decision when 'approve' then 'approved' else 'rejected' end,
           lawyer_note = coalesce(note, '')
     where report_id = report and position = pos;
  end if;
  perform private.lease_audit(auth.uid(), 'finding_' || decision, report, jsonb_build_object('position', pos));
end;
$$;

create function private.add_lawyer_finding(
  report uuid, quote text, new_risk text, new_explanation text, new_suggestion text, law text default ''
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  r public.lease_ai_reports;
  next_pos integer;
begin
  r := private.lease_my_review(report);
  if length(trim(coalesce(quote, ''))) = 0 or length(trim(coalesce(new_explanation, ''))) = 0 then
    raise exception 'Quote and explanation are required' using errcode = '22023';
  end if;
  if new_risk not in ('high', 'mid', 'low') then raise exception 'Unknown risk level' using errcode = '22023'; end if;
  if strpos(r.contract_text, quote) = 0 then
    raise exception 'The quote must be copied exactly from the contract' using errcode = '22023';
  end if;
  select coalesce(max(position), 0) + 1 into next_pos from public.lease_ai_findings where report_id = report;
  insert into public.lease_ai_findings
    (report_id, position, topic, risk, quote, explanation, suggestion, source, review_state, law_reference)
  values (report, next_pos, 'other', new_risk, quote, trim(new_explanation), coalesce(trim(new_suggestion), ''),
          'lawyer', 'approved', coalesce(trim(law), ''));
  perform private.lease_audit(auth.uid(), 'finding_added', report, jsonb_build_object('position', next_pos));
  return next_pos;
end;
$$;

create function private.approve_review(report uuid, note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare
  me public.lease_lawyers;
begin
  perform private.lease_my_review(report);
  if exists (select 1 from public.lease_ai_findings where report_id = report and review_state = 'pending') then
    raise exception 'Every finding needs a decision first' using errcode = 'P0409';
  end if;
  select * into me from public.lease_lawyers where user_id = auth.uid();
  update public.lease_ai_reports
     set review_status = 'approved', approved_at = now(), lawyer_note = coalesce(trim(note), ''),
         reviewer_name = me.full_name, reviewer_license = me.license_number
   where id = report;
  perform private.lease_audit(auth.uid(), 'review_approved', report);
end;
$$;

-- Admin actions ---------------------------------------------------------------

create function private.release_review(report uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.lease_has_role('admin') then raise insufficient_privilege using message = 'Admins only'; end if;
  update public.lease_ai_reports set review_status = 'queued', lawyer_id = null, claimed_at = null
   where id = report and review_status = 'in_review';
  if not found then raise exception 'Only a report in review can be returned to the queue' using errcode = 'P0409'; end if;
  perform private.lease_audit(auth.uid(), 'review_released', report);
end;
$$;

-- Registers an existing account as a lawyer (unverified) and gives it the role.
create function private.admin_add_lawyer(account_email text, name text, license text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
begin
  if not private.lease_has_role('admin') then raise insufficient_privilege using message = 'Admins only'; end if;
  select id into target from auth.users
   where lower(email) = lower(trim(account_email)) and deleted_at is null;
  if target is null then
    raise no_data_found using message = 'No account with that email. Ask the lawyer to sign in once first.';
  end if;
  insert into public.lease_lawyers(user_id, full_name, license_number) values (target, trim(name), trim(license));
  update auth.users
     set raw_app_meta_data = jsonb_set(coalesce(raw_app_meta_data, '{}'::jsonb), '{roles}',
           (select coalesce(jsonb_agg(distinct v), '[]'::jsonb) from jsonb_array_elements_text(
              coalesce(case when jsonb_typeof(raw_app_meta_data->'roles') = 'array' then raw_app_meta_data->'roles' end, '[]'::jsonb)
              || '["lawyer"]'::jsonb) as t(v)))
   where id = target;
  perform private.lease_audit(auth.uid(), 'lawyer_added', null, jsonb_build_object('lawyer', target));
  return target;
end;
$$;

create function private.admin_set_lawyer(lawyer uuid, action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.lease_has_role('admin') then raise insufficient_privilege using message = 'Admins only'; end if;
  if action = 'verify' then
    update public.lease_lawyers set verified = true, suspended = false where user_id = lawyer;
  elsif action in ('reject', 'suspend') then
    update public.lease_lawyers set suspended = true where user_id = lawyer;
    perform private.lease_requeue_lawyer_reports(lawyer);
  else
    raise exception 'Unknown action' using errcode = '22023';
  end if;
  if not found then raise no_data_found using message = 'Lawyer not found'; end if;
  perform private.lease_audit(auth.uid(), 'lawyer_' || action, null, jsonb_build_object('lawyer', lawyer));
end;
$$;

create function private.admin_list_lawyers()
returns table (user_id uuid, email text, full_name text, license_number text, verified boolean,
               suspended boolean, active_reviews bigint, approved_reviews bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.lease_has_role('admin') then raise insufficient_privilege using message = 'Admins only'; end if;
  return query
    select l.user_id, u.email, l.full_name, l.license_number, l.verified, l.suspended,
           (select count(*) from public.lease_ai_reports r where r.lawyer_id = l.user_id and r.review_status = 'in_review'),
           (select count(*) from public.lease_ai_reports r where r.lawyer_id = l.user_id and r.review_status = 'approved'),
           l.created_at
      from public.lease_lawyers l join auth.users u on u.id = l.user_id
     order by l.created_at;
end;
$$;

revoke all on function private.lease_lawyer_removed() from public, anon, authenticated;

-- The private functions above are not reachable through the Data API. These
-- public wrappers run as the caller (security invoker), so each private
-- function still sees who is calling and checks their role.
create function public.record_ai_review(
  owner uuid, review_id uuid, kind text, lang text, asked text, contract text, report jsonb
) returns void language sql security invoker set search_path = ''
  as $$ select private.record_ai_review(owner, review_id, kind, lang, asked, contract, report); $$;
create function public.claim_review(report uuid) returns void
  language sql security invoker set search_path = ''
  as $$ select private.claim_review(report); $$;
create function public.review_finding(
  report uuid, pos integer, decision text, new_risk text default null,
  new_explanation text default null, new_suggestion text default null, note text default ''
) returns void language sql security invoker set search_path = ''
  as $$ select private.review_finding(report, pos, decision, new_risk, new_explanation, new_suggestion, note); $$;
create function public.add_lawyer_finding(
  report uuid, quote text, new_risk text, new_explanation text, new_suggestion text, law text default ''
) returns integer language sql security invoker set search_path = ''
  as $$ select private.add_lawyer_finding(report, quote, new_risk, new_explanation, new_suggestion, law); $$;
create function public.approve_review(report uuid, note text default '') returns void
  language sql security invoker set search_path = ''
  as $$ select private.approve_review(report, note); $$;
create function public.release_review(report uuid) returns void
  language sql security invoker set search_path = ''
  as $$ select private.release_review(report); $$;
create function public.admin_add_lawyer(account_email text, name text, license text) returns uuid
  language sql security invoker set search_path = ''
  as $$ select private.admin_add_lawyer(account_email, name, license); $$;
create function public.admin_set_lawyer(lawyer uuid, action text) returns void
  language sql security invoker set search_path = ''
  as $$ select private.admin_set_lawyer(lawyer, action); $$;
create function public.admin_list_lawyers()
returns table (user_id uuid, email text, full_name text, license_number text, verified boolean,
               suspended boolean, active_reviews bigint, approved_reviews bigint, created_at timestamptz)
  language sql stable security invoker set search_path = ''
  as $$ select * from private.admin_list_lawyers(); $$;

do $$
declare fn text;
begin
  -- Signed-in users may call these (each checks the role itself).
  foreach fn in array array[
    'claim_review(uuid)',
    'review_finding(uuid, integer, text, text, text, text, text)',
    'add_lawyer_finding(uuid, text, text, text, text, text)',
    'approve_review(uuid, text)',
    'release_review(uuid)',
    'admin_add_lawyer(text, text, text)',
    'admin_set_lawyer(uuid, text)',
    'admin_list_lawyers()'
  ] loop
    execute format('revoke all on function private.%s from public, anon', fn);
    execute format('grant execute on function private.%s to authenticated', fn);
    execute format('revoke all on function public.%s from public, anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end $$;
-- Only the server's secret key may save AI reviews.
revoke all on function public.record_ai_review(uuid, uuid, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.record_ai_review(uuid, uuid, text, text, text, text, jsonb) to service_role;

notify pgrst, 'reload schema';

commit;
