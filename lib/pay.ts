// Settling up: the line Mark as paid adds to the notes, and the inputs around it. Pure, unit-tested.

/** "2,739.50" or "₱2739" → 273950 centavos. Null unless it's a plain positive amount with at most 2 decimals. */
export function parsePesos(input: string): number | null {
  const s = input.replace(/[₱,\s]/g, "").replace(/^php/i, "");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(s)) return null;
  const c = Math.round(Number(s) * 100);
  return c > 0 ? c : null;
}

/** "0917 123 4567", "+63 917-123-4567" → "09171234567". Null if it isn't a PH mobile number. */
export function normalizeGcash(input: string): string | null {
  const s = input.replace(/[\s()-]/g, "").replace(/^\+?63(?=9)/, "0");
  return /^09\d{9}$/.test(s) ? s : null;
}

/** "lee paid jan 2739 (Dec 9, 3:40 PM)": the parser reads a repayment; the time, a comment, keeps repeat payments apart. */
export function paymentLine(payer: string, payee: string, centavos: number, when: Date): string {
  const amount = centavos % 100 ? (centavos / 100).toFixed(2) : String(centavos / 100);
  const time = when.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });
  return `${payer} paid ${payee} ${amount} (${time})`;
}

/** What to insert at the end of the notes so `line` starts on its own line. */
export const appendText = (text: string, line: string) => (text === "" || text.endsWith("\n") ? line : `\n${line}`);

/** The range to delete to take out a whole line equal to `line` (with one line break), or null if it isn't there. */
export function lineRange(text: string, line: string): [from: number, to: number] | null {
  const lines = text.split("\n");
  let pos = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] === line) {
      if (i < lines.length - 1) return [pos, pos + line.length + 1]; // and the break after it
      return i > 0 ? [pos - 1, pos + line.length] : [pos, pos + line.length]; // last line: the break before it
    }
    pos += lines[i].length + 1;
  }
  return null;
}
