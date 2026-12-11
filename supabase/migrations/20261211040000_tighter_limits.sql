-- Smaller caps so one account can't fill the free tier (500 MB database, 1 GB storage). Run once in Supabase → SQL Editor,
-- after 20261211030000_indexes_and_grants.sql. Adds checks only; no data changes.

-- Notes: 1 MB waiting to be folded into the snapshot (about 80,000 typed characters) instead of 10 MB.
create or replace function public.notes_size() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select coalesce(sum(octet_length(u.update)), 0) from public.trip_doc_updates u
      where u.trip_id = new.trip_id
        and u.id > coalesce((select s.upto_id from public.trip_doc_snapshots s where s.trip_id = new.trip_id), 0)) > 1048576 then
    raise exception 'These notes are too big to save. Reload the page and try again.';
  end if;
  return new;
end;
$$;
revoke execute on function public.notes_size() from public, anon, authenticated;

-- The whole notes as a snapshot: 1 MB (about 12,000 lines) instead of 5 MB. "not valid" leaves existing rows alone.
alter table public.trip_doc_snapshots drop constraint snapshot_size;
alter table public.trip_doc_snapshots add constraint snapshot_size check (octet_length(state) <= 1048576) not valid;

-- QR and receipt images: 1 MB each (the phone shrinks them to ~100–300 KB before upload).
update storage.buckets set file_size_limit = 1048576 where id = 'pay';

-- Payments: 500 per trip. Lines can be deleted from the notes, but payment records stay, so cap the records too.
create function public.payments_per_trip() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.payments where trip_id = new.trip_id) >= 500 then
    raise exception 'This trip has 500 payments marked, the most it can hold.';
  end if;
  return new;
end;
$$;
create trigger payments_per_trip before insert on public.payments
  for each row execute function public.payments_per_trip();
revoke execute on function public.payments_per_trip() from public, anon, authenticated;
