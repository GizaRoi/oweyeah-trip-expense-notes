-- Phase 4: live sync between devices, and collaborator invites. Run once in Supabase → SQL Editor.
-- Also: Dashboard → Realtime → Settings → turn OFF "Allow public access". Public channels skip the policies below.

-- Live sync goes over a private broadcast channel per trip, topic "trip:<id>". Only people with access can join, send or receive.
-- case, not and: Postgres may evaluate both sides of an and, and a bad topic would fail the uuid cast.
create function public.can_use_trip_channel(topic text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when topic ~ '^trip:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.has_trip_access(substr(topic, 6)::uuid)
    else false
  end;
$$;

create policy "trip channel: receive" on realtime.messages
  for select to authenticated
  using (realtime.messages.extension = 'broadcast' and public.can_use_trip_channel((select realtime.topic())));
create policy "trip channel: send" on realtime.messages
  for insert to authenticated
  with check (realtime.messages.extension = 'broadcast' and public.can_use_trip_channel((select realtime.topic())));

-- Single-use invite links for collaborators, valid 7 days. Only the functions below touch this table.
create table public.trip_invites (
  code text primary key default replace(gen_random_uuid()::text, '-', ''), -- 122 random bits
  trip_id uuid not null references public.trips on delete cascade,
  created_by uuid references auth.users on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users on delete set null,
  used_at timestamptz
);
alter table public.trip_invites enable row level security; -- no policies: no direct access

create function public.is_trip_admin(t uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.trip_access where trip_id = t and user_id = (select auth.uid()) and role = 'admin');
$$;

-- Admin only. Returns the code for /invite/<code>.
create function public.create_invite(p_trip uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare c text;
begin
  if not public.is_trip_admin(p_trip) then raise exception 'Only the admin can invite'; end if;
  insert into public.trip_invites (trip_id) values (p_trip) returning code into c;
  return c;
end;
$$;

-- Replaced by 20261209040000_invite_member.sql (adds the invited member's name).
-- What the invite screen shows before login: the trip name and the admin's member name (null if not picked).
-- Only for a code that still works; the code itself is the secret (122 random bits).
create function public.invite_info(p_code text) returns table (trip_title text, admin_name text)
language sql stable security definer set search_path = ''
as $$
  select t.title, m.name
  from public.trip_invites i
  join public.trips t on t.id = i.trip_id
  left join public.trip_access a on a.trip_id = i.trip_id and a.role = 'admin'
  left join public.members m on m.trip_id = i.trip_id and m.user_id = a.user_id
  where i.code = p_code and i.used_at is null and i.expires_at > now();
$$;

-- Uses up the code and makes you a collaborator. Returns the trip. Someone who already has access just gets the trip back.
create function public.accept_invite(p_code text) returns uuid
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
  update public.trip_invites set used_by = uid, used_at = now() where code = p_code;
  return inv.trip_id;
end;
$$;

-- "Which one is you?": link yourself to a member nobody has claimed. Once per trip.
create function public.claim_member(p_trip uuid, p_member uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if not public.has_trip_access(p_trip) then raise exception 'No access to this trip'; end if;
  if exists (select 1 from public.members where trip_id = p_trip and user_id = uid) then
    raise exception 'You already picked who you are in this trip';
  end if;
  update public.members set user_id = uid where id = p_member and trip_id = p_trip and user_id is null;
  if not found then raise exception 'Someone already picked that name'; end if;
end;
$$;

-- Admin only: takes away a collaborator's access and unlinks them from their member.
create function public.remove_collaborator(p_trip uuid, p_user uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_trip_admin(p_trip) then raise exception 'Only the admin can remove people'; end if;
  delete from public.trip_access where trip_id = p_trip and user_id = p_user and role = 'collaborator';
  if not found then raise exception 'That person isn''t a collaborator here'; end if;
  update public.members set user_id = null where trip_id = p_trip and user_id = p_user;
end;
$$;

revoke execute on function public.can_use_trip_channel(text), public.is_trip_admin(uuid), public.create_invite(uuid),
  public.accept_invite(text), public.claim_member(uuid, uuid), public.remove_collaborator(uuid, uuid) from public, anon;
grant execute on function public.can_use_trip_channel(text), public.is_trip_admin(uuid), public.create_invite(uuid),
  public.accept_invite(text), public.claim_member(uuid, uuid), public.remove_collaborator(uuid, uuid) to authenticated;
revoke execute on function public.invite_info(text) from public;
grant execute on function public.invite_info(text) to anon, authenticated; -- shown before login
