export function Attribution({ className = "" }: { className?: string }) {
  return (
    <p className={`text-sm text-[#b7c0d8] ${className}`}>
      <a className="underline decoration-white/30 underline-offset-4 hover:decoration-white" href="https://www.coingecko.com/en/api" rel="noreferrer" target="_blank">
        Data by CoinGecko API
      </a>
    </p>
  );
}
