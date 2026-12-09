import { z } from "zod";
import { redact } from "@/lib/config";
import { runAgent } from "@/lib/agent";

const bodySchema = z.object({
  message: z.string().trim().min(1).max(300),
});

const hits = new Map<string, number[]>();
const WINDOW_MS = 60_000;
const LIMIT = 20;

function allow(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= LIMIT) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

export async function POST(request: Request): Promise<Response> {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allow(ip)) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "Message is required" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Message must be 1 to 300 characters" }, { status: 400 });
  }
  try {
    const response = await runAgent(parsed.data.message);
    return Response.json(JSON.parse(redact(JSON.stringify(response))));
  } catch {
    return Response.json({ error: "The check failed" }, { status: 500 });
  }
}
