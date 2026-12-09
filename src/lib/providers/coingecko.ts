import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { getConfig } from "@/lib/config";
import { loadFixture, type FixtureFile } from "@/lib/fixtures";
import { ProviderUnavailable } from "@/lib/providers/errors";
import { fetchJson } from "@/lib/providers/http";
import { fixtureClock, receipt } from "@/lib/providers/receipts";
import type { Receipt } from "@/lib/types";

const INFO_DOCS =
  "https://docs.coingecko.com/reference/token-info-contract-address";
const POOLS_DOCS =
  "https://docs.coingecko.com/reference/top-pools-contract-address";
const HOLDERS_DOCS =
  "https://docs.coingecko.com/reference/top-token-holders-token-address";
const PRICE_DOCS = "https://docs.coingecko.com/reference/onchain-simple-price";
const SEARCH_DOCS = "https://docs.coingecko.com/reference/search-pools";

export type ProviderPayload<T> = {
  data: T | null;
  receipts: Receipt[];
  unavailable?: { statusCode: number; reason: string };
};

export type TokenInfoData = {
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
};

export type PoolRow = {
  name: string | null;
  poolCreatedAt: string | null;
  reserveInUsd: number | null;
  volumeH24: number | null;
  priceChangeH24: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  baseMint: string | null;
  quoteMint: string | null;
  network: string | null;
};

export type HolderRow = {
  rank: number;
  address: string;
  label: string | null;
  percentage: number | null;
};

