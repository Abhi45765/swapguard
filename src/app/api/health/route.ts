import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";

export function GET() {
  const config = getConfig();
  return NextResponse.json({
    ok: true,
    dataMode: config.dataMode,
    llmProvider: config.llmProvider,
    hasCoingeckoKey: config.hasCoingeckoKey,
    hasJupiterKey: config.hasJupiterKey,
  });
}
