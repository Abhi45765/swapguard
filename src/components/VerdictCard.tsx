import type { AgentResponse } from "@/lib/types";
import { jupiterSwapUrl, numbersBadge, showJupiterLink, tradeLine, verdictView } from "@/lib/ui";

const TONE: Record<string, string> = {
  green: "border-emerald-700 bg-emerald-700 text-white",
  amber: "border-amber-700 bg-amber-600 text-zinc-950",
  red: "border-red-800 bg-red-700 text-white",
  grey: "border-zinc-600 bg-zinc-600 text-white",
};

export function VerdictCard({ response }: { response: AgentResponse }) {
  const assessment = response.assessment;
  if (!assessment) return null;
  const view = verdictView(assessment.verdict);
  const badge = numbersBadge(response.explanation);
  const jupiter = showJupiterLink(assessment.verdict);

  return (
    <section className={`grid gap-3 rounded-2xl border-2 p-4 sm:p-6 ${TONE[view.tone]}`} aria-label="Verdict">
      <p className="text-sm font-bold tracking-widest">{view.label}</p>
      <h2 className="text-3xl font-semibold leading-tight sm:text-5xl">{view.headline}</h2>
      <p className="text-lg font-medium">
        {assessment.token.name} ({assessment.token.symbol})
      </p>
      <p>{tradeLine(assessment.input, assessment.token.symbol)}</p>
      <p className="text-base leading-relaxed">{response.explanation.text}</p>
      <p
        className={`inline-flex w-fit max-w-full rounded-full px-3 py-1 text-sm font-semibold ${
          badge.verified ? "bg-emerald-950 text-emerald-50" : "bg-zinc-200 text-zinc-900"
        }`}
      >
        {badge.text}
      </p>
      {jupiter ? (
        <p className="text-sm">
          <a
            className="font-semibold underline underline-offset-2"
            href={jupiterSwapUrl(assessment.token.mint)}
            rel="noreferrer"
            target="_blank"
          >
            Open in Jupiter
          </a>
          <span className="mt-1 block">Opens a third-party site. SwapGuard does not execute swaps.</span>
        </p>
      ) : null}
      <p className="text-sm">Not financial advice. SwapGuard never signs or sends transactions.</p>
    </section>
  );
}
