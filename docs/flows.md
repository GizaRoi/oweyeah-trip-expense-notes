# OweYeah: user flows (v1)

Mobile-first: phones during the trip, one column, thumb-reachable actions at the bottom. Desktop shows the editor and the summary side by side.

## Decisions so far

| Topic | v1 |
|---|---|
| GCash and bank QR | Optional per member: a GCash number and/or QR image, plus bank (or Maya) QR images, each with a short label ("BPI", "Maya"). Banks are QR only: payers scan them in their bank app, so there are no account numbers to type or show. Set by the member from their personal link (or by the admin). Shown everywhere a transfer is shown: the trip, personal links, the public `/s/` link and the Share to GC text. People in the PH share these openly to get paid. |
| Currency | PHP only. |
| Uneven splits | Grammar below: `xN`, `%`, fraction words, `n/d` fractions, exact amounts, `except`. |
| Access | Three roles, each able to do everything below it: **admin** > **collaborator** (logged in, write the notes) > **viewer** (any member, through their **personal link**, no login: read the notes and summary, mark as paid with a receipt, confirm payments to them, set their GCash). See Roles in section 4. |
| Edit history | Stored only: every `trip_doc_updates` row keeps who and when. No "edited by X" per entry in v1 (see Still open). |

Schema additions: `members.link_token text unique` (personal link, regenerable), `members.link_opened_at timestamptz`, `members.gcash_number text`, `members.gcash_qr_path text`, `members.gcash_updated_at timestamptz` (private Supabase Storage bucket). Trip roles get signed URLs; the public link's server page signs them too, since it has no login.

---

## Note grammar

An entry is one or more lines (see "Entries across lines"). Each clause marks its own start, so punctuation is optional. Names and words are case-insensitive.

```
<payers> {paid <label> <amount>} [<who splits>] [<adjustment>]...
          └ any order, all three required ┘
```

**A new expense needs all four:** member(s) first, then `paid`, a label and an amount in any order. The label is required so every expense says what it was for. If one is missing, the line gets a `?` saying what's missing ("Add what this was for").

| Line | Read as |
|---|---|
| `roi paid grab 300` · `roi paid 300 grab` · `roi grab paid 300` · `roi grab 300 paid` | Roi paid ₱300 grab |
| `roi paid 300` | `?` no label |
| `roi grab 300` | note (no `paid`) |
| `grab roi paid 300` | `?` must start with the payer |

**Member names** are one word, no spaces: `jan_paolo`, not `Jan Paolo` (the member form turns a space into `_` as you type).

**Payers:** the member names at the start of the line. `roi` · `roi and jan` · `roi, jan and gwen` · `roi & jan` · `roi jan` (names next to each other = joint payers, `and` or `&` optional). Several payers split the amount paid equally, unless `each` follows the amount: then every payer paid that amount (`roi gwen paid beer 500 each` → ₱1,000 total, ₱500 each). `each` can go anywhere in the payment part (`roi gwen paid 500 each beer` · `roi gwen each paid beer 500`), never in a later clause. `each` with one payer → `?`. If they paid different amounts, write two lines.

**Repayment** (fixed order): `<payer> paid <payee> <amount> [label]`, e.g. `lee paid jan 2739`. The label is optional for repayments; "Mark as paid" writes this form. The parser checks for this first: a member name right after `paid` always means a repayment, never an adjustment.
- Math: stored as `kind: 'payment'`, payer Lee ₱2,739, split Jan fixed ₱2,739. Lee's debt and Jan's credit both drop by ₱2,739. "Roi paid for Gwen's ₱200 ticket" works out the same, so `roi paid gwen 200 ticket` is correct either way.
- One payee. One payer, or several with `each`: `lee jan paid roi 500 each` → Lee → Roi ₱500 and Jan → Roi ₱500. Without `each` the amount is divided equally, same as joint payers on an expense: `lee jan paid roi 500` → Lee → Roi ₱250 and Jan → Roi ₱250 (odd centavos via largest remainder). Unequal repayments are separate entries (`lee paid roi 300` + `jan paid roi 200`). `lee paid lee 500`, or a split clause/adjustment after a repayment → `?`.

| Line | Read as |
|---|---|
| `lee paid jan 2739` | repayment, Lee → Jan |
| `lee jan paid 2739 grab` | Lee and Jan paid ₱2,739 grab together |
| `lee jan paid 2739` | `?` joint expense with no label |

**Refund** (money coming back, e.g. a deposit returned): `refund` or `refunded` takes the place of `paid`; `got` is optional. The member(s) first are who received the money. Label and amount required, any order, like an expense.
- `roi refunded bnb 2000` · `roi got refund bnb 2000` · `roi bnb refund 2000` → Roi received ₱2,000 back, split all: each share drops by ₱400 and Roi's "paid" drops by ₱2,000.
- Split clauses and adjustments work the same as on an expense. A refund doesn't know which expense it belongs to, so write the same split as the original: `roi refunded bnb 2000 only roi gwen lee`.
- Stored as `kind: 'refund'`: split like an expense, then the signs are reversed in the balances.
- A member right after `refund`/`refunded` (`roi refunded gwen 200`) → `?` "Use `paid` for paying someone back". `paid` and `refund` in one entry → `?`.

**Covering someone** (`paid for <members>`): a shortcut for `only <members>`. It's an expense, so the label is required.
- `roi paid for gwen ticket 200` = `roi paid ticket 200 only gwen`
- `roi paid for gwen lee ticket 400` = `… only gwen lee`
- `roi paid for gwen 200` → `?` "Add what this was for"; `roi paid gwen 200` (no `for`) is a repayment.
- Plus another split clause (`roi paid for gwen ticket 200 except lee`) → `?` (two split clauses).
- `for` followed by anything other than a member name is plain filler before the label (`paid 500 for bnb`).
- `each` still means each *payer*: `roi gwen paid for lee ticket 200 each` → ₱400 total, all Lee's. With one payer, `roi paid for gwen lee ticket 200 each` → `?` "`each` means each payer paid that amount. Write the total (400)."

