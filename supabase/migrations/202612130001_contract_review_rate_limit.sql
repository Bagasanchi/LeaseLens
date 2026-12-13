begin;

-- One row per AI contract review, used only to rate-limit /api/contract-review.
create table public.lease_review_usage (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index lease_review_usage_owner_date on public.lease_review_usage(owner_id, created_at desc);
alter table public.lease_review_usage enable row level security;
revoke all on public.lease_review_usage from public, anon, authenticated;

-- Limits are fixed here so callers cannot raise them: 5 reviews per 10 minutes, 20 per day.
create function public.claim_contract_review() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  owner uuid := auth.uid();
  in_window integer;
  in_day integer;
  oldest_window timestamptz;
  oldest_day timestamptz;
begin
  if owner is null then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(hashtext('claim_contract_review:' || owner::text));
  delete from public.lease_review_usage where owner_id = owner and created_at < now() - interval '2 days';
  select count(*) filter (where created_at > now() - interval '10 minutes'),
         count(*),
         min(created_at) filter (where created_at > now() - interval '10 minutes'),
         min(created_at)
    into in_window, in_day, oldest_window, oldest_day
    from public.lease_review_usage
   where owner_id = owner and created_at > now() - interval '1 day';
  if in_window >= 5 then
    return jsonb_build_object('allowed', false, 'retry_after_seconds',
      greatest(1, ceil(extract(epoch from oldest_window + interval '10 minutes' - now()))::int));
  end if;
  if in_day >= 20 then
    return jsonb_build_object('allowed', false, 'retry_after_seconds',
      greatest(1, ceil(extract(epoch from oldest_day + interval '1 day' - now()))::int));
  end if;
  insert into public.lease_review_usage(owner_id) values (owner);
  return jsonb_build_object('allowed', true);
end;
$$;
revoke all on function public.claim_contract_review() from public, anon;
grant execute on function public.claim_contract_review() to authenticated;

commit;
