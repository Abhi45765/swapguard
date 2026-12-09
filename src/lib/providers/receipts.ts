import type { Receipt } from "@/lib/types";

const SYNTHETIC_TIME = "2026-01-01T00:00:00.000Z";

export function receipt(input: {
  source: Receipt["source"];
  endpoint: string;
  field: string;
  value: string | number | null;
  fetchedAt?: string;
  dataMode: Receipt["dataMode"];
  docsUrl?: string;
}): Receipt {
  const id = `${input.source}:${input.field}:${input.endpoint}`
    .replace(/[^a-zA-Z0-9:._/-]/g, "")
    .slice(0, 180);
  return {
    id,
    source: input.source,
    endpoint: input.endpoint,
    field: input.field,
    value: input.value,
    fetchedAt: input.fetchedAt ?? new Date().toISOString(),
    dataMode: input.dataMode,
    docsUrl: input.docsUrl,
  };
}

export function fixtureClock(
  meta: { dataMode: "synthetic" | "recorded"; recordedAt: string | null },
): { dataMode: Receipt["dataMode"]; fetchedAt: string } {
  if (meta.dataMode === "recorded" && meta.recordedAt) {
    return { dataMode: "recorded", fetchedAt: meta.recordedAt };
  }
  return { dataMode: "synthetic", fetchedAt: meta.recordedAt ?? SYNTHETIC_TIME };
}
