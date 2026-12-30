begin;

-- The name a citizen gives when sending a contract, so lawyers can tell
-- contracts apart and search for them. Empty on reports sent before this change.
-- Read access follows the report's own row rules.
alter table public.geree_tailan
  add column client_name text not null default '' check (length(client_name) <= 80);

create function private.record_ai_review(
  owner uuid, review_id uuid, kind text, lang text, asked text, contract text, report jsonb, client text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.record_ai_review(owner, review_id, kind, lang, asked, contract, report);
  update public.geree_tailan set client_name = trim(coalesce(client, ''))
   where id = review_id and owner_id = owner and client_name = '';
end;
$$;
revoke all on function private.record_ai_review(uuid, uuid, text, text, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function private.record_ai_review(uuid, uuid, text, text, text, text, jsonb, text) to service_role;

-- "client" is optional, so the website version already running keeps saving reports.
drop function public.record_ai_review(uuid, uuid, text, text, text, text, jsonb);
create function public.record_ai_review(
  owner uuid, review_id uuid, kind text, lang text, asked text, contract text, report jsonb, client text default ''
) returns void language sql security invoker set search_path = ''
  as $$ select private.record_ai_review(owner, review_id, kind, lang, asked, contract, report, client); $$;
revoke all on function public.record_ai_review(uuid, uuid, text, text, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.record_ai_review(uuid, uuid, text, text, text, text, jsonb, text) to service_role;

notify pgrst, 'reload schema';

commit;
