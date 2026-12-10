-- Phase 6: the trip's public link /s/<token> (read-only summary, no login). Run once in Supabase → SQL Editor.
-- Off means null. Anyone on the trip can read it (to share it); only the admin turns it on or off.
alter table public.trips add column share_token text unique;

-- Admin: on always makes a new token, so "Regenerate" is just turning it on again and the old link stops working.
create function public.set_share_link(p_trip uuid, p_on boolean) returns text
language plpgsql security definer set search_path = ''
as $$
declare t text;
begin
  if not public.is_trip_admin(p_trip) then raise exception 'Only the admin can change the public link'; end if;
  if p_on then t := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''); end if;
  update public.trips set share_token = t where id = p_trip;
  return t;
end;
$$;

revoke execute on function public.set_share_link(uuid, boolean) from public, anon;
grant execute on function public.set_share_link(uuid, boolean) to authenticated;
