# Optimization: staying inside the free tiers

OweYeah runs on Supabase Free and Vercel Hobby. Neither sends a bill: going over a limit **pauses or limits the app** instead. So the goal is uptime: no limit should be close to running out at the usage we expect, and when one is, we want to know before users do.

Written 2026-12-11. The numbers below are estimates from the code; step 0 replaces them with measurements.

## Limits that matter

| Service | Limit (free) | What uses it in OweYeah |
|---|---|---|
| Supabase | **Egress 5 GB / month** (the storage docs say 10 GB: 5 cached + 5 uncached; plan for 5) | Loading notes (snapshot + saved edits), the summary data, QR images, receipts opened |
| Supabase | **Realtime 2M messages / month**, 200 connections at once, 256 KB per message | Live typing and cursors, one channel per open trip |
| Supabase | **File storage 1 GB**, 50 MB per file | QR codes and receipts (capped at 1 MB each, usually 50–300 KB; 300 per account) |
| Supabase | **Database 500 MB** | Trips, people, payments, notes history |
| Supabase | **Pauses after 7 days with no activity** | Handled: a GitHub Action pings it every 3 days (step 1) |
| Vercel | 1M function calls, 4 active CPU-hours, 100 GB transfer, 10 GB origin transfer / month | Every page load and server action, preview cards |
| Vercel | Non-commercial use only | Charging money or showing ads means moving to Pro |

