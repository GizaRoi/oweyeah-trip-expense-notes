-- Phase 3: the notepad. One Yjs doc per trip, stored as its updates. Run once in Supabase → SQL Editor.

-- Every saved batch of edits. Never deleted: this is the edit history.
create table public.trip_doc_updates (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips on delete cascade,
  update bytea not null check (octet_length(update) <= 1048576),
  user_id uuid default auth.uid() references auth.users on delete set null,
  created_at timestamptz not null default now()
);
create index trip_doc_updates_trip on public.trip_doc_updates (trip_id, id);

-- All updates up to upto_id merged into one, so opening a trip doesn't replay hundreds of rows.
create table public.trip_doc_snapshots (
  trip_id uuid primary key references public.trips on delete cascade,
  state bytea not null,
  upto_id bigint not null
);

alter table public.trip_doc_updates enable row level security;
alter table public.trip_doc_snapshots enable row level security;

create policy "read notes of your trips" on public.trip_doc_updates
  for select to authenticated using (public.has_trip_access(trip_id));
create policy "write notes of your trips as yourself" on public.trip_doc_updates
  for insert to authenticated with check (public.has_trip_access(trip_id) and user_id = (select auth.uid()));

create policy "read snapshots of your trips" on public.trip_doc_snapshots
  for select to authenticated using (public.has_trip_access(trip_id));
create policy "write snapshots of your trips" on public.trip_doc_snapshots
  for insert to authenticated with check (public.has_trip_access(trip_id));
create policy "rewrite snapshots of your trips" on public.trip_doc_snapshots
  for update to authenticated using (public.has_trip_access(trip_id)) with check (public.has_trip_access(trip_id));

grant select, insert on public.trip_doc_updates to authenticated;
grant select, insert, update on public.trip_doc_snapshots to authenticated;
