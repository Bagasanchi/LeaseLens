-- auth.users.email is varchar, but the function returns text, so every call failed (42804).
create or replace function private.admin_list_lawyers()
returns table (user_id uuid, email text, full_name text, license_number text, verified boolean,
               suspended boolean, active_reviews bigint, approved_reviews bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.lease_has_role('admin') then raise insufficient_privilege using message = 'Admins only'; end if;
  return query
    select l.user_id, u.email::text, l.full_name, l.license_number, l.verified, l.suspended,
           (select count(*) from public.geree_tailan r where r.lawyer_id = l.user_id and r.review_status = 'in_review'),
           (select count(*) from public.geree_tailan r where r.lawyer_id = l.user_id and r.review_status = 'approved'),
           l.created_at
      from public.huulchid l join auth.users u on u.id = l.user_id
     order by l.created_at;
end;
$$;
