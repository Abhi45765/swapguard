export type Status = "OK" | "WARN" | "BLOCK" | "UNAVAILABLE" | "SKIPPED";

export type Verdict = "ALLOW" | "WARN" | "BLOCK" | "INCONCLUSIVE";

export type Receipt = {
  id: string;
  source: "coingecko" | "solana-rpc" | "jupiter" | "user";
  endpoint: string;
  field: string;
  value: string | number | null;
  fetchedAt: string;
  dataMode: "live" | "recorded" | "synthetic";
  docsUrl?: string;
};

export type Check = {
  id: string;
  title: string;
  status: Status;
  value: string | number | null;
  display: string;
  threshold?: string;
  explanation: string;
  receiptIds: string[];
};

export type Assessment = {
  verdict: Verdict;
  checks: Check[];
  receipts: Receipt[];
  token: { mint: string; symbol: string; name: string };
  input: { symbol: string; amount: number; sizeUsd: number };
  policy: Record<string, unknown>;
};

export type AgentEvent = {
  step: number;
  kind: "plan" | "tool_call" | "tool_result" | "rules" | "explain";
  title: string;
  detail?: string;
};

export type AgentResponse = {
  query: string;
  assessment: Assessment | null;
  trace: AgentEvent[];
  explanation: {
    text: string;
    source: "llm" | "template";
    numbersChecked: number;
    numbersVerified: boolean;
  };
  dataMode: "mock" | "live";
  generatedAt: string;
  error?: string;
};
