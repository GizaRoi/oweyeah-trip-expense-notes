// Loading placeholders shaped like the screen that's coming, so the page doesn't jump when it arrives.
// Screen readers hear "Loading…" once; the blocks themselves are hidden from them.

const Bar = ({ w, h = "h-4" }: { w: string; h?: string }) => <div className={`skeleton ${h} ${w}`} />;

function Loading({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <div role="status" className={className}>
      <span className="sr-only">Loading…</span>
      <div aria-hidden className="contents">
        {children}
      </div>
    </div>
  );
}

/** A few lines of text: settings, invites, small sections. */
export function LinesSkeleton() {
  return (
    <Loading className="flex flex-col gap-3">
      <Bar w="w-32" />
      <Bar w="w-full" h="h-11" />
      <Bar w="w-2/3" />
    </Loading>
  );
}

/** The trip list: cards. */
export function CardsSkeleton() {
  return (
    <Loading className="contents">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-3 rounded-2xl bg-surface p-4 shadow-sm">
          <Bar w="w-40" h="h-5" />
          <Bar w="w-24" />
        </div>
      ))}
    </Loading>
  );
}

/** Settle up: transfer pills, then a few rows. Public and personal links, and the trip's summary column. */
export function SummarySkeleton() {
  return (
    <Loading className="flex flex-col gap-5">
      <Bar w="w-28" h="h-5" />
      {/* Same cards as the summary: transfers, then the breakdown. */}
      <div className="flex flex-col gap-3 rounded-3xl bg-surface p-4 shadow-sm">
        {[0, 1, 2].map((i) => (
          <div key={i} className="pill flex h-12 items-center justify-between px-4">
            <Bar w="w-28" />
            <Bar w="w-14" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3 rounded-3xl bg-surface p-4 shadow-sm">
        <Bar w="w-24" h="h-5" />
        <Bar w="w-full" />
        <Bar w="w-5/6" />
      </div>
    </Loading>
  );
}

/** A page header: back button and title. */
function Header({ right = false }: { right?: boolean }) {
  return (
    <header className="flex items-center gap-2 px-4 pt-4">
      <div className="pill size-11 shrink-0" />
      <Bar w="w-40" h="h-6" />
      {right && <div className="pill ml-auto h-11 w-20 shrink-0" />}
    </header>
  );
}

/** A trip: notepad card with lines, then Settle up (beside it on desktop). */
export function TripSkeleton() {
  return (
    <Loading className="frame flex flex-1 flex-col">
      <Header right />
      <div className="flex flex-col gap-8 px-4 pt-4 md:grid md:grid-cols-2">
        <div className="flex flex-col gap-4 rounded-2xl bg-surface p-4 shadow-sm">
          {["w-4/5", "w-3/5", "w-11/12", "w-2/5", "w-3/4"].map((w, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <Bar w={w} />
              {i % 2 === 0 && <Bar w="w-1/3" h="h-3" />}
            </div>
          ))}
        </div>
        <SummarySkeleton />
      </div>
    </Loading>
  );
}

/** People: one card of rows, then the Public link and Trip cards. */
export function PeopleSkeleton() {
  return (
    <Loading className="frame flex flex-1 flex-col">
      <Header />
      <div className="flex flex-col gap-8 px-4 pt-6">
        <div className="flex flex-col gap-2">
          <Bar w="w-24" />
          <div className="flex flex-col divide-y divide-field rounded-2xl bg-surface shadow-sm">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <div className="flex flex-1 flex-col gap-1.5">
                  <Bar w="w-24" />
                  <Bar w="w-36" h="h-3" />
                </div>
                <div className="skeleton size-9" />
              </div>
            ))}
          </div>
        </div>
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-col gap-3 rounded-2xl bg-surface p-4 shadow-sm">
            <Bar w="w-28" h="h-5" />
            <Bar w="w-full" />
            <Bar w="w-2/3" />
          </div>
        ))}
      </div>
    </Loading>
  );
}
