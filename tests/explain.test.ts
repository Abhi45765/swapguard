import { describe, expect, it } from "vitest";
import { buildFacts, templateExplanation, verifyNumbers } from "@/lib/explain";
import { assess, type AssessInputs } from "@/lib/rules";
import { loadPolicy } from "@/lib/policy";
import type { Assessment } from "@/lib/types";

describe("verifyNumbers", () => {
  const facts = ["Liquidity is 1.5K USD", "Holders 12"];

  it("accepts numbers copied from the facts", () => {
    const result = verifyNumbers("Liquidity is 1.5K USD and 12 holders.", facts);
    expect(result.numbersVerified).toBe(true);
    expect(result.numbersChecked).toBe(2);
  });

  it("rejects an invented number", () => {
    const result = verifyNumbers("Liquidity is 9 USD.", facts);
    expect(result.numbersVerified).toBe(false);
    expect(result.numbersChecked).toBe(1);
  });

  it("rejects 1.5M when the facts say 1.5K", () => {
    const result = verifyNumbers("Liquidity is 1.5M USD.", facts);
    expect(result.numbersVerified).toBe(false);
    expect(result.numbersChecked).toBe(1);
  });

  it("checks every number instead of skipping one", () => {
    const result = verifyNumbers("2 checks and also 3.", ["2 checks"]);
    expect(result.numbersChecked).toBe(2);
    expect(result.numbersVerified).toBe(false);
  });

  it("treats 1,500 and 1500 as the same number", () => {
    expect(verifyNumbers("Size 1500", ["Size 1,500"]).numbersVerified).toBe(true);
  });
});

describe("templateExplanation", () => {
  it("always passes the number check", () => {
    const assessment = sampleAssessment();
    const text = templateExplanation(assessment);
    const facts = buildFacts(assessment);
    const checked = verifyNumbers(text, facts);
    expect(checked.numbersVerified).toBe(true);
    expect(text.length).toBeGreaterThan(0);
  });
});

function sampleAssessment(): Assessment {
  const inputs: AssessInputs = {
    mint: "Mint111111111111111111111111111111111111111",
    symbol: "TEST",
    name: "Test",
    inputSymbol: "USDC",
    amount: 500,
    sizeUsd: 500,
    now: new Date("2026-12-09T12:00:00.000Z"),
    tokenInfo: {
      data: {
        address: "Mint111111111111111111111111111111111111111",
        name: "Test",
        symbol: "TEST",
        coingeckoCoinId: null,
        gtScore: 80,
        gtVerified: true,
        holdersCount: 10,
        top10Pct: 8,
        mintAuthority: "no",
        freezeAuthority: "no",
        isHoneypot: "no",
      },
      receipts: [],
    },
    pools: {
      data: [
        {
          name: "TEST",
          poolCreatedAt: "2024-01-01T00:00:00.000Z",
          reserveInUsd: 5_000_000,
          volumeH24: 1000,
          priceChangeH24: 0,
          fdvUsd: null,
          marketCapUsd: null,
          baseMint: null,
          quoteMint: null,
          network: "solana",
        },
      ],
      receipts: [],
    },
    holders: { data: [], receipts: [] },
    priceUsd: { data: 1, receipts: [] },
    rpc: { data: { mintAuthority: null, freezeAuthority: null, decimals: 6, supply: "1" }, receipts: [] },
    quote: { data: { outAmount: "500000000", priceImpactPct: "0", inAmount: "1" }, receipts: [], skipped: false },
    outputDecimals: 6,
  };
  return assess(inputs, loadPolicy());
}
