-- The admin sees invites nobody has used yet, and can cancel one. Run once in Supabase → SQL Editor.

-- Admin only. member_name is null for "Someone not on the list".
create function public.pending_invites(p_trip uuid) returns table (code text, member_name text, expires_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_trip_admin(p_trip) then raise exception 'Only the admin can see invites'; end if;
  return query
    select i.code, m.name, i.expires_at
    from public.trip_invites i
    left join public.members m on m.id = i.member_id
    where i.trip_id = p_trip and i.used_at is null and i.expires_at > now()
    order by i.created_at;
end;
$$;

-- Admin only. The link stops working at once.
create function public.cancel_invite(p_code text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.trip_invites i
  where i.code = p_code and i.used_at is null and public.is_trip_admin(i.trip_id);
  if not found then raise exception 'That invite was already used or cancelled'; end if;
end;
$$;

revoke execute on function public.pending_invites(uuid), public.cancel_invite(text) from public, anon;
grant execute on function public.pending_invites(uuid), public.cancel_invite(text) to authenticated;
