-- Notes history is now trimmed: the server folds old saved edits into the snapshot and deletes them
-- (compactNotes in app/trips/[id]/trip-actions.ts). Once the rows are gone a broken snapshot can't be rebuilt,
-- so only the server (service role) may write snapshots. Browsers keep reading them. Run once in Supabase → SQL Editor.
drop policy "write snapshots of your trips" on public.trip_doc_snapshots;
drop policy "rewrite snapshots of your trips" on public.trip_doc_snapshots;
revoke insert, update on public.trip_doc_snapshots from authenticated;
