begin;

-- Used by deployments configured with a publishable key only.
create function public.delete_own_lease_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null then raise insufficient_privilege; end if;
  delete from auth.users where id = owner_id;
  if not found then raise no_data_found; end if;
end;
$$;
revoke all on function public.delete_own_lease_account() from public, anon;
grant execute on function public.delete_own_lease_account() to authenticated;

commit;
