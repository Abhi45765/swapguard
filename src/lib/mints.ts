export const MINTS = {
  SOL: "So11111111111111111111111111111111111111112",
  USDC: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  USDT: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  JUP: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  BONK: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
} as const;

export const INPUT_MINTS: Record<string, string> = {
  SOL: MINTS.SOL,
  USDC: MINTS.USDC,
  USDT: MINTS.USDT,
};

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]+$/;

export function isMintAddress(value: string): boolean {
  return value.length >= 32 && value.length <= 44 && BASE58.test(value);
}
