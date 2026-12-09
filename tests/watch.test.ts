import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pickWatchTargets, runWatchCycle } from "@/lib/watch";
import type { PoolRow } from "@/lib/providers/coingecko";

const SAFEX = "7SAFExK1vN2mPqR4sT6uVwXyZ3aBcDeFgHiJkLmNoPqR";
const THINX = "8TH1NxM2wP3nQrS5tU7vWxYzA4bCdEfGhJkMnPqRsTuV";
const RUGX = "9RUGXyN3xQ4oRsT6uV8wXyZaB5cDeFgHiJkMnPqRsTvW";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

describe("watch cycle", () => {
  beforeEach(() => {
    process.env.DATA_MODE = "mock";
    process.env.LLM_PROVIDER = "none";
    process.env.VERCEL = "";
    process.env.WATCH_LOG_PATH = path.join(process.cwd(), "data", "watch-log.test.jsonl");
  });

  afterEach(() => {
    delete process.env.WATCH_LOG_PATH;
    delete process.env.VERCEL;
  });

  it("returns the three presets with ALLOW, WARN, and BLOCK", async () => {
    const report = await runWatchCycle({ maxTokens: 10, sizeUsd: 500 });
    const bySymbol = Object.fromEntries(report.results.map((item) => [item.symbol, item.verdict]));
    expect(bySymbol).toMatchObject({ SAFEX: "ALLOW", THINX: "WARN", RUGX: "BLOCK" });
    const total =
      report.counts.ALLOW + report.counts.WARN + report.counts.BLOCK + report.counts.INCONCLUSIVE;
    expect(total).toBe(report.results.length);
    expect(report.results.map((item) => item.mint)).toEqual([SAFEX, THINX, RUGX]);
    expect(report.results.every((item) => item.reason.length > 0)).toBe(true);
    const block = report.results.find((item) => item.symbol === "RUGX");
    expect(block?.assessment?.receipts.some((item) => item.field.startsWith("decision:"))).toBe(true);
  });

  it("dedupes mints and skips stablecoin bases", () => {
    const pools: PoolRow[] = [
      { name: "SAFEX / USDC", poolCreatedAt: null, reserveInUsd: 1, volumeH24: null, priceChangeH24: null, fdvUsd: null, marketCapUsd: null, baseMint: SAFEX, quoteMint: USDC, network: "solana" },
      { name: "SAFEX / USDC", poolCreatedAt: null, reserveInUsd: 1, volumeH24: null, priceChangeH24: null, fdvUsd: null, marketCapUsd: null, baseMint: SAFEX, quoteMint: USDC, network: "solana" },
      { name: "USDC / SOL", poolCreatedAt: null, reserveInUsd: 1, volumeH24: null, priceChangeH24: null, fdvUsd: null, marketCapUsd: null, baseMint: USDC, quoteMint: null, network: "solana" },
      { name: "THINX / USDC", poolCreatedAt: null, reserveInUsd: 1, volumeH24: null, priceChangeH24: null, fdvUsd: null, marketCapUsd: null, baseMint: THINX, quoteMint: USDC, network: "solana" },
    ];
    expect(pickWatchTargets(pools, 10).map((item) => item.mint)).toEqual([SAFEX, THINX]);
  });

  it("does not throw when the log filesystem is read-only", async () => {
    process.env.VERCEL = "";
    process.env.WATCH_LOG_PATH = path.join(process.cwd(), "fixtures");
    const onVercel = await runWatchCycle({ maxTokens: 1, sizeUsd: 500 });
    expect(onVercel.results.length).toBe(1);
    process.env.VERCEL = "1";
    const skipped = await runWatchCycle({ maxTokens: 1, sizeUsd: 500 });
    expect(skipped.results.length).toBe(1);
  });
});
