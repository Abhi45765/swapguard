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
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6">
      <header className="grid gap-2">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">SwapGuard</h1>
        <p className="text-lg">Check before you swap. Every number has a receipt.</p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Ask: Can I safely swap 500 USDC into &lt;token symbol or mint&gt;?
        </p>
      </header>
      <DataBanner text={banner} />
      <ChatInput value={draft} disabled={pending} onChange={setDraft} onSubmit={() => void ask(draft)} />
      <p className="text-xs text-zinc-500">{draft.length}/{MAX_CHARS}</p>
      <PresetChips
        presets={presets}
        disabled={pending}
        onPick={(preset) => {
          setDraft(preset.query);
          void ask(preset.query);
        }}
      />
      <div className="flex">
        <button
          type="button"
          className="min-h-11 text-sm font-medium underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
          onClick={reset}
        >
          New question
        </button>
      </div>
      <div aria-live="polite" className="grid gap-6">
        {formError ? (
          <p className="rounded-lg border border-red-700/40 bg-red-50 px-3 py-3 text-sm text-red-950 dark:bg-red-950 dark:text-red-50" role="alert">
            {formError}
          </p>
        ) : null}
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
        ) : null}
        {response?.assessment && traceDone ? (
          <>
            <VerdictCard response={response} />
            <EvidenceReceipt response={response} />
          </>
        ) : null}
      </div>
      <PolicyPanel />
      <footer className="mt-auto border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <Attribution />
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">Not financial advice.</p>
      </footer>
    </div>
  );
}
