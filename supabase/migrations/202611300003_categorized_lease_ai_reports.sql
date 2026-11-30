create type public.lease_finding_topic as enum
  ('payment','deposit','termination','obligations','working_conditions','liability','other');

create table public.lease_ai_reports (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contract_type text not null check (contract_type in ('rental','labor')),
  language text not null check (language in ('mn','en')),
  summary text not null check (length(trim(summary)) > 0),
  created_at timestamptz not null default now()
);
create index lease_ai_reports_owner_date on public.lease_ai_reports(owner_id, created_at desc);
create table public.lease_ai_findings (
  report_id uuid not null references public.lease_ai_reports(id) on delete cascade,
  position integer not null check (position > 0),
  topic public.lease_finding_topic not null,
  risk text not null check (risk in ('high','mid','low')),
  quote text not null check (length(trim(quote)) > 0),
  explanation text not null,
  suggestion text not null,
  primary key (report_id, position)
);
create index lease_ai_findings_topic_risk on public.lease_ai_findings(topic,risk);
alter table public.lease_ai_reports enable row level security;
alter table public.lease_ai_findings enable row level security;
revoke all on public.lease_ai_reports,public.lease_ai_findings from public,anon,authenticated;
grant select on public.lease_ai_reports,public.lease_ai_findings to authenticated;
create policy own_reports on public.lease_ai_reports for select to authenticated using(owner_id=(select auth.uid()));
create policy own_findings on public.lease_ai_findings for select to authenticated using
  (exists(select 1 from public.lease_ai_reports r where r.id=report_id and r.owner_id=(select auth.uid())));

create function public.save_lease_ai_report(review_id uuid, kind text, lang text, report jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare owner uuid := auth.uid();
begin
  if owner is null then raise insufficient_privilege; end if;
  if jsonb_typeof(report->'findings') is distinct from 'array' or octet_length(report::text)>1000000 then
    raise exception 'Invalid report';
  end if;
  insert into public.lease_ai_reports(id,owner_id,contract_type,language,summary)
    values(review_id,owner,kind,lang,report->>'summary') on conflict(id) do nothing;
  if not found then
    if exists(select 1 from public.lease_ai_reports where id=review_id and owner_id=owner) then return; end if;
    raise exception 'Invalid report identifier';
  end if;
  insert into public.lease_ai_findings(report_id,position,topic,risk,quote,explanation,suggestion)
    select review_id,ordinality,(entry->>'topic')::public.lease_finding_topic,entry->>'risk',
      entry->>'quote',entry->>'explanation',entry->>'suggestion'
    from jsonb_array_elements(report->'findings') with ordinality as f(entry,ordinality);
end;
$$;
revoke all on function public.save_lease_ai_report(uuid,text,text,jsonb) from public,anon;
grant execute on function public.save_lease_ai_report(uuid,text,text,jsonb) to authenticated;
