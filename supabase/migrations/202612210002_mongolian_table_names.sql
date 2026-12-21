-- Table names in Mongolian (Latin letters). Columns keep their names.
-- Policies, foreign keys, indexes and grants follow a renamed table by
-- themselves; function bodies do not, so every function that names a
-- table is rewritten below with the new names.

alter table public.lease_ai_reports rename to geree_tailan;
alter table public.lease_ai_findings rename to tailan_dugnelt;
alter table public.lease_lawyers rename to huulchid;
alter table public.lease_review_audit rename to hyanaltyn_tuuh;
alter table public.contract_submissions rename to geree_oruulga;
alter table public.lease_comparisons rename to geree_haritsuulalt;
alter table public.lease_purchases rename to hudaldan_avalt;

-- Older function from the 2026-11-30 migration (moved to private on 2026-12-12).
create or replace function private.save_lease_ai_report(review_id uuid, kind text, lang text, report jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare owner uuid := auth.uid();
begin
  if owner is null then raise insufficient_privilege; end if;
  if jsonb_typeof(report->'findings') is distinct from 'array' or octet_length(report::text)>1000000 then
    raise exception 'Invalid report';
  end if;
  insert into public.geree_tailan(id,owner_id,contract_type,language,summary)
    values(review_id,owner,kind,lang,report->>'summary') on conflict(id) do nothing;
  if not found then
    if exists(select 1 from public.geree_tailan where id=review_id and owner_id=owner) then return; end if;
    raise exception 'Invalid report identifier';
  end if;
  insert into public.tailan_dugnelt(report_id,position,topic,risk,quote,explanation,suggestion)
    select review_id,ordinality,(entry->>'topic')::public.lease_finding_topic,entry->>'risk',
      entry->>'quote',entry->>'explanation',entry->>'suggestion'
    from jsonb_array_elements(report->'findings') with ordinality as f(entry,ordinality);
end;
$$;

-- Lawyer review functions from 2026-12-21, unchanged apart from table names.
create or replace function private.lease_is_active_lawyer() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.lease_has_role('lawyer') and exists (
    select 1 from public.huulchid
     where user_id = auth.uid() and verified and not suspended)
$$;

create or replace function private.lease_requeue_lawyer_reports(lawyer uuid) returns void
language sql security definer set search_path = '' as $$
  update public.geree_tailan
     set review_status = 'queued', lawyer_id = null, claimed_at = null
   where lawyer_id = lawyer and review_status = 'in_review';
  -- Approved reports keep the reviewer's name and licence; only the link goes.
  update public.geree_tailan set lawyer_id = null
   where lawyer_id = lawyer and review_status = 'approved';
$$;

create or replace function private.lease_audit(actor uuid, act text, report uuid, info jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.hyanaltyn_tuuh(actor_id, action, report_id, detail) values (actor, act, report, info);
$$;

create or replace function private.record_ai_review(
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
  insert into public.geree_tailan
    (id, owner_id, contract_type, language, summary, question, contract_text, review_status, sla_due_at)
  values (review_id, owner, kind, lang, report->>'summary', coalesce(asked, ''), contract, 'queued',
          now() + interval '24 hours')
  on conflict (id) do nothing;
  if not found then
    -- A retry of the same save is fine; anything else is a clash.
    if exists (select 1 from public.geree_tailan where id = review_id and owner_id = owner) then return; end if;
    raise exception 'Invalid report identifier';
  end if;
  insert into public.tailan_dugnelt (report_id, position, topic, risk, quote, explanation, suggestion)
  select review_id, ordinality, (f.entry->>'topic')::public.lease_finding_topic, f.entry->>'risk',
         f.entry->>'quote', f.entry->>'explanation', f.entry->>'suggestion'
    from jsonb_array_elements(report->'findings') with ordinality as f(entry, ordinality);
  perform private.lease_audit(owner, 'review_queued', review_id);
end;
$$;

create or replace function private.lease_my_review(report uuid) returns public.geree_tailan
language plpgsql security definer set search_path = '' as $$
declare
  row public.geree_tailan;
begin
  if not private.lease_is_active_lawyer() then raise insufficient_privilege using message = 'Not an active lawyer'; end if;
  select * into row from public.geree_tailan where id = report for update;
  if not found then raise no_data_found using message = 'Report not found'; end if;
  if row.review_status <> 'in_review' or row.lawyer_id <> auth.uid() then
    raise exception 'This report is not in your review' using errcode = 'P0409';
  end if;
  return row;
end;
$$;

create or replace function private.claim_review(report uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.lease_is_active_lawyer() then raise insufficient_privilege using message = 'Not an active lawyer'; end if;
  update public.geree_tailan
     set review_status = 'in_review', lawyer_id = auth.uid(), claimed_at = now()
   where id = report and review_status = 'queued';
  if found then
    perform private.lease_audit(auth.uid(), 'review_claimed', report);
    return;
  end if;
  if exists (select 1 from public.geree_tailan
              where id = report and review_status = 'in_review' and lawyer_id = auth.uid()) then
    return; -- already yours
  end if;
  if not exists (select 1 from public.geree_tailan where id = report and review_status is not null) then
    raise no_data_found using message = 'Report not found';
  end if;
  raise exception 'Another lawyer has this report' using errcode = 'P0409';
end;
$$;

create or replace function private.review_finding(
  report uuid, pos integer, decision text, new_risk text default null,
  new_explanation text default null, new_suggestion text default null, note text default ''
) returns void language plpgsql security definer set search_path = '' as $$
declare
  f public.tailan_dugnelt;
begin
  perform private.lease_my_review(report);
  if decision not in ('approve', 'edit', 'reject') then raise exception 'Unknown decision' using errcode = '22023'; end if;
  select * into f from public.tailan_dugnelt where report_id = report and position = pos for update;
  if not found then raise no_data_found using message = 'Finding not found'; end if;
  if decision = 'edit' then
    if new_risk is not null and new_risk not in ('high', 'mid', 'low') then
      raise exception 'Unknown risk level' using errcode = '22023';
    end if;
    update public.tailan_dugnelt
       set ai_original = case when source = 'ai' then coalesce(ai_original,
             jsonb_build_object('risk', risk, 'explanation', explanation, 'suggestion', suggestion)) end,
           risk = coalesce(new_risk, risk),
           explanation = coalesce(nullif(trim(new_explanation), ''), explanation),
           suggestion = coalesce(nullif(trim(new_suggestion), ''), suggestion),
           lawyer_note = coalesce(note, ''),
           review_state = 'edited'
     where report_id = report and position = pos;
  else
    update public.tailan_dugnelt
       set review_state = case decision when 'approve' then 'approved' else 'rejected' end,
           lawyer_note = coalesce(note, '')
     where report_id = report and position = pos;
  end if;
  perform private.lease_audit(auth.uid(), 'finding_' || decision, report, jsonb_build_object('position', pos));
end;
$$;

create or replace function private.add_lawyer_finding(
  report uuid, quote text, new_risk text, new_explanation text, new_suggestion text, law text default ''
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  r public.geree_tailan;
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
  select coalesce(max(position), 0) + 1 into next_pos from public.tailan_dugnelt where report_id = report;
  insert into public.tailan_dugnelt
    (report_id, position, topic, risk, quote, explanation, suggestion, source, review_state, law_reference)
  values (report, next_pos, 'other', new_risk, quote, trim(new_explanation), coalesce(trim(new_suggestion), ''),
          'lawyer', 'approved', coalesce(trim(law), ''));
  perform private.lease_audit(auth.uid(), 'finding_added', report, jsonb_build_object('position', next_pos));
  return next_pos;
end;
$$;

create or replace function private.approve_review(report uuid, note text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare
  me public.huulchid;
begin
  perform private.lease_my_review(report);
  if exists (select 1 from public.tailan_dugnelt where report_id = report and review_state = 'pending') then
    raise exception 'Every finding needs a decision first' using errcode = 'P0409';
  end if;
  select * into me from public.huulchid where user_id = auth.uid();
  update public.geree_tailan
     set review_status = 'approved', approved_at = now(), lawyer_note = coalesce(trim(note), ''),
         reviewer_name = me.full_name, reviewer_license = me.license_number
   where id = report;
  perform private.lease_audit(auth.uid(), 'review_approved', report);
end;
$$;

create or replace function private.release_review(report uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.lease_has_role('admin') then raise insufficient_privilege using message = 'Admins only'; end if;
  update public.geree_tailan set review_status = 'queued', lawyer_id = null, claimed_at = null
   where id = report and review_status = 'in_review';
  if not found then raise exception 'Only a report in review can be returned to the queue' using errcode = 'P0409'; end if;
  perform private.lease_audit(auth.uid(), 'review_released', report);
end;
$$;

create or replace function private.admin_add_lawyer(account_email text, name text, license text) returns uuid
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
  insert into public.huulchid(user_id, full_name, license_number) values (target, trim(name), trim(license));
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

create or replace function private.admin_set_lawyer(lawyer uuid, action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.lease_has_role('admin') then raise insufficient_privilege using message = 'Admins only'; end if;
  if action = 'verify' then
    update public.huulchid set verified = true, suspended = false where user_id = lawyer;
  elsif action in ('reject', 'suspend') then
    update public.huulchid set suspended = true where user_id = lawyer;
    perform private.lease_requeue_lawyer_reports(lawyer);
  else
    raise exception 'Unknown action' using errcode = '22023';
  end if;
  if not found then raise no_data_found using message = 'Lawyer not found'; end if;
  perform private.lease_audit(auth.uid(), 'lawyer_' || action, null, jsonb_build_object('lawyer', lawyer));
end;
$$;

create or replace function private.admin_list_lawyers()
returns table (user_id uuid, email text, full_name text, license_number text, verified boolean,
               suspended boolean, active_reviews bigint, approved_reviews bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.lease_has_role('admin') then raise insufficient_privilege using message = 'Admins only'; end if;
  return query
    select l.user_id, u.email, l.full_name, l.license_number, l.verified, l.suspended,
           (select count(*) from public.geree_tailan r where r.lawyer_id = l.user_id and r.review_status = 'in_review'),
           (select count(*) from public.geree_tailan r where r.lawyer_id = l.user_id and r.review_status = 'approved'),
           l.created_at
      from public.huulchid l join auth.users u on u.id = l.user_id
     order by l.created_at;
end;
$$;

notify pgrst, 'reload schema';
