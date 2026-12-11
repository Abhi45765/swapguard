"use client";

import { useState } from "react";
import type { AgentResponse, Status } from "@/lib/types";
import { Attribution } from "@/components/Attribution";
import { SOURCE_LABEL, formatReceiptJson, groupChecks } from "@/lib/ui";

const TONE: Record<Status, string> = {
  OK: "text-emerald-300",
  WARN: "text-amber-200",
  BLOCK: "text-rose-300",
  UNAVAILABLE: "text-[#9aa6c3]",
  SKIPPED: "text-[#9aa6c3]",
};

export function EvidenceReceipt({ response }: { response: AgentResponse }) {
  const assessment = response.assessment;
  const [copied, setCopied] = useState(false);
  if (!assessment) return null;
  const checks = groupChecks(assessment.checks);
  const receipts = new Map(assessment.receipts.map((item) => [item.id, item]));
  const json = formatReceiptJson(response);

  function download() {
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "swapguard-receipt.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function copy() {
    await navigator.clipboard.writeText(json);
    setCopied(true);
  }

  return (
    <section className="rounded-[24px] border border-white/10 bg-[#12182b] p-5" aria-label="Evidence receipt">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold">Why, in numbers</h2>
        <div className="flex gap-3 text-sm">
          <button type="button" className="min-h-11 text-[#8eb6ff]" onClick={() => void copy()}>
            {copied ? "Copied" : "Copy"}
          </button>
          <button type="button" className="min-h-11 text-[#8eb6ff]" onClick={download}>
            Download
          </button>
        </div>
      </div>
      <div className="mt-3 divide-y divide-white/10">
        {checks.map((check) => {
          const linked = check.receiptIds.map((id) => receipts.get(id)).filter((item) => item !== undefined);
          return (
            <article key={check.id} className="py-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm text-white">{check.title}</p>
                <p className={`text-xs font-semibold ${TONE[check.status]}`}>{check.status}</p>
              </div>
              <p className="mt-1 text-sm text-[#d5def6]">{check.display}</p>
              <p className="mt-1 text-xs text-[#9aa6c3]">{check.explanation}</p>
              {linked.length > 0 ? (
                <details>
                  <summary className="min-h-11 cursor-pointer py-2 text-xs text-[#8eb6ff]">Where this number came from</summary>
                  <ul className="grid gap-2 pb-2">
                    {linked.map((receipt) => (
                      <li key={receipt.id} className="text-xs text-[#9aa6c3]">
                        <p>{SOURCE_LABEL[receipt.source]} · {receipt.field}</p>
                        <p className="break-all text-[#d5def6]">{receipt.value === null ? "null" : String(receipt.value)}</p>
                        <p className="break-all">{receipt.endpoint}</p>
                        {receipt.docsUrl ? (
                          <a className="underline" href={receipt.docsUrl} rel="noreferrer" target="_blank">Docs</a>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </article>
          );
        })}
      </div>
      <Attribution className="mt-3" />
    </section>
  );
}
