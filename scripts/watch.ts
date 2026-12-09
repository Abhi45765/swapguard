import { loadLocalEnv } from "./load-env";

loadLocalEnv();

function printReport(report: {
  results: Array<{ verdict: string; symbol: string; topReasons: string[]; reason: string }>;
  counts: Record<string, number>;
}): void {
  for (const result of report.results) {
    const reason = result.topReasons[0] ?? result.reason;
    console.log(`${result.verdict} ${result.symbol} ${reason}`);
  }
  const counts = report.counts;
  console.log(
    `summary ALLOW ${counts.ALLOW ?? 0} WARN ${counts.WARN ?? 0} BLOCK ${counts.BLOCK ?? 0} INCONCLUSIVE ${counts.INCONCLUSIVE ?? 0}`,
  );
}

async function main(): Promise<void> {
  const once = process.argv.includes("--once");
  const minutes = Number(process.env.WATCH_INTERVAL_MINUTES ?? "5");
  const intervalMs = Number.isFinite(minutes) && minutes > 0 ? minutes * 60_000 : 5 * 60_000;
  const { runWatchCycle } = await import("../src/lib/watch");
  do {
    const report = await runWatchCycle();
    printReport(report);
    if (once) return;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  } while (!once);
}

main().catch((error: unknown) => {
  const reason = error instanceof Error ? error.message : "watch failed";
  console.error(reason);
  process.exit(1);
});
