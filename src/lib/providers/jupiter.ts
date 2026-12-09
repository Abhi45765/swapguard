import { getConfig } from "@/lib/config";
import { loadFixture } from "@/lib/fixtures";
import { ProviderUnavailable } from "@/lib/providers/errors";
import { fixtureClock, receipt } from "@/lib/providers/receipts";
import type { Receipt } from "@/lib/types";

export type QuoteData = {
  outAmount: string;
  priceImpactPct: string | null;
  inAmount: string;
};

export type QuoteResult = {
  data: QuoteData | null;
  receipts: Receipt[];
  skipped?: string;
  unavailable?: { statusCode: number; reason: string };
};

const DOCS = "https://developers.jup.ag/docs/api-reference/swap/order";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function readQuote(body: unknown): QuoteData | null {
  const record = asRecord(body);
  if (!record || typeof record.outAmount !== "string") return null;
  let impact: string | null = null;
  if (typeof record.priceImpact === "number") impact = String(record.priceImpact);
  else if (typeof record.priceImpactPct === "string") impact = record.priceImpactPct;
  return {
    outAmount: record.outAmount,
    priceImpactPct: impact,
    inAmount: typeof record.inAmount === "string" ? record.inAmount : "",
  };
}

export async function getQuote(
  inMint: string,
  outMint: string,
  rawAmount: string,
): Promise<QuoteResult> {
  const endpoint = `/swap/v2/order?inputMint=${inMint}&outputMint=${outMint}&amount=${rawAmount}&slippageBps=50`;
  const config = getConfig();

  if (config.dataMode === "mock") {
    const fixture = loadFixture(outMint);
    const quote = fixture ? readQuote(fixture.jupiterQuote) : null;
    if (!fixture || !quote || quote.inAmount !== rawAmount) {
      return {
        data: null,
        receipts: [],
        skipped: "No Jupiter quote fixture for this amount",
      };
    }
    const clock = fixtureClock(fixture.meta);
    return {
      data: quote,
      receipts: quoteReceipts(quote, endpoint, clock),
    };
  }

  const key = process.env.JUPITER_API_KEY?.trim() ?? "";
  if (!key) {
    return { data: null, receipts: [], skipped: "JUPITER_API_KEY is not set" };
  }

  try {
    const response = await fetch(`https://api.jup.ag${endpoint}`, {
      headers: { "x-api-key": key },
      signal: AbortSignal.timeout(8_000),
    });
    if (response.status === 401 || response.status === 403 || response.status === 429) {
      throw new ProviderUnavailable(response.status, `HTTP ${response.status} from Jupiter`);
    }
    if (!response.ok) {
      throw new ProviderUnavailable(response.status, `HTTP ${response.status} from Jupiter`);
    }
    const body: unknown = await response.json();
    const quote = readQuote(body);
    if (!quote) {
      return {
        data: null,
        receipts: [],
        unavailable: { statusCode: 404, reason: "Jupiter quote had no outAmount" },
      };
    }
    return {
      data: quote,
      receipts: quoteReceipts(quote, endpoint, {
        dataMode: "live",
        fetchedAt: new Date().toISOString(),
      }),
    };
  } catch (error) {
    const reason = error instanceof ProviderUnavailable ? error.message : "Jupiter request failed";
    const statusCode = error instanceof ProviderUnavailable ? error.statusCode : 0;
    return { data: null, receipts: [], unavailable: { statusCode, reason } };
  }
}

function quoteReceipts(
  quote: QuoteData,
  endpoint: string,
  clock: { dataMode: Receipt["dataMode"]; fetchedAt: string },
): Receipt[] {
  return [
    receipt({
      source: "jupiter",
      endpoint,
      field: "outAmount",
      value: quote.outAmount,
      fetchedAt: clock.fetchedAt,
      dataMode: clock.dataMode,
      docsUrl: DOCS,
    }),
    receipt({
      source: "jupiter",
      endpoint,
      field: "priceImpactPct",
      value: quote.priceImpactPct,
      fetchedAt: clock.fetchedAt,
      dataMode: clock.dataMode,
      docsUrl: DOCS,
    }),
  ];
}
