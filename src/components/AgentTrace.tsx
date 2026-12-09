import type { AgentEvent } from "@/lib/types";

export function AgentTrace({
  events,
  visibleCount,
  pending,
  slow,
  onSkip,
}: {
  events: AgentEvent[];
  visibleCount: number;
  pending: boolean;
  slow: boolean;
  onSkip: () => void;
}) {
  const shown = events.slice(0, visibleCount);
  const animating = !pending && visibleCount < events.length;

  return (
    <section aria-label="Agent steps" className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">
          What the agent did
        </h2>
        {animating ? (
          <button
            type="button"
            className="min-h-11 text-sm font-medium underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
            onClick={onSkip}
          >
            Skip animation
          </button>
        ) : null}
      </div>
      {pending ? (
        <p className="flex min-h-11 items-center gap-2 text-sm" role="status">
          <span className="inline-block size-4 animate-spin rounded-full border-2 border-zinc-400 border-t-zinc-900 dark:border-zinc-600 dark:border-t-zinc-100" aria-hidden="true" />
          {slow ? "Still working..." : "Checking this swap..."}
        </p>
      ) : null}
      <ol className="grid gap-2 border-l border-zinc-300 pl-4 dark:border-zinc-700">
        {shown.map((event) => (
          <li key={event.step} className="grid gap-0.5">
            <p className="text-sm font-medium">{event.title}</p>
            {event.detail ? <p className="break-words text-sm text-zinc-600 dark:text-zinc-400">{event.detail}</p> : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
