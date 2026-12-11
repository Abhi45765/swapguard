"use client";

import { useEffect, useState } from "react";
import { AgentTrace } from "@/components/AgentTrace";
import { Attribution } from "@/components/Attribution";
import { ChatInput } from "@/components/ChatInput";
import { DataBanner } from "@/components/DataBanner";
import { EvidenceReceipt } from "@/components/EvidenceReceipt";
import { PolicyPanel } from "@/components/PolicyPanel";
import { PresetChips, type Preset } from "@/components/PresetChips";
import { VerdictCard } from "@/components/VerdictCard";
import { bannerFromResponse } from "@/lib/ui";
import type { AgentResponse } from "@/lib/types";

const MAX_CHARS = 300;

export default function Home() {
  const [presets, setPresets] = useState<Preset[]>([]);
  const [draft, setDraft] = useState("");
  const [response, setResponse] = useState<AgentResponse | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [slow, setSlow] = useState(false);
  const [visible, setVisible] = useState(0);
  const [skip, setSkip] = useState(false);
  const [mode, setMode] = useState<"mock" | "live" | null>(null);

  useEffect(() => {
    void fetch("/api/presets")
      .then((result) => result.json())
      .then((data: Preset[]) => setPresets(data))
      .catch(() => setFormError("The example questions could not be loaded."));
    void fetch("/api/health")
      .then((result) => result.json())
      .then((data: { dataMode?: "mock" | "live" }) => {
        if (data.dataMode === "live" || data.dataMode === "mock") setMode(data.dataMode);
      })
      .catch(() => setMode("mock"));
  }, []);

  useEffect(() => {
    if (!response || pending || skip) return;
    const total = response.trace.length;
    const timer = window.setInterval(() => {
      setVisible((count) => {
        if (count >= total) {
          window.clearInterval(timer);
          return count;
        }
        return count + 1;
      });
    }, 350);
    return () => window.clearInterval(timer);
  }, [response, pending, skip]);

  async function ask(message: string) {
    const text = message.trim();
    if (pending) return;
    if (!text) {
      setFormError("Type a question first.");
      return;
    }
    if (text.length > MAX_CHARS) {
      setFormError("Keep the question under 300 characters.");
      return;
    }
    setPending(true);
    setSlow(false);
    setSkip(false);
    setFormError(null);
    setResponse(null);
    setVisible(0);
    const timer = window.setTimeout(() => setSlow(true), 6000);
    try {
      const result = await fetch("/api/agent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const body = (await result.json()) as AgentResponse & { error?: string };
      if (!result.ok || !body.assessment) {
        setResponse(body.trace ? body : null);
        setFormError(body.error || "That check did not finish. Try one of the examples.");
        return;
      }
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      setVisible(reduce ? body.trace.length : 0);
      setResponse(body);
    } catch {
      setFormError("The check could not be reached. Try one of the examples.");
    } finally {
      window.clearTimeout(timer);
      setPending(false);
      setSlow(false);
    }
  }

  function reset() {
    setDraft("");
    setResponse(null);
    setFormError(null);
    setVisible(0);
    setSkip(false);
  }

  const banner = response
    ? bannerFromResponse(response)
    : mode === "live"
      ? "Live data"
      : "Mock mode: saved fixtures only, until a check shows recorded or synthetic data.";
  const traceDone = !response || visible >= response.trace.length;

  return (
    <div className="min-h-full">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-white text-sm font-bold text-[#070b16]">SG</span>
            <div>
              <p className="text-sm font-semibold">SwapGuard</p>
              <p className="text-xs text-[#9aa6c3]">A second look before you swap</p>
            </div>
          </div>
          <p className="rounded-full bg-white/10 px-3 py-1 text-xs text-[#c9d2ea]">
            {mode === "live" ? "Live markets" : mode === "mock" ? "Saved examples" : "Starting"}
          </p>
        </header>

        <section className="overflow-hidden rounded-[28px] border border-white/10 bg-[#12182b]/90 shadow-[0_24px_80px_rgba(0,0,0,0.35)]">
          <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
            <div>
              <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
                Will this swap hurt you?
              </h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#b7c0d8]">
                Ask in a sentence. SwapGuard checks liquidity, holders, and who can still freeze the token, then gives you a straight answer.
              </p>
            </div>
            <DataBanner text={banner} />
          </div>
          <div className="border-t border-white/10 bg-black/20 p-5 sm:p-8">
            <ChatInput value={draft} disabled={pending} onChange={setDraft} onSubmit={() => void ask(draft)} />
            <div className="mt-3 flex items-center justify-between text-xs text-[#8b97b5]">
              <p>{draft.length}/{MAX_CHARS}</p>
              <button
                type="button"
                className="min-h-11 text-sm text-[#d5def6] underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                onClick={reset}
              >
                Clear
              </button>
            </div>
            <div className="mt-5">
              <PresetChips
                presets={presets}
                disabled={pending}
                onPick={(preset) => {
                  setDraft(preset.query);
                  void ask(preset.query);
                }}
              />
            </div>
          </div>
        </section>

        <div aria-live="polite" className="grid gap-5">
          {formError ? (
            <p className="rounded-2xl border border-rose-300/40 bg-rose-500/15 px-4 py-3 text-sm text-rose-100" role="alert">
              {formError}
            </p>
          ) : null}
          {response?.assessment && traceDone ? <VerdictCard response={response} /> : null}
          <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
            {pending || response ? (
              <AgentTrace
                events={response?.trace ?? []}
                visibleCount={pending ? 0 : visible}
                pending={pending}
                slow={slow}
                onSkip={() => {
                  setSkip(true);
                  setVisible(response?.trace.length ?? 0);
                }}
              />
            ) : (
              <aside className="rounded-[24px] border border-white/10 bg-white/[0.04] p-6 text-sm leading-relaxed text-[#b7c0d8]">
                Pick a known case, or type your own. You will see the steps it took, then a color that means go, slow down, or stop.
              </aside>
            )}
            {response?.assessment && traceDone ? <EvidenceReceipt response={response} /> : null}
          </div>
        </div>

        <PolicyPanel />
        <footer className="flex flex-wrap items-center justify-between gap-3 pb-4 text-sm text-[#8b97b5]">
          <Attribution />
          <p>Not financial advice. Nothing is signed or sent.</p>
        </footer>
      </div>
    </div>
  );
}
