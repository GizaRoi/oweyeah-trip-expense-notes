-- Phase 7: add, rename, merge and remove members. Run once in Supabase → SQL Editor.
-- The notes are rewritten by the server right after (app/trips/[id]/members.ts); old names stay as aliases,
-- so lines written with them keep working even if that rewrite fails or someone typed them offline.

-- Same rules as the member form (lib/parse.ts checkMemberName); the table checks the format.
-- p_self: the member being renamed, whose own name and aliases don't count as taken.
create function public.check_member_name(p_trip uuid, p_name text, p_self uuid default null) returns void
language plpgsql stable security definer set search_path = ''
as $$
declare
  reserved text[] := array['paid','refund','refunded','got','and','each','for','split','all','only','except',
    'takes','share','a','one','two','three','half','quarter','quarters','third','thirds','double','twice','triple'];
begin
  if lower(p_name) = any(reserved) or lower(p_name) ~ '^(x[0-9.]+|(p|php)[0-9][0-9,.]*k?)$' then
    raise exception '"%" is a keyword, try a nickname', p_name;
  end if;
  if p_name !~ '^[[:alpha:]_][[:alnum:]_]*$' or char_length(p_name) > 30 then raise exception 'Use letters for a name'; end if;
  if exists (
    select 1 from public.members m
    where m.trip_id = p_trip and m.id is distinct from p_self
      and lower(p_name) in (select lower(x) from unnest(m.name || m.aliases) as x)
  ) then raise exception '% is already a member', p_name; end if;
end;
$$;

-- Anyone on the trip can add someone.
create function public.add_member(p_trip uuid, p_name text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare new_id uuid;
begin
  if not public.has_trip_access(p_trip) then raise exception 'You can''t edit this trip'; end if;
  perform public.check_member_name(p_trip, p_name);
  if (select count(*) from public.members where trip_id = p_trip) >= 50 then raise exception 'Up to 50 people per trip'; end if;
  insert into public.members (trip_id, position, name)
    values (p_trip, (select coalesce(max(position), -1) + 1 from public.members where trip_id = p_trip), p_name)
    returning members.id into new_id;
  return new_id;
end;
$$;

-- Admin. The old name becomes an alias. Returns the old name, for the notes rewrite.
create function public.rename_member(p_member uuid, p_name text) returns text
language plpgsql security definer set search_path = ''
as $$
declare m public.members;
begin
  select * into m from public.members where id = p_member;
  if m.id is null or not public.is_trip_admin(m.trip_id) then raise exception 'Only the admin can rename people'; end if;
  perform public.check_member_name(m.trip_id, p_name, p_member);
  update public.members
    set name = p_name,
        aliases = array(select distinct x from unnest(aliases || case when lower(m.name) = lower(p_name) then '{}'::text[] else array[m.name] end) as x
                        where lower(x) <> lower(p_name))
    where id = p_member;
  return m.name;
end;
$$;

-- Admin. p_from's lines, payments and account move to p_into; p_from's names become p_into's aliases.
-- Returns p_from's names, for the notes rewrite.
create function public.merge_member(p_from uuid, p_into uuid) returns text[]
language plpgsql security definer set search_path = ''
as $$
declare f public.members; t public.members;
begin
  select * into f from public.members where id = p_from;
  select * into t from public.members where id = p_into;
  if f.id is null or t.id is null or f.trip_id <> t.trip_id or f.id = t.id or not public.is_trip_admin(f.trip_id) then
    raise exception 'Only the admin can merge people';
  end if;
  if f.user_id is not null and t.user_id is not null then
    raise exception 'Both are linked to different accounts, so they can''t be merged';
  end if;
  update public.payments set payer_id = p_into where payer_id = p_from;
  update public.payments set payee_id = p_into where payee_id = p_from;
  update public.members set user_id = null where id = p_from; -- one account per member per trip
  update public.members
    set aliases = array(select distinct x from unnest(aliases || f.name || f.aliases) as x), user_id = coalesce(t.user_id, f.user_id)
    where id = p_into;
  delete from public.members where id = p_from; -- its personal link and invites go with it
  return f.name || f.aliases;
end;
$$;

-- Admin. The server checks the notes first (no lines may use them); payments are checked here.
create function public.remove_member(p_member uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare m public.members;
begin
  select * into m from public.members where id = p_member;
  if m.id is null or not public.is_trip_admin(m.trip_id) then raise exception 'Only the admin can remove people'; end if;
  if exists (select 1 from public.payments where payer_id = p_member or payee_id = p_member) then
    raise exception '% has payments, so they can''t be removed', m.name;
  end if;
  if (select count(*) from public.members where trip_id = m.trip_id) <= 2 then raise exception 'A trip needs at least 2 people'; end if;
  delete from public.members where id = p_member;
end;
$$;

revoke execute on function public.check_member_name(uuid, text, uuid), public.add_member(uuid, text), public.rename_member(uuid, text),
  public.merge_member(uuid, uuid), public.remove_member(uuid) from public, anon;
grant execute on function public.add_member(uuid, text), public.rename_member(uuid, text),
  public.merge_member(uuid, uuid), public.remove_member(uuid) to authenticated;
