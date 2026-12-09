-- Phase 5: personal links (no login), payment details, marked payments and their receipts. Run once in Supabase → SQL Editor.
-- Personal-link pages act through the server with the service role key; nothing here is writable by a browser directly.

-- One secret link per member. Only the admin reads them (RPC below), so collaborators can't act as someone else.
create table public.member_links (
  member_id uuid primary key references public.members on delete cascade,
  trip_id uuid not null references public.trips on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  opened_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.member_links enable row level security; -- no policies: RPCs and the server only

-- How to pay each member: a GCash number, and QR images ([{"label": "GCash", "path": "..."}], at most 4).
-- Bank details are QR only (no account numbers). Written only by the server.
alter table public.members
  add column gcash text check (gcash ~ '^09[0-9]{9}$'),
  add column qrs jsonb not null default '[]' check (jsonb_typeof(qrs) = 'array' and jsonb_array_length(qrs) <= 4);

-- Each "Mark paid": the exact line added to the notes, its receipt, and whether the payee confirmed it.
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips on delete cascade,
  line text not null,
  payer_id uuid not null references public.members on delete cascade,
  payee_id uuid not null references public.members on delete cascade,
  amount int not null check (amount > 0), -- centavos
  receipt_path text,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create index payments_trip on public.payments (trip_id);
alter table public.payments enable row level security;
create policy "read payments of your trips" on public.payments
  for select to authenticated using (public.has_trip_access(trip_id));
grant select on public.payments to authenticated;

-- Admin: every member's link and whether it was opened. Makes the missing ones.
create function public.member_links_admin(p_trip uuid) returns table (member_id uuid, name text, token text, opened_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_trip_admin(p_trip) then raise exception 'Only the admin can send links'; end if;
  insert into public.member_links (member_id, trip_id)
    select m.id, m.trip_id from public.members m where m.trip_id = p_trip
    on conflict on constraint member_links_pkey do nothing; -- by name: "member_id" is also an output column here
  return query
    select m.id, m.name, l.token, l.opened_at
    from public.members m join public.member_links l on l.member_id = m.id
    where m.trip_id = p_trip order by m.position;
end;
$$;

-- Admin: the old link stops working at once.
create function public.reset_member_link(p_member uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.member_links l
    set token = replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), opened_at = null
    where l.member_id = p_member and public.is_trip_admin(l.trip_id);
  if not found then raise exception 'Only the admin can reset links'; end if;
end;
$$;

-- A logged-in member's own link, so the trip page can do their viewer actions (Mark paid, Confirm, payment details).
create function public.my_member_link(p_trip uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare m uuid;
begin
  select id into m from public.members where trip_id = p_trip and user_id = auth.uid();
  if m is null then return null; end if;
  insert into public.member_links (member_id, trip_id) values (m, p_trip) on conflict (member_id) do nothing;
  return (select token from public.member_links where member_id = m);
end;
$$;

revoke execute on function public.member_links_admin(uuid), public.reset_member_link(uuid), public.my_member_link(uuid) from public, anon;
grant execute on function public.member_links_admin(uuid), public.reset_member_link(uuid), public.my_member_link(uuid) to authenticated;

-- QR and receipt images. Private: shown only through short-lived signed URLs made by the server.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pay', 'pay', false, 4194304, array['image/jpeg', 'image/png']);
