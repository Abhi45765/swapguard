import { z } from "zod";
import { INPUT_MINTS, isMintAddress } from "@/lib/mints";

export type ParsedSwap = {
  amount: number;
  inputSymbol: "USDC" | "USDT" | "SOL";
  target: string;
};

const swapSchema = z.object({
  amount: z.number().positive(),
  inputSymbol: z.enum(["USDC", "USDT", "SOL"]),
  target: z.string().min(1).max(44),
});

const PATTERN =
  /(\d+(?:\.\d+)?)\s*(usdc|usdt|sol)?\s+(?:into|for|to|in)\s+([1-9A-HJ-NP-Za-km-z]{32,44}|[A-Za-z][A-Za-z0-9._-]{0,23})/i;

export function parseSwapRequest(message: string): ParsedSwap | null {
  const match = message.match(PATTERN);
  if (!match || !match[1] || !match[3]) return null;
  const amount = Number(match[1]);
  const inputSymbol = (match[2] ?? "USDC").toUpperCase() as ParsedSwap["inputSymbol"];
  const target = match[3];
  if (!Number.isFinite(amount) || amount <= 0) return null;
  if (!isMintAddress(target) && !/^[A-Za-z][A-Za-z0-9._-]{0,23}$/.test(target)) return null;
  return { amount, inputSymbol, target };
}

export function parseSwapJson(value: unknown): ParsedSwap | null {
  const parsed = swapSchema.safeParse(value);
  if (!parsed.success) return null;
  if (!isMintAddress(parsed.data.target) && !/^[A-Za-z][A-Za-z0-9._-]{0,23}$/.test(parsed.data.target)) {
    return null;
  }
  return parsed.data;
}

export function inputMint(symbol: ParsedSwap["inputSymbol"]): string {
  return INPUT_MINTS[symbol] ?? INPUT_MINTS.USDC;
}

export const EXAMPLE_QUESTIONS = [
  "Can I safely swap 500 USDC into JUP?",
  "Can I safely swap 500 USDC into SAFEX?",
  "Can I safely swap 2 SOL into BONK?",
];