Sources: [Supabase pricing](https://supabase.com/pricing), [Realtime limits](https://supabase.com/docs/guides/realtime/limits), [egress](https://supabase.com/docs/guides/storage/serving/bandwidth), [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Vercel limits](https://vercel.com/docs/limits).

## How the app uses them today

- **Notes.** Each device saves its own edits every 1.5 s while typing (`notepad.tsx`), one `trip_doc_updates` row per save. When a device loads more than 200 saved rows past the snapshot, the server folds rows older than 5 minutes into the snapshot and deletes them (step 2).
- **Live sync** (`live.ts`). Typing and cursor moves are batched every 100 ms into one broadcast. Realtime counts each message once per receiver, so two people typing together cost about 1 message per 100 ms of typing each, and a device alone in a trip sends nothing (step 3).
- **Images.** QR codes show in the summary at up to 256 px (the size people scan from); receipts are a link, loaded only when tapped. They load through `/img` with a link that stays the same all week, so the browser keeps its copy (step 4). A QR is stored as JPEG at up to 1600 px, usually 50–150 KB.
- **Deleting a trip** removes its rows and its images (`trip-actions.ts`). Nothing else is ever cleaned up.

## What runs out first (estimate)

1. ~~Inactivity pause~~: already handled by a GitHub Action every 3 days (step 1).
2. **Realtime messages**, when people edit together: about 150 shared-editing trips a month.
3. **Egress**, mostly QR images reloaded on every visit: a few hundred active trips a month.
4. **Database**, slowly: notes history is now trimmed (step 2).
5. Storage, then Vercel, far later.

## Plan

In order. Each step is small, ships on its own, and is checked against the numbers from step 0.

### 0. Measure (no code)

Run the read-only query below in the Supabase SQL Editor, and note the Supabase **Usage** page (egress, Realtime messages, connections) and Vercel's **Usage** page. Redo it monthly, and after each step below.

```sql
select 'database' as what, pg_size_pretty(pg_database_size(current_database())) as size, null::bigint as count
union all
select 'table ' || relname, pg_size_pretty(pg_total_relation_size(relid)), n_live_tup
from pg_stat_user_tables where schemaname = 'public'
union all
select 'files ' || bucket_id, pg_size_pretty(sum((metadata->>'size')::bigint)), count(*)
from storage.objects group by bucket_id;
```

**Done when:** we have real numbers per trip (rows, notes bytes, files) and this month's usage, and the estimates above are corrected.

### 1. Keep the project awake ✅ (already in place)

`.github/workflows/keep-awake-backup.yml` makes one tiny API call every 3 days (and keeps an encrypted database backup for 30 days), so the project never sits idle for a week. GitHub runs scheduled workflows only from `main`, and stops them after 60 days with no commits if the repo is public: if the repo goes public, check its runs now and then.

### 2. Trim notes history after a snapshot ✅

Done: `compact` and `savedSince` in `lib/doc.ts`, `compactNotes` in `trip-actions.ts`, migration `20261211050000_server_snapshots.sql`. Tested in `lib/doc.test.ts` (a device behind the snapshot, two compactions at once, a compaction between two reads). The plan as written:


Move compaction to the server, and delete what the snapshot replaced:

- A server action `compact(tripId)`: checks the caller can open the trip (RLS read as them), then with the service role builds the doc with `loadDoc`, upserts the snapshot with `upto_id` = the last row it read, and deletes `trip_doc_updates` rows of that trip with `id <= upto_id`.
- `notepad.tsx` calls it instead of upserting the snapshot itself when it loads more than 200 rows.
- **Why the server builds it:** today any editor's browser writes the snapshot. Once old rows are deleted, a broken or tampered snapshot can no longer be repaired from history, so only the server may write it. Then remove the client's write access to `trip_doc_snapshots` (RLS) in the same migration.
- **Catch-up after reconnect:** a device that was offline asks for rows after its last id. If that id is older than the snapshot's `upto_id`, the rows it needs are gone, so `catchUp` must load the snapshot first in that case. Without this, an offline phone silently misses edits.
- Unsaved edits are safe: they are in the phone's IndexedDB and are saved as new rows after the snapshot.
- Test: `lib/doc.test.ts` gains a case where a client behind the snapshot reloads and ends with the same text.
- One-time: run `compact` for every existing trip (or let it happen on next open).

### 3. Don't broadcast when nobody is listening ✅

In `live.ts`, skip `flush` while the awareness has no other people in it (`awareness.getStates().size === 1`).

- Safe because someone who joins sends `hello` and receives what they lack (`sv` → `sendMissing`), so nothing typed while alone is lost.
- Done: `doc` carries the cursor (`c`) when both are pending. Pages on an older version read the edit and ignore `c`. It saves less than first thought: the editor stores the cursor relative to the text, so plain typing doesn't move it; only a move followed by typing within 100 ms is merged.
- Effect: solo editing (most edits) costs no Realtime messages at all.
- Done: a page that comes back from the background (it said `bye`, so others stopped sending to it) says `hello` again to catch up. Tested in `live.test.ts`.

### 4. Make QR images cacheable ✅

- Done: images load through `app/img/route.ts`. The page's server signs path + expiry with an HMAC (`lib/img-link.ts`, keyed from the service role key) after its own access check; the link is the same all week and works 7–14 days. The route checks it and answers with `Cache-Control: private, max-age=<time left>, immutable`, so repeat visits cost nothing (checked: 0 bytes on reload). A deleted image stops loading at once (the route reads Storage on each miss; `private` keeps it out of shared caches).
- Not doing: 192 px thumbnails. The only small QR spot is your own details editor; the QR others scan shows at up to 256 px and needs the full image.

### 5. Watch, then decide (no code yet)

- **Loading screens / slow pages:** only if Speed Insights shows slow trip or list pages on phones.
- **Old archived trips:** if storage or database nears 70%, offer to export and delete archived trips older than a year. Never delete without the admin choosing it.

## Alert levels

Check the usage pages monthly. At **70%** of any limit, do the next unshipped step that targets it. At **90%**, consider the paid tier for that service (Supabase Pro or Vercel Pro) rather than cutting features.

## Not doing

- Caching notes or summaries on Vercel: they are per user and change constantly, and they would risk showing one person's trip to another.
- Moving images to another host or CDN: adds a service and a key for a problem step 4 solves.
- Lowering the 1.5 s save or 100 ms live interval: they make typing feel instant and saving reliable; step 3 removes the waste instead.
