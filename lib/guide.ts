// The notes language in one short list, shared by /guide and the trip's ? sheet. `{0}` `{1}` `{2}` are names:
// the sample ones, or the trip's own members (lib/guide.test.ts checks every example reads as intended).

export const SAMPLE_NAMES = ["roi", "gwen", "ghee"];

export type Example = { line: string; means: string };
export type Topic = { title: string; examples: Example[]; tip?: string };

export const TOPICS: Topic[] = [
  {
    title: "Who paid",
    examples: [{ line: "{0} paid grab 500", means: "Name first, then paid, what it was for, and how much. Shared by everyone." }],
  },
  {
    title: "Who shares it",
    examples: [
      { line: "{0} paid snacks 300, only {0}, {1}", means: "Only these people share it." },
      { line: "{0} paid drinks 900, except {2}", means: "Everyone but them." },
    ],
    tip: "If the payer shares it too, put them in the only list. Writing only {1} means {0} paid for {1} alone.",
  },
  {
    title: "Uneven shares",
    examples: [
      { line: "{0} paid dinner 3000, {1} half", means: "They take half the total; the others split the rest." },
      { line: "{0} paid bnb 6000, {1} x2", means: "They count as two people." },
      { line: "{0} paid gas 1500, {2} 200", means: "They pay a fixed ₱200." },
    ],
  },
  {
    title: "Paying back",
    examples: [{ line: "{2} paid {0} 750", means: "A name right after paid means paying someone back. Mark as paid writes this for you." }],
  },
  {
    title: "Money coming back",
    examples: [{ line: "{0} refunded deposit 2000", means: "Shared like an expense, so everyone's share drops." }],
  },
  {
    title: "Notes to yourselves",
    examples: [
      { line: "{0} paid taxi 400 (airport run)", means: "Anything in ( ) is a comment." },
      { line: "# Day 2", means: "A line starting with # is just a note." },
    ],
  },
];

export const QUESTION_MARK = "A line with ? isn't counted yet. Tap its chip: it says what's wrong, and Fix rewrites it for you.";

/** How a trip goes, start to finish: shown first. Button names match the app's. */
export const STEPS = [
  "Make a trip, add who's going, and pick which one is you.",
  "Log expenses in the notes as they happen, one per line. The grey line under each shows how it splits.",
  "To let someone edit too: Manage → Invite someone to edit. They log in with Google.",
  "Everyone else gets a personal link: Manage → Send link. No login: they see what they owe and how to pay.",
  "Settle up lists the fewest transfers. Tap one for the GCash number or QR, pay in your own app, then tap Mark as paid. The person paid confirms it.",
  "Add your GCash or QR under How people pay you. When everyone's even, archive the trip.",
];

/** The hard truths, shown right after. */
export const REMINDERS = [
  "OweYeah runs on trust. Only add people you'd lend money to.",
  "Everyone in a trip can edit every line, amounts included. Check the notes before you pay, and say so in the group chat when you change someone else's line.",
  "The admin runs the trip: they can rename and remove people, archive it, and delete it with everything in it. Keep your own receipts.",
  "OweYeah doesn't move money. Mark as paid is a promise; the person paid confirms when it arrives.",
];

/** Puts names into an example line. */
export const withNames = (line: string, names: string[]) => line.replace(/\{(\d)\}/g, (_, i) => names[Number(i)]);
