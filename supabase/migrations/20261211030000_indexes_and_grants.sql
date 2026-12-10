-- Indexes for every foreign key the Performance Advisor flagged, so lookups and cascades stay fast as trips pile up.
-- Run once in Supabase → SQL Editor. Adds indexes and removes one grant; no data changes.
create index if not exists members_user_id on public.members (user_id);
create index if not exists trip_doc_updates_user on public.trip_doc_updates (user_id);
create index if not exists trip_invites_trip on public.trip_invites (trip_id);
create index if not exists trip_invites_created_by on public.trip_invites (created_by);
create index if not exists trip_invites_used_by on public.trip_invites (used_by);
create index if not exists member_links_trip on public.member_links (trip_id);
create index if not exists payments_payer on public.payments (payer_id, created_at); -- also the "10 an hour" check in Mark as paid
create index if not exists payments_payee on public.payments (payee_id);

-- rls_auto_enable() isn't ours: Supabase's "enable RLS on new tables" option made it in public, callable through the API.
-- It's an event trigger function (calling it directly does nothing), but nobody needs to call it, so close it.
do $$
begin
  if exists (select 1 from pg_proc where proname = 'rls_auto_enable' and pronamespace = 'public'::regnamespace) then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;
