import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { loadPolicy } from "@/lib/policy";
import {
  getNewPools,
  getTokenInfo,
  getTokenPrice,
  getTopHolders,
  getTopPools,
  searchPools,
  type HolderRow,
  type PoolRow,
  type TokenInfoData,
} from "@/lib/providers/coingecko";
import { getQuote, type QuoteData } from "@/lib/providers/jupiter";
import { getMintAuthorities, type MintAuthorities } from "@/lib/providers/solanaRpc";
import { INPUT_MINTS, isMintAddress } from "@/lib/mints";
import { assess, type Section } from "@/lib/rules";
import { sanitizeTokenLabel } from "@/lib/explain";
import type { AgentEvent, Assessment, Receipt } from "@/lib/types";

export type ToolBag = {
  info: Section<TokenInfoData>;
  pools: Section<PoolRow[]>;
  holders: Section<HolderRow[]>;
  price: Section<number>;
  rpc: Section<MintAuthorities>;
  quote: Section<QuoteData>;
  inputPrice: number | null;
  outputDecimals: number | null;
};

export function emptyBag(): ToolBag {
  return {
    info: { data: null, receipts: [] },
    pools: { data: null, receipts: [] },
    holders: { data: null, receipts: [] },
    price: { data: null, receipts: [] },
    rpc: { data: null, receipts: [] },
    quote: { data: null, receipts: [], skipped: true },
    inputPrice: null,
    outputDecimals: null,
  };
}

type Preset = { symbol: string; mint: string };

function presets(): Preset[] {
  const raw: unknown = JSON.parse(
    readFileSync(path.join(process.cwd(), "src", "data", "presets.json"), "utf8"),
  );
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const symbol = (item as { symbol?: unknown }).symbol;
    const mint = (item as { mint?: unknown }).mint;
    if (typeof symbol !== "string" || typeof mint !== "string") return [];
    return [{ symbol, mint }];
  });
}

export const toolSchemas = {
  resolve_token: z.object({ query: z.string().min(1).max(44) }),
  get_token_info: z.object({ mint: z.string().min(32).max(44) }),
  get_top_pools: z.object({ mint: z.string().min(32).max(44) }),
  get_top_holders: z.object({ mint: z.string().min(32).max(44) }),
  get_token_price: z.object({ mint: z.string().min(32).max(44) }),
  verify_mint_onchain: z.object({ mint: z.string().min(32).max(44) }),
  get_swap_quote: z.object({
    inputMint: z.string().min(32).max(44),
    outputMint: z.string().min(32).max(44),
    rawAmount: z.string().regex(/^\d+$/),
  }),
  assess_swap: z.object({
    mint: z.string().min(32).max(44),
    inputSymbol: z.enum(["USDC", "USDT", "SOL"]),
    amount: z.number().positive(),
  }),
};

export async function resolveToken(query: string): Promise<{ mint: string | null; detail: string }> {
  const trimmed = query.trim();
  if (isMintAddress(trimmed)) return { mint: trimmed, detail: `Using mint ${trimmed}` };
  const preset = presets().find((item) => item.symbol.toLowerCase() === trimmed.toLowerCase());
  if (preset) return { mint: preset.mint, detail: `Matched preset ${preset.symbol}` };
  const known = Object.entries({ ...INPUT_MINTS, JUP: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", BONK: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" });
  const direct = known.find(([symbol]) => symbol.toLowerCase() === trimmed.toLowerCase());
  if (direct) return { mint: direct[1], detail: `Matched ${direct[0]}` };
  const searched = await searchPools(trimmed);
  const row = searched.data?.find((item) => item.network === "solana" && item.baseMint);
  if (!row?.baseMint) return { mint: null, detail: "No Solana pool matched that symbol" };
  return { mint: row.baseMint, detail: `Highest-liquidity Solana pool for ${trimmed}` };
}

function sectionFrom<T>(result: {
  data: T | null;
  receipts: Receipt[];
  unavailable?: unknown;
  skipped?: string;
}): Section<T> {
  return {
    data: result.data,
    receipts: result.receipts,
    unavailable: Boolean(result.unavailable) || result.data === null,
    skipped: Boolean(result.skipped),
  };
}

