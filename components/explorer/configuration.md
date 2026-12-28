<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain Platform Explorer: Configuration

## Configuration Sources

The explorer resolves configuration from multiple sources in priority order:

1. **Environment variables**: loaded from `.env` via dotenv
2. **xchain-hub**: fetched via JSON-RPC on startup and refreshed every 60 seconds
3. **Local config.json**: fallback file at `src/config.json`
4. **NODE_CONFIG**: JSON string environment variable (alternative to config.json file)

Hub-sourced configuration takes precedence for database connection details, allowing centralized management across all explorer instances. Environment variables control server-level settings (ports, SSL, debug mode).

## Environment Variables

### Server Settings

| Variable | Required | Default | Description |
|---|---|---|---|
| `EXPLORER_API_PORT_HTTP` | No | `8080` | HTTP server port |
| `EXPLORER_API_PORT_HTTPS` | No | `8081` | HTTPS server port |
| `EXPLORER_CONTENT_VIEWER_ORIGIN` | No | None | HTTPS origin (scheme, host and optional port only) that serves the custom token content viewer page; token pages frame custom content from it. Anything else, or unset, leaves the viewer off. |
| `EXPLORER_DEFAULT_THEME` | No | `classic` | Theme served to a visitor who has not picked one: a directory name under `src/content/themes` (`classic`, `skin-demo`). An unknown name falls back to `classic`. |
| `EXPLORER_HUB_PRICE_MAX_AGE_S` | No | `1200` | Seconds after the newest hub price snapshot before `/api/status` reads hub prices as stale. A per-coin override `EXPLORER_HUB_PRICE_MAX_AGE_S_<COIN>` (for example `_TDOGE`) wins over the global value. |
| `EXPLORER_HUB_SOURCE_MAX_AGE_S` | No | `10800` | Seconds after the newest hub checkpoint before `/api/status` reads that chain's `hub_source` as stale. A per-coin override `EXPLORER_HUB_SOURCE_MAX_AGE_S_<COIN>` (for example `_BTC`) wins over the global value. |
| `API_HOST` | No | `127.0.0.1` | Bind address for the API server |
| `DEBUG` | No | None | Enable debug output when set to any truthy value |
| `EXPLORER_SERVER_TIMING` | No | None | Set to `1` to add a per-request `Server-Timing` response header with database time and query count, app time, and a cache hit or miss entry. `DEBUG` also turns it on; with `DEBUG` unset, anything else leaves it off. |
| `PROM_CI_BASE_SHA` | No | _(unset: falls back to the merge-base with `origin/develop`)_ | Diff base commit for `bin/ci_fast_select.js`'s fast CI test selection: the CI venue's gate exports the target ref's value before the push, and the selector diffs `HEAD` against it to pick which test groups to run. Falls back to `git merge-base HEAD origin/develop` when unset or when the value is not a resolvable commit. Never read by the running explorer process. |
| `XCHAIN_SIBLING_ROOT` | No | _(unset: walks up from the explorer checkout to find `xchain-indexer`)_ | Directory that holds the sibling repositories. `src/action-detail/indexer_schema_contract.js` reads the indexer schema from `<root>/xchain-indexer` to check every field the summary projection selects; tests and tooling use it, the running server does not. |
| `EXPLORER_FORCE_HTTPS` | No | None | Explicitly enable (`1`) or disable (`0`) the HTTPS-hardening headers (HSTS and `upgrade-insecure-requests`). By default they are active only when `NODE_ENV=production`, so plain-HTTP dev/regtest deploys are not broken. Set to `1` when running behind a TLS-terminating proxy without `NODE_ENV=production`. |
| `EXPLORER_HOLDERS_CACHE_MS` | No | `15000` | TTL (ms) of the per-tick holders-query result cache. `getHolders` requires an unindexable full-table filesort, so results are cached briefly to bound repeated-query cost. |
| `EXPLORER_HOLDERS_CACHE_MAX` | No | `500` | Maximum number of distinct holders-query results kept in the cache. |
| `EXPLORER_TOKEN_STATS_CACHE_MS` | No | `60000` | How long, in milliseconds, the per-coin token summary and leaderboards stay cached before the next request rebuilds them; a chain reorg also clears the cache. |
| `EXPLORER_ACTIVITY_STATS_CACHE_MS` | No | `60000` | How long, in milliseconds, the per-coin address activity statistics stay cached before the next request rebuilds them; a chain reorg also clears the cache. |
| `EXPLORER_CONTRACT_STATS_CACHE_MS` | No | `60000` | How long, in milliseconds, the per-coin contract summary and leaderboards stay cached before the next request rebuilds them; a chain reorg also clears the cache. |
| `EXPLORER_DISPENSER_STATS_CACHE_MS` | No | `60000` | How long, in milliseconds, the per-coin dispenser statistics stay cached before the next request rebuilds them; a chain reorg also clears the cache. |
| `EXPLORER_EXECUTION_STATS_CACHE_MS` | No | `60000` | How long, in milliseconds, the per-coin contract execution status statistics stay cached before the next request rebuilds them; a chain reorg also clears the cache. |
| `EXPLORER_MARKET_STATS_CACHE_MS` | No | `60000` | How long, in milliseconds, the per-coin market and order statistics stay cached before the next request rebuilds them; a chain reorg also clears the cache. |
| `EXPLORER_ORDER_STATS_CACHE_MS` | No | `60000` | How long, in milliseconds, the per-coin order statistics stay cached before the next request rebuilds them; a chain reorg also clears the cache. |
| `EXPLORER_ADDRESS_STATS_CACHE_MS` | No | `60000` | How long, in milliseconds, the address summary statistics for each coin and reorg generation stay cached before the next request rebuilds them; advancing the coin's reorg generation also invalidates the cached entry. |
| `EXPLORER_LIST_TOTALS_CACHE_MS` | No | `60000` | How long, in milliseconds, the row total of a paged list over chain-derived tables stays cached. |
| `EXPLORER_MIRROR_TOTALS_CACHE_MS` | No | `15000` | How long, in milliseconds, the row total of a paged list over hub-mirrored tables stays cached. It is shorter because the hub restamps those rows on its own clock. |
| `EXPLORER_LIST_TOTALS_CACHE_MAX` | No | `1000` | Maximum number of list totals kept in the cache; the oldest entry is dropped when it is full. |
| `EXPLORER_PRICE_STATS_CACHE_MS` | No | `60000` | How long, in milliseconds, the per-coin oracle price statistics stay cached before the next request rebuilds them; a chain reorg also clears the cache. |
| `EXPLORER_SWAP_STATS_CACHE_MS` | No | `60000` | How long, in milliseconds, the per-coin swap statistics stay cached before the next request rebuilds them; a chain reorg also clears the cache, and concurrent requests for the same coin share one rebuild. A non-numeric or zero value falls back to the default. |
| `EXPLORER_TWO_PARTY_DENSE_ROWS` | No | `10000` | Row count at or over which an address of a two-party action family is paged through the ordered-walk query instead of the id-set query. 10,000 balances a family of about 1.1M rows; a non-numeric or non-positive value falls back to the default. |
| `EXPLORER_BIND_HOST` | No | `127.0.0.1` | Interface both API listeners bind. Loopback by default so the one trusted proxy hop is the only way in; the container image sets `0.0.0.0` so its published port reaches it. An empty value counts as unset. |
| `HTTP_PROXY`, `HTTPS_PROXY`, `http_proxy`, `https_proxy` | No | None | Ignored by guarded outbound fetches (icon downloads and relay calls), which always connect directly so the SSRF guard sees the real destination. When any is set, the explorer logs once that it is being ignored. |
| `EXPLORER_FEESCHEDULE_CACHE_MS` | No | `15000` | Lifetime (ms) of a cached per-indexer fee schedule before it is refetched. Read per call through the config env view. |
| `EXPLORER_FEESCHEDULE_STALE_MAX_MS` | No | `120000` | Longest age (ms) at which a cached fee schedule is still served while the indexer is failing, bridging a short indexer outage. Read per call through the config env view. |
| `EXPLORER_TOTALS_CACHE_MS` | No | `60000` | TTL (ms) of the platform-totals query cache. |
| `MEMPOOL_COUNT_CACHE_MS` | No | `15000` | TTL (ms) of the mempool-count cache. |
| `PRICE_CACHE_MS` | No | `60000` | TTL (ms) of the oracle-price cache. |
| `FEE_CACHE_MS` | No | `60000` | TTL (ms) of the fee-schedule cache. |
| `EXPLORER_TIP_MEMO_MS` | No | `1000` | How long (ms) a coin's chain-tip lookup is memoized. The tip is the generation key for the cached list results (`getBalances`/`getHolders`/`getTokens`), so this bounds the tip probe to one index-max query per coin per window rather than one per request. A probe that fails returns null and the caller skips the cache for that request. |
| `EXPLORER_WALLET_URL` | No | `https://wallet.xchain.io` | Wallet handoff target for the contract page's Write Contract card. Set it to an **empty string** to disable the card entirely; the default applies only when the variable is unset, never when it is set to `''`. |
| `ENCODER_URL` | No | None | Encoder base URL used for the UI's fee estimate. Unset returns a conservative `{low:1, medium:2, high:3}` fallback rather than an error. |
| `UTXO_TRACKER_URL_<COIN>` | No | None | Per-coin UTXO-tracker base URL, used to fill the address page's balance and UTXO panel from the tracker's `GET /info/<address>`. `COIN` is the route code (`BTC`, `TBTC`, `RDOGE`, …). The transaction state API reads the same setting to look for a transaction's block, by these names: `UTXO_TRACKER_URL_BTC`, `UTXO_TRACKER_URL_TBTC`, `UTXO_TRACKER_URL_RBTC`, `UTXO_TRACKER_URL_LTC`, `UTXO_TRACKER_URL_TLTC`, `UTXO_TRACKER_URL_RLTC`, `UTXO_TRACKER_URL_DOGE`, `UTXO_TRACKER_URL_TDOGE`, `UTXO_TRACKER_URL_RDOGE`. |
| `UTXO_TRACKER_URL` | No | None | Fallback tracker base URL when no coin-specific variable is set. With neither configured the address page shows an honest "Unavailable" rather than fabricated zeroes. |
| `ENCODER_STATUS_URL_<COIN>` | No | None | Address of that coin's own encoder. When the coin's UTXO tracker finds no block for a transaction and none of the explorer's own sources know it, the explorer asks this encoder (`get_tx_status`) whether the transaction is waiting in the coin's mempool. It is asked only when a tracker is configured for the coin, and it never falls back to `ENCODER_URL`. Each question has 2.5 seconds, an answer is kept for 60 seconds, and all visitors together share 20 questions a minute per encoder. Unset, no encoder is asked and the explorer's own reading of the mempool stands, so a waiting payment that holds no XChain action is reported as `unknown`. Set but not answering, the state is `unavailable`. The names are `ENCODER_STATUS_URL_BTC`, `ENCODER_STATUS_URL_TBTC`, `ENCODER_STATUS_URL_RBTC`, `ENCODER_STATUS_URL_LTC`, `ENCODER_STATUS_URL_TLTC`, `ENCODER_STATUS_URL_RLTC`, `ENCODER_STATUS_URL_DOGE`, `ENCODER_STATUS_URL_TDOGE`, `ENCODER_STATUS_URL_RDOGE`. |
| `HUB_URL` | No | None | Hub base URL used to fetch the coin's USD price for the UI. Unset leaves the `$0.00` placeholder, which is also what testnet and regtest route codes get, since the oracle only prices mainnet assets. |
| `EXPLORER_TIP_MAX_AGE_S` | No | `21600` | Age (seconds) past which a coin's newest indexed block counts as stale. A stale coin is reported `stale: true` by `/{COIN}/api/status` and its data responses carry the freshness marker, so consumers stop treating this instance as current for it. It stays in that response's `available` map unless `EXPLORER_STALE_FAIL_CLOSED=1` is set. The gate fails closed: a missing or unreadable `block_time` also reads stale. Set to `0` to disable the gate for every coin. |
| `EXPLORER_TIP_MAX_AGE_S_<COIN>` | No | value of `EXPLORER_TIP_MAX_AGE_S` | Per-coin override of the tip-age threshold, where `COIN` is the route code (`BTC`, `TBTC`, `RDOGE`, …). Use it where one chain's block interval makes the shared default wrong. Set to `0` to disable the gate for that coin only. |
| `EXPLORER_TIP_MAX_FUTURE_SKEW_S` | No | `7200` | How far *ahead* of this host's clock a coin's newest indexed block may be dated before it counts as stale. A future-dated tip has a negative raw age, so without this bound it would clear the age gate by a margin that grows with the skew and a frozen chain could hide behind it indefinitely. The default matches the BTC-family consensus limit on future block times. Set to `0` to disable the check for every coin. |
| `EXPLORER_STALE_FAIL_CLOSED` | No | None (serve with a freshness marker) | Opt-in to the pre-0.15.1 behaviour of refusing every data route for a stale coin with `503 COIN_DATA_STALE`. By default a stale coin is still served in full: every data response carries freshness headers, the body carries a `freshness` field while the coin is stale, and `/{COIN}/api/status` reports `stale: true`, so the consumer that knows whether it is reading or spending decides what a stale tip means for it. Set to `1` for a deployment that would rather go dark than serve a tip it cannot vouch for; it mirrors the hub mirror's `MIRROR_LAG_FAIL_CLOSED`. |
| `EXPLORER_TIP_MAX_FUTURE_SKEW_S_<COIN>` | No | value of `EXPLORER_TIP_MAX_FUTURE_SKEW_S` | Per-coin override of the future-skew tolerance, where `COIN` is the route code. Useful for testnets, whose relaxed timestamp rules let blocks land further ahead of real time than mainnet allows. Set to `0` to disable the check for that coin only. |

