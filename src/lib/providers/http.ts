import { redact } from "@/lib/config";
import { ProviderUnavailable } from "@/lib/providers/errors";

const TTL_MS = 30_000;
const cache = new Map<string, { at: number; body: unknown }>();

export function clearProviderCache(): void {
  cache.clear();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchJson(
  url: string,
  headers: Record<string, string>,
): Promise<unknown> {
  const cached = cache.get(url);
  if (cached && Date.now() - cached.at < TTL_MS) return cached.body;

  let lastError: ProviderUnavailable | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt > 0) await sleep(300 * 2 ** (attempt - 1));
    let response: Response;
    try {
      response = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(8_000),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : "request failed";
      lastError = new ProviderUnavailable(0, redact(reason));
      continue;
    }

    if (response.status === 401 || response.status === 403 || response.status === 404) {
      throw new ProviderUnavailable(
        response.status,
        `HTTP ${response.status} from upstream`,
      );
    }

    if (response.status === 429 || response.status >= 500) {
      lastError = new ProviderUnavailable(
        response.status,
        `HTTP ${response.status} from upstream`,
      );
      continue;
    }

    if (!response.ok) {
      throw new ProviderUnavailable(
        response.status,
        `HTTP ${response.status} from upstream`,
      );
    }

    try {
      const body: unknown = await response.json();
      cache.set(url, { at: Date.now(), body });
      return body;
    } catch {
      throw new ProviderUnavailable(0, "Upstream response was not JSON");
    }
  }

  throw lastError ?? new ProviderUnavailable(0, "Upstream request failed");
}
