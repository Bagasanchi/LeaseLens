begin;

-- Enforce the same attachment bounds on direct, authenticated Data API writes.
create function public.valid_contract_files(files jsonb) returns boolean
language plpgsql immutable strict set search_path = '' as $$
declare
  attachment jsonb;
  bytes bytea;
  total_bytes integer := 0;
begin
  if jsonb_typeof(files) <> 'array' then return false; end if;
  if jsonb_array_length(files) not between 1 and 20 then return false; end if;
  for attachment in select value from jsonb_array_elements(files) loop
    if jsonb_typeof(attachment) <> 'object'
      or not (attachment ?& array['name', 'type', 'data'])
      or (attachment - 'name' - 'type' - 'data') <> '{}'::jsonb
      or jsonb_typeof(attachment->'name') <> 'string'
      or length(trim(attachment->>'name')) not between 1 and 255
      or jsonb_typeof(attachment->'type') <> 'string'
      or jsonb_typeof(attachment->'data') <> 'string'
      or length(attachment->>'data') not between 4 and 27962028 then return false; end if;
    bytes := decode(attachment->>'data', 'base64');
    if not (case attachment->>'type'
      when 'application/pdf' then substring(bytes from 1 for 5) = decode('255044462d','hex')
      when 'image/png' then substring(bytes from 1 for 8) = decode('89504e470d0a1a0a','hex')
      when 'image/jpeg' then substring(bytes from 1 for 3) = decode('ffd8ff','hex')
      else false end) then return false; end if;
    total_bytes := total_bytes + octet_length(bytes);
    if total_bytes > 20971520 then return false; end if;
  end loop;
  return true;
exception when data_exception then return false;
end;
$$;

create table public.contract_submissions (
  id uuid not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contract_type text not null check (contract_type in ('rental', 'labor')),
  question text not null default '' check (length(question) <= 500),
  consent_version text not null check (consent_version = 'private-storage-v1'),
  created_at timestamptz not null default now(),
  files jsonb not null check (public.valid_contract_files(files)),
  file_count integer generated always as (jsonb_array_length(files)) stored,
  primary key (user_id, id)
);
create index contract_submissions_by_date on public.contract_submissions(user_id, created_at desc);
alter table public.contract_submissions enable row level security;
revoke all on public.contract_submissions from public, anon, authenticated;
grant select, delete on public.contract_submissions to authenticated;
grant insert (id, contract_type, question, consent_version, files) on public.contract_submissions to authenticated;
create policy submission_read on public.contract_submissions for select to authenticated using (user_id = (select auth.uid()));
create policy submission_save on public.contract_submissions for insert to authenticated with check (user_id = (select auth.uid()));
create policy submission_delete on public.contract_submissions for delete to authenticated using (user_id = (select auth.uid()));

commit;
