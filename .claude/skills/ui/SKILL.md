---
name: ui
description: OweYeah UI rules. Use before designing, building or reviewing any OweYeah screen, component or layout.
---

# OweYeah UI: mobile first

People use OweYeah on their phones, during the trip. Design every screen for a phone first; desktop is an enhancement.

- Start at 375 × 812 (the browser's mobile preset). The phone layout must be complete before any desktop styles.
- One column on phones. Desktop (≥ 768px) may add a second column (editor beside summary), never content the phone lacks.
- Desktop frame: on screens ≥ 768px and wider than square, page content is 60% wide and centered (the `frame` utility in globals.css). Put `frame` on the page wrapper and on any fixed bar. Square or narrower screens use the full width.
- On desktop, panels that can grow long (lists, results) scroll on their own instead of the whole page.
- Primary actions sit at the bottom, within thumb reach (sticky bar or bottom sheet), not in the top corners.
- Full-width buttons (and the cards in a bottom bar) stop at `max-w-md` and are centered (`mx-auto w-full max-w-md`), so they don't stretch across a wide screen.
- Tap targets at least 44 × 44px with space between them.
- Use bottom sheets for forms and pickers, not centered modals or hover menus. Nothing may depend on hover.
- The on-screen keyboard takes half the screen: keep the field being typed in, and its chip, visible above it.
- Respect safe areas (`env(safe-area-inset-*)`) for the notch and home bar.
- Body text at least 16px (smaller text makes iOS zoom on focus).
- Before calling a screen done, check it at 375px wide, and inside Messenger's in-app browser when links open there.

## Look: a quiet notes app

The notepad is the product, so screens look like a plain notes page, not a finance dashboard.

- Light, airy background: near-white with a faint warm tint fading in from the top. No cards around notes; entries are plain text lines with space between them.
- Note text is dark, regular weight, about 16px. What the app worked out (the chip: `₱500 · 5 × ₱100`) is small and quiet in grey, so the user's own words stand out. Only a `?` gets color (amber), and a confirmed payment gets green.
- Floating pills instead of bars: a small pill at the top center (the trip name), round icon buttons in the top corners, and one floating pill at the bottom with the one number that matters ("You owe ₱1,989 · Settle up"). Pills are white, fully rounded, with a soft shadow.
- Themes (Light, Dark, Pink; app/globals.css): use the theme colors, never fixed ones: `bg-surface` for cards and pills, `bg-field` for inputs, `text-on-accent` on `bg-accent`, `text-danger`/`border-danger` for delete (always outlined, never filled). Only QR codes keep `bg-white`, for scanners. Every text color is at least 4.5:1 on every background of its theme.
- One accent color, green (money, settled), used sparingly: the bottom pill's number, active states, links. Peso amounts use tabular numbers.
- Comments are lighter than note text everywhere they show, the editor included: `(…)` anywhere in a line, and whole lines starting with `#`. Use the muted grey.
- No borders where spacing does the job. No heavy headings inside the notepad.

The look takes cues from simple notes-style trackers; keep OweYeah's own colors, wording and layout, and don't copy another app's screens.

See docs/flows.md for the screens themselves.
