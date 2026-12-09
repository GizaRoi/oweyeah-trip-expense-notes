# Strengths and weaknesses

Where OweYeah stands against other expense splitters, as of December 2026.

**In one line:** you write the trip like a note in the GC, and the app reads it with fixed rules, not AI. Nobody else found does both.

## Competitors

| Group | Apps | How they work |
|---|---|---|
| Notepad look | SplitHaus (iPad, roommates) | A notepad of who owes what for a household. No sign that it reads typed sentences. |
| AI reads a sentence | SaySplit, SplitBot (WhatsApp), Tab (Telegram), Splitr, HippoSplit, Supasplit (voice), Settl, SplitFast (not launched) | One expense per chat message or voice note; an AI model turns it into a split and you confirm it. |
| Built for Filipino groups | Hati, Ambagan PH, Barkada Settle, Halfsie | Forms. Hati opens GCash or Maya with the receiver's number copied. |
| Classic | Splitwise, Tricount, Splid, Settle Up | Forms, established, large user bases. |
| Notepad calculators | Soulver, Numi | Free-text math in a note, nothing about who owes whom. |
| Plain-text accounting | Ledger, hledger, Beancount | Strict typed formats for one person's books, for technical users. |

## Strengths

1. **It's how people already write it.** Barkadas already keep a running note or a GC message: `grab 500 roi paid`. The app keeps that habit instead of replacing it with a form per expense.
2. **No AI, so no AI bill.** The rules are a small controlled language (`roi paid grab 500, split all, lee 200`) that takes a minute to learn. Reading it costs nothing, so the app can stay free with no subscription to pay for. AI apps pay per message, so they end up charging monthly, and that's one more subscription to track (probably in your notes app).
3. **The same text always means the same thing.** No AI guesses, no "did it get that right?". The chip under each line shows exactly how it was read, and `?` lines say what to fix and put the cursor there.
4. **Works offline.** Reading the notes happens on the phone, so logging during a trip with no signal works. AI apps need a connection to understand anything.
5. **Edit many entries at once.** It's text: fix a name, paste a list, reorder lines, add a clause to three expenses. Forms and chat bots make you edit one expense at a time.
6. **Fewest transfers, in whole pesos.** Balances are rounded so they still add up, and anything under ₱1 counts as settled. No ₱0.37 transfers.
7. **Built for the Philippines.** Pesos, GCash (Phase 5), barkada-sized groups, Messenger and Viber sharing, and the GC summary format people already write by hand.
8. **No login for most people.** Only whoever writes the notes signs in. Everyone else gets a personal link to see what they owe, mark paid and confirm payments.
9. **Shared notes** (Phase 4). Several people can type in the same notes at once, like Google Docs. None of the competitors found do this.
10. **Free to run.** Supabase, Vercel and Realtime free tiers, so there's no cost pressure to charge.

## Weaknesses

1. **There's something to learn.** People have to pick up the note rules. Someone who types `grab 500` with no payer gets a `?`. The chips, fix hints and typo fixes help, but a form or an AI chat needs no learning at all.
2. **It doesn't understand everything.** Phrasing outside the rules (`roi covered the grab`, Taglish like `nagbayad si roi`) isn't read. AI apps accept almost any wording. Taglish keywords are planned for later.
3. **Not ready yet.** Live sync between phones (Phase 4), GCash and personal links (Phase 5) and sharing (Phase 6) aren't built. Today it's one person logging.
4. **No receipt scanning.** Most AI apps read a photo of a receipt. Not planned for v1.
5. **The notepad is less obvious on a small screen.** Tapping through a form is easier to discover than typing a sentence. The empty notes page needs a good example and hints (Phase 7).
6. **Unknown brand, and the name is changing.** Splitwise and Tricount are known; Hati and Ambagan PH already target barkadas.
7. **No payments inside the app.** Settling still happens in GCash; the app only shows who to pay and the number. Same as most competitors; Hati makes it one tap.
8. **Web only.** No App Store or Play Store listing, which is where people search for apps. It can be added to the home screen, but few people know how.

## Threats

- **AI apps get cheaper and better every month.** Their weak spots today (cost, mistakes, needing a connection) may shrink. Answer: lean on what fixed rules give that AI can't: reading the same every time, free, offline, editing many lines at once, and shared notes.
- **Hati and Ambagan PH own "barkada + GCash".** GCash settling (Phase 5) has to be at least as smooth as Hati's.
- **Splitwise adds a notes mode.** Unlikely soon, but they have the users.

## Naming

**Decision: keep OweYeah.** Checked in December 2026:

| Name | Who else uses it | Verdict |
|---|---|---|
| **OweYeah** | No app or company found. `oweyeah.com` is parked for sale at a domain reseller; `oweyeah.app`, `.ph` and `.co` are free. | Keep |
| OweNote | A live IOU tracker at owenote.vercel.app ("Track Money Owed Between People"). Same name, same idea. "OweNote PH" doesn't change that. | Dropped |
| OweYa | Oweya, a ride-sharing-by-favors app on the App Store (oweya.us). Same spelling, nearby idea. | Dropped |
| OweNoted | Nothing found; all checked domains free. | Backup if OweYeah ever has a problem |

Before a public launch: register a domain (`oweyeah.app` or `oweyeah.ph`), search IPOPHL and WIPO for "OweYeah", and consider filing it with IPOPHL (software and app classes). A quick check by a trademark lawyer is worth it before charging money.

This is general information, not legal advice.

## Sources

Competitor details come from each app's own page or store listing, found by web search; none of the apps were installed or tested, and the search covered mostly US results, so smaller Philippine apps may be missing.
SplitHaus · SaySplit · SplitBot · Tab · Splitr · HippoSplit · Supasplit · Settl · SplitFast · Hati · Ambagan PH · Barkada Settle · Halfsie · Splitwise · Tricount · Soulver.
