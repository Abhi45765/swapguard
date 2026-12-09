import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const MINT_PATTERN = /^[1-9A-HJ-NP-Za-km-z]+$/;

export type FixtureFile = {
  meta: {
    dataMode: "synthetic" | "recorded";
    label: string;
    recordedAt: string | null;
  };
  tokenInfo: unknown;
  pools: unknown;
  topHolders: unknown;
  price: unknown;
  rpcMint: unknown;
  jupiterQuote: unknown;
};

export function loadFixture(mint: string): FixtureFile | null {
  if (!MINT_PATTERN.test(mint)) return null;
  const filePath = path.join(process.cwd(), "fixtures", `${mint}.json`);
  if (!existsSync(filePath)) return null;
  return JSON.parse(readFileSync(filePath, "utf8")) as FixtureFile;
}
