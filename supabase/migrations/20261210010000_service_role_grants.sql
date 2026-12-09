-- The server's secret key (service role) acts for personal links, but this project doesn't grant new tables to it
-- automatically, so every read failed with "permission denied". Run once in Supabase → SQL Editor.
-- The service role bypasses RLS by design; it is only used after checking a link's token (app/pay/actions.ts).
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role; -- trip_doc_updates ids

-- Tables and sequences added by later migrations get the same.
alter default privileges in schema public grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public grant usage, select on sequences to service_role;
