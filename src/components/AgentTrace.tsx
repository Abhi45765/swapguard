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
    <section aria-label="Agent steps" className="rounded-[24px] border border-white/10 bg-[#12182b] p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-white">How it decided</h2>
        {animating ? (
          <button
            type="button"
            className="min-h-11 text-sm text-[#8eb6ff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            onClick={onSkip}
          >
            Show the rest
          </button>
        ) : null}
      </div>
      {pending ? (
        <p className="mt-4 flex min-h-11 items-center gap-3 text-sm text-[#d5def6]" role="status">
          <span className="inline-block size-4 animate-spin rounded-full border-2 border-white/20 border-t-white" aria-hidden="true" />
          {slow ? "Still reading the markets…" : "Checking the pool, holders, and freeze rights…"}
        </p>
      ) : null}
      <ol className="mt-4 grid max-h-[32rem] gap-3 overflow-y-auto">
        {shown.map((event) => (
          <li key={event.step} className="grid grid-cols-[2rem_1fr] gap-2">
            <span className="font-mono text-xs text-[#8eb6ff]">{String(event.step).padStart(2, "0")}</span>
            <div>
              <p className="text-sm text-white">{event.title}</p>
              {event.detail ? <p className="mt-1 break-words text-xs text-[#9aa6c3]">{event.detail}</p> : null}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
