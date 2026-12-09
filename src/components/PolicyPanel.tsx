import policy from "../../policy.json";
import { policySummary, type PolicyView } from "@/lib/ui";

const rows = policySummary(policy as PolicyView);

export function PolicyPanel() {
  return (
    <details className="rounded-xl border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-950">
      <summary className="min-h-11 cursor-pointer px-4 py-3 text-sm font-semibold">
        Safety thresholds (read only)
      </summary>
      <dl className="grid gap-2 border-t border-zinc-200 px-4 py-3 text-sm dark:border-zinc-800">
        {rows.map((row) => (
          <div key={row.label} className="grid gap-0.5 sm:grid-cols-[16rem_1fr] sm:gap-3">
            <dt className="text-zinc-600 dark:text-zinc-400">{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
