-- Invites are per person: the admin picks which member the link is for, and accepting links you to that member.
-- Run once in Supabase → SQL Editor, after 20261209030000_realtime_invites.sql.

-- null: a helper who isn't on the trip (logs expenses, owes nothing).
alter table public.trip_invites add column member_id uuid references public.members on delete cascade;

drop function public.create_invite(uuid);
create function public.create_invite(p_trip uuid, p_member uuid default null) returns text
language plpgsql security definer set search_path = ''
as $$
declare c text;
begin
  if not public.is_trip_admin(p_trip) then raise exception 'Only the admin can invite'; end if;
  if p_member is not null and not exists (
    select 1 from public.members where id = p_member and trip_id = p_trip and user_id is null
  ) then raise exception 'That person already has an account linked'; end if;
  insert into public.trip_invites (trip_id, member_id) values (p_trip, p_member) returning code into c;
  return c;
end;
$$;

create or replace function public.accept_invite(p_code text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  inv public.trip_invites;
begin
  if uid is null then raise exception 'Log in first'; end if;
  select * into inv from public.trip_invites where code = p_code for update;
  if not found then raise exception 'This invite link isn''t valid'; end if;
  if public.has_trip_access(inv.trip_id) then return inv.trip_id; end if;
  if inv.used_at is not null then raise exception 'This invite link was already used. Ask for a new one'; end if;
  if inv.expires_at < now() then raise exception 'This invite link expired. Ask for a new one'; end if;
  insert into public.trip_access (trip_id, user_id, role) values (inv.trip_id, uid, 'collaborator');
  -- If someone else linked that member meanwhile, skip: they can still pick on the People page.
  update public.members set user_id = uid where id = inv.member_id and user_id is null;
  update public.trip_invites set used_by = uid, used_at = now() where code = p_code;
  return inv.trip_id;
end;
$$;

-- if exists: the earlier version may or may not have been run.
drop function if exists public.invite_info(text);
create function public.invite_info(p_code text) returns table (trip_title text, admin_name text, member_name text)
language sql stable security definer set search_path = ''
as $$
  select t.title, m.name, invited.name
  from public.trip_invites i
  join public.trips t on t.id = i.trip_id
  left join public.trip_access a on a.trip_id = i.trip_id and a.role = 'admin'
  left join public.members m on m.trip_id = i.trip_id and m.user_id = a.user_id
  left join public.members invited on invited.id = i.member_id
  where i.code = p_code and i.used_at is null and i.expires_at > now();
$$;

revoke execute on function public.create_invite(uuid, uuid), public.invite_info(text) from public, anon;
grant execute on function public.create_invite(uuid, uuid) to authenticated;
grant execute on function public.invite_info(text) to anon, authenticated; -- shown before login
