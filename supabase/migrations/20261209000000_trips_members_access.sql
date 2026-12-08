-- Phase 2: trips, members and who can open a trip. Run once in Supabase → SQL Editor.
-- New tables get no API access automatically in this project, so every grant is explicit below.

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Logged-in people with access: one admin per trip, any number of collaborators.
create table public.trip_access (
  trip_id uuid not null references public.trips on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('admin', 'collaborator')),
  primary key (trip_id, user_id)
);
create unique index trip_access_one_admin on public.trip_access (trip_id) where role = 'admin';
create index trip_access_user on public.trip_access (user_id);

-- The people in the trip's notes. Most have no account; user_id links the one that is you.
create table public.members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips on delete cascade,
  position int not null, -- "split all" order
  name text not null check (char_length(name) <= 30 and name ~ '^[[:alpha:]_][[:alnum:]_]*$'),
  aliases text[] not null default '{}',
  user_id uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create unique index members_name on public.members (trip_id, lower(name));
create unique index members_user on public.members (trip_id, user_id);

alter table public.trips enable row level security;
alter table public.trip_access enable row level security;
alter table public.members enable row level security;

-- security definer so the policies below can check trip_access without recursing into its own policy.
create function public.has_trip_access(t uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.trip_access where trip_id = t and user_id = (select auth.uid()));
$$;

create policy "read trips you have access to" on public.trips
  for select to authenticated using (public.has_trip_access(id));
create policy "read members of your trips" on public.members
  for select to authenticated using (public.has_trip_access(trip_id));
create policy "read access lists of your trips" on public.trip_access
  for select to authenticated using (public.has_trip_access(trip_id));

-- Creating a trip writes three tables at once, so it goes through this function, not direct inserts.
-- p_me: index in p_members of the member who is you, or null.
create function public.create_trip(p_title text, p_members text[], p_me int default null) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  tid uuid;
  n int := coalesce(array_length(p_members, 1), 0);
  reserved text[] := array['paid','refund','refunded','got','and','each','for','split','all','only','except',
    'takes','share','a','one','two','three','half','quarter','quarters','third','thirds','double','twice','triple'];
begin
  if uid is null then raise exception 'Log in first'; end if;
  if n < 2 then raise exception 'Add at least 2 people'; end if;
  if n > 50 then raise exception 'Up to 50 people per trip'; end if;
  if p_me is not null and (p_me < 0 or p_me >= n) then raise exception 'Pick yourself from the list'; end if;
  for i in 1..n loop
    -- Same name rules as the member form (lib/parse.ts checkMemberName); the table checks the format.
    if lower(p_members[i]) = any(reserved) or lower(p_members[i]) ~ '^(x[0-9.]+|(p|php)[0-9][0-9,.]*k?)$' then
      raise exception '"%" is a keyword, try a nickname', p_members[i];
    end if;
  end loop;

  insert into public.trips (title) values (trim(p_title)) returning id into tid;
  insert into public.trip_access (trip_id, user_id, role) values (tid, uid, 'admin');
  insert into public.members (trip_id, position, name, user_id)
    select tid, i - 1, p_members[i], case when i - 1 = p_me then uid end
    from generate_series(1, n) as i;
  return tid;
end;
$$;

grant select on public.trips, public.trip_access, public.members to authenticated;
revoke execute on function public.has_trip_access(uuid) from public, anon;
grant execute on function public.has_trip_access(uuid) to authenticated;
revoke execute on function public.create_trip(text, text[], int) from public, anon;
grant execute on function public.create_trip(text, text[], int) to authenticated;
