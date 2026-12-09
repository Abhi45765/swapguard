# API notes

Confirmed against public docs on 9 Dec 2026 by reading https://docs.coingecko.com/llms.txt and the pages it lists, plus https://developers.jup.ag/docs/llms.txt (the docs host moved from dev.jup.ag to developers.jup.ag; dev.jup.ag/docs redirects into that index).

## CoinGecko

Pro base `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key` (query alias `x_cg_pro_api_key`). Demo base `https://api.coingecko.com/api/v3`, header `x-cg-demo-api-key`. Confirmed in https://docs.coingecko.com/reference/authentication.md and https://docs.coingecko.com/demo/reference/authentication.md. Onchain paths sit under the same base plus `/onchain`. Calls without a key are rejected (docs describe header or query auth; this project sends the header only).

Solana network id is `solana` (token info supported-networks table).

### GET `/onchain/networks/{network}/tokens/{address}/info`

https://docs.coingecko.com/reference/token-info-contract-address.md

`data.attributes` fields this project reads:

- `address`, `name`, `symbol`, `coingecko_coin_id` (nullable)
- `gt_score` (number), `gt_verified` (boolean)
- `holders.count` (integer), `holders.distribution_percentage.top_10` (string in the published example, e.g. `"32.9547"`; other keys `11_20`, `21_40`, `rest` on Solana)
- `mint_authority`, `freeze_authority` (strings; example `"no"`)
- `is_honeypot` (boolean or string; example value is `unknown`, not only `"yes"`/`"no"`)
- `launchpad_details` optional: `graduation_percentage`, `completed`, `completed_at`, `migrated_destination_pool_address`

The context's `"yes"`/`"no"` authority strings match the example. `top_10` is documented as a string. `is_honeypot` is not only `"yes"`/`"no"`/`"unknown"`. Metadata text is unvetted unless `gt_verified` is true. This project never sends raw name, description, or socials to an LLM.

### GET `/onchain/networks/{network}/tokens/{token_address}/pools`

https://docs.coingecko.com/reference/top-pools-contract-address.md

`data[]` ranked by liquidity and 24h volume (default sort `h24_volume_usd_liquidity_desc`). Attributes used:

- `name`, `pool_created_at` (ISO string)
- `reserve_in_usd` (string, nullable; live examples can be negative)
- `volume_usd.h24` (string)
- `price_change_percentage.h24` (string)
- `fdv_usd`, `market_cap_usd` (string or null)

### GET `/onchain/networks/{network}/tokens/{address}/top_holders`

https://docs.coingecko.com/reference/top-token-holders-token-address.md

`data.attributes.holders[]`: `rank`, `address`, `label` (nullable), `percentage` (string), plus `amount` and `value`. Optional query `holders` (default 10, Solana max 40). **Analyst plan and above only.** Demo keys should be treated as UNAVAILABLE on 401/403. Beta coverage.

### GET `/onchain/simple/networks/{network}/token_price/{addresses}`

https://docs.coingecko.com/reference/onchain-simple-price.md

`data.attributes.token_prices` is an object keyed by the contract address, value is a USD price string. Unknown addresses are omitted.

### GET `/onchain/search/pools`

https://docs.coingecko.com/reference/search-pools.md

Query params: `query` (pool address, token name, symbol, or token address), optional `network`, optional `include` (`base_token`, `quote_token`, `dex`), optional `page`. Same pool attribute shape as top pools. Related token addresses arrive under `included[]` when `include` is set. The context path is correct.

### GET `/onchain/networks/{network}/new_pools`

https://docs.coingecko.com/reference/latest-pools-network.md

Newest pools on that network (docs: created within the past 48 hours). Same pool shape: `attributes.name`, `attributes.pool_created_at`, `attributes.reserve_in_usd`, and `relationships.base_token` / `quote_token` (addresses via `included[].attributes.address` when `include=base_token,quote_token`). The context path is correct. The watcher calls this in live mode. Mock mode reads `fixtures/new_pools.json`, which is labelled synthetic.

## Solana RPC

`getAccountInfo` with `{"encoding":"jsonParsed"}`. For a mint account, `result.value.data.parsed.info` includes `mintAuthority`, `freezeAuthority`, `supply`, and `decimals`. A JSON `null` authority means that authority is renounced. Default URL `https://api.mainnet-beta.solana.com` (override with `SOLANA_RPC_URL`). This shape is the standard Solana JSON-RPC parsed mint layout; CoinGecko docs do not describe it.

## Jupiter

https://developers.jup.ag/docs/api-reference/swap/order.md and the Swap API V2 index.

The Metis v1 URL `GET https://api.jup.ag/swap/v1/quote` is superseded. Current quote-only call (no `taker`, so the response has no transaction to sign):

`GET https://api.jup.ag/swap/v2/order?inputMint=&outputMint=&amount=&slippageBps=50`

Header `x-api-key` (portal is https://developers.jup.ag/portal; the older portal.jup.ag name is the same product).

Fields used: `outAmount` (string, raw units), `priceImpact` (number, percentage points, e.g. `-0.1` means -0.1%), deprecated `priceImpactPct` (string decimal ratio). This project reads `outAmount` for the price check and records `priceImpact` when present, falling back to `priceImpactPct`. No order is executed and `/execute` is never called.

## Not re-checked live

No CoinGecko or Jupiter key was used while writing this file, so response bodies were confirmed from the published OpenAPI examples, not from a live 200 response. Top holders on a Demo plan was not called; the docs already say that endpoint needs Analyst or above.
