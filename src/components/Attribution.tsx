export function Attribution({ className = "" }: { className?: string }) {
  return (
    <p className={`text-sm ${className}`}>
      <a
        className="font-medium underline decoration-zinc-400 underline-offset-2 hover:decoration-current"
        href="https://www.coingecko.com/en/api"
        rel="noreferrer"
        target="_blank"
      >
        Data by CoinGecko API
      </a>
    </p>
  );
}
