import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getConfig, redact } from "@/lib/config";

const ENV_KEYS = [
  "DATA_MODE",
  "COINGECKO_API_KEY",
  "COINGECKO_API_PLAN",
  "SOLANA_RPC_URL",
  "JUPITER_API_KEY",
  "LLM_PROVIDER",
  "LLM_API_KEY",
  "LLM_MODEL",
  "MAX_AGENT_STEPS",
] as const;

describe("getConfig", () => {
  const previous: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> =
    {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      previous[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      const value = previous[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("defaults to mock when the CoinGecko key is empty", () => {
    expect(getConfig().dataMode).toBe("mock");
    expect(getConfig().hasCoingeckoKey).toBe(false);
  });

  it("uses live when DATA_MODE=live", () => {
    process.env.DATA_MODE = "live";
    expect(getConfig().dataMode).toBe("live");
  });

  it("does not put secret values on the config object", () => {
    process.env.COINGECKO_API_KEY = "cg-secret-value";
    process.env.JUPITER_API_KEY = "jup-secret-value";
    process.env.LLM_API_KEY = "llm-secret-value";
    const encoded = JSON.stringify(getConfig());
    expect(encoded).not.toContain("cg-secret-value");
    expect(encoded).not.toContain("jup-secret-value");
    expect(encoded).not.toContain("llm-secret-value");
    expect(getConfig().hasCoingeckoKey).toBe(true);
    expect(getConfig().hasJupiterKey).toBe(true);
  });
});

describe("redact", () => {
  afterEach(() => {
    delete process.env.COINGECKO_API_KEY;
    delete process.env.JUPITER_API_KEY;
    delete process.env.LLM_API_KEY;
  });

  it("replaces configured keys with [REDACTED]", () => {
    process.env.COINGECKO_API_KEY = "cg-secret-value";
    process.env.JUPITER_API_KEY = "jup-secret-value";
    const text = "url?x-cg-pro-api-key=cg-secret-value&jup=jup-secret-value";
    expect(redact(text)).toBe(
      "url?x-cg-pro-api-key=[REDACTED]&jup=[REDACTED]",
    );
  });
});
