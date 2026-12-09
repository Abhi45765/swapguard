import { getConfig } from "@/lib/config";

export default function Home() {
  const { dataMode } = getConfig();
  const badge = dataMode === "live" ? "LIVE" : "MOCK";

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-24">
      <h1 className="text-4xl font-semibold tracking-tight">SwapGuard</h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        A rules-backed swap safety check. Not financial advice.
      </p>
      <span className="rounded-full border border-zinc-300 px-3 py-1 text-sm font-medium tracking-wide dark:border-zinc-700">
        {badge}
      </span>
    </main>
  );
}