**Label:** either quoted or bare.
- **Quoted** (`"dinner with gwen"`): anything goes inside, member names and keywords included. The editor adds the quotes for you (see the editor flow). Smart quotes `“ ”` count as `"`.
- **Bare** (pasted text, or typed without quotes): any words that aren't the payers, `paid`, the amount or a split keyword. The rest of this paragraph is about bare labels.

Bare labels: If `paid` sits in the middle, the label words are joined (`roi grab paid taxi 300` → "grab taxi"). `for` is optional (`paid 500 for bnb`). A label can't contain a member name (`roi grab paid jan 300` → `?`) or a split keyword (`all-you-can-eat` needs the hyphen). Tokens with a hyphen or slash (`7-11`, `7/11`) are labels. Punctuation inside a label is kept: `mt. pulag tour`, `table, fee`. The label ends where the first clause starts.

**Amount:** exactly one plain number, written without spaces: `500` · `20,000` · `20k` · `1.5K` · `499.50` · `₱500` · `P500` · `p500` · `php500` · `PHP500` · `500php` · `500p`. With a space (`₱ 500`, `500 pesos`) → `?` "Remove the space". Two plain numbers (`roi paid room 204 2000`) → `?`. A number right after a member name belongs to that name, not the amount: `roi paid 500 grab gwen 200` = ₱500, Gwen's share ₱200.

**`paid`:** exactly once, in the payment part (before the first clause). `roi grab 300 split all paid` → `?`.

**Punctuation is optional.** After the payment part, a clause starts at:
- a split keyword (`split` `only` `except` `all`), or
- a member name followed by a value (`gwen x2`, `lee 200`, `jan half`, `gwen 1/2`).

Labels can't contain member names or keywords, so the start of a clause is always clear. Commas, semicolons and `. ` are ignored, except a comma between digits, which is a thousands separator (`15,000`). These all read the same:

```
roi paid 500 grab, split all, gwen x2, jan half
roi paid 500 grab. split all. gwen x2. jan half
roi paid 500 grab; split all; gwen x2; jan half
roi paid 500 grab split all gwen x2 jan half
```

| Line | Read as |
|---|---|
| `roi, jan, lee paid 15000 table fee` | Roi, Jan and Lee paid ₱15,000 table fee |
| `roi, jan, paid 15000 table fee` | Roi and Jan paid (stray comma ignored) |
| `roi paid 3000 mt. pulag tour` | label "mt. pulag tour" |
| `roi paid 500 grab only gwen, lee, jan` | split among Gwen, Lee and Jan |
| `roi paid 500 grab, gwen, lee 200` | `?` "gwen" alone isn't a clause (write `only gwen lee 200` or `split all lee 200`) |

A new line is the only separator that matters: it can end an entry (rules below).

**Entries across lines:** one entry can span several lines.
- A line containing `paid` starts a new entry.
- A line right below an entry that starts with a clause keyword (`split` `only` `except` `all`) or is a name and a value (`lee 200`, `lee x2`, `lee half`) continues that entry. Only the start decides: a mistake later in the line (`only gwen marco`) stays with the entry and shows as `?`, so the split is never silently lost. A line right under an entry that starts with a non-member and a value (`marco 200`, `Day 2`) stays a note, with an amber "Note, or a split for “marco”?" and an **It's a note** button that adds `# ` to the line. If it was a split, fix the name instead.
- Any other line that starts with a member name and an amount (`jan 300 sunscreen` under an entry, or `lee 200` after a blank line or a note) → `?` "Missing `paid`?". It's probably money, so it's flagged rather than dropped as a note. A name followed by a non-amount (`jan room 204`) is still a note.
- A blank line always ends an entry.
- A line starting with `#` is always a note, whatever follows (`# lee 2 bags`, `# roi paid 500 grab` to park a draft). `#` later in a line is ordinary text (`room #204`, `room #vip`).
- **Comments** go in parentheses, anywhere in a line: `roi paid grab 500 (airport run)`, `lee 1/2 (lakas uminom)`. The parser ignores them; the editor shows them grey. An unclosed `(` runs to the end of the line. A `(` inside a quoted label is text (`"dinner (bday)"`). A line that's only a comment is a note. Parentheses are easy to reach on phone keyboards (first symbols page) and are how people already write side notes.
- Any other line (e.g. `Day 2`, `jan room 204`) is a plain note on its own.

```
roi paid 500 grab          ← entry 1
split all                  ← continues entry 1

roi paid 500 grab          ← entry 2
split all
lee 200                    ← continues entry 2: Lee's share is ₱200

roi paid 500 grab. split all   ← entry 3 (has "paid")
roi paid 500 grab. split all   ← entry 4 (has "paid", so a new entry even without a blank line)
lee 200 paid                   ← `?`: new entry (has "paid") but no label
Day 2                          ← note
split all                      ← `?`: orphan clause (the line above isn't an entry)
```

Entries aren't stored; they're re-derived from the notepad text on every change (see Data and sync).

**Who splits** (one clause, default `split all`):

| Clause | Meaning |
|---|---|
| `split all` / no clause | every member |
| `only a b c` | just those people; the payer is included only if listed |
| `all except a b` / `except a b` | every member minus those |

`split` is an optional lead-in for any of them: `split all except lee` = `split except lee` = `except lee`; `split only roi gwen` = `only roi gwen`.

**Adjustments** (any number, anywhere after the payment part, including inside the split clause):

