create schema if not exists private;
revoke all on schema private from anon, authenticated;

create or replace function private.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke all on function private.has_role(uuid, public.app_role) from public;
grant execute on function private.has_role(uuid, public.app_role) to postgres, service_role;

do $do$
declare r record; cmd text; usng text; chk text; rolelist text;
begin
  for r in
    select p.schemaname as sn, p.tablename as tn, p.policyname as pn, p.permissive as perm,
           p.roles as rls, p.cmd as pcmd, p.qual as q, p.with_check as wc
    from pg_policies p
    where p.schemaname in ('public','storage')
      and (coalesce(p.qual,'') like '%has_role%' or coalesce(p.with_check,'') like '%has_role%')
  loop
    usng := regexp_replace(coalesce(r.q,''), '(public\.)?has_role\(', 'private.has_role(', 'g');
    chk  := regexp_replace(coalesce(r.wc,''), '(public\.)?has_role\(', 'private.has_role(', 'g');
    rolelist := array_to_string(r.rls, ', ');
    execute format('drop policy %I on %I.%I', r.pn, r.sn, r.tn);
    cmd := format('create policy %I on %I.%I as %s for %s to %s',
      r.pn, r.sn, r.tn,
      case when r.perm = 'PERMISSIVE' then 'permissive' else 'restrictive' end,
      r.pcmd, rolelist);
    if coalesce(r.q,'') <> '' then cmd := cmd || ' using (' || usng || ')'; end if;
    if coalesce(r.wc,'') <> '' then cmd := cmd || ' with check (' || chk || ')'; end if;
    execute cmd;
  end loop;
end
$do$;

drop function if exists public.has_role(uuid, public.app_role);