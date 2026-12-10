-- Phase 8: archive, delete and leave a trip. Run once in Supabase → SQL Editor.
-- Archived = the notes and the member list are read-only. Paying up (Mark paid, Confirm, GCash and QR details) still works:
-- people often pay after a trip is "done". Never automatic: only the admin archives, even when everyone's even.
alter table public.trips add column archived_at timestamptz;

-- Notes can't be typed into once archived (the browser's saves are refused; the server's Mark paid line still goes in).
drop policy "write notes of your trips as yourself" on public.trip_doc_updates;
create policy "write notes of your trips as yourself" on public.trip_doc_updates
  for insert to authenticated with check (
    public.has_trip_access(trip_id) and user_id = (select auth.uid())
    and not exists (select 1 from public.trips t where t.id = trip_doc_updates.trip_id and t.archived_at is not null)
  );

-- Members can't be added, renamed, merged or removed once archived (one check for every path that changes them).
-- Payment details (gcash, qrs) and who is linked (user_id) can still change.
create function public.members_frozen() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare t uuid := coalesce(new.trip_id, old.trip_id);
begin
  if exists (select 1 from public.trips where id = t and archived_at is not null)
     and (tg_op <> 'UPDATE' or new.name <> old.name or new.aliases <> old.aliases or new.position <> old.position) then
    raise exception 'This trip is archived. Unarchive it to change who''s in it.';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger members_frozen before insert or update or delete on public.members
  for each row execute function public.members_frozen();

-- Admin: archive (true) or unarchive (false).
create function public.set_archived(p_trip uuid, p_on boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_trip_admin(p_trip) then raise exception 'Only the admin can archive the trip'; end if;
  update public.trips set archived_at = case when p_on then now() end where id = p_trip;
end;
$$;

-- Admin: deletes the trip and everything in it (cascades). The title must be typed to confirm.
-- Stored images are removed by the server after this (app/trips/[id]/trip-actions.ts).
create function public.delete_trip(p_trip uuid, p_title text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_trip_admin(p_trip) then raise exception 'Only the admin can delete the trip'; end if;
  if not exists (select 1 from public.trips where id = p_trip and lower(trim(title)) = lower(trim(p_title))) then
    raise exception 'Type the trip''s name exactly to delete it';
  end if;
  update public.trips set archived_at = null where id = p_trip; -- so the members_frozen check lets the cascade through
  delete from public.trips where id = p_trip;
end;
$$;

-- Collaborators: removes your access. Your member stays (your debts still count), unlinked from your account.
create function public.leave_trip(p_trip uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.is_trip_admin(p_trip) then raise exception 'The admin can''t leave: delete the trip instead'; end if;
  delete from public.trip_access where trip_id = p_trip and user_id = auth.uid();
  if not found then raise exception 'You''re not in this trip'; end if;
  update public.members set user_id = null where trip_id = p_trip and user_id = auth.uid();
end;
$$;

revoke execute on function public.members_frozen() from public, anon, authenticated;
revoke execute on function public.set_archived(uuid, boolean), public.delete_trip(uuid, text), public.leave_trip(uuid) from public, anon;
grant execute on function public.set_archived(uuid, boolean), public.delete_trip(uuid, text), public.leave_trip(uuid) to authenticated;
