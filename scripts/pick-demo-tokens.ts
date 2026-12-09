import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loadLocalEnv } from "./load-env";

loadLocalEnv();
process.env.DATA_MODE = "live";

if (!process.env.COINGECKO_API_KEY?.trim()) {
  console.error("COINGECKO_API_KEY is missing from .env.local");
  process.exit(1);
}

async function main(): Promise<void> {
const { MINTS } = await import("../src/lib/mints");
const { searchPools, getNewPools } = await import("../src/lib/providers/coingecko");
const { buildAssessment, emptyBag } = await import("../src/lib/tools");
const { sanitizeTokenLabel } = await import("../src/lib/explain");

type Preset = {
  id: string;
  label: string;
  symbol: string;
  mint: string;
  sizeUsd: number;
  query: string;
  expected: "ALLOW" | "WARN" | "BLOCK";
  synthetic?: boolean;
};

const presetsPath = path.join(process.cwd(), "src", "data", "presets.json");
const existing = JSON.parse(readFileSync(presetsPath, "utf8")) as Preset[];

const mints = new Set<string>([MINTS.JUP, MINTS.BONK]);
for (const query of ["JUP", "BONK", "USDC"]) {
  const searched = await searchPools(query);
  for (const row of searched.data ?? []) {
    if (row.baseMint) mints.add(row.baseMint);
  }
}
const fresh = await getNewPools();
for (const row of fresh.data ?? []) {
  if (row.baseMint) mints.add(row.baseMint);
}

type Scored = Preset & { verdict: Preset["expected"] };

const scored: Scored[] = [];
for (const mint of mints) {
  if (mint === MINTS.USDC || mint === MINTS.USDT || mint === MINTS.SOL) continue;
  const bag = emptyBag();
  try {
    const assessment = await buildAssessment(mint, "USDC", 500, bag);
    if (!assessment) continue;
    if (assessment.verdict === "INCONCLUSIVE") continue;
    const symbol = sanitizeTokenLabel(assessment.token.symbol) ?? mint.slice(0, 6);
    scored.push({
      id: assessment.verdict.toLowerCase(),
      label: `${symbol} recorded from CoinGecko`,
      symbol,
      mint,
      sizeUsd: 500,
      query: `Can I safely swap 500 USDC into ${symbol}?`,
      expected: assessment.verdict,
      verdict: assessment.verdict,
    });
    console.log(`${assessment.verdict}\t${symbol}\t${mint}`);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "failed";
    console.log(`skip ${mint}: ${reason}`);
  }
}

function pick(verdict: Preset["expected"]): Preset | null {
  const rows = scored.filter((row) => row.verdict === verdict);
  if (rows.length === 0) return null;
  return rows[0] ?? null;
}

const next: Preset[] = [];
for (const verdict of ["ALLOW", "WARN", "BLOCK"] as const) {
  const chosen = pick(verdict);
  if (chosen) {
    next.push({
      id: verdict.toLowerCase(),
      label: chosen.label,
      symbol: chosen.symbol,
      mint: chosen.mint,
      sizeUsd: 500,
      query: chosen.query,
      expected: verdict,
    });
    continue;
  }
  const fallback = existing.find((preset) => preset.expected === verdict);
  if (fallback) {
    console.log(`No live ${verdict} candidate. Keeping synthetic ${fallback.symbol}.`);
    next.push({ ...fallback, synthetic: true });
  }
}

writeFileSync(presetsPath, `${JSON.stringify(next, null, 2)}\n`);
console.log("symbol\tmint\texpected\tsynthetic");
for (const preset of next) {
  console.log(`${preset.symbol}\t${preset.mint}\t${preset.expected}\t${preset.synthetic ? "yes" : "no"}`);
}
}

main().catch((error: unknown) => {
  const reason = error instanceof Error ? error.message : "pick failed";
  console.error(reason);
  process.exit(1);
});
