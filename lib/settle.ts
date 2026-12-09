// Money math for OweYeah. Pure functions, all amounts in integer centavos.
// Pipeline: shares (split) → balances → round to whole pesos → transfers.

export type Kind = "expense" | "payment" | "refund";

export interface Expense {
  kind: Kind;
  label: string; // "" only for an unlabeled repayment
  total: number;
  payers: { member: string; amount: number }[];
  split: { member: string; fixed?: number; weight?: number }[];
}

export interface Transfer {
  from: string;
  to: string;
  amount: number; // whole pesos, in centavos
}

/** Splits `total` by weight. Leftover centavos go to the largest fractions, earlier people first on ties. */
export function largestRemainder(total: number, weights: number[]): number[] {
  const w = weights.map((x) => Math.round(x * 1000)); // integer math; weights keep up to 3 decimals
  const sum = w.reduce((a, b) => a + b, 0);
  if (sum === 0) return w.map(() => 0);
  const out = w.map((x) => Math.floor((total * x) / sum));
  const rem = w.map((x, i) => total * x - out[i] * sum);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = rem.map((_, i) => i).sort((a, b) => rem[b] - rem[a] || a - b);
  for (const i of order) {
    if (left <= 0) break;
    out[i]++;
    left--;
  }
  return out;
}

/** Each person's share of an expense, in split order: fixed amounts first, the rest by weight (default 1). */
export function shares(e: Expense): Map<string, number> {
  const fixed = e.split.reduce((s, p) => s + (p.fixed ?? 0), 0);
  const weighted = e.split.filter((p) => p.fixed === undefined);
  const parts = largestRemainder(e.total - fixed, weighted.map((p) => p.weight ?? 1));
  const out = new Map<string, number>();
  let i = 0;
  for (const p of e.split) out.set(p.member, p.fixed ?? parts[i++]);
  return out;
}

/** Net per member: what they put in minus their share. Positive = is owed money. Refunds count in reverse. */
export function balances(expenses: Expense[], members: string[]): Map<string, number> {
  const bal = new Map(members.map((m) => [m, 0]));
  const add = (m: string, v: number) => bal.set(m, (bal.get(m) ?? 0) + v);
  for (const e of expenses) {
    const sign = e.kind === "refund" ? -1 : 1;
    for (const p of e.payers) add(p.member, sign * p.amount);
    for (const [m, s] of shares(e)) add(m, -sign * s);
  }
  return bal;
}

/**
 * Fewest transfers to settle, in whole pesos.
 * - Anyone under ₱1 either way counts as settled (leftovers from paying in whole pesos).
 * - Balances are rounded to whole pesos that still add up to zero, each off by less than ₱1:
 *   start from the floor (debts round up), then give the missing pesos to the largest remainders, creditors first.
 * - Then exact matches (a debt equal to a credit) pay each other, and the rest is greedy: largest debt to largest credit.
 */
export function settle(bal: Map<string, number>): Transfer[] {
  const people = [...bal]
    .filter(([, v]) => Math.abs(v) >= 100)
    .map(([member, v]) => ({ member, v, r: Math.floor(v / 100) }));
  const frac = (p: (typeof people)[number]) => p.v - p.r * 100;
  const order = [...people].sort(
    (a, b) =>
      Number(frac(b) > 0) - Number(frac(a) > 0) ||
      Number(b.v > 0) - Number(a.v > 0) ||
      frac(b) - frac(a),
  );
  let diff = -people.reduce((s, p) => s + p.r, 0);
  const n = order.length;
  // diff is only negative or above n when under-₱1 people were left out above.
  for (let i = 0; diff > 0; i++, diff--) order[i % n].r++;
  for (let i = n - 1; diff < 0; i--, diff++) order[((i % n) + n) % n].r--;

  const debts = people.filter((p) => p.r < 0).map((p) => ({ m: p.member, a: -p.r }));
  const credits = people.filter((p) => p.r > 0).map((p) => ({ m: p.member, a: p.r }));
  const out: Transfer[] = [];
  const pay = (d: { m: string; a: number }, c: { m: string; a: number }, a: number) => {
    out.push({ from: d.m, to: c.m, amount: a * 100 });
    d.a -= a;
    c.a -= a;
  };
  for (const d of debts) {
    const c = credits.find((c) => c.a === d.a);
    if (d.a > 0 && c) pay(d, c, d.a);
  }
  const largest = (xs: { m: string; a: number }[]) =>
    xs.reduce<(typeof xs)[number] | undefined>((best, x) => (x.a > 0 && (!best || x.a > best.a) ? x : best), undefined);
  for (let d = largest(debts), c = largest(credits); d && c; d = largest(debts), c = largest(credits)) {
    pay(d, c, Math.min(d.a, c.a));
  }
  return out;
}

export interface Summary {
  total: number; // trip spending: expenses minus refunds (repayments don't count)
  people: { member: string; paid: number; share: number; net: number }[];
  transfers: Transfer[];
}

export function summarize(expenses: Expense[], members: string[]): Summary {
  const paid = new Map(members.map((m) => [m, 0]));
  const share = new Map(members.map((m) => [m, 0]));
  let total = 0;
  for (const e of expenses) {
    const sign = e.kind === "refund" ? -1 : 1;
    if (e.kind !== "payment") total += sign * e.total;
    for (const p of e.payers) paid.set(p.member, (paid.get(p.member) ?? 0) + sign * p.amount);
    for (const [m, s] of shares(e)) share.set(m, (share.get(m) ?? 0) + sign * s);
  }
  const bal = balances(expenses, members);
  return {
    total,
    people: members.map((m) => ({ member: m, paid: paid.get(m)!, share: share.get(m)!, net: bal.get(m)! })),
    transfers: settle(bal),
  };
}

/** ₱1,234 or ₱1,234.50 */
export function peso(centavos: number): string {
  const a = Math.abs(centavos);
  const cents = a % 100;
  return `${centavos < 0 ? "−" : ""}₱${Math.floor(a / 100).toLocaleString("en-US")}${
    cents ? "." + String(cents).padStart(2, "0") : ""
  }`;
}
