import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loadLocalEnv } from "./load-env";

loadLocalEnv();
process.env.DATA_MODE = "live";

async function main(): Promise<void> {
const { MINTS } = await import("../src/lib/mints");
const { getTokenInfo, getTopPools, getTopHolders, getTokenPrice } = await import(
  "../src/lib/providers/coingecko"
);
const { getMintAuthorities } = await import("../src/lib/providers/solanaRpc");
const { getQuote } = await import("../src/lib/providers/jupiter");

type Preset = { mint: string };

const presets = JSON.parse(
  await import("node:fs").then((fs) =>
    fs.readFileSync(path.join(process.cwd(), "src", "data", "presets.json"), "utf8"),
  ),
) as Preset[];

const mints = [
  ...new Set([
    ...presets.map((preset) => preset.mint),
    MINTS.USDC,
    MINTS.SOL,
  ]),
];

if (!process.env.COINGECKO_API_KEY?.trim()) {
  console.error("COINGECKO_API_KEY is missing from .env.local");
  process.exit(1);
}

const outDir = path.join(process.cwd(), "fixtures");
mkdirSync(outDir, { recursive: true });
const recordedAt = new Date().toISOString();

for (const mint of mints) {
  const info = await getTokenInfo(mint);
  const pools = await getTopPools(mint);
  const holders = await getTopHolders(mint);
  const price = await getTokenPrice(mint);
  const rpc = await getMintAuthorities(mint);
  const quote = await getQuote(MINTS.USDC, mint, "500000000");
  const file = {
    meta: {
      dataMode: "recorded",
      recordedAt,
      label: "Recorded snapshot of real CoinGecko/Solana data",
    },
    tokenInfo: info.data
      ? { data: { attributes: toInfoAttributes(info.data) } }
      : { unavailable: info.unavailable ?? null },
    pools: {
      data: (pools.data ?? []).map((pool) => ({
        attributes: {
          name: pool.name,
          pool_created_at: pool.poolCreatedAt,
          reserve_in_usd: pool.reserveInUsd === null ? null : String(pool.reserveInUsd),
          volume_usd: { h24: pool.volumeH24 === null ? null : String(pool.volumeH24) },
          price_change_percentage: {
            h24: pool.priceChangeH24 === null ? null : String(pool.priceChangeH24),
          },
          fdv_usd: pool.fdvUsd === null ? null : String(pool.fdvUsd),
          market_cap_usd: pool.marketCapUsd === null ? null : String(pool.marketCapUsd),
        },
      })),
    },
    topHolders: {
      data: {
        attributes: {
          holders: (holders.data ?? []).map((holder) => ({
            rank: holder.rank,
            address: holder.address,
            label: holder.label,
            percentage: holder.percentage === null ? null : String(holder.percentage),
          })),
        },
      },
      unavailable: holders.unavailable ?? null,
    },
    price: {
      data: {
        attributes: {
          token_prices: { [mint]: price.data?.usd === null || price.data?.usd === undefined ? null : String(price.data.usd) },
        },
      },
    },
    rpcMint: rpc.data
      ? {
          result: {
            value: {
              data: {
                parsed: {
                  info: {
                    mintAuthority: rpc.data.mintAuthority,
                    freezeAuthority: rpc.data.freezeAuthority,
                    supply: rpc.data.supply,
                    decimals: rpc.data.decimals,
                  },
                },
              },
            },
          },
        }
      : { unavailable: rpc.unavailable ?? null },
    jupiterQuote: quote.data
      ? {
          inputMint: MINTS.USDC,
          outputMint: mint,
          inAmount: "500000000",
          outAmount: quote.data.outAmount,
          priceImpactPct: quote.data.priceImpactPct,
          slippageBps: 50,
        }
      : null,
  };
  writeFileSync(path.join(outDir, `${mint}.json`), `${JSON.stringify(file, null, 2)}\n`);
  console.log(`wrote fixtures/${mint}.json`);
}
}

main().catch((error: unknown) => {
  const reason = error instanceof Error ? error.message : "record failed";
  console.error(reason);
  process.exit(1);
});

function toInfoAttributes(info: {
  address: string;
  name: string;
  symbol: string;
  coingeckoCoinId: string | null;
  gtScore: number | null;
  gtVerified: boolean | null;
  holdersCount: number | null;
  top10Pct: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  isHoneypot: string | boolean | null;
}) {
  return {
    address: info.address,
    name: info.name,
    symbol: info.symbol,
    coingecko_coin_id: info.coingeckoCoinId,
    gt_score: info.gtScore,
    gt_verified: info.gtVerified,
    holders: {
      count: info.holdersCount,
      distribution_percentage: { top_10: info.top10Pct },
    },
    mint_authority: info.mintAuthority,
    freeze_authority: info.freezeAuthority,
    is_honeypot: info.isHoneypot,
  };
}