Inside `split all` and `only`, a name followed by a value is an adjustment; a bare name is just a list member.
- `split all lee 500` = Lee pays ₱500, the rest is split among everyone else
- `only roi gwen lee 500` = Roi, Gwen and Lee are in; Lee pays ₱500.
- Inside `except`, a name followed by a value is contradictory (excluded but adjusted) → `?`.

| Written | Meaning | Stored as |
|---|---|---|
| `gwen x2` · `gwen 2x` · `gwen double` · `gwen twice` · `gwen triple` | counts as 2 (3) people | `weight` |
| `gwen 50%` · `gwen takes 50%` · `gwen 50% share` | fixed share of the total | `fixed` |
| `gwen half` · `gwen quarter` · `gwen third` · `gwen two thirds` · `gwen three quarters` (filler words `takes`, `a`, `one` are optional: `gwen takes a quarter`) | same as % | `fixed` |
| `gwen 1/2` · `gwen 3/4` · `gwen takes 2/3` | same as %. Must be a proper fraction (0 < top < bottom). `1/1`, `4/4`, `5/4`, `0/2` and `x/0` → `?` | `fixed` |
| `gwen 200` · `gwen takes 200` | fixed peso amount | `fixed` |

Fixed shares come off first. The rest is split by weight (default 1) among people without a fixed share. A % or fraction becomes centavos when parsed (`round(total × pct)`), so the `Expense` shape doesn't change.

**Rules:**
- If an adjustment names someone outside the split, it adds them (`only gwen jan, lee 100` → lee is in).
- Fixed shares > total, % > 100, or fixed shares that don't cover the total with nobody left to take the rest → `?`.
- Unknown name → `?` plus "Add marco as a member?"
- The same person adjusted twice (`gwen 200 gwen x2`) → `?`.
- Two split clauses (`only gwen lee except jan`) → `?`.
- Weights can be decimals (`gwen x1.5`). `gwen x0` → `?` (use `except gwen`).
- Percents can be decimals (`gwen 33.3%`).
- Amount `0` or negative → `?`.
- A quote opened and never closed (pasted `roi paid "dinner 800`) runs to the end of the line, so there's no amount → `?`.
- A quoted label plus bare words (`roi paid "dinner" at mall 800`) → one label, "dinner at mall".
- A line with no `paid` that isn't continuing an entry → plain note.

**Reserved words** (a member name can't be one of these; it's blocked when the member is added):
`paid` `refund` `refunded` `got` `and` `each` `for` `split` `all` `only` `except` `takes` `share` `a` `one` `two` `three` `half` `quarter` `quarters` `third` `thirds` `double` `twice` `triple`
Also not allowed as names: anything that looks like a number or modifier (`500`, `20k`, `₱500`, `50%`, `1/2`, `x2`, `2x`).

## Test cases

Every case from this doc in one place, the source for the parser tests. The tables in the sections above explain the rules; when they disagree, this table wins. Members: roi gwen jan lee shawn. `⏎` = new line, `⏎⏎` = blank line. `*` = largest remainder: centavos differ by at most 1 so the total is exact.

**Payment part**

| Line | Expected |
|---|---|
| `roi paid grab 300` | Roi paid ₱300 "grab", 5 × ₱60 |
| `roi paid 300 grab` · `roi grab paid 300` · `roi grab 300 paid` | same as above |
| `roi paid 300` | `?` no label |
| `roi grab 300` | note (no `paid`) |
| `grab roi paid 300` | `?` must start with the payer |
| `roi grab paid taxi 300` | label "grab taxi" |
| `roi paid 500 for bnb` | label "bnb" |
| `roi grab paid jan 300` | `?` (a repayment is `roi paid jan 300 grab`) |
| `roi paid 7-11 150` | label "7-11" |
| `roi paid 3000 mt. pulag tour` | label "mt. pulag tour" |
| `roi paid "dinner with gwen" 800` | label "dinner with gwen", 5 × ₱160 |
| `roi paid “dinner with gwen” 800` | same (smart quotes) |
| `roi paid "dinner" at mall 800` | label "dinner at mall" |
| `roi paid "dinner 800` | `?` unclosed quote, no amount |
| `roi paid room 204 2000` | `?` two amounts |
| `roi paid grab ₱ 500` · `roi paid grab 500 pesos` | `?` "Remove the space" |
| `roi paid grab 20k` · `20K` · `20,000` · `₱20000` · `P20000` · `p20000` · `php20000` · `PHP20000` · `20000php` · `20000p` | ₱20,000 |
| `roi paid grab 1.5k` · `roi paid grab 499.50` | ₱1,500 · ₱499.50 |
| `roi paid grab 0` · `roi paid grab -500` | `?` |
| `roi grab 300 split all paid` | `?` `paid` after a clause |
| `roi paid grab 300 paid` | `?` `paid` twice |
| `roi, jan, lee paid 15000 table fee` · `roi, jan, paid 15000 table fee` | see Payers |

**Payers and `each`**

| Line | Expected |
|---|---|
| `roi and jan paid bnb 2000` · `roi jan paid bnb 2000` | Roi ₱1,000 + Jan ₱1,000 paid, 5 × ₱400 |
| `roi, jan, lee paid 15000 table fee` | 3 × ₱5,000 paid, 5 × ₱3,000 |
| `roi, jan, paid 15000 table fee` | Roi ₱7,500 + Jan ₱7,500 paid (stray comma) |
| `roi gwen paid beer 500 each` · `roi gwen paid 500 each beer` · `roi gwen each paid beer 500` | Roi ₱500 + Gwen ₱500 = ₱1,000, 5 × ₱200 |
| `roi paid beer 500 each` | `?` `each` needs 2+ payers |
| `roi gwen paid beer 500 only roi gwen each` | `?` `each` after a clause |

