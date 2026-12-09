import { z } from "zod";

const envSchema = z.object({
  DATA_MODE: z.enum(["mock", "live"]).optional(),
  COINGECKO_API_KEY: z.string().default(""),
  COINGECKO_API_PLAN: z.enum(["pro", "demo"]).default("pro"),
  SOLANA_RPC_URL: z
    .string()
    .default("https://api.mainnet-beta.solana.com"),
  JUPITER_API_KEY: z.string().default(""),
  LLM_PROVIDER: z.enum(["none", "gemini"]).default("none"),
  LLM_API_KEY: z.string().default(""),
  LLM_MODEL: z.string().default("gemini-flash-latest"),
  MAX_AGENT_STEPS: z.coerce.number().int().positive().default(8),
});

export type AppConfig = {
  dataMode: "mock" | "live";
  coingeckoApiPlan: "pro" | "demo";
  solanaRpcUrl: string;
  llmProvider: "none" | "gemini";
  llmModel: string;
  maxAgentSteps: number;
  hasCoingeckoKey: boolean;
  hasJupiterKey: boolean;
  hasLlmKey: boolean;
};

function blank(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

export function getConfig(): AppConfig {
  const parsed = envSchema.parse({
    DATA_MODE: blank(process.env.DATA_MODE),
    COINGECKO_API_KEY: process.env.COINGECKO_API_KEY ?? "",
    COINGECKO_API_PLAN: blank(process.env.COINGECKO_API_PLAN),
    SOLANA_RPC_URL: blank(process.env.SOLANA_RPC_URL),
    JUPITER_API_KEY: process.env.JUPITER_API_KEY ?? "",
    LLM_PROVIDER: blank(process.env.LLM_PROVIDER),
    LLM_API_KEY: process.env.LLM_API_KEY ?? "",
    LLM_MODEL: blank(process.env.LLM_MODEL),
    MAX_AGENT_STEPS: blank(process.env.MAX_AGENT_STEPS),
  });

  const hasCoingeckoKey = parsed.COINGECKO_API_KEY.length > 0;
  const dataMode =
    parsed.DATA_MODE ?? (hasCoingeckoKey ? "live" : "mock");

  return {
    dataMode,
    coingeckoApiPlan: parsed.COINGECKO_API_PLAN,
    solanaRpcUrl: parsed.SOLANA_RPC_URL,
    llmProvider: parsed.LLM_PROVIDER,
    llmModel: parsed.LLM_MODEL,
    maxAgentSteps: parsed.MAX_AGENT_STEPS,
    hasCoingeckoKey,
    hasJupiterKey: parsed.JUPITER_API_KEY.length > 0,
    hasLlmKey: parsed.LLM_API_KEY.length > 0,
  };
}

const SECRET_ENV = [
  "COINGECKO_API_KEY",
  "JUPITER_API_KEY",
  "LLM_API_KEY",
  "WATCH_SECRET",
] as const;

export function redact(text: string): string {
  let output = text;
  for (const name of SECRET_ENV) {
    const secret = process.env[name];
    if (!secret) continue;
    output = output.split(secret).join("[REDACTED]");
  }
  return output;
}
