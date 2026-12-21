-- Applied directly to the live project on 2026-12-12 (version 20261212040205);
-- added here so the repo matches production. Security-definer functions live in
-- the private schema, which the Data API does not expose; public keeps thin
-- security-invoker wrappers.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

alter function public.delete_own_lease_account() set schema private;
alter function public.save_lease_ai_report(uuid,text,text,jsonb) set schema private;

create function public.delete_own_lease_account() returns void
  language sql security invoker set search_path = ''
  as $$ select private.delete_own_lease_account(); $$;
create function public.save_lease_ai_report(review_id uuid, kind text, lang text, report jsonb) returns void
  language sql security invoker set search_path = ''
  as $$ select private.save_lease_ai_report(review_id, kind, lang, report); $$;

revoke execute on function public.delete_own_lease_account() from public, anon;
revoke execute on function public.save_lease_ai_report(uuid,text,text,jsonb) from public, anon;
grant execute on function public.delete_own_lease_account() to authenticated, service_role;
grant execute on function public.save_lease_ai_report(uuid,text,text,jsonb) to authenticated, service_role;

notify pgrst, 'reload schema';
