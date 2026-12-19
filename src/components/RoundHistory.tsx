import type { RoundRecord } from "@/types/game";

/** Every picture played in this room so far, with a running total for each Stargazer. */
export function RoundHistory({ history, current }: { history: RoundRecord[]; current: number }) {
  if (history.length < 2) return null;

  const totals = new Map<string, number>();
  for (const h of history) totals.set(h.gazer, (totals.get(h.gazer) ?? 0) + h.score);
  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h3 id="history-title" className="font-display text-[28px] text-ink">
          Tonight&rsquo;s sky
        </h3>
        <p className="text-[13px] text-muted">
          {history.length} pictures charted
        </p>
      </div>

      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
        {ranked.map(([name, total]) => (
          <div key={name}>
            <dt className="text-[13px] text-muted">{name} found</dt>
            <dd className="mt-1 font-mono text-[24px] leading-none font-medium text-ink tabular-nums">{total}</dd>
          </div>
        ))}
      </dl>

      <ol className="mt-6 divide-y divide-hair border-t border-hair">
        {history.map((h) => (
          <li
            key={h.round}
            className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[32px_1fr_auto] sm:items-baseline"
            aria-current={h.round === current ? "true" : undefined}
          >
            <span className="font-mono text-[13px] text-muted tabular-nums">{h.round}</span>
            <div>
              <p className={`text-[15px] ${h.round === current ? "text-gold" : "text-ink"}`}>{h.title}</p>
              <p className="mt-1 text-[13px] text-muted">
                Drawn by {h.keeper}, found by {h.gazer} &middot; {h.firstTry}/{h.stars} first try
              </p>
            </div>
            <p className="font-mono text-[15px] text-ink tabular-nums sm:text-right">{h.score}</p>
          </li>
        ))}
      </ol>
    </>
  );
}
