import type { AgentResponse } from "@/lib/types";
import { jupiterSwapUrl, numbersBadge, showJupiterLink, tradeLine, verdictView } from "@/lib/ui";

const PANEL: Record<string, string> = {
  green: "bg-[#12392c] text-emerald-50",
  amber: "bg-[#3a2c12] text-amber-50",
  red: "bg-[#3d1720] text-rose-50",
  grey: "bg-[#1c2438] text-slate-100",
};

export function VerdictCard({ response }: { response: AgentResponse }) {
  const assessment = response.assessment;
  if (!assessment) return null;
  const view = verdictView(assessment.verdict);
  const badge = numbersBadge(response.explanation);
  const jupiter = showJupiterLink(assessment.verdict);
  const sentences = response.explanation.text.split(/(?<=\.)\s+/);
  const lead = sentences.slice(0, 2).join(" ");
  const rest = sentences.slice(2).join(" ");

  return (
    <section className={`rounded-[28px] px-6 py-8 sm:px-10 ${PANEL[view.tone]}`} aria-label="Verdict">
      <p className="text-xs font-semibold tracking-[0.18em] uppercase opacity-80">{view.label}</p>
      <h2 className="mt-2 max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">{view.headline}</h2>
      <p className="mt-4 text-lg">
        {assessment.token.name} · {tradeLine(assessment.input, assessment.token.symbol)}
      </p>
      <p className="mt-5 max-w-3xl text-sm leading-relaxed opacity-90">{lead}</p>
      {rest ? (
        <details className="mt-3 max-w-3xl">
          <summary className="min-h-11 cursor-pointer py-2 text-sm opacity-80">Read the full note</summary>
          <p className="pb-2 text-sm leading-relaxed opacity-80">{rest}</p>
        </details>
      ) : null}
      <p className="mt-4 inline-flex rounded-full bg-black/25 px-3 py-1 text-sm">{badge.text}</p>
      {jupiter ? (
        <p className="mt-4 text-sm">
          <a className="font-semibold underline underline-offset-4" href={jupiterSwapUrl(assessment.token.mint)} rel="noreferrer" target="_blank">
            Open this pair in Jupiter
          </a>
          <span className="mt-1 block opacity-75">That site is someone else’s. SwapGuard does not send the swap.</span>
        </p>
      ) : null}
      <p className="mt-4 text-sm opacity-75">Not financial advice. SwapGuard never signs or sends a transaction.</p>
    </section>
  );
}
