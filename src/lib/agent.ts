import { getConfig } from "@/lib/config";
import { explainAssessment } from "@/lib/explain";
import { geminiExtractSwap, geminiText } from "@/lib/llm";
import { EXAMPLE_QUESTIONS, inputMint, parseSwapJson, parseSwapRequest } from "@/lib/parse";
import {
  TOOL_TITLES,
  buildAssessment,
  emptyBag,
  resolveToken,
  runTool,
  traceEvent,
} from "@/lib/tools";
import type { AgentEvent, AgentResponse, Assessment } from "@/lib/types";

const FIXED_PLAN = [
  "get_token_info",
  "get_top_pools",
  "get_top_holders",
  "get_token_price",
  "verify_mint_onchain",
  "get_swap_quote",
  "assess_swap",
] as const;

export async function runAgent(message: string): Promise<AgentResponse> {
  const config = getConfig();
  const generatedAt = new Date().toISOString();
  const base = {
    query: message,
    dataMode: config.dataMode,
    generatedAt,
  };
  const parsed = (await readRequest(message));
  if (!parsed) {
    return {
      ...base,
      assessment: null,
      trace: [traceEvent(1, "plan", "Could not read the request")],
      explanation: emptyExplanation(),
      error: `I could not read that request. Try one of these: ${EXAMPLE_QUESTIONS.join(" ")}`,
    };
  }

  const trace: AgentEvent[] = [
    traceEvent(1, "plan", "Checking this swap with a fixed plan", `${parsed.amount} ${parsed.inputSymbol} into ${parsed.target}`),
  ];
  let step = 2;
  trace.push(traceEvent(step, "tool_call", TOOL_TITLES.resolve_token, parsed.target));
  const resolved = await resolveToken(parsed.target);
  step += 1;
  trace.push(traceEvent(step, "tool_result", "Token lookup finished", resolved.detail));
  if (!resolved.mint) {
    return {
      ...base,
      assessment: null,
      trace,
      explanation: emptyExplanation(),
      error: `I could not find that Solana token. Try a mint address or a demo symbol. Examples: ${EXAMPLE_QUESTIONS.join(" ")}`,
    };
  }

  const bag = emptyBag();
  const mint = resolved.mint;
  const rawAmount = rawUnits(parsed.amount, parsed.inputSymbol);
  let assessment: Assessment | null = null;

  for (const name of FIXED_PLAN) {
    step += 1;
    const args = toolArgs(name, mint, parsed.inputSymbol, parsed.amount, rawAmount);
    trace.push(traceEvent(step, "tool_call", TOOL_TITLES[name] ?? name));
    const result = await runTool(name, args, bag);
    step += 1;
    trace.push(traceEvent(step, "tool_result", `${TOOL_TITLES[name] ?? name} finished`, result.detail));
    if (result.assessment) assessment = result.assessment;
  }

  if (!assessment) {
    assessment = await buildAssessment(mint, parsed.inputSymbol, parsed.amount, bag);
  }
  if (!assessment || (bag.info.unavailable && bag.pools.unavailable)) {
    return {
      ...base,
      assessment: null,
      trace,
      explanation: emptyExplanation(),
      error: `I could not find that Solana token. Try a mint address or a demo symbol. Examples: ${EXAMPLE_QUESTIONS.join(" ")}`,
    };
  }

  step += 1;
  trace.push(traceEvent(step, "rules", `Verdict ${assessment.verdict}`, assessment.checks.map((item) => `${item.id} ${item.status}`).join(", ")));
  const llm = config.llmProvider === "gemini" && config.hasLlmKey ? geminiText : null;
  const explanation = await explainAssessment(assessment, llm);
  step += 1;
  trace.push(traceEvent(step, "explain", explanation.source === "llm" ? "Explained with the language model" : "Explained from the evidence template", explanation.numbersVerified ? "Numbers checked" : "Numbers rejected"));
  return { ...base, assessment, trace, explanation };
}

function toolArgs(
  name: (typeof FIXED_PLAN)[number],
  mint: string,
  inputSymbol: "USDC" | "USDT" | "SOL",
  amount: number,
  rawAmount: string,
): unknown {
  if (name === "get_swap_quote") {
    return { inputMint: inputMint(inputSymbol), outputMint: mint, rawAmount };
  }
  if (name === "assess_swap") return { mint, inputSymbol, amount };
  return { mint };
}

function rawUnits(amount: number, symbol: "USDC" | "USDT" | "SOL"): string {
  const decimals = symbol === "SOL" ? 9 : 6;
  return String(Math.round(amount * 10 ** decimals));
}

async function readRequest(message: string) {
  const direct = parseSwapRequest(message);
  if (direct) return direct;
  const config = getConfig();
  if (config.llmProvider !== "gemini" || !config.hasLlmKey) return null;
  return parseSwapJson(await geminiExtractSwap(message));
}

function emptyExplanation(): AgentResponse["explanation"] {
  return { text: "", source: "template", numbersChecked: 0, numbersVerified: true };
}
