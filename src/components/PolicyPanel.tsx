import policy from "../../policy.json";
import { policySummary, type PolicyView } from "@/lib/ui";

const rows = policySummary(policy as PolicyView);

export function PolicyPanel() {
  return (
    <details className="rounded-[24px] border border-white/10 bg-[#12182b]">
      <summary className="min-h-14 cursor-pointer px-5 py-4 text-sm font-medium">The rules it uses</summary>
      <dl className="grid gap-3 border-t border-white/10 px-5 py-4 text-sm sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="rounded-2xl bg-black/25 px-4 py-3">
            <dt className="text-[#9aa6c3]">{row.label}</dt>
            <dd className="mt-1 text-white">{row.value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
