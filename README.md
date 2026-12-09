# SwapGuard

SwapGuard is a chat agent for the Long Tail hackathon. Ask whether a swap such as "Can I safely swap 500 USDC into a token?" looks safe. CoinGecko on-chain data, Solana RPC, and an optional Jupiter quote feed a deterministic rules engine that returns ALLOW, WARN, or BLOCK with an evidence receipt. An LLM only explains that verdict, and every number in the explanation is checked against the receipt.

Status: in development. No swap is ever signed or sent. This is not financial advice. Data by CoinGecko API where CoinGecko data is shown.

## Quickstart

```bash
npm i
cp .env.example .env.local
npm run dev
```

On Windows PowerShell, copy the example env with `Copy-Item .env.example .env.local`. Leave `DATA_MODE=mock` to run on labelled synthetic fixtures with no network calls. Open http://localhost:3000.
