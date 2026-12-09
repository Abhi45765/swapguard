import { getConfig } from "@/lib/config";
import { loadFixture } from "@/lib/fixtures";
import { ProviderUnavailable } from "@/lib/providers/errors";
import { fixtureClock, receipt } from "@/lib/providers/receipts";
import type { Receipt } from "@/lib/types";

export type MintAuthorities = {
  mintAuthority: string | null;
  freezeAuthority: string | null;
  decimals: number | null;
  supply: string | null;
};

export type MintAuthorityResult = {
  data: MintAuthorities | null;
  receipts: Receipt[];
  unavailable?: { statusCode: number; reason: string };
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

function parseInfo(body: unknown): MintAuthorities | null {
  const value = asRecord(asRecord(body)?.result)?.value;
  if (value === null) return null;
  const info = asRecord(
    asRecord(asRecord(asRecord(value)?.data)?.parsed)?.info,
  );
  if (!info) return null;
  const mintAuthority = info.mintAuthority;
  const freezeAuthority = info.freezeAuthority;
  const decimals = info.decimals;
  return {
    mintAuthority: typeof mintAuthority === "string" ? mintAuthority : null,
    freezeAuthority: typeof freezeAuthority === "string" ? freezeAuthority : null,
    decimals: typeof decimals === "number" ? decimals : null,
    supply: typeof info.supply === "string" ? info.supply : null,
  };
}

export async function getMintAuthorities(mint: string): Promise<MintAuthorityResult> {
  const endpoint = "solana-rpc:getAccountInfo jsonParsed";
  if (getConfig().dataMode === "mock") {
    const fixture = loadFixture(mint);
    if (!fixture) {
      return {
        data: null,
        receipts: [],
        unavailable: { statusCode: 404, reason: "No fixture for this mint" },
      };
    }
    const data = parseInfo(fixture.rpcMint);
    const clock = fixtureClock(fixture.meta);
    if (!data) {
      return {
        data: null,
        receipts: [],
        unavailable: { statusCode: 404, reason: "Fixture has no parsed mint" },
      };
    }
    return { data, receipts: authorityReceipts(data, endpoint, clock) };
  }

  try {
    const body = await postRpc(mint);
    const data = parseInfo(body);
    if (!data) {
      return {
        data: null,
        receipts: [],
        unavailable: { statusCode: 404, reason: "Mint account was not parsed" },
      };
    }
    const clock = { dataMode: "live" as const, fetchedAt: new Date().toISOString() };
    return { data, receipts: authorityReceipts(data, endpoint, clock) };
  } catch (error) {
    const reason =
      error instanceof ProviderUnavailable ? error.message : "Solana RPC failed";
    const statusCode = error instanceof ProviderUnavailable ? error.statusCode : 0;
    return { data: null, receipts: [], unavailable: { statusCode, reason } };
  }
}

async function postRpc(mint: string): Promise<unknown> {
  const url = getConfig().solanaRpcUrl;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getAccountInfo",
        params: [mint, { encoding: "jsonParsed" }],
      }),
      signal: AbortSignal.timeout(8_000),
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "request failed";
    throw new ProviderUnavailable(0, reason);
  }
  if (!response.ok) {
    throw new ProviderUnavailable(response.status, `HTTP ${response.status} from Solana RPC`);
  }
  return response.json();
}

function authorityReceipts(
  data: MintAuthorities,
  endpoint: string,
  clock: { dataMode: Receipt["dataMode"]; fetchedAt: string },
): Receipt[] {
  const fields: Array<[string, string | number | null]> = [
    ["result.value.data.parsed.info.mintAuthority", data.mintAuthority],
    ["result.value.data.parsed.info.freezeAuthority", data.freezeAuthority],
    ["result.value.data.parsed.info.decimals", data.decimals],
    ["result.value.data.parsed.info.supply", data.supply],
  ];
  return fields.map(([field, value]) =>
    receipt({
      source: "solana-rpc",
      endpoint,
      field,
      value,
      fetchedAt: clock.fetchedAt,
      dataMode: clock.dataMode,
    }),
  );
}