**Repayments**

| Line | Expected |
|---|---|
| `lee paid jan 2739` | Lee → Jan ₱2,739 |
| `lee paid jan 2739 grab` | same, label "grab" |
| `roi paid gwen 200` | Roi → Gwen ₱200 |
| `lee jan paid roi 500` | Lee → Roi ₱250 · Jan → Roi ₱250 |
| `lee jan paid roi 500.01` | Lee → Roi ₱250.01 · Jan → Roi ₱250.00 |
| `lee jan paid roi 500 each` | Lee → Roi ₱500 · Jan → Roi ₱500 |
| `lee jan paid 2739 grab` | joint expense (not a repayment), 5 × ₱547.80 |
| `lee jan paid 2739` | `?` joint expense, no label |
| `lee paid lee 500` | `?` |
| `lee paid jan gwen 500` | `?` one payee only |
| `lee paid jan 500 split all` | `?` no split clause on a repayment |

**Covering (`paid for`)**

| Line | Expected |
|---|---|
| `roi paid for gwen ticket 200` | expense, Gwen ₱200 |
| `roi paid for gwen lee ticket 400` | Gwen ₱200 · Lee ₱200 |
| `roi gwen paid for lee ticket 200 each` | ₱400 total, Lee ₱400 |
| `roi paid for gwen 200` | `?` no label |
| `roi paid for gwen ticket 200 except lee` | `?` two split clauses |
| `roi paid for gwen lee ticket 200 each` | `?` "Write the total (400)" |

**Refunds**

| Line | Expected |
|---|---|
| `roi refunded bnb 2000` · `roi got refund bnb 2000` · `roi bnb refund 2000` | Roi received ₱2,000 back; Roi paid −₱2,000, 5 × −₱400 |
| `roi refunded bnb 2000 only roi gwen lee` | 3 × −₱666.67* |
| `roi refunded gwen 200` | `?` "Use `paid`" |
| `roi paid refund bnb 2000` | `?` `paid` and `refund` together |

**Who splits** (all on `roi paid grab 500`)

| Clause | Expected |
|---|---|
| *(none)* · `split all` | 5 × ₱100 |
| `only roi gwen jan lee shawn` | 5 × ₱100 |
| `only gwen jan lee shawn` | 4 × ₱125, Roi ₱0 |
| `except lee` · `all except lee` · `split except lee` · `split all except lee` | 4 × ₱125, Lee ₱0 |
| `split only roi gwen` · `only roi gwen` | 2 × ₱250 |
| `only gwen, lee, jan` | 3 × ₱166.67* |
| `only gwen lee except jan` | `?` two split clauses |
| `only marco` | `?` "Add marco as a member?" |

**Adjustments** (all on `roi paid grab 500`)

| Clause | Expected |
|---|---|
| `gwen x5` | Gwen ₱277.78 · 4 others ₱55.55–55.56* |
| `gwen x2` · `gwen 2x` · `gwen double` · `gwen twice` | Gwen ₱166.67 · 4 others ₱83.33* |
| `gwen x1.5` | Gwen ₱136.36 · 4 × ₱90.91 |
| `gwen x0` | `?` use `except gwen` |
| `roi 50%` · `roi half` · `roi takes 50%` · `roi 50% share` · `roi 1/2` · `roi 2/4` | Roi ₱250 · 4 × ₱62.50 |
| `gwen takes a quarter` · `gwen 1/4` · `gwen 25%` | Gwen ₱125 · 4 × ₱93.75 |
| `gwen 33.3%` | Gwen ₱166.50 · 4 × ₱83.37–83.38* |
| `gwen 3/4` | Gwen ₱375 · 4 × ₱31.25 |
| `gwen 5/4` · `gwen 1/1` · `gwen 4/4` · `gwen 0/2` · `gwen 2/0` | `?` |
| `gwen 200` · `gwen takes 200` | Gwen ₱200 · 4 × ₱75 |
| `gwen x2 jan half` | Jan ₱250 · Gwen ₱100 · 3 × ₱50 |
| `gwen half jan half` | Gwen ₱250 · Jan ₱250 · 3 × ₱0 |
| `gwen half jan 300` | `?` fixed shares over the total |
| `gwen 60% jan 50%` | `?` over 100% |
| `only gwen gwen 200` | `?` ₱300 left with nobody to take it |
| `gwen 200 gwen x2` | `?` Gwen adjusted twice |
| `only gwen lee jan x5` | Gwen ₱71.43 · Lee ₱71.43 · Jan ₱357.14 |
| `only gwen jan, lee 100` | Lee ₱100 (added) · Gwen ₱200 · Jan ₱200 |
| `except lee 500` | `?` excluded and adjusted |
| `gwen, lee 200` | `?` "gwen" alone isn't a clause |

**Adjustments on a ₱1,000 grab** (`roi paid grab 1000 …`)

| Clause | Expected |
|---|---|
| `split all lee 500` | Lee ₱500 · 4 × ₱125 |
| `only roi gwen lee 500` | Lee ₱500 · Roi ₱250 · Gwen ₱250 |

**Punctuation**: these four give the same result as `gwen x2 jan half` above.

| Line |
|---|
| `roi paid 500 grab, split all, gwen x2, jan half` |
| `roi paid 500 grab. split all. gwen x2. jan half` |
| `roi paid 500 grab; split all; gwen x2; jan half` |
| `roi paid 500 grab split all gwen x2 jan half` |

**Entries across lines**

