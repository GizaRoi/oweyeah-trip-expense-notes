"use client";
// The viewer role: your transfers first, how to pay, Mark as paid, Confirm, your payment details, and the notes read-only.
import { useEffect, useMemo, useState } from "react";
import { markOpened } from "@/app/pay/actions";
import type { PayDetails, Payment } from "@/app/pay/server";
import { MyDetails } from "@/app/pay/ui";
import { ShareToGc } from "@/app/trips/[id]/share";
import { CARD, Summary } from "@/app/trips/[id]/summary";
import { parseNotes, type Member } from "@/lib/parse";

type Props = {
  token: string;
  tripId: string;
  shareToken: string | null;
  title: string;
  me: string;
  firstOpen: boolean;
  text: string;
  members: Member[];
  details: PayDetails;
  payments: Payment[];
};

export function Viewer({ token, tripId, shareToken, title, me, firstOpen, text, members, details, payments }: Props) {
  const entries = useMemo(() => parseNotes(text, members), [text, members]);
  const names = useMemo(() => members.map((m) => m.name), [members]);
  const mine = details[me];
  const [ask, setAsk] = useState(firstOpen && !mine?.gcash && !mine?.qrs.length);

  useEffect(() => {
    if (firstOpen) markOpened(token);
  }, [firstOpen, token]);

  return (
    <div className="appear frame flex flex-1 flex-col gap-8 px-4 pt-6 pb-16">
      <header className="flex flex-col gap-1">
        <p className="text-muted">You&apos;re {me} in</p>
        <h1 className="text-2xl font-semibold break-words">{title}</h1>
      </header>

      {ask ? (
        <div className={CARD}>
          <p className="font-medium">Add your GCash so people can pay you</p>
          <MyDetails token={token} details={mine} />
          <button type="button" onClick={() => setAsk(false)} className="pill h-11 self-start px-4">
            Skip for now
          </button>
        </div>
      ) : null}

      <Summary
        entries={entries}
        members={names}
        me={me}
        fixed
        pay={{ token, details, payments }}
        actions={
          <ShareToGc
            tripId={tripId}
            title={title}
            token={shareToken}
            admin={false}
            entries={entries}
            members={names}
            gcash={Object.fromEntries(Object.entries(details).map(([n, d]) => [n, d.gcash]))}
          />
        }
      >
        {!ask && (
          <div className={CARD}>
            <MyDetails token={token} details={mine} />
          </div>
        )}
      </Summary>

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">The notes</h2>
        <pre className="rounded-2xl bg-surface p-4 font-mono text-sm break-words whitespace-pre-wrap shadow-sm">
          {text || <span className="text-muted">Nothing logged yet.</span>}
        </pre>
        <p className="text-xs text-muted">Only people the admin invited can edit these. Reload to see the latest.</p>
      </section>
    </div>
  );
}
