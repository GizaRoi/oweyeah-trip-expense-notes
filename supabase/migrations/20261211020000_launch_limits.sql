-- Phase 9a: limits so one account or one leaked link can't fill the free database. Run once in Supabase → SQL Editor.
-- Adds checks only; no data changes.

-- Up to 50 trips you're the admin of (archived ones count; delete old ones to make room).
create function public.trips_per_admin() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.role = 'admin' and (select count(*) from public.trip_access where user_id = new.user_id and role = 'admin') >= 50 then
    raise exception 'You''re the admin of 50 trips. Delete an old one to start a new one.';
  end if;
  return new;
end;
$$;
create trigger trips_per_admin before insert on public.trip_access
  for each row execute function public.trips_per_admin();

-- Notes: each saved edit was already capped at 1 MB. Also cap what's waiting to be folded into the snapshot
-- (normal typing is a few KB), and the snapshot itself (a trip's whole notes, normally well under 100 KB).
create function public.notes_size() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select coalesce(sum(octet_length(u.update)), 0) from public.trip_doc_updates u
      where u.trip_id = new.trip_id
        and u.id > coalesce((select s.upto_id from public.trip_doc_snapshots s where s.trip_id = new.trip_id), 0)) > 10485760 then
    raise exception 'These notes are too big to save. Reload the page and try again.';
  end if;
  return new;
end;
$$;
create trigger notes_size before insert on public.trip_doc_updates
  for each row execute function public.notes_size();
alter table public.trip_doc_snapshots add constraint snapshot_size check (octet_length(state) <= 5242880);

revoke execute on function public.trips_per_admin(), public.notes_size() from public, anon, authenticated;