export type TokenPriceData = { mint: string; usd: number | null };

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function str(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function attributesOf(body: unknown): Record<string, unknown> | null {
  const data = asRecord(asRecord(body)?.data);
  return asRecord(data?.attributes);
}

function coinGeckoAuth(): { base: string; headers: Record<string, string> } {
  const config = getConfig();
  const key = process.env.COINGECKO_API_KEY?.trim() ?? "";
  if (!key) {
    throw new ProviderUnavailable(401, "CoinGecko API key is not configured");
  }
  if (config.coingeckoApiPlan === "demo") {
    return {
      base: "https://api.coingecko.com/api/v3",
      headers: { "x-cg-demo-api-key": key },
    };
  }
  return {
    base: "https://pro-api.coingecko.com/api/v3",
    headers: { "x-cg-pro-api-key": key },
  };
}

async function liveGet(pathAndQuery: string): Promise<unknown> {
  const { base, headers } = coinGeckoAuth();
  return fetchJson(`${base}${pathAndQuery}`, headers);
}

function unavailable<T>(
  error: unknown,
  receipts: Receipt[] = [],
): ProviderPayload<T> {
  if (error instanceof ProviderUnavailable) {
    return {
      data: null,
      receipts,
      unavailable: { statusCode: error.statusCode, reason: error.message },
    };
  }
  return {
    data: null,
    receipts,
    unavailable: { statusCode: 0, reason: "Upstream request failed" },
  };
}

function parseTokenInfo(body: unknown): TokenInfoData | null {
  const attributes = attributesOf(body);
  if (!attributes) return null;
  const holders = asRecord(attributes.holders);
  const distribution = asRecord(holders?.distribution_percentage);
  const honeypot = attributes.is_honeypot;
  return {
    address: str(attributes.address) ?? "",
    name: str(attributes.name) ?? "",
    symbol: str(attributes.symbol) ?? "",
    coingeckoCoinId: str(attributes.coingecko_coin_id),
    gtScore: num(attributes.gt_score),
    gtVerified:
      typeof attributes.gt_verified === "boolean" ? attributes.gt_verified : null,
    holdersCount: num(holders?.count),
    top10Pct: num(distribution?.top_10),
    mintAuthority: str(attributes.mint_authority),
    freezeAuthority: str(attributes.freeze_authority),
    isHoneypot:
      typeof honeypot === "boolean" || typeof honeypot === "string"
        ? honeypot
        : null,
  };
}

function parsePools(body: unknown): PoolRow[] {
  const data = asRecord(body)?.data;
  if (!Array.isArray(data)) return [];
  const included = Array.isArray(asRecord(body)?.included)
    ? (asRecord(body)?.included as unknown[])
    : [];
  const includedMint = new Map<string, string>();
  for (const item of included) {
    const record = asRecord(item);
    const id = str(record?.id);
    const address = str(asRecord(record?.attributes)?.address);
    if (id && address) includedMint.set(id, address);
  }
  return data.map((item) => {
    const record = asRecord(item);
    const attributes = asRecord(record?.attributes);
    const relationships = asRecord(record?.relationships);
    const baseId = str(asRecord(asRecord(relationships?.base_token)?.data)?.id);
    const quoteId = str(asRecord(asRecord(relationships?.quote_token)?.data)?.id);
    const networkId = str(asRecord(asRecord(relationships?.network)?.data)?.id);
    const poolId = str(record?.id);
    const network =
      networkId ?? (poolId?.includes("_") ? poolId.slice(0, poolId.indexOf("_")) : null);
    const volume = asRecord(attributes?.volume_usd);
    const change = asRecord(attributes?.price_change_percentage);
    return {
      name: str(attributes?.name),
      poolCreatedAt: str(attributes?.pool_created_at),
      reserveInUsd: num(attributes?.reserve_in_usd),
      volumeH24: num(volume?.h24),
      priceChangeH24: num(change?.h24),
      fdvUsd: num(attributes?.fdv_usd),
      marketCapUsd: num(attributes?.market_cap_usd),
      baseMint: baseId ? (includedMint.get(baseId) ?? null) : null,
      quoteMint: quoteId ? (includedMint.get(quoteId) ?? null) : null,
      network,
    };
  });
}

function parseHolders(body: unknown): HolderRow[] {
  const holders = asRecord(attributesOf(body))?.holders;
  if (!Array.isArray(holders)) return [];
  return holders.map((item) => {
    const record = asRecord(item);
    return {
      rank: num(record?.rank) ?? 0,
      address: str(record?.address) ?? "",
      label: str(record?.label),
      percentage: num(record?.percentage),
    };
  });
}

function priceFromBody(body: unknown, mint: string): number | null {
  const prices = asRecord(attributesOf(body)?.token_prices);
  if (!prices) return null;
  if (mint in prices) return num(prices[mint]);
  const found = Object.entries(prices).find(
    ([key]) => key.toLowerCase() === mint.toLowerCase(),
  );
  return found ? num(found[1]) : null;
}

function infoReceipts(
  info: TokenInfoData,
  endpoint: string,
  clock: { dataMode: Receipt["dataMode"]; fetchedAt: string },
): Receipt[] {
  const fields: Array<[string, string | number | null]> = [
    ["data.attributes.symbol", info.symbol],
    ["data.attributes.name", info.name],
    ["data.attributes.gt_score", info.gtScore],
    ["data.attributes.gt_verified", info.gtVerified === null ? null : String(info.gtVerified)],
    ["data.attributes.holders.count", info.holdersCount],
    ["data.attributes.holders.distribution_percentage.top_10", info.top10Pct],
    ["data.attributes.mint_authority", info.mintAuthority],
    ["data.attributes.freeze_authority", info.freezeAuthority],
    [
      "data.attributes.is_honeypot",
      info.isHoneypot === null ? null : String(info.isHoneypot),
    ],
  ];
  return fields.map(([field, value]) =>
    receipt({
      source: "coingecko",
      endpoint,
      field,
      value,
      fetchedAt: clock.fetchedAt,
      dataMode: clock.dataMode,
      docsUrl: INFO_DOCS,
    }),
  );
}

export async function getTokenInfo(
  mint: string,
): Promise<ProviderPayload<TokenInfoData>> {
  const endpoint = `/onchain/networks/solana/tokens/${mint}/info`;
  if (getConfig().dataMode === "mock") {
    const fixture = loadFixture(mint);
    if (!fixture) {
      return unavailable(new ProviderUnavailable(404, "No fixture for this mint"));
    }
    const info = parseTokenInfo(fixture.tokenInfo);
    if (!info) return unavailable(new ProviderUnavailable(404, "Fixture has no token info"));
    const clock = fixtureClock(fixture.meta);
    return { data: info, receipts: infoReceipts(info, endpoint, clock) };
  }
  try {
    const body = await liveGet(endpoint);
    const info = parseTokenInfo(body);
    if (!info) return unavailable(new ProviderUnavailable(404, "Token info missing"));
    const clock = { dataMode: "live" as const, fetchedAt: new Date().toISOString() };
    return { data: info, receipts: infoReceipts(info, endpoint, clock) };
  } catch (error) {
    return unavailable(error);
  }
}

function poolReceipts(
  pool: PoolRow,
  endpoint: string,
  clock: { dataMode: Receipt["dataMode"]; fetchedAt: string },
): Receipt[] {
  const fields: Array<[string, string | number | null]> = [
    ["data[0].attributes.name", pool.name],
    ["data[0].attributes.pool_created_at", pool.poolCreatedAt],
    ["data[0].attributes.reserve_in_usd", pool.reserveInUsd],
    ["data[0].attributes.volume_usd.h24", pool.volumeH24],
    ["data[0].attributes.price_change_percentage.h24", pool.priceChangeH24],
    ["data[0].attributes.fdv_usd", pool.fdvUsd],
    ["data[0].attributes.market_cap_usd", pool.marketCapUsd],
  ];
  return fields.map(([field, value]) =>
    receipt({
      source: "coingecko",
      endpoint,
      field,
      value,
      fetchedAt: clock.fetchedAt,
      dataMode: clock.dataMode,
      docsUrl: POOLS_DOCS,
    }),
  );
}

export async function getTopPools(
  mint: string,
): Promise<ProviderPayload<PoolRow[]>> {
  const endpoint = `/onchain/networks/solana/tokens/${mint}/pools`;
  if (getConfig().dataMode === "mock") {
    const fixture = loadFixture(mint);
    if (!fixture) return unavailable(new ProviderUnavailable(404, "No fixture for this mint"));
    const pools = parsePools(fixture.pools);
    const clock = fixtureClock(fixture.meta);
    const top = pools[0];
    return {
      data: pools,
      receipts: top ? poolReceipts(top, endpoint, clock) : [],
    };
  }
  try {
    const body = await liveGet(endpoint);
    const pools = parsePools(body);
    const clock = { dataMode: "live" as const, fetchedAt: new Date().toISOString() };
    return {
      data: pools,
      receipts: pools[0] ? poolReceipts(pools[0], endpoint, clock) : [],
    };
  } catch (error) {
    return unavailable(error);
  }
}

export async function getTopHolders(
  mint: string,
): Promise<ProviderPayload<HolderRow[]>> {
  const endpoint = `/onchain/networks/solana/tokens/${mint}/top_holders?holders=10`;
  if (getConfig().dataMode === "mock") {
    const fixture = loadFixture(mint);
    if (!fixture) return unavailable(new ProviderUnavailable(404, "No fixture for this mint"));
    const holders = parseHolders(fixture.topHolders);
    const clock = fixtureClock(fixture.meta);
    return {
      data: holders,
      receipts: holders.slice(0, 10).map((holder) =>
        receipt({
          source: "coingecko",
          endpoint,
          field: `data.attributes.holders[${holder.rank}].percentage`,
          value: holder.percentage,
          fetchedAt: clock.fetchedAt,
          dataMode: clock.dataMode,
          docsUrl: HOLDERS_DOCS,
        }),
      ),
    };
  }
  try {
    const body = await liveGet(endpoint);
    const holders = parseHolders(body);
    const clock = { dataMode: "live" as const, fetchedAt: new Date().toISOString() };
    return {
      data: holders,
      receipts: holders.slice(0, 10).map((holder) =>
        receipt({
          source: "coingecko",
          endpoint,
          field: `data.attributes.holders[${holder.rank}].percentage`,
          value: holder.percentage,
          fetchedAt: clock.fetchedAt,
          dataMode: "live",
          docsUrl: HOLDERS_DOCS,
        }),
      ),
    };
  } catch (error) {
    return unavailable(error);
  }
}

export async function getTokenPrice(
  mint: string,
): Promise<ProviderPayload<TokenPriceData>> {
  const endpoint = `/onchain/simple/networks/solana/token_price/${mint}`;
  if (getConfig().dataMode === "mock") {
    const fixture = loadFixture(mint);
    if (!fixture) return unavailable(new ProviderUnavailable(404, "No fixture for this mint"));
    const usd = priceFromBody(fixture.price, mint);
    const clock = fixtureClock(fixture.meta);
    return {
      data: { mint, usd },
      receipts: [
        receipt({
          source: "coingecko",
          endpoint,
          field: `data.attributes.token_prices.${mint}`,
          value: usd,
          fetchedAt: clock.fetchedAt,
          dataMode: clock.dataMode,
          docsUrl: PRICE_DOCS,
        }),
      ],
    };
  }
  try {
    const body = await liveGet(endpoint);
    const usd = priceFromBody(body, mint);
    return {
      data: { mint, usd },
      receipts: [
        receipt({
          source: "coingecko",
          endpoint,
          field: `data.attributes.token_prices.${mint}`,
          value: usd,
          fetchedAt: new Date().toISOString(),
          dataMode: "live",
          docsUrl: PRICE_DOCS,
        }),
      ],
    };
  } catch (error) {
    return unavailable(error);
  }
}

function mockSearch(query: string): PoolRow[] {
  const needle = query.trim().toLowerCase();
  const dir = path.join(process.cwd(), "fixtures");
  let files: string[] = [];
  try {
    files = readdirSync(dir).filter((name) => name.endsWith(".json"));
  } catch {
    return [];
  }
  const rows: PoolRow[] = [];
  for (const file of files) {
    const mint = file.slice(0, -".json".length);
    const fixture: FixtureFile | null = loadFixture(mint);
    if (!fixture) continue;
    const info = parseTokenInfo(fixture.tokenInfo);
    const pools = parsePools(fixture.pools);
    const top = pools[0];
    const symbol = info?.symbol.toLowerCase() ?? "";
    const name = info?.name.toLowerCase() ?? "";
    const poolName = top?.name?.toLowerCase() ?? "";
    if (
      symbol !== needle &&
      name !== needle &&
      !poolName.includes(needle) &&
      mint.toLowerCase() !== needle
    ) {
      continue;
    }
    rows.push({
      name: top?.name ?? info?.name ?? null,
      poolCreatedAt: top?.poolCreatedAt ?? null,
      reserveInUsd: top?.reserveInUsd ?? null,
      volumeH24: top?.volumeH24 ?? null,
      priceChangeH24: top?.priceChangeH24 ?? null,
      fdvUsd: top?.fdvUsd ?? null,
      marketCapUsd: top?.marketCapUsd ?? null,
      baseMint: mint,
      quoteMint: null,
      network: "solana",
    });
  }
  rows.sort((a, b) => (b.reserveInUsd ?? 0) - (a.reserveInUsd ?? 0));
  return rows;
}

export async function searchPools(
  query: string,
): Promise<ProviderPayload<PoolRow[]>> {
  const endpoint = `/onchain/search/pools?query=${encodeURIComponent(query)}&network=solana&include=base_token,quote_token`;
  if (getConfig().dataMode === "mock") {
    const rows = mockSearch(query);
    return {
      data: rows,
      receipts: rows[0]
        ? [
            receipt({
              source: "coingecko",
              endpoint,
              field: "data[0].attributes.reserve_in_usd",
              value: rows[0].reserveInUsd,
              fetchedAt: "2026-01-01T00:00:00.000Z",
              dataMode: "synthetic",
              docsUrl: SEARCH_DOCS,
            }),
          ]
        : [],
    };
  }
  try {
    const body = await liveGet(endpoint);
    const rows = parsePools(body).filter(
      (row) => row.network === null || row.network === "solana",
    );
    rows.sort((a, b) => (b.reserveInUsd ?? 0) - (a.reserveInUsd ?? 0));
    return {
      data: rows,
      receipts: rows[0]
        ? [
            receipt({
              source: "coingecko",
              endpoint,
              field: "data[0].attributes.reserve_in_usd",
              value: rows[0].reserveInUsd,
              fetchedAt: new Date().toISOString(),
              dataMode: "live",
              docsUrl: SEARCH_DOCS,
            }),
          ]
        : [],
    };
  } catch (error) {
    return unavailable(error);
  }
}

export async function getNewPools(): Promise<ProviderPayload<PoolRow[]>> {
  const endpoint =
    "/onchain/networks/solana/new_pools?include=base_token,quote_token";
  const docsUrl = "https://docs.coingecko.com/reference/latest-pools-network";
  if (getConfig().dataMode === "mock") {
    const filePath = path.join(process.cwd(), "fixtures", "new_pools.json");
    if (!existsSync(filePath)) return { data: [], receipts: [] };
    const body: unknown = JSON.parse(readFileSync(filePath, "utf8"));
    const rows = parsePools(body);
    return {
      data: rows,
      receipts: [
        receipt({
          source: "coingecko",
          endpoint,
          field: "data",
          value: rows.length,
          fetchedAt: "2026-01-01T00:00:00.000Z",
          dataMode: "synthetic",
          docsUrl,
        }),
      ],
    };
  }
  try {
    const body = await liveGet(endpoint);
    return {
      data: parsePools(body),
      receipts: [
        receipt({
          source: "coingecko",
          endpoint,
          field: "data",
          value: Array.isArray(asRecord(body)?.data)
            ? (asRecord(body)?.data as unknown[]).length
            : 0,
          fetchedAt: new Date().toISOString(),
          dataMode: "live",
          docsUrl,
        }),
      ],
    };
  } catch (error) {
    return unavailable(error);
  }
}
