-- Lawyer and admin rights need two-step verification in the current session:
-- the token's aal claim is "aal2" only after an authenticator-app code was
-- entered. Without it, a lawyer or admin is treated like any signed-in user.
create or replace function private.lease_has_role(wanted text) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(auth.jwt()->>'aal' = 'aal2', false)
     and (coalesce(auth.jwt()->'app_metadata'->>'role' = wanted, false)
          or coalesce((auth.jwt()->'app_metadata'->'roles') ? wanted, false))
$$;
