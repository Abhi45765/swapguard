import { readFileSync } from "node:fs";
import path from "node:path";

export function GET(): Response {
  const raw = readFileSync(path.join(process.cwd(), "src", "data", "presets.json"), "utf8");
  return Response.json(JSON.parse(raw) as unknown);
}