| Text | Expected |
|---|---|
| `roi paid 500 grab⏎split all` | 1 entry, 5 × ₱100 |
| `roi paid 500 grab⏎split all⏎lee 200` | 1 entry, Lee ₱200 · 4 × ₱75 |
| `roi paid 500 grab⏎⏎lee 200` | 1 entry (5 × ₱100) + `?` "Missing `paid`?" |
| `Day 2⏎lee 200` | note + `?` "Missing `paid`?" |
| `roi paid 500 grab. split all⏎roi paid 500 grab. split all` | 2 entries |
| `roi paid 500 grab⏎jan paid 300 sunscreen` | 2 entries |
| `roi paid 500 grab⏎lee 200 paid` | 1 entry + `?` (no label) |
| `roi paid 500 grab⏎jan 300 sunscreen` | 1 entry + `?` "Missing `paid`?" |
| `roi paid 500 grab⏎only gwen marco` | 1 entry, `?` "Add marco as a member?" |
| `Day 2` · `jan room 204` | note |
| `# lee 2 bags` · `# roi paid 500 grab` | note (forced) |
| `roi paid grab 500 (airport run)` · `roi paid (sorry late) grab 500` · `roi paid grab 500 (airport` | Roi paid ₱500 "grab" (comment ignored) |
| `shawn paid 4000 extra jaeger, lee 1/2 (lakas uminom)` | comment ignored |
| `roi paid room #204 2000` · `roi paid room #vip 2000` | label "room #204" / "room #vip" |
| `roi paid "dinner (bday)" 800` | label "dinner (bday)" |
| `roi paid grab (500)` | `?` no amount (it's in the comment) |
| `roi paid 500 (lakas)` | `?` no label (the comment doesn't become one) |
| `roi paid 500 grab⏎split all (jan wasn't there)⏎lee 200` | 1 entry, Lee ₱200 · 4 × ₱75 |
| `(rest day)` | note |
| `roi paid 500 grab⏎# lee 200` | 1 entry (5 × ₱100) + note |
| `Day 2⏎split all` | note + `?` orphan clause |

**Member names** (the member form, not the parser)

| Typed | Expected |
|---|---|
| `jan paolo` | becomes `jan_paolo` as you type |
| `All` · `each` · `refund` · `500` · `x2` · `1/2` | blocked, reserved |
| `lee` when `lee` exists | blocked, duplicate |

---

## 1. First login → create trip

1. **Landing `/`**: one line on what it does, a sample settle card, and "Continue with Google".
2. **Google OAuth** → back to `/trips`. If the user came from an invite link, go back to `/invite/[code]` instead.
3. **Empty `/trips`**: "No trips yet" and a big "New trip" button.
4. **`/trips/new`**, one screen:
   - Title (placeholder "BnB Staycation 12/2026").
   - Members: one input. Enter or comma turns the name into a chip (removable); a space becomes `_` as you type (`jan paolo` → `jan_paolo`). Pasting a list split by commas or new lines makes several chips.
   - "Which one is you?": tap a chip to link it to your account. Optional; you can claim it later.
   - Create → `/trips/[id]` with the editor focused.

**Edge cases:** duplicate names (block, highlight the duplicate) · reserved word as a name (block: "\"All\" is a keyword, try a nickname like \"Allan\"") · a name with spaces (space → `_` live) · fewer than 2 members (block) · no title (default "Trip, Dec 8").

## 2. Note editor `/trips/[id]`

**Typing**
- It looks like a notes page: one textarea per entry, growing as you type. Enter adds a line inside the entry. Enter on an empty last line (a blank line) starts a new entry below. Typing a new `… paid …` line inside an entry splits it into two. Backspace at the start of an entry merges it into the one above.
- The entry is parsed on every keystroke (rules, in the browser). It saves debounced (~600 ms) and on blur, with status ok/needs_review/note. The chip sits under the entry's last line.
- The chip shows how the entry was read: `Roi paid ₱500 · 5 × ₱100`. A note gets no chip. Unparsed or ambiguous entries get a `?` chip.
- Pasting many lines → grouped into entries by the rules above, in one batch insert. Pasted labels stay bare (no quotes added).
- **Typing help.** `(` adds its `)` with the cursor inside, and typing `)` steps over it. A misspelled `paid` right after the payers (`roi pay`, `roi pays`, `roi & gwen payed`, `piad`, `pd`…) becomes `paid` when the word ends (space or punctuation); Undo puts it back. Never inside a comment, a quote or a `#` line, and only from a fixed list, so `said` or `raid` stay.
- ~~**Auto-quoting the label.**~~ Dropped: bare labels work, and the Fix sheet quotes a label when it has to. The original idea: in a new entry, once the payers are typed, the first word that isn't a member name, `paid`, a number or a keyword gets wrapped in quotes, with the cursor before the closing `"`: `roi paid "dinn|"`. Inside, names and keywords are plain text (`"dinner with gwen"`). The label closes when you type `"`, or when you type a word that's `paid` or a plain amount and then a space. That word moves outside: `roi "dinner with gwen" paid 800`. To keep a number in the label, write it as a non-amount (`room #204`, `rm204`).
- **Suggestions** (quiet, `lib/hint.ts`): one grey hint at the end of the current line, shown only after a pause (~1 s), never as a popup list: `paid` after the payers (`roi pa` → `id`), or the rest of a member name when only one fits (`gw` → `en`). Tab or a tap adds it (on a phone, tapping it keeps the keyboard open). Never in `#` lines, comments or quotes; it goes away as soon as you type or move.

**Fixing a `?` entry**: tap **Fix** on the chip to open a bottom sheet with a form:
- payer(s), amount, label, who splits (everyone / only some), per-person adjustments (`x2`, `50%`, `half`, `200`). It starts from a guess (the names before "paid", the first number) and shows the line it will write and how it reads.
- Save: **replaces the line** with one the app reads (the label quoted only if it has to be, comments kept). Ctrl+Z brings the old one back. No hidden fixes: every page reads the same text.
- With the LLM on: an "Ask AI" button inside the sheet. It is never automatic in v1.

**Unknown name**: the chip offers **It's mark** (the closest member, within 1 or 2 letters; fixes the word in that entry) and **Add marco**, which asks the same "split with everyone" question as adding on the Manage page.

**Reorder and delete**: the notes are plain text, so cut, paste, delete and Ctrl+Z (Undo) do it.

**Realtime**: feels like Google Docs: live cursors with names, and several people typing in the same entry without overwriting each other. Built on Yjs (see Data and sync).

**Edge cases:** offline on the trip → edits are saved on the phone (IndexedDB) right away and merge when back online; a small "Offline, saved on this phone" badge shows. · Very long notes (200+ lines) → virtualise later; not in v1. · A member removed while lines still reference them → those lines become `?`.

## 3. Summary / settle

It lives below the editor on mobile (a sticky "Settle up ↓" pill jumps there) and in the right column on desktop. It recomputes on every change.

- **Totals per person**: paid, share, net (exact centavos). The trip total is at the top.
- **Transfers**: `Lee → Jan ₱2,739`, or `You owe Jan` / `Lee owes you` when you're in it. The ones you owe come first (biggest first), tinted and outlined in the accent color. Each has a chevron: tap it to expand Jan's GCash number (copy button), GCash QR and bank QRs (by label), plus "Mark as paid".
- **Layout**: three cards. 1) Show for, the transfers, the Paid list, Share to GC and the "not opened their link" line. 2) Breakdown: your share per expense and the per-person table. 3) How people pay you (your GCash and QRs), when you're linked to a member.
- **Mark as paid** (the payer's personal link, or anyone logged in): a sheet with the amount (editable for partial payments) and an optional receipt screenshot. The server adds `lee paid jan 2739 (Dec 8, 3:40 PM)` at the end of the notes (the time is a comment, so the parser ignores it, and it keeps repeat payments apart). The transfer moves to a "Paid ✓" list right away, marked **"waiting for Jan"**.
- **Confirm** (Jan as a viewer, or logged in and linked to Jan): Jan's personal link, or her transfers on the trip page, shows "Lee marked ₱2,739 paid to you · receipt" → **Confirm** (shows "confirmed ✓") or **Not received** (removes the line). The admin can also remove it from the notes. Unconfirmed payments still count; this is a check, not a gate.
- **"Show for" (picker)**: a person picker at the top (defaults to your member; on a personal link it's fixed to that member). It filters to your transfers and your share per expense ("you were in 7 of 12 expenses").
- **All settled** state: "Everyone's even 🎉" plus an Archive button (admin).
- **Any `?` lines**: a banner says "2 lines not counted. Fix them" and links to the first one. The totals still show, but they're marked incomplete.

**Edge cases:** someone overpays → the next settle reverses it (a transfer back) · rounding: transfers are whole pesos, so after everyone pays, balances are left with centavos (Lee owed ₱2,738.64 and paid ₱2,739). **Any balance under ₱1 counts as settled**, otherwise that leftover would round up into a ₱1 transfer back. Explain this once in a tooltip.

**Transfers can reshuffle.** The plan is recomputed from balances every time. After a partial payment, a payment that doesn't match a transfer, or a new expense added mid-settling, the plan can change who pays whom ("I was told to pay Jan, now it says Roi"). Accepted for v1, with no "Plan updated" marker (it would need each person's last-seen plan saved). Revisit if people get confused.

## 4. Sharing and access (Manage page, admin)

**Public link `/s/[token]`**
- Turn on/off (off = `trips.share_token` is null), Copy and Regenerate (kills the old one), on the Manage page.
- The page shows the title, the transfers (each with the receiver's GCash number and QR, if added), the per-person totals, the Paid list (no receipts: they can show account details) and an "Updated 2 h ago" time. No notes, no login. A footer says "Made with OweYeah, split your next trip" (this is how the app spreads).

**Share to GC**: one button under the summary (any role, also on personal links). If the public link is off, the admin is asked to turn it on first; others see "Ask the admin to turn on sharing".
- Two choices:
  - **Link only** (the default). Always current, so it's the safe one while the trip is ongoing:
    ```
    Check our expense log for BnB Staycation 12/2026: oweyeah.vercel.app/s/abc123
    ```
  - **Link + summary**: the text below. It's a snapshot, so the header says when it was made, and while the trip isn't archived it warns that the numbers may change.
- On a phone it opens the native share sheet (`navigator.share`) straight to Messenger, Viber or Telegram. On desktop it copies to the clipboard and shows a toast "Copied, paste in your GC".
- The summary text is plain, with no markdown, because GC apps don't render it. It uses the format people already write by hand:

```
BnB Staycation 12/2026, utang summary
As of Dec 8, 3:40 PM (trip ongoing, may still change)

grab 500 (Roi paid)
roi 125 · gwen 125 · lee 125 · jan 125

SETTLE UP
Lee → Jan ₱2,739
Gwen → Roi ₱2,179

Latest numbers: oweyeah.vercel.app/s/abc123
```

- Long trips: the expenses part is cut after ~10 lines ("+14 more at the link"). Transfers are never cut.
- Each transfer line ends with the receiver's GCash number if added: `Lee → Jan ₱2,739 (GCash 0917…)`. QR images (GCash and bank) stay on the link.
- The text is built from the same data as the summary, at the moment it's copied, so it's a snapshot. The link is always live. Once the trip is archived, the "(trip ongoing…)" part is dropped and the summary is final.

**Personal links `/m/[token]`** (no login)
- One per member, a long random token. Opening it acts as that member: their transfers first ("You owe Jan ₱1,989"), Mark as paid, set GCash (number and/or QR) and bank QRs, confirm payments to them, the full summary, and the notes read-only (the viewer role).
- Later (not v1): the phone remembers it after the first open, so the public `/s/` link from the GC asks "Are you Gwen?" and leads to her page.
- First open records when it was opened (from the browser, so a chat app's link preview doesn't count), and the page asks "Add your GCash so people can pay you" (skippable).
- **Never asks to log in.** The token in the link is the only key: reading (notes, summary) goes through the server, which checks the token first (the public link works the same way), and writes go through server routes that check the token and do only that member's actions. A personal-link page never writes to the Yjs doc directly; the server appends the "paid" line itself.
- **Reset link** (admin, per member): the old link stops working. Use it when a link leaks.

**Sending links** (admin): one screen, built to be fast.
- Offered right after creating the trip ("Send everyone their link?"), and from Settings any time.
- A list of members with a status each: **Not sent · Sent · Opened ✓** ("Sent" is remembered on the admin's phone; "Opened" comes from the server).
- **Send to Gwen** opens the share sheet with the message ready: "Hi Gwen! Your OweYeah link for BnB Staycation 12/2026: see what you owe, mark payments, add your GCash. It's just for you, don't forward: <link>". When the admin comes back to the app, the next unsent member is up ("Next: Jan →"), so it's one tap per person.
- **Show QR**: a full-screen QR of Gwen's link to scan in person; swipe for the next member. Fastest when the barkada is together.
- No "copy all links" button: pasting every link in the GC would let anyone act as anyone.
- A banner on the summary while people haven't opened theirs: "3 people haven't opened their link · Send".

**Collaborators** (logged in, can edit the notes): the admin picks who it's for (a member nobody has linked yet, or "Someone not on the list" for a helper who isn't on the trip) and sends that person a single-use invite link `/invite/[code]`. The invite screen greets them by name ("Hi Gwen! Roi invited you to help track expenses for …"). They log in with Google, the code is used up, and they're linked to that member, so the app shows their transfers first. No "Which one is you?" step; anyone not linked can still pick on the Manage page.

**Members**: collaborators and the admin can **add**; only the admin can **rename, merge or remove** (they rewrite everyone's entries).
- **Add** (Manage page, or Add on a chip): same name rules as trip creation. If expenses are split with everyone, ask: "12 expenses are split with everyone. Is Marco in them too?" No adds him to their `except` list, or `except marco` (each change is parsed again first; a line it can't change safely is left as is).
- **Rename**: every entry's text is rewritten, swapping the old name for the new one (whole word, any capitalisation, not inside quoted labels). One Yjs transaction, so it's all or nothing. The old name is kept as an **alias** (`members.aliases text[]`): text typed with it, for example offline before the rename synced, still resolves to the member. Aliases are blocked as labels and as new member names in that trip, like any member name. Blocked if the new name is reserved. If it's another member's name, see Merge.
- **Merge**: renaming `leeann` to an existing `lee` asks "Merge Leeann into Lee? Their entries become Lee's." Then the same text rewrite, `leeann` (and its aliases) become aliases of `lee`, and `leeann` is deleted, along with its personal link (Lee's link keeps working). Blocked if both are linked to different collaborator accounts.
- **Remove** (also for plans, when someone drops out): first shows what changes. They're taken out of `only` and `except` lists and their adjustments (`jan x2`, `jan 50%`, `jan 200`) are deleted; expenses split with everyone just lose them ("everyone else's shares go up"). Each line is rewritten only if it then reads the same (payer, amount, label, the same people minus them). Lines it can't rewrite block the removal and are listed: they paid, `only jan`, a repayment, a `?` line. Also blocked while they have marked payments, or if only 2 people would be left.

**Roles**: a hierarchy. Each role can do everything the roles below it can.

| Role | Who | Adds |
|---|---|---|
| Viewer | Any member, through their personal link (no login) | Read the notes (read-only) and the whole summary · Mark as paid · Confirm or Not received for payments to them · set their GCash · Share to GC |
| Collaborator | Logged in, invited by the admin | Edit the notes · add members |
| Admin | Whoever created the trip; one per trip | Rename, merge or remove members · invite and remove collaborators · reset personal links · public link · archive, delete (handing a trip to someone else isn't in v1) |

A logged-in admin or collaborator linked to a member ("Which one is you?") also gets that member's viewer actions on the trip page: their transfers first, Mark as paid, and Confirm for payments to them. The settings page lists the logged-in people; the admin can remove a collaborator.

**Edge cases:** invite opened by someone who already has access → just redirect · collaborator invite links expire after 7 days or once used, whichever comes first, and the admin can cancel one from the Manage page ("Invited, not joined yet"); an expired or used code → a clear error page · removing a member who is in lines → the preview above; lines it can't rewrite block it.

## 5. Trip list, archive, delete

- **`/trips`**: cards with title, your net ("You owe ₱1,989" / "You get ₱8,313" / "Settled"; only on trips where you picked who you are), member count and last edit. Sorted by last edit. Tabs: Active · Archived (`?tab=archived`). The header has **Settings**.
- **Archive** (admin, Manage page → Trip): **never automatic**, even when everyone's even (an even trip may still be a plan that's adding costs). When everyone's even, the admin sees a suggestion under the summary: "Everyone's even 🎉 Done with this trip? Archive it". Archived: the notes and the people are read-only (enforced in the database: note saves are refused, and members can't be added, renamed, merged or removed), a banner says so, and it moves to the Archived tab. **Paying up still works** (Mark as paid, Confirm, GCash and QR details): people often pay after a trip is "done". The public link keeps working, and "Link + summary" drops "(trip ongoing, may still change)". Unarchive is one tap.
- **Delete** (admin, Manage page → Trip): type the trip title to confirm. Hard delete cascades to the doc updates and snapshots, members, links, payments and access, removes the stored QR and receipt images (everything under `<trip id>/` in Storage), and makes the public and personal links stop working.
- **Leave trip** (non-admin, Manage page → Trip): removes your access. Your member stays (your debts still count), is unlinked from your account, and keeps its personal link and GCash (you may still be owed).
- **Settings** (`/settings`): **Theme** (System, Light, Dark, Pink), **Notes font** (Default, Simple, Lora, Nunito, JetBrains Mono) and **Notes text size** (Smaller, Default, Larger, each previewed in your notes font). All three are saved on the device, not the account, so they apply before the page draws. Then your account (email, Log out) and **Delete account**: same as leaving every trip, then the login is deleted. Blocked while you're admin of a trip: it names them, delete them first (handing a trip over isn't in v1).
- **Guide** (`/guide`, the `?` on the trip list, and the trip's `?` sheet): how it works in six steps, the trust reminders, then how to write it with examples. In a trip with 3+ people the examples use their names, and **Add** puts one at the end of the notes.

---

## Data and sync (Yjs)

- **The notepad is one Yjs document per trip**: a `Y.Text` with the whole notepad, and nothing else (the fix sheet rewrites the text itself). Marked payments live in the `payments` table instead (the exact line, payer, payee, amount, receipt image, confirmed time), matched to the notes by the line's text; a line edited by hand just loses its status.
- **Server-side writes**: personal-link actions (Mark as paid, Confirm, Not received, payment details) are server actions in `app/pay/actions.ts`, run with the service role (`SUPABASE_SERVICE_ROLE_KEY`) after looking up the link's member: load the doc, apply the change, store the update, and broadcast it on the trip's channel so open editors see it. Yjs merges it with anyone typing at the same time. Entries are derived by parsing the text with the grouping rules above. Nothing parsed is stored.
- **Editor**: CodeMirror 6 with `y-codemirror.next` (live cursors via Yjs awareness). Chips, auto-quoting and the ghost hint are CodeMirror decorations and input handlers.
- **Sync**: Yjs updates and awareness go over a Supabase Realtime broadcast channel per trip, `trip:<id>` (`app/trips/[id]/live.ts`). The channel is private: RLS on `realtime.messages` lets only people with access join, send or receive. Each device saves only its own typing; what arrives over the channel is already saved by whoever typed it. On (re)connect a device loads what was saved meanwhile, then trades state vectors with the others ("hello" / "sv") so edits nobody has saved yet (made offline) still reach everyone.
- **Storage**: `trip_doc_updates (id, trip_id, update bytea, user_id, created_at)`. Each client saves its updates every ~1–2 s while typing. RLS: insert and read for admin/collaborator (logged in); viewers have no account, so they read through the personal-link RPC instead. `trip_doc_snapshots (trip_id, state bytea, upto_id)` holds everything up to `upto_id` merged. When a device loads more than ~200 updates past it, it asks the server (`compactNotes`) to fold updates older than 5 minutes into the snapshot and delete them; only the server writes snapshots. A device that was away and is behind the snapshot gets the snapshot on reconnect (`savedSince` in `lib/doc.ts`).
- **Offline**: `y-indexeddb` keeps the doc on the phone. Edits made offline merge on reconnect, with no conflicts to resolve.
- **Public link**: the server finds the trip by its share token, rebuilds the doc and parses it, and sends the browser only the expense lines; the summary is the same component as the editor's.
- **Replaces** the `entries` and `entry_revisions` tables from the original plan. `trips`, `members` and `trip_access` stay as they are.
- **Uploads** (GCash and bank QRs, receipts): JPEG or PNG only, up to 1 MB, checked by `checkImage()` (`lib/image.ts`). The name's last extension must be `.jpg`, `.jpeg` or `.png` (so `qr.jpeg.blabla` fails), the first bytes must really be that format, and the two must agree. The phone checks first for quick feedback; the server checks again, and only that check counts. The private bucket also allows only `image/jpeg` and `image/png` up to 1 MB. One account's trips (those it's admin of) keep at most 300 images. Files are stored under our own name (`<member id>/<random>.jpg`), never the sender's, and shown through our own signed links (`/img`, `lib/img-link.ts`) that stay the same for a week, so the browser keeps its copy. The phone re-encodes photos before upload so location data (EXIF) isn't kept, resizing them to at most 1600 px on the longest side (always JPEG at 80% quality, on white, so a QR screenshot is ~100 KB).
- **Free tier**: broadcasts are batched (~100 ms) to stay within Supabase Realtime's free message quota. A free Supabase project pauses after about a week with no activity, and trips come in bursts, so a GitHub Action pings it every 3 days (roadmap Phase 9a). More in [optimization.md](optimization.md).

## Later (not v1)

- **Paste from GC**: recognize hand-written GC summaries (`grab 500` then `roi: 125` lines) when pasted, and convert each block into one line with exact amounts. Ask "Who paid these?" once per paste, and flag shares that don't add up to the total. Collect real GC examples first (`roi - 125`, `roi=125`, `@roi 125`).

- **"Are you Gwen?" on the public link**: a phone that opened a personal link remembers it (per trip, on the phone only), so the public `/s/` link asks "Are you Gwen?" and leads to her page.

- **Check what's uploaded**: confirm a QR upload really holds a QR code (decode it) and a receipt looks like a receipt, not any photo.

- **Taglish keywords**: `bayad`/`nagbayad` = paid, `hati` = split, `lahat` = all, `kalahati` = half, `maliban kay` = except.

## Still open

- "Edited by X" per entry needs Yjs's PermanentUserData. Check the cost, or drop it to "last edited 2 h ago" per trip.
