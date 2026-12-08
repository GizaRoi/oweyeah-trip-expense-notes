-- Editing notes moves the trip to the top of the list. Run once in Supabase → SQL Editor, after 20261209010000_trip_doc.sql.
-- security definer: users can't update trips themselves, only through this trigger.
create function public.touch_trip() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.trips set updated_at = now() where id = new.trip_id;
  return null;
end;
$$;
revoke execute on function public.touch_trip() from public, anon, authenticated;

create trigger touch_trip after insert on public.trip_doc_updates
  for each row execute function public.touch_trip();
