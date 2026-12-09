import { z } from "zod";
import { redact } from "@/lib/config";
import { guardSwap } from "@/lib/guard";
import { isMintAddress } from "@/lib/mints";
import { allowRequest, clientIp } from "@/lib/rateLimit";

const bodySchema = z.object({
  mint: z.string().refine(isMintAddress, "mint must be a Solana address"),
  inputSymbol: z.enum(["USDC", "USDT", "SOL"]).default("USDC"),
  amount: z.number().positive().max(1_000_000_000),
});

export async function POST(request: Request): Promise<Response> {
  if (!allowRequest(`guard:${clientIp(request)}`, 20, 60_000)) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "A mint and amount are required" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "mint, inputSymbol, and a positive amount are required" }, { status: 400 });
  }
  try {
    const result = await guardSwap(parsed.data);
    return Response.json(JSON.parse(redact(JSON.stringify(result))));
  } catch {
    return Response.json({ error: "The check failed" }, { status: 500 });
  }
}