**Dev and regtest instances need the tip-age gate turned off only when their miner heartbeat is disabled.** The regtest miner normally advances an empty chain every 60 seconds. A chain crosses the 6 hour default when `IDLE_MINE_INTERVAL_MS=0`, mining is paused, or the miner is down; the explorer then marks it stale. It stays listed in the `available` map of `/{COIN}/api/status` with `stale: true`, and every data response carries the freshness marker (or, with `EXPLORER_STALE_FAIL_CLOSED=1`, it is dropped from `available` and refused with `503 COIN_DATA_STALE`). Set `EXPLORER_TIP_MAX_AGE_S_<COIN>=0` for a deliberately idle regtest coin (`EXPLORER_TIP_MAX_AGE_S_RBTC=0`, `_RLTC`, `_RDOGE`), or `EXPLORER_TIP_MAX_AGE_S=0` to disable it for every coin the instance serves. There is no built-in regtest exemption, and deliberately so: the gate fails closed, and a rule keyed on a network name would let any instance claiming that name re-open the hole with no operator signal. The step-by-step version is in [Regtest Development](../../developer-guide/regtest-development.md#keeping-an-idle-chain-available).

### WebSocket

| Variable | Required | Default | Description |
|---|---|---|---|
| `WS_ENABLED` | No | `true` | Enable/disable WebSocket server. The WebSocket server is disabled ONLY when this variable is set to the exact string `false`. Any other value (including `0`, empty string, or unset) leaves it enabled. |
| `WS_POLL_INTERVAL` | No | `5000` | Change detection poll interval in milliseconds |
| `MEMPOOL_WS_POLL_INTERVAL` | No | `1000` | Mempool change detection poll interval in milliseconds. Each coin polls on its own timer. |
| `WS_PING_INTERVAL` | No | `30000` | Server-to-client ping interval in milliseconds |
| `WS_IDLE_TIMEOUT` | No | `300000` | Idle timeout for zero-subscription clients (ms) |
| `WS_MAX_CONNECTIONS_PER_IP` | No | `5` | Max concurrent WebSocket connections per IP |
| `WS_MAX_CONNECTIONS` | No | `1000` | Max concurrent WebSocket connections across all IPs and coins. At the limit a new upgrade is refused with HTTP 503. `0` or a negative value removes the cap; a blank or non-numeric value keeps the default. |
| `WS_MAX_CONCURRENT_READS` | No | `4` | Max database reads running at once for WebSocket snapshots and catch-up replays, across all connections. A read over the limit waits up to 5 seconds for a free slot. A catch-up that times out waiting gets a `CATCH_UP_NOT_READY` error and can be retried; a snapshot that times out waiting is not sent in full and no `error` frame reports it. `0` or a negative value removes the limit; a blank or non-numeric value keeps the default. |
| `WS_MAX_SUBSCRIPTIONS` | No | `25` | Max subscriptions per WebSocket connection |
| `WS_MAX_BACKPRESSURE` | No | `65536` | Max buffered bytes per client. Backpressure admission is decided once per action row at its first wanted frame: at or below the limit the whole wanted row is sent, while above it no frame from that row is sent and the connection closes with code `4008` after the row ends. The client catches up from its last processed action index on reconnect. |

See [websocket.md](websocket.md) for the full WebSocket API reference.

### Hub Connection

| Variable | Required | Default | Description |
|---|---|---|---|
| `HUB_API_HOST` | No | `localhost` | xchain-hub hostname for config discovery (single-instance; ignored when `HUB_VALIDATORS` is set) |
| `HUB_PORT` | No | `10000` | xchain-hub port (single-instance; ignored when `HUB_VALIDATORS` is set) |
| `HUB_VALIDATORS` | No | None | Comma-separated list of hub URLs for high-availability config discovery (e.g. `http://hub1:10000,http://hub2:10000`). When set, takes precedence over `HUB_API_HOST`/`HUB_PORT` and the explorer tries each URL in order, falling back to the next on failure. |
| `EXPLORER_MAX_CONCURRENT_REQUESTS` | No | `200` | Concurrency cap for API requests. Past the cap a request is refused immediately with `429` and `Retry-After: 1` rather than queued, so a burst degrades into fast rejections instead of a growing backlog. Static assets are exempt. Set to `0` to disable the cap |
| `EXPLORER_REQUEST_TIMEOUT_MS` | No | `15000` | The longest a client may take to deliver one whole request (headers and body), in milliseconds. A client that trickles a body is cut off at this limit, so it cannot hold a concurrency slot for Node's 300 s default. An unparseable or non-positive value keeps the default |
| `EXPLORER_MAX_RPC_BATCH` | No | `20` | Maximum call objects in one JSON-RPC batch array on the root dispatcher. The rate and concurrency caps above each count an HTTP request as one, while the dispatcher runs every batch element concurrently and some methods draw a pooled database connection, so without this cap a single request can pin the pool. Over the cap the explorer answers `400` with JSON-RPC error `-32600`. Matches the encoder, decoder and utxo-tracker default. |
| `EXPLORER_INDEXER_EGRESS_RPM` | No | `540` | Calls per minute the explorer makes to one indexer on behalf of all its clients, kept under the indexer's own 600 per minute. Past 75% of the budget only a client still under its fair share (budget over active clients) is proxied, so the clients draining it are answered `429` and a light client keeps its share. |
| `EXPLORER_TRACKER_EGRESS_RPM` | No | `450` | Calls per minute the explorer makes to one utxo-tracker on behalf of all its clients, kept under the tracker's own 500 per minute. Past 75% of the budget a client over its fair share gets its address answer without tracker figures (`tracker_available: false`), and a tracker `429` pauses calls to it for its `Retry-After` (1 to 60 seconds). |
| `UPDATE_CONFIG_INTERVAL` | No | `60000` | Interval in milliseconds between hub config refresh polls |
| `HUB_RETRY_ATTEMPTS` | No | `4` | Attempts per hub config fetch, with exponential backoff. After a power cycle the hub and its MariaDB can take several seconds to come up; a single-pass fetch loses that race and leaves the explorer with no config. `ping()` opts out so liveness checks stay fast. |
| `HUB_RETRY_DELAY_MS` | No | `2000` | Base backoff between hub config retry attempts. Tests set `0`. |
| `HUB_DB_SYNC_POLL_INTERVAL` | No | `30000` | Interval in milliseconds between hub-mirror table sync polls. |
| `HUB_DB_SYNC_HTTP_DEADLINE` | No | `120000` | Total wall-clock budget in milliseconds for one hub-mirror snapshot GET. The request's own `timeout` option is an idle-socket timer that resets on every byte received, so a hub drip-feeding a body would otherwise hold the request, and the whole mirror bootstrap, open indefinitely; this is set to four times that idle timer so a large snapshot page has room to stream and only a wedged request reaches the ceiling. |
| `HUB_SYNC_WATERMARK_INTERVAL_MS` | No | `10000` | Interval in milliseconds at which the hub-mirror sync persists its progress watermark. |
| `HUB_SYNC_BARRIER_HOLD_CEILING_S` | No | `900` (15 min) | Seconds a caller may hold at a mirror-completeness barrier before the mirror client is willing to force a resync of its own accord (`requestResync`): tearing down and reconnecting its hub-DB WebSocket, or re-kicking its bootstrap directly in poll mode. `0` disables the forced resync. The explorer's own mirror manager does not currently call `requestResync` anywhere, so setting this here has no observable effect in the explorer today; the mirror client (`hub_db_sync.js`) is a vendored twin of the indexer's, where the block loop does call it against a completeness barrier the explorer has no equivalent of. |
| `HUB_SYNC_WATERMARK_STALL_S` | How long the hub mirror's stream watermark may stay frozen while the hub's own heartbeat tip runs ahead of it before the mirror forces a fresh subscribe-then-bootstrap. This is the mirror's own bound, distinct from `HUB_SYNC_BARRIER_HOLD_CEILING_S`, which the block loop drives and only while a block is deferring: heartbeats keep arriving during such a stall, so the transport watchdog stays satisfied while the mirror certifies nothing. Suppressed where a frozen watermark is correct: poll mode, an outstanding hub schema-version mismatch, and a mirror that has not yet certified a first watermark. Operational only: it opens no barrier and commits no block early. Seconds; `0` disables the detector. | `180` |
| `HUB_SYNC_WATERMARK_STALL_EXIT_S` | How long after that forced resync the watermark still has to stay frozen before the process logs a named fatal and exits non-zero so its supervisor restarts it (the indexer wires the exit; the explorer's vendored copy logs and re-drives). Sized above a full re-bootstrap drain, so an ordinary slow drain finishes and moves the watermark inside the window; any real advance cancels it. Seconds; `0` keeps the forced resync but never exits. | `300` |
| `HUB_SYNC_BATCH_APPLY` | No | `true` | Set to `false` to disable batched multi-row upserts when applying `price_snapshots` rows during a hub-mirror bootstrap drain, falling back to applying rows one at a time. Throughput only. |
| `HUB_SYNC_BATCH_APPLY_ROWS` | No | `2500` | Number of buffered `price_snapshots` rows a hub-mirror bootstrap drain collects before flushing them as one multi-row upsert statement. Values below `2` fall back to the default. |
| `HUB_SYNC_BOOTSTRAP_PROGRESS_MS` | No | `15000` (15s) | Minimum interval between the "bootstrapping &lt;table&gt;: N row(s) fetched..." progress lines a hub-mirror table drain logs while its mirror is bootstrapping, so a cold start shows the drain moving rather than only its final result. `0` silences the periodic line entirely (the drain still logs when it starts and finishes). |
| `MIRROR_DB_PASS` | No | None | Password for the hub-mirror schema migration tool, read only by `bin/migrate-hub-mirror.js` and never by the running explorer. Passed in the environment specifically so it stays off the command line: `MIRROR_DB_PASS=… node bin/migrate-hub-mirror.js --host … --user … --schema …`. Treat as a credential. |
| `CONFIG_CACHE_FILE` | No | `<appdir>/tmp/config-cache.json` | Path to the on-disk last-known-good hub config cache. The explorer writes here after each successful hub fetch and reads it on startup when the hub is unreachable, so it comes up serving the last known coin set rather than zero coins. Override to a mounted volume path to survive container recreation. |
| `NO_HUB` | No | None | Set to `1` (or `true`/`yes`) to enable standalone mode: the hub is not contacted and all coin/network + database config is read from `src/config.json` (or `NODE_CONFIG`). Use on single-server deployments where the hub publishes docker-internal DB hosts that are not reachable from the explorer process. |

### Hub Mirror and Operational Reads

| Variable | Required | Default | Description |
|---|---|---|---|
| `HUB_API_URL` | No | None | Hub base URL(s), comma-separated. Used by two features: the self-synced checkpoint mirror (`database.checkpoint.self_sync`, where `database.checkpoint.hub_url` takes precedence when present) and the JSON-RPC reads that back the validator-capabilities and governance pages. Works in `NO_HUB` mode too, so a standalone node can still point these reads at a hub. |
| `HUB_API_KEY` | No | None | API key for the hub's `/hub-db` mirror feed, when the hub operator has configured one. |
| `HUB_CONFIG_SECRETS_API_KEY` | No | None | API key sent as `x-api-key` on hub reads that return credentials (`getallconfigs` with `include_secrets`, which is how the explorer receives its database passwords). Takes precedence over `HUB_API_KEY`; unset, `HUB_API_KEY` authorizes both the bulk and the credential tier. Treat as a credential. |
| `EXPLORER_HUB_CACHE_MS` | No | `15000` | How long (ms) validator-capabilities and governance rows fetched from the hub are cached before re-fetching. |
| `EXPLORER_HUB_CACHE_STALE_MAX_MS` | No | `600000` | How long (ms) previously-fetched rows may still be served while the hub is unreachable. Past this, the pages fail rather than serve very old data. |
| `MIRROR_MAX_LAG_S` | No | None | For self-synced mirrors: log a warning when the mirror lags the hub by more than this many seconds. Responses always carry `mirror_lag_seconds` so clients can judge freshness themselves. |
| `MIRROR_LAG_FAIL_CLOSED` | No | None | Set to `1` to return HTTP 503 (`MIRROR_STALE`) instead of only warning when `MIRROR_MAX_LAG_S` is exceeded. |
| `SPV_CHECKPOINT_MAX_LAG_BLOCKS` | No | `100` | Advisory freshness threshold for the SPV proof endpoints: when the serving checkpoint trails the chain tip by more than this many blocks, responses set `stale: true` (alongside `chain_tip` and `lag`). Advisory only; nothing is refused. |
| `ALLOW_NO_COLOCATED_HUB_DB` | No | None | Set to `1` to let the explorer start without a checkpoint schema configured for every serving coin. The checkpoint, cross-chain match, and proof endpoints then fail per request instead. |

### Decoder Health (for `/api/status` chain lag fields)

The explorer polls each coin's decoder health endpoint to populate `chain_tip`, `chain_lag_blocks`, and `decoder_health` in `/api/status`. This is the only place the chain-to-decoder gap is visible: the explorer reads databases only, so a decoder stalled behind its coin node still reports `decoder_lag_blocks: 0` once the indexer catches up to it.

The endpoint is resolved per coin+network, in this order:

1. `DECODER_API_URL_<COIN>_<NETWORK>` (explicit operator override)
2. The decoder endpoint in the explorer's own configuration (below)
3. `DECODER_API_URL` (generic fallback)

Step 2 outranks the generic variable on purpose: `DECODER_API_URL` names one decoder and is applied to every coin, so on a multi-chain deployment it is correct for at most one of them.

| Variable | Required | Default | Description |
|---|---|---|---|
| `DECODER_API_URL_<COIN>_<NETWORK>` | No | None | Decoder JSON-RPC URL for a specific coin+network (e.g. `DECODER_API_URL_BTC_MAINNET=http://localhost:4001`). `COIN` and `NETWORK` are uppercase. |
| `DECODER_API_URL` | No | None | Generic fallback used when no coin/network-specific variable is set and the configuration carries no endpoint for the coin |

**Endpoint from the configuration (step 2).** On a hub-driven deployment nothing needs to be set: xchain-node's config push already sends each decoder's API host and port (`host` / `port` on the `xchain-decoder` module entry, alongside `db_host` / `db_port` for its database), and the explorer uses that pair directly.

On a `config.json` deployment there is no such pair, because there `host` and `port` are the decoder **database** and the explorer will not poll a database with JSON-RPC. Name the API endpoint explicitly on the same `decoder` entry instead, with either form:

```json
"decoder": {
    "host": "127.0.0.1", "port": "3306",
    "name": "XChain_BTC_Mainnet_Decoder", "user": "xchain", "pass": "",
    "api_host": "10.0.0.7", "api_port": "3002"
}
```

`api_url` (a full URL, e.g. `"api_url": "http://10.0.0.7:3002"`) is accepted in place of the host/port pair and takes precedence over it. A host written without a scheme is reached over `http`.

When no endpoint resolves for a coin, `decoder_health` is `"unconfigured"` and `chain_tip`/`chain_lag_blocks` are `null` for that coin. A coin whose endpoint is configured but unresponsive reports `"unreachable"` instead, so a missing endpoint and a broken one are distinguishable.

### Indexer API (native-coin fee pre-flight)

The public `/{COIN}/api/feequote` and `/{COIN}/api/feeschedule` endpoints proxy to the colocated
xchain-indexer JSON-RPC API (which is not internet-facing) so the authoritative fee + oracle-price
logic stays single-sourced. Configure the per-coin indexer API URL to enable them; when unset, those
two endpoints return `503` (clients then fall back to paying the protocol fee in XCHAIN).

| Variable | Required | Default | Description |
|---|---|---|---|
| `INDEXER_API_URL_<COIN>_<NETWORK>` | No | None | Indexer JSON-RPC URL for a specific coin+network (e.g. `INDEXER_API_URL_BTC_REGTEST=http://localhost:3004`) |
| `INDEXER_API_URL` | No | None | Generic fallback indexer JSON-RPC URL used when no coin/network-specific var is set |
| `INDEXER_API_TIMEOUT_MS` | No | `5000` | Per-request timeout for the indexer proxy calls |
| `EXPLORER_FEEQUOTE_BUSY_RETRY_MS` | No | `6000` | Wall-clock budget for re-asking `/{COIN}/api/feequote` while the indexer answers `busy: true, retryable: true` (it is processing a block). This hop absorbs the overlap because the wallet reads the endpoint on every fee-bearing compose and has no retry of its own. Only a retryable busy answer is re-asked; a verdict never is. |
| `EXPLORER_INDEXER_API_KEY` | No | None | API key presented to the indexer's gated methods, including `feequoteexact` and fail-closed federation reads. Without it, `/{COIN}/api/feequoteexact` returns `503 INDEXER_API_KEY_NOT_CONFIGURED`; a hardened indexer's federation reads also return `401`. |
| `DECODER_API_TIMEOUT_MS` | No | `2500` | Per-request timeout for decoder health calls. Tighter than the indexer timeout on purpose: health aggregation runs on the `/api/status` hot path, so a stalled decoder must not hold the whole status response. |

### Contract simulation (Read Contract card)

The explorer can run a read-only contract call in the VM to power the contract page's Read Contract card. It is **off by default**: the endpoint exists only when explicitly enabled.

| Variable | Required | Default | Description |
|---|---|---|---|
| `EXPLORER_VM_QUERY_ENABLED` | No | `false` | Set to `true` to enable `POST /{COIN}/api/contract/{idx}/call` and advertise the Read Contract card. Any other value leaves the route disabled. |
| `EXPLORER_VM_QUERY_RATE_LIMIT_RPM` | No | `20` | Simulation requests per minute per IP |
| `EXPLORER_VM_MAX_CONCURRENT` | No | `4` | Global ceiling on concurrent simulations |
| `EXPLORER_VM_MAX_CONCURRENT_PER_IP` | No | half the global pool, minimum 1 | Per-IP share of the simulation slot pool, so a small set of clients cannot monopolize every slot |
| `EXPLORER_VM_MAX_STATE_BYTES` | No | `4194304` (4 MiB) | Byte cap on the initial contract-state load. The VM's own limits bound only *new* state writes, so without this cap a caller can aim simulations at a contract with huge accumulated state and burn SQL, `JSON.parse`, and IPC on every call. |

#### Enabling it requires a canonical vendored VM

Setting `EXPLORER_VM_QUERY_ENABLED=true` is not sufficient on its own. Before it serves a simulation the explorer checks the vendored `xchain-vm` it loaded, and refuses when that VM is not the consensus epoch this explorer expects or is missing the contract-era gate exports. A refusing endpoint answers `503` with code `VM_QUERY_VM_DRIFT` and names the reason, and the same reason is logged once at boot whenever the flag is on.

The check exists because a deployed explorer's bundled VM can go stale silently: the vendored copy is staged by the rollout, not by the git checkout, and its version string moves by a patch while its bytes move by a hundred kilobytes. Simulating in a stale VM would answer contract calls with results the indexers do not agree with, on the same service that serves contract-state proofs, so the endpoint fails closed instead.

The in-process check is coarser than a byte comparison, because a running process has no canonical copy to compare against. The full comparison is `bin/check-explorer-vm-drift.sh <host>` in the platform checkout: read-only over SSH, it hashes the deployed VM tree against canonical and reads the flag out of the running process. Run it before enabling the flag on a public explorer, and enable only once it reports `OK`.

### Activation Registry (regtest arming)

The explorer carries a byte-identical copy of the shared activation rows the indexer, hub, sync and SDK carry (`src/consensus/gate_registry/`), and that copy arms its regtest entries from the same four variables by the same grammar (`src/consensus/gate_registry/regtest_env.js`). The explorer drives no roll call and admits no mirror row itself; honouring the levers keeps its reading of a row identical to the venue's, so a consensus-identity comparison across the venue's processes does not diverge on the explorer.

| Variable | Required | Default | Description |
|---|---|---|---|
| `XC_ROLLCALL_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `ROLLCALL_ACTIVATION` in the explorer's copy of the activation registry. `armed` (or `genesis`/`on`/`true`/`yes`) arms at BTC height `0`; a bare non-negative integer arms at that height; `off`/`inert`/`false`/`no`/`none` and unset leave it inert, and anything else is refused with a process warning and stays inert. Applied when a row is read, from the environment as it stands then. mainnet and testnet are fixed in source and cannot be moved from the environment. Never set outside a regtest venue. |
| `XC_ROLLCALL_GATES_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `ROLLCALL_GATES_ACTIVATION` (ROLLCALL v1, the consensus-gate list roll calls carry) in the explorer's registry copy. Same grammar and inert default as `XC_ROLLCALL_REGTEST_ACTIVATION`; set identically on every hub, indexer and explorer process in the venue. mainnet and testnet are fixed in source. Never set outside a regtest venue. |
| `XC_MIRROR_ADMISSION_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the per-coin `regtest` entries of `MIRROR_ADMISSION_ACTIVATION` and `MIRROR_ADMISSION_CONSUMER_ACTIVATION` (the mirror-admission heights) and the `regtest` entry of `ANCHOR_ATTEST_BARRIER_ACTIVATION` in the explorer's registry copy, one variable for the whole barrier family. Same grammar and inert default as `XC_ROLLCALL_REGTEST_ACTIVATION`; the armed form arms at height `0`. mainnet and testnet are fixed in source. Never set outside a regtest venue. |
| `XC_ANCHOR_FOLD_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entries of both `ANCHOR_FOLD_ACTIVATION` and `ARCHIVE_SECTION_VERDICT_STATE_HASH_ACTIVATION` in the explorer's registry copy, because the section-scoped verdict is armed only with the fold. `armed`, `genesis` or `on` arms at DOGE height `0`; a non-negative integer arms at that height. Unset or `off` leaves both gates inert; anything else is refused with a warning and leaves them inert. |
| `XC_ANCHOR_ROW_ROOT_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `ANCHOR_ROW_ROOT_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves it inert; anything else is refused with a warning and leaves it inert. |
| `XC_ANCHOR_STAKE_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entries of `ANCHOR_BUNDLE_ORDER_ACTIVATION`, `ARCHIVE_MATCH_COUNT_ACTIVATION` and `STAKE_WEIGHT_COLLATION_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves them inert; anything else is refused with a warning and leaves them inert. |
| `XC_ANCHOR_SLASH_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entries of `SLASH_GRID_ACTIVATION` and `SLASH_LEDGER_CONSOLIDATION_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves both gates inert; anything else is refused with a warning and leaves both gates inert. |
| `XC_AMOUNTS_PRICE_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entries of `DISPENSER_SEND_AMOUNT_COMPARE_ACTIVATION` and `PRICE_FEE_BATCH_LANDED_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves both gates inert; anything else is refused with a warning and leaves both gates inert. |
| `XC_AMOUNTS_PRICE_REGTEST_TIME` | No | unset (inert) | **Regtest only.** Arms the `regtest` entries of `AMOUNT_REPRESENTABILITY_ACTIVATION`, a time-keyed gate in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that value (a unix time in seconds). Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. |
| `XC_LISTS_MARKET_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entries of the eleven height-keyed LISTS MARKET gates (the `XC_LISTS_MARKET` rows) in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gates inert; anything else is refused with a warning and leaves them inert. |
| `XC_LISTS_MARKET_REGTEST_TIME` | No | unset (inert) | **Regtest only.** Arms the `regtest` entries of the three time-keyed LISTS MARKET gates in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that value (a unix time in seconds). Unset or `off` leaves the gates inert; anything else is refused with a warning and leaves them inert. |
| `XC_REMOTE_TOKEN_ADMISSION_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `REMOTE_TOKEN_ADMISSION_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_PASS_PROGRESS_RETIREMENT_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `PASS_PROGRESS_RETIREMENT_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_SLASH_HISTORICAL_SET_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `SLASH_HISTORICAL_SET_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_ANCHOR_REWARD_COPY_SELECTION_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `ANCHOR_REWARD_COPY_SELECTION_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_TOKEN_SUPPLY_REPRESENTATION_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `TOKEN_SUPPLY_REPRESENTATION_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_DISPENSER_FIAT_PRICING_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `DISPENSER_FIAT_PRICING_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_BRIDGE_POLICY_APPLY_ORDER_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `BRIDGE_POLICY_APPLY_ORDER_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_VM_EMISSION_AMOUNT_FORMAT_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `VM_EMISSION_AMOUNT_FORMAT_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_EXECUTE_FEE_CAP_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `EXECUTE_FEE_CAP_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_EXECUTE_NATIVE_METERED_GAS_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `EXECUTE_NATIVE_METERED_GAS_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_VOTE_V3_TICK_EXISTENCE_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `VOTE_V3_TICK_EXISTENCE_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_MATCH_ORIGIN_OPEN_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `MATCH_ORIGIN_OPEN_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_MATCH_EQUAL_PRICE_OLDEST_FIRST_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `MATCH_EQUAL_PRICE_OLDEST_FIRST` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_REASSEMBLE_CHUNK_PARENT_STATUS_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `REASSEMBLE_CHUNK_PARENT_STATUS_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_UNSTAKE_DELEGATED_ROW_JOURNAL_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `UNSTAKE_DELEGATED_ROW_JOURNAL_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_ANCHOR_CHECKPOINT_SEQ_BIND_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `ANCHOR_CHECKPOINT_SEQ_BIND_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_DIVIDEND_EMPTY_ALLOW_LIST_DENIES_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `DIVIDEND_EMPTY_ALLOW_LIST_DENIES_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_AIRDROP_ZERO_LEGS_OMITTED_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `AIRDROP_ZERO_LEGS_OMITTED_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_TICK_NORMALIZE_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entry of `TICK_NORMALIZE_ACTIVATION` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on the hub and every indexer of the venue. |
| `XC_ATTEST_CHAIN_RESPONSE_REGTEST_ACTIVATION` | No | unset (committed `0`) | **Regtest only.** Moves the `regtest` entry of `ATTEST_CHAIN_RESPONSE_ACTIVATION` in the explorer's registry copy. The committed regtest entry is already `0`, so unset, `off`, `armed`, `genesis` or `on` all leave it at `0`; a non-negative integer moves it to that height, which is how a venue keeps requests below it on the mirror path. Anything else is refused with a warning and leaves the committed entry. Set identically on the hub and every indexer of the venue. |
| `XC_CONTRACTS_REGTEST_ACTIVATION` | No | unset (inert) | **Regtest only.** Arms the `regtest` entries of `VOTE_CALLBACK_BINDING_REQUIRES_USABLE_METHOD` in the explorer's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. |
| `OWNER_WITHDRAW_OPT_IN_REGTEST_TIME` | No | `0` (activate at genesis) | **Regtest only.** Not one of the four shared-grammar variables above: `src/contract/owner_withdraw.js` reads it directly with a plain `parseInt` (unset or unparseable falls back to `0`) to override the `OWNER_WITHDRAW_OPT_IN` activation time the explorer's owner-withdraw presentation judges against, mirroring the indexer's own regtest override of the same name. Deliberately regtest-scoped: two nodes with different values would disagree on consensus. |

### SSL/TLS

| Variable | Required | Default | Description |
|---|---|---|---|
| `SSL_DIR` | No | `src/ssl/` | Directory containing SSL certificate files |

SSL certificates are loaded from:
- `{SSL_DIR}/cert.pem`: TLS certificate
- `{SSL_DIR}/private.pem`: TLS private key
- `{SSL_DIR}/ca.pem`: Certificate authority chain

If SSL files are not found, only the HTTP server starts.

### Metrics and Log Shipping

The shared observability module adds a Prometheus scrape endpoint and a
structured log shim. Both are off unless set here: with no variables the
explorer registers no extra route, starts no timer, and opens no socket. The
log shim is installed before the explorer's first log line, so these variables
also shape startup output.

| Variable | Required | Default | Description |
|---|---|---|---|
| `METRICS_ENABLED` | No | off | Serve the Prometheus scrape endpoint. |
| `METRICS_PATH` | No | `/metrics` | Scrape path. |
| `METRICS_TOKEN` | No | None | Require `Authorization: Bearer <token>` on the scrape. Set this (or keep the path behind the fronting proxy) on any internet-reachable box. |
| `METRICS_HTTP` | No | `true` when metrics are on | Per-request counters and a latency histogram. Set `0` for endpoint-only. |
| `LOG_FORMAT` | No | `text` | `json` emits one NDJSON record per log line. |
| `LOG_LEVEL` | No | `info` | `debug`, `info`, `warn`, or `error`. |
| `LOG_SHIP_ENABLED` | No | off | POST batched NDJSON to a collector. Needs `LOG_SHIP_URL` too; either alone stays off. |
| `LOG_SHIP_URL` | No | None | Collector endpoint (http/https). |
| `LOG_SHIP_TOKEN` | No | None | Bearer token for the collector. Never logged or echoed. |
| `LOG_SHIP_BATCH_SIZE` | No | `100` | Lines per POST. |
| `LOG_SHIP_INTERVAL_MS` | No | `5000` | Flush interval. |
| `LOG_SHIP_MAX_BUFFER` | No | `5000` | Bounded buffer; the oldest lines are dropped and counted, never grown without limit. |
| `LOG_SHIP_TIMEOUT_MS` | No | `5000` | Per-batch POST timeout. |
| `XCHAIN_LOG_PATCH` | No | None | Set `0` to leave the global console unpatched, so no structured log shim is installed. The test bootstrap sets it so suites see the stock console. |

## Local Configuration File

The `src/config.json` file provides database connection details when xchain-hub is not available. It is operator-created runtime state and is intentionally gitignored because it contains database credentials, so a source-only checkout will not include it. Copy the tracked `src/config.json.example` template to `src/config.json`, keep the populated file out of Git, and use this structure:

```json
{
    "databases": {
        "BTC": {
            "mainnet": {
                "host": "localhost",
                "port": 3306,
                "user": "xchain_reader",
                "password": "your_password",
                "indexer": "XChain_BTC_Mainnet_Indexer",
                "decoder": "XChain_BTC_Mainnet_Decoder"
            },
            "testnet": { ... },
            "regtest": { ... }
        },
        "LTC": { ... },
        "DOGE": { ... }
    }
}
```

Each coin/network entry specifies both the Indexer database (primary data source) and the Decoder database (for raw transaction lookups).

The tracked template remains at `src/config.json.example`; only the populated `src/config.json` is expected to be absent from Git.

## Checkpoint Schema (Hub-Mirror Tables)

A few tables the explorer serves (state checkpoints, capability snapshots, cross-chain matches) are produced by the hub federation rather than the indexer, and xchain-sync never replicates them. Every serving coin/network therefore needs a `checkpoint` block in its database config, naming a schema on the same server and credentials as the indexer database:

```json
"checkpoint": {
    "host": "localhost",
    "port": 3306,
    "user": "xchain_reader",
    "pass": "your_password",
    "name": "XChain_Hub_Mirror",
    "self_sync": true,
    "hub_url": "http://hub-host:10000"
}
```

There are two ways to provision that schema:

- **Self-synced (recommended):** set `"self_sync": true` and give the explorer a hub endpoint, either `"hub_url"` in this same block or the `HUB_API_URL` environment variable (`hub_url` wins). The explorer creates the schema and its tables itself, downloads a snapshot from the hub, and then follows the hub's live feed. No hub database needs to exist on the explorer's server. Installs driven by xchain-node fill `hub_url` in automatically, so the flag and the endpoint always arrive together.
- **Externally maintained:** omit `self_sync` and point `name` at a real hub database on the same server (single-server deployments where the hub already runs locally).

Without a checkpoint block for a serving coin, the explorer refuses to start (see `ALLOW_NO_COLOCATED_HUB_DB`). It also refuses to start on `self_sync` with no hub endpoint at all: nothing would write the mirror, so every hub-mirrored read would serve whatever rows the schema last held. `ALLOW_NO_COLOCATED_HUB_DB=1` downgrades that to a warning, and the hub-mirrored endpoints then return HTTP 503 with code `MIRROR_NOT_CONFIGURED` per request rather than serving stale rows.

In self-sync mode the affected endpoints return HTTP 503 with code `MIRROR_NOT_BOOTSTRAPPED` until the first snapshot download completes, and afterwards include `mirror_bootstrapped` and `mirror_lag_seconds` fields so clients can judge freshness. `GET /{COIN}/api/hub-mirror/status` reports the mirror's state. One detail to know: the `anchor_txid` audit field on cross-chain matches is filled in by the hub after anchor publication; the hub re-broadcasts the stamped row on the mirror feed, so a self-synced mirror picks it up shortly after the anchor lands (a mirror that was offline at that moment catches up on its next bootstrap). The legacy `batch_root` field only exists on rows stamped by a retired publisher and arrives with the snapshot. All trade-relevant fields arrive immediately.

## Hub Discovery

When `HUB_API_HOST` and `HUB_PORT` are set, the explorer:

1. Connects to xchain-hub via JSON-RPC (`ping` to verify, then `getallconfigs` to fetch)
2. Receives database connection details for all configured coins and networks
3. Determines which coins are **supported** (defined in config) vs **available** (database reachable)
4. Starts a 60-second sync interval to refresh configuration

If the hub is unreachable, the explorer falls back to `src/config.json` or the `NODE_CONFIG` environment variable.

### Config Change Events

The config module provides an event system for live updates:

```javascript
const config = require('./config.js');
config.onConfigChanged(() => {
    // React to configuration changes (e.g., new coins available)
});
```

## Coin-Specific Configuration

Each supported blockchain has a configuration file in `src/coin-config/`:

| File | Chain |
|---|---|
| `src/coin-config/BTC.js` | Bitcoin |
| `src/coin-config/LTC.js` | Litecoin |
| `src/coin-config/DOGE.js` | Dogecoin |

These files export a `getConfig(network)` function returning:

```javascript
{
    chain: {
        name: "Bitcoin",
        tick: "BTC",
        site: "https://bitcoin.org"
    },
    address: {
        burn:      "...",   // Token burn address
        gas:       "...",   // XCHAIN gas token issuer
        protocol:  "...",   // Protocol development fund
        community: "...",   // Community development fund
        explorer:  "..."    // Explorer service address
    }
}
```

Addresses vary per network (mainnet, testnet, regtest).

## Supported Coins and Prefixes

The config module builds a mapping of supported coins from the configuration:

| Coin | Mainnet Prefix | Testnet Prefix | Regtest Prefix |
|---|---|---|---|
| Bitcoin | `BTC` | `TBTC` | `RBTC` |
| Litecoin | `LTC` | `TLTC` | `RLTC` |
| Dogecoin | `DOGE` | `TDOGE` | `RDOGE` |

These prefixes form the first segment of all API URLs (e.g., `/BTC/api/token/MYTOKEN`).

## Rate Limiting

The explorer uses `express-rate-limit` middleware:

| Setting | Value |
|---|---|
| Window | 60 seconds |
| Max requests per window | 180 (override via `EXPLORER_RATE_LIMIT_RPM`) |
| Scope | Per IP address |
| Response on limit | HTTP 429 Too Many Requests |

| Variable | Required | Default | Description |
|---|---|---|---|
| `EXPLORER_RATE_LIMIT_RPM` | No | `180` | Maximum requests per IP per 60-second window: the 30 reads a five-address wallet makes in its worst minute, times 2 for one SDK retry and 3 for testers sharing a NAT. Image requests (`.png`, `.jpg`, `.jpeg`, `.gif`, `.ico`, `.svg`, `.webp`), `/icon/` paths, and `/images` paths are excluded from the limit. |
| `EXPLORER_ACTION_PROOF_RATE_LIMIT_RPM` | No | `90` | Separate, tighter limit for `/{COIN}/api/proof/action/{idx}` and its balance, contract-state and locked-balance siblings, derived from the measured wallet profile's proof jobs with retries and 3x headroom. |
| `EXPLORER_VALIDATOR_SET_PROOF_RATE_LIMIT_RPM` | No | `30` | Separate, tighter limit for `/BTC/api/proof/validator-set` |
| `EXPLORER_CONNECT_DEMO_RATE_LIMIT_RPM` | No | `120` | Separate limit per IP for the public connect demo callback receiver, `POST /connect-demo/expect/{id}` and `POST /connect-demo/callback/{id}` |
| `EXPLORER_FEE_QUOTE_POST_RATE_LIMIT_RPM` | No | `60` | Separate per-IP limit, in requests per minute, for the POST fee-quote route. |
| `EXPLORER_PREFLIGHT_POST_RATE_LIMIT_RPM` | No | `60` | Separate limit for `POST /{COIN}/api/preflight`, the only unauthenticated route that accepts a large body. The limiter runs before the body parser, so a limited caller is refused without the server reading the payload. |
| `EXPLORER_BATCH_RATE_LIMIT_RPM` | No | `72` | One shared limit for the two batch routes, `POST /{COIN}/api/balances` and `POST /{COIN}/api/coinpay_obligations`. The default is the measured five-address wallet's batch traffic, 12 requests per minute, times 2 for retries and 3 for headroom. |
| `EXPLORER_WALLET_READS_RATE_LIMIT_RPM` | No | `60` | One per-client limit for the three wallet range reads, `POST /{COIN}/api/history`, `GET /{COIN}/api/price_history` and `POST /{COIN}/api/native_history`, kept apart from the batch bucket so a wallet paging a long history cannot spend its balance polling budget. 60 is one page a second, sustained. |
| `EXPLORER_FEE_QUOTE_RATE_LIMIT_RPM` | No | `120` | Separate limit for the fee lookups `/{COIN}/api/feequote`, `/{COIN}/api/oraclefeequote` and `/{COIN}/api/feeschedule`. One tier looser than the proof routes because a quote is a lookup rather than a cryptographic recompute. |
| `EXPLORER_FEE_QUOTE_EXACT_RATE_LIMIT_RPM` | No | `20` | Separate per-IP limit for `GET /{COIN}/api/feequoteexact`. An exact `EXECUTE` quote runs caller-selected VM code through the keyed indexer method, so this budget is stricter than the lookup-only fee-quote bucket. |
| `EXPLORER_CHECKPOINT_LIST_RATE_LIMIT_RPM` | No | `120` | Separate limit for `/{COIN}/api/checkpoints`, which lists stored checkpoints. |
| `EXPLORER_CHECKPOINT_VERIFY_RATE_LIMIT_RPM` | No | `60` | Separate, tighter limit for `/{COIN}/api/checkpoint/{blockIndex}/verify`, which recomputes a checkpoint rather than reading one. Once the SDK caches the validator set, the wallet profile needs 18 verifications in its worst minute, counting one retry and three testers sharing a NAT. |
| `EXPLORER_STATIC_RATE_LIMIT_RPM` | No | `1200` | Separate limit for static files (scripts, stylesheets, components, themes and fonts). The default is ten cold page loads of about 110 files each; these are disk reads, so the bucket only has to stop a flood, and a warm visitor sends almost none. |
| `WS_TRUST_PROXY_HOPS` | No | `1` | Proxy hop count used to resolve the real client address for the WebSocket per-IP cap. The upgrade is handled on the raw HTTP server, where Express's `trust proxy` does not apply, so the hop count must be passed explicitly or the cap keys on a spoofable `X-Forwarded-For`. `0` ignores `X-Forwarded-For` and keys the cap on the TCP peer, for an explorer with no proxy in front; a missing or invalid value falls back to `1`. The HTTP rate limiters always trust one hop, so any value other than `1` keys the WebSocket cap and the HTTP limiters on different client addresses. |

Rate limiting applies to all non-image endpoints (API, Explorer, and HTML).

## CORS

Cross-Origin Resource Sharing is configured via the `cors` middleware. The explorer serves a public read API, so with nothing configured every origin is allowed: cross-origin `GET` requests are the normal case for documentation examples, wallets and third-party dashboards. A deployment that needs to fence the API sets an allowlist instead.

| Variable | Required | Default | Description |
|---|---|---|---|
| `EXPLORER_CORS_ORIGIN` | No | None (all origins allowed) | Comma-separated allowlist of exact origins permitted to make cross-origin requests, for example `https://xchain.io,https://wallet.xchain.io`. Each entry is matched in full, including scheme and port, so `https://xchain.io` does not admit `https://xchain.io.example.com`. When unset (or set to `*`) every origin is allowed. Requests carrying no `Origin` header, such as `curl` or same-origin page loads, are always allowed. |

## Security Headers

The explorer uses Helmet middleware to set security headers including:

- Content Security Policy (CSP)
- X-Content-Type-Options: nosniff
- X-Frame-Options
- Strict-Transport-Security (when HTTPS is active)
- X-XSS-Protection

## Finality / Confirmation Depths

The explorer uses per-chain confirmation depths to determine when a receipt is considered final. These values are surfaced in the `finality` field of the `/api/network` response and mirror the hub's cross-chain thresholds. They can be overridden per chain:

| Variable | Required | Default | Description |
|---|---|---|---|
| `XCHAIN_CONFIRMATIONS_BTC` | No | `6` | Required confirmation depth for Bitcoin |
| `XCHAIN_CONFIRMATIONS_LTC` | No | `12` | Required confirmation depth for Litecoin |
| `XCHAIN_CONFIRMATIONS_DOGE` | No | `60` | Required confirmation depth for Dogecoin |

---

## Database

The explorer reads from MariaDB databases following the naming convention:

```
XChain_{CHAIN}_{NETWORK}_Indexer    (primary: indexed state)
XChain_{CHAIN}_{NETWORK}_Decoder    (secondary: raw transaction data)
```

Connection pooling is managed by the `mariadb` npm package. The explorer maintains separate pool connections for Indexer and Decoder databases.

All queries use parameterized SQL (`?` placeholders) to prevent SQL injection. No ORM is used.

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
