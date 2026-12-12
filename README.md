# OweYeah

[![Tests](https://github.com/GizaRoi/oweyeah-trip-expense-notes/actions/workflows/test.yml/badge.svg)](https://github.com/GizaRoi/oweyeah-trip-expense-notes/actions/workflows/test.yml)

**Split trip expenses by writing them like a note.** Type `roi and jan paid bnb 20,000, split all` and OweYeah works out who owes whom, in the fewest transfers.

**Live:** [oweyeah.vercel.app](https://oweyeah.vercel.app) · **Demo trip, no sign-in:** [Siargao trip](https://oweyeah.vercel.app/s/d5d9d9d06fa54546bfc351dac7ed027fa469861b354b46ddbe735bfcdec2c1c9)

<p>
  <img src="docs/images/notes.jpg" width="250" alt="The notes: one expense per line, with a grey line under each showing how it was split">
  <img src="docs/images/settle-up.jpg" width="250" alt="Settle up: the fewest transfers, with the one you owe highlighted at the top">
  <img src="docs/images/public-link.jpg" width="250" alt="The public link anyone in the group chat can open without signing in">
</p>

Built for Filipino barkada trips: pesos, GCash, and a summary you can paste straight into the group chat.

## How it works

1. **Write the trip in a shared notepad.** One line per expense, using a small set of fixed rules. A chip under each line shows how it was read, and a `?` line says what to fix and puts the cursor there.
2. **Get the settle-up.** Balances are worked out in centavos, rounded to whole pesos so they still add up, and turned into the fewest transfers. No ₱0.37 transfers.
3. **Pay up.** Everyone else gets a personal link with no login. They see what they owe first, tap it for the receiver's GCash number or QR, pay in their own GCash or bank app, mark it as paid with a receipt, and confirm payments made to them.

## The note language

The notepad uses a small controlled language, read by a rule-based parser, not AI. The same text always means the same thing, reading it costs nothing, and it works offline.

| You write | It reads |
|---|---|
| `roi paid grab 300` | Roi paid ₱300 for grab, split among everyone |
| `roi and jan paid bnb 20,000` | Roi and Jan paid ₱10,000 each |
| `roi gwen paid beer 500 each` | Roi and Gwen paid ₱500 each, ₱1,000 total |
| `roi paid dinner 3000, only roi gwen lee` | Split among three people |
| `roi paid dinner 3000, except jan` | Everyone but Jan |
| `roi paid dinner 3000, gwen x2` | Gwen takes a double share |
| `roi paid dinner 3000, gwen half` | Gwen pays half, the rest split the other half |
| `roi paid for gwen ticket 200` | Roi covered Gwen's ticket |
| `lee paid jan 2739` | Lee paid Jan back |
| `roi refunded bnb 2000` | A deposit came back to Roi |

It also handles percentages, fractions such as `1/4`, fixed amounts (`gwen 200`), amounts like `1.5k`, and entries over several lines. The full grammar and its test cases are in [docs/flows.md](docs/flows.md).

## Features

- **Real-time collaboration.** Several people can type in the same notes at once, like Google Docs. Each trip is a [Yjs](https://yjs.dev) document synced over Supabase Realtime, and it keeps working without a signal.
- **Three roles:** admin, collaborator (signed in with Google) and viewer (personal link, no login). Access is enforced in the database with Row Level Security on every table.
- **Invite links** for collaborators, and **personal links** for everyone else, which can be regenerated if one leaks.
- **GCash and bank QR codes** for each member, shown wherever a transfer is shown. **Mark as paid** adds a line to the notes; the person paid confirms it.
- **Settle up in three cards:** what to pay (the transfers you owe first and highlighted), the breakdown, and how people pay you.
- **A public share link** and a **Share to GC** text summary.
- **A guide** (`?` button): how it works, then how to write it, with examples you can add to the notes.
- **Settings per device:** theme (System, Light, Dark, Pink), notes font and notes text size.
- **Installable** to the home screen, and works offline once a trip is open.
- **Trip archive and delete**, and account deletion.

## Tech stack

Next.js (App Router), React, TypeScript, Supabase (Postgres, Row Level Security, Realtime, Storage, Google sign-in), Yjs, CodeMirror, Tailwind CSS, Vitest, Vercel.

## Engineering highlights

- **Live collaborative editing without a sync server.** Each trip's notes are one [Yjs](https://yjs.dev) CRDT document. Edits go over a private Supabase Realtime broadcast channel (Row Level Security on `realtime.messages` decides who may join), batched every 100 ms with the cursor in the same message. Each device saves only its own edits, keeps a copy in IndexedDB for offline use, and trades state vectors on reconnect so offline edits reach everyone. See [live.ts](app/trips/%5Bid%5D/live.ts) and [lib/doc.ts](lib/doc.ts).
- **The notes are the database.** Expenses are never stored: they're parsed from the text on every change by a rule-based parser (no AI), so the notes and the numbers can't drift apart. Lines it can't read get a `?` and a Fix sheet that rewrites them. See [lib/parse.ts](lib/parse.ts).
- **Money that always adds up.** Amounts are integer centavos. Splits use the largest-remainder method, balances are rounded to whole pesos while still summing to zero, and the settle step finds the fewest transfers (exact matches first, then greedy). Anything under ₱1 counts as settled. See [lib/settle.ts](lib/settle.ts).
- **Security in the database, not just the UI.** Every table has Row Level Security. People without an account act through a personal-link token, checked by server actions before the server-only secret key is used ([app/pay/actions.ts](app/pay/actions.ts)). Uploads are checked by their real file content, stored under our own names and served through HMAC-signed links ([lib/image.ts](lib/image.ts), [lib/img-link.ts](lib/img-link.ts)). Raw database errors never reach the screen ([lib/errors.ts](lib/errors.ts)). Schema and policies: [supabase/migrations](supabase/migrations).
- **Built to stay free.** The server folds old note edits into a snapshot (with a conditional write so two devices can't clobber it), images are cached by the browser for a week, and limits are measured against Supabase's and Vercel's free tiers. See [docs/optimization.md](docs/optimization.md).
- **Tested where it counts:** about 290 Vitest tests for the parser, the money math, member renames and the sync helpers, run with type checks and lint on every push.

## Run it locally

You need Node.js and a free [Supabase](https://supabase.com) project with Google sign-in turned on (Authentication → Sign In / Providers → Google, and `http://localhost:3000/**` under URL Configuration → Redirect URLs). In Realtime → Settings, turn off "Allow public access" so trip channels stay private.

```bash
npm install
cp .env.example .env.local   # fill in from Supabase → Project Settings → API Keys
npx supabase link            # connect to your Supabase project
npx supabase db push         # apply the migrations in supabase/migrations
npm run dev                  # http://localhost:3000
```

Other scripts: `npm test` (Vitest), `npm run lint`, `npm run build`.

## Docs

- [docs/flows.md](docs/flows.md): user flows, the full note grammar, and how data and sync work
- [docs/roadmap.md](docs/roadmap.md): what's built, phase by phase, and what's next
- [docs/optimization.md](docs/optimization.md): staying inside the Supabase and Vercel free tiers
- [docs/strengths-weaknesses.md](docs/strengths-weaknesses.md): how it compares with other expense splitters
- [docs/branches.md](docs/branches.md): branch rules