export async function runTool(
  name: string,
  args: unknown,
  bag: ToolBag,
): Promise<{ detail: string; assessment?: Assessment }> {
  if (name === "resolve_token") {
    const parsed = toolSchemas.resolve_token.parse(args);
    const resolved = await resolveToken(parsed.query);
    return { detail: resolved.detail };
  }
  if (name === "get_token_info") {
    const parsed = toolSchemas.get_token_info.parse(args);
    const result = await getTokenInfo(parsed.mint);
    bag.info = sectionFrom(result);
    if (bag.info.unavailable) bag.info = { ...bag.info, unavailable: Boolean(result.unavailable) || !result.data };
    const symbol = sanitizeTokenLabel(result.data?.symbol ?? "") ?? "token";
    return { detail: result.unavailable ? "Token info unavailable" : `Loaded ${symbol}` };
  }
  if (name === "get_top_pools") {
    const parsed = toolSchemas.get_top_pools.parse(args);
    const result = await getTopPools(parsed.mint);
    bag.pools = { data: result.data, receipts: result.receipts, unavailable: Boolean(result.unavailable) };
    const reserve = result.data?.[0]?.reserveInUsd;
    return { detail: reserve === undefined || reserve === null ? "Pools unavailable" : `Top pool reserve ${reserve} USD` };
  }
  if (name === "get_top_holders") {
    const parsed = toolSchemas.get_top_holders.parse(args);
    const result = await getTopHolders(parsed.mint);
    bag.holders = { data: result.data, receipts: result.receipts, unavailable: Boolean(result.unavailable) };
    return { detail: result.unavailable ? "Holders unavailable" : `${result.data?.length ?? 0} holders loaded` };
  }
  if (name === "get_token_price") {
    const parsed = toolSchemas.get_token_price.parse(args);
    const result = await getTokenPrice(parsed.mint);
    const usd = result.data?.usd ?? null;
    bag.price = { data: usd, receipts: result.receipts, unavailable: Boolean(result.unavailable) || usd === null };
    return { detail: usd === null ? "Price unavailable" : `Price ${usd} USD` };
  }
  if (name === "verify_mint_onchain") {
    const parsed = toolSchemas.verify_mint_onchain.parse(args);
    const result = await getMintAuthorities(parsed.mint);
    bag.rpc = { data: result.data, receipts: result.receipts, unavailable: Boolean(result.unavailable) };
    bag.outputDecimals = result.data?.decimals ?? null;
    return { detail: result.unavailable ? "Mint account unavailable" : "Read mint authorities on Solana" };
  }
  if (name === "get_swap_quote") {
    const parsed = toolSchemas.get_swap_quote.parse(args);
    const result = await getQuote(parsed.inputMint, parsed.outputMint, parsed.rawAmount);
    bag.quote = {
      data: result.data,
      receipts: result.receipts,
      skipped: Boolean(result.skipped),
      unavailable: Boolean(result.unavailable),
    };
    if (result.skipped) return { detail: result.skipped };
    return { detail: result.data ? `Quoted outAmount ${result.data.outAmount}` : "Quote unavailable" };
  }
  if (name === "assess_swap") {
    const parsed = toolSchemas.assess_swap.parse(args);
    const assessment = await buildAssessment(parsed.mint, parsed.inputSymbol, parsed.amount, bag);
    return {
      detail: assessment ? `Rules verdict ${assessment.verdict}` : "Could not score this swap",
      assessment: assessment ?? undefined,
    };
  }
  return { detail: "Unknown tool" };
}

export async function buildAssessment(
  mint: string,
  inputSymbol: "USDC" | "USDT" | "SOL",
  amount: number,
  bag: ToolBag,
): Promise<Assessment | null> {
  if (!bag.info.data && !bag.info.unavailable) {
    const info = await getTokenInfo(mint);
    bag.info = { data: info.data, receipts: info.receipts, unavailable: Boolean(info.unavailable) || !info.data };
  }
  if (!bag.pools.data && !bag.pools.unavailable) {
    const pools = await getTopPools(mint);
    bag.pools = { data: pools.data, receipts: pools.receipts, unavailable: Boolean(pools.unavailable) };
  }
  if (!bag.holders.data && !bag.holders.unavailable) {
    const holders = await getTopHolders(mint);
    bag.holders = { data: holders.data, receipts: holders.receipts, unavailable: Boolean(holders.unavailable) };
  }
  if (bag.price.data === null && !bag.price.unavailable) {
    const price = await getTokenPrice(mint);
    bag.price = {
      data: price.data?.usd ?? null,
      receipts: price.receipts,
      unavailable: Boolean(price.unavailable) || price.data?.usd == null,
    };
  }
  if (!bag.rpc.data && !bag.rpc.unavailable) {
    const rpc = await getMintAuthorities(mint);
    bag.rpc = { data: rpc.data, receipts: rpc.receipts, unavailable: Boolean(rpc.unavailable) };
    bag.outputDecimals = rpc.data?.decimals ?? null;
  }
  const inputMint = INPUT_MINTS[inputSymbol];
  const inputPrice = await getTokenPrice(inputMint);
  const priceUsd = inputPrice.data?.usd ?? null;
  if (priceUsd === null || priceUsd <= 0) return null;
  bag.inputPrice = priceUsd;
  const sizeUsd = amount * priceUsd;
  const decimals = bag.outputDecimals;
  const rawAmount = rawUnits(amount, inputSymbol);
  if (bag.quote.data === null && !bag.quote.unavailable && !bag.quote.skipped) {
    const quote = await getQuote(inputMint, mint, rawAmount);
    bag.quote = {
      data: quote.data,
      receipts: quote.receipts,
      skipped: Boolean(quote.skipped),
      unavailable: Boolean(quote.unavailable),
    };
  }
  const symbol = sanitizeTokenLabel(bag.info.data?.symbol ?? "") ?? "token";
  const name = sanitizeTokenLabel(bag.info.data?.name ?? "") ?? symbol;
  return assess(
    {
      mint,
      symbol,
      name,
      inputSymbol,
      amount,
      sizeUsd,
      tokenInfo: bag.info,
      pools: bag.pools,
      holders: bag.holders,
      priceUsd: bag.price,
      rpc: bag.rpc,
      quote: bag.quote,
      outputDecimals: decimals,
    },
    loadPolicy(),
  );
}

function rawUnits(amount: number, symbol: string): string {
  const decimals = symbol === "SOL" ? 9 : 6;
  return String(Math.round(amount * 10 ** decimals));
}

export const TOOL_TITLES: Record<string, string> = {
  resolve_token: "Looking up token on CoinGecko",
  get_token_info: "Reading token info",
  get_top_pools: "Reading top pools",
  get_top_holders: "Reading top holders",
  get_token_price: "Reading token price",
  verify_mint_onchain: "Checking the mint on Solana",
  get_swap_quote: "Requesting a Jupiter quote",
  assess_swap: "Scoring the swap",
};

export function traceEvent(
  step: number,
  kind: AgentEvent["kind"],
  title: string,
  detail?: string,
): AgentEvent {
  return { step, kind, title, detail };
}

export { getNewPools };
