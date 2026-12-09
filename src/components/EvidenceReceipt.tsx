"use client";

import { useState } from "react";
import type { AgentResponse, Status } from "@/lib/types";
import { Attribution } from "@/components/Attribution";
import { SOURCE_LABEL, formatReceiptJson, groupChecks } from "@/lib/ui";

const PILL: Record<Status, { icon: string; className: string }> = {
  OK: { icon: "✓", className: "bg-emerald-100 text-emerald-950 dark:bg-emerald-900 dark:text-emerald-50" },
  WARN: { icon: "!", className: "bg-amber-200 text-amber-950" },
  BLOCK: { icon: "✕", className: "bg-red-200 text-red-950" },
  UNAVAILABLE: { icon: "–", className: "bg-zinc-200 text-zinc-900 dark:bg-zinc-700 dark:text-zinc-50" },
  SKIPPED: { icon: "–", className: "bg-zinc-200 text-zinc-900 dark:bg-zinc-700 dark:text-zinc-50" },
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
    <section className="grid gap-3" aria-label="Evidence receipt">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Evidence receipt</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="min-h-11 rounded-lg border border-zinc-400 px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:border-zinc-600"
            onClick={() => void copy()}
          >
            {copied ? "Copied" : "Copy receipt as JSON"}
          </button>
          <button
            type="button"
            className="min-h-11 rounded-lg border border-zinc-400 px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 dark:border-zinc-600"
            onClick={download}
          >
            Download receipt
          </button>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-zinc-300 dark:border-zinc-700">
        <table className="w-full table-fixed border-collapse text-left text-sm">
          <thead className="sr-only">
            <tr>
              <th>Check</th>
              <th>Result</th>
              <th>Value</th>
              <th>Threshold</th>
            </tr>
          </thead>
          <tbody>
            {checks.map((check) => {
              const pill = PILL[check.status];
              const linked = check.receiptIds.map((id) => receipts.get(id)).filter((item) => item !== undefined);
              return (
                <tr key={check.id} className="border-t border-zinc-200 align-top dark:border-zinc-800">
                  <td className="px-3 py-3" colSpan={4}>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <p className="font-medium sm:col-span-2">{check.title}</p>
                      <p>
                        <span className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">Result</span>
                        <span className={`mt-1 inline-flex min-h-8 items-center gap-1 rounded-full px-2 py-1 text-xs font-bold ${pill.className}`}>
                          <span aria-hidden="true">{pill.icon}</span>
                          {check.status}
                        </span>
                      </p>
                      <p className="break-words">
                        <span className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">Value</span>
                        {check.display}
                      </p>
                      <p className="break-words sm:col-span-2">
                        <span className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">Threshold</span>
                        {check.threshold ?? "—"}
                      </p>
                    </div>
                    <p className="mt-2 text-zinc-700 dark:text-zinc-300">{check.explanation}</p>
                    {linked.length > 0 ? (
                      <details className="mt-2">
                        <summary className="min-h-11 cursor-pointer py-2 font-medium">Show sources</summary>
                        <ul className="grid gap-2 pb-2">
                          {linked.map((receipt) => (
                            <li key={receipt.id} className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
                              <p>Source: {SOURCE_LABEL[receipt.source]}</p>
                              <p className="break-all">Endpoint: {receipt.endpoint}</p>
                              <p className="break-all">Field: {receipt.field}</p>
                              <p className="break-all">Value: {receipt.value === null ? "null" : String(receipt.value)}</p>
                              <p>Fetched: {receipt.fetchedAt}</p>
                              {receipt.docsUrl ? (
                                <a className="underline" href={receipt.docsUrl} rel="noreferrer" target="_blank">
                                  Docs
                                </a>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Attribution />
    </section>
  );
}
