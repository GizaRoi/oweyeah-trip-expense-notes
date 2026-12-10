# OweYeah roadmap (v1)

Built from [flows.md](flows.md). Each phase ends in something that works and can be tried on a phone at 375px. Phases are in dependency order: each needs the ones before it.

## Phase 0: Foundation
- [x] Next.js (App Router, TypeScript, Tailwind), mobile viewport and safe areas
- [x] git, private GitHub repo
- [x] Supabase project (free tier), `.env.local`, Vercel project with preview deploys
- [x] Test runner (Vitest)
- [x] Branch conventions (docs/branches.md)

**Done when:** an empty app deploys to Vercel from a push.

## Phase 1: Parser and settle (no UI) ✅
The core of the app, as pure functions with tests. Everything later builds on this.
- `lib/parse.ts`: text → entries (expense / payment / refund / note / `?`), following "Note grammar" and "Entries across lines".
- `lib/settle.ts`: split (largest remainder) → balances → round to whole pesos, still adding up to zero → settle (exact matches first, then greedy). Balances under ₱1 count as settled.
- Every row of the "Test cases" section is a test.

**Done when:** all test cases pass.

## Phase 2: Login and trips (Flow 1) ✅
- Schema: `trips`, `members` (with `aliases`), `trip_access`, plus RLS.
- Google login, landing page `/`, empty `/trips`.
- `/trips/new`: title, member chips (space → `_`, reserved words, duplicates, at least 2), "Which one is you?".
- Basic trip list cards (title, member count).

**Done when:** you can log in, create a trip and see it in your list.

## Phase 3: Notepad and live summary (Flows 2 and 3, one person) ✅
- `trip_doc_updates` and `trip_doc_snapshots` tables; one Yjs doc per trip.
- CodeMirror 6 bound to `Y.Text`; a chip under each entry with how it was read.
- Summary below the editor: totals per person, transfers, the `?` banner, the "Settle up ↓" pill, "Show for" (picker).
- Offline with `y-indexeddb` and the offline badge.
- Desktop: editor and summary side by side.
- Not yet: opening a trip with no connection needs a service worker (Phase 9); a trip already open keeps working offline.

**Done when:** one person can log a whole trip on their phone, offline included, and get the transfers.

## Phase 4: Real-time collaboration (Flows 2 and 4) ✅
- Yjs provider over a private Supabase Realtime broadcast channel, batched about every 100ms.
- Live cursors with names (awareness).
- Collaborator invites `/invite/[code]` (single use, 7 days, for one member picked by the admin), roles, removing a collaborator.
- People page (`/trips/[id]/people`): who can edit, the admin's Invite and Remove, invites not used yet (with Cancel), "Which one is you?" for anyone not linked yet.
- Setup: run the migration, and turn off Realtime → Settings → "Allow public access" (public channels skip the policies).

**Done when:** two phones edit the same entry at once without losing text.

## Phase 5: Personal links and settling up (Flows 3 and 4) ✅
- `member_links` (token, opened), `payments` (marked payments, receipts, confirmed), `members.gcash` and `members.qrs`: GCash number and QR, bank QRs with a label (QR only, no account numbers); images in a private Storage bucket, signed URLs. Uploads: .jpg/.jpeg/.png only, content checked on the server (`checkImage()`), 4 MB, our own file names, location data stripped.
- `/m/[token]` (the viewer role): your transfers first, set GCash, the full summary and the notes read-only. (The phone remembering you moves to Phase 6, where the public link uses it.)
- Mark paid (with an optional receipt) → the server appends `lee paid jan 2739 (Dec 8, 3:40 PM)`; Confirm or Not received. Also on the trip page for logged-in members linked to a member.
- Sending links: status list, "Send to Gwen" in the share sheet, Show QR, the "not opened" banner, Reset link.

**Done when:** a member with no login can pay, upload a receipt, and the payee can confirm it.

## Phase 6: Sharing (Flow 4)
- Public link `/s/[token]`: toggle, regenerate, `get_trip_summary(token)` RPC.
- Share to GC: Link only (default) or Link + summary (snapshot with "As of…"; long expense lists cut off, transfers never; GCash numbers included).

**Done when:** pasting the link in Messenger opens a working summary with no login.

## Phase 7: Editor helpers and member management (Flows 2 and 4)
- Auto-quoting labels, the quiet ghost hint (a chip above the keyboard on mobile).
- Fix sheet for `?` entries → `overrides` map, ✎ mark, warning before an edit replaces the fix.
- Unknown name: "Add as member? / typo of…".
- Members: add (with the `split all` exclude question), rename (Yjs text rewrite and alias), merge, remove (blocked while in use).
- Reorder and delete with Undo.

**Done when:** a messy pasted note can be cleaned up without retyping it.

## Phase 8: Trip lifecycle (Flow 5)
- Trip list net per person ("You owe ₱1,989"), Active / Archived tabs.
- Archive (read-only), unarchive, "Everyone's even 🎉" state.
- Delete trip (type the title; cascades to doc rows and images), Leave trip, Delete account (blocked while admin).

**Done when:** a finished trip can be archived and a test trip deleted cleanly.

## Phase 9: Launch check
- Every screen at 375px and 360px, and inside Messenger's in-app browser.
- Link previews (Open Graph) for `/s/` and `/m/` links.
- Free-tier check: Realtime messages, database size, Storage.
- Keep-awake: a Vercel Schedule every 3 days that runs one tiny query, so Supabase's free tier doesn't pause the project between trips (it pauses after about a week idle).
- Make the repo public or not (it starts private).

## Later (not v1)
Paste from GC · Taglish keywords · LLM "Ask AI" in the fix sheet · "Edited by X" per entry · a "Plan updated" marker · virtualising very long notes · "You're Gwen?" on the public link (a phone that opened a personal link asks "Are you Gwen?") · lighter notes syncing (fewer Realtime messages against the free quota) · checking that uploads really are QR codes or receipts.
