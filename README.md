# OweYeah

**Split trip expenses by writing them like a note.** Type `roi and jan paid bnb 20,000, split all` and OweYeah works out who owes whom, in the fewest transfers.

**Live:** [oweyeah.vercel.app](https://oweyeah.vercel.app)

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

## Engineering notes

- **Money is integer centavos everywhere.** Splits use the largest-remainder method, so leftover centavos are shared out fairly and every split adds up exactly. See [lib/settle.ts](lib/settle.ts).
- **Entries are never stored.** The notes are the source of truth, and entries are parsed from the text each time, so nothing can get out of sync. See [lib/parse.ts](lib/parse.ts).
- **The money math, the parser and the sync helpers are pure functions with unit tests:** about 290 Vitest tests, mostly in [lib/](lib/).
- **The secret Supabase key is server-only.** It's read in one place ([lib/supabase/admin.ts](lib/supabase/admin.ts)) and used only after the app has checked who may act.
- **Raw database errors are never shown.** Only messages the SQL raises on purpose reach the user; everything else becomes a generic line ([lib/errors.ts](lib/errors.ts)).
- **Uploads are checked on the server:** JPEG or PNG only, file content that matches the extension, a 1 MB limit, stored under the app's own name ([lib/image.ts](lib/image.ts)) and served through `/img` with links the server signs after its own access check ([lib/img-link.ts](lib/img-link.ts)).
- **Stays inside free tiers:** old note edits are folded into a snapshot by the server, typing is batched, and images are cached by the browser for a week. See [docs/optimization.md](docs/optimization.md).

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
