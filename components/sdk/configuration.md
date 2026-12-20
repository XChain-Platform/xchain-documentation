<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain Platform SDK: Configuration Reference

## Constructor Options

All options are passed as a plain object to the `XChainSDK` constructor. Every field is optional; the SDK will fall back to environment variables and built-in defaults for any field not provided.

```javascript
const sdk = new XChainSDK(options);
```

| Option | Type | Default | Description |
|---|---|---|---|
| `network` | string | `NETWORK` env var | Target blockchain and network. See [Network Strings](#network-strings) for valid values. |
| `explorerUrl` | string | `EXPLORER_URL` env var, then the public XChain host for mainnet/testnet unless an `explorerPort` option is given, then `'localhost'` | Hostname or IP of the xchain-explorer API server. See [Public Endpoint Defaults](#public-endpoint-defaults). |
| `explorerPort` | number | `EXPLORER_PORT` env var or `8080` | Port of the xchain-explorer API server. As an option given without a URL, it points the explorer at `localhost` on every network and pins it against hub discovery. Unused when the URL resolves to a full `http://` or `https://` URL, which is what `EXPLORER_PORT` alone gets on mainnet/testnet (the public default). |
| `encoderUrl` | string | `ENCODER_URL` env var, then the public XChain host for mainnet/testnet unless an `encoderPort` option is given, which means `localhost`. Regtest has no default: the encoder client is built only once `encoderUrl`/`encoderPort` (or `ENCODER_URL`/`ENCODER_PORT`) is supplied, and then on `localhost` when only a port is given | Hostname or IP of the xchain-encoder JSON-RPC server. See [Public Endpoint Defaults](#public-endpoint-defaults). |
| `encoderPort` | number | `ENCODER_PORT` env var or `3003` | Port of the xchain-encoder JSON-RPC server. As an option given without a URL, it points the encoder at `localhost` on every network and pins it against hub discovery. Unused when the URL resolves to a full `http://` or `https://` URL, which is what `ENCODER_PORT` alone gets on mainnet/testnet (the public default). |
| `hubUrl` | string | `HUB_API_HOST` env var, then the public XChain host for mainnet/testnet unless a `hubPort` option is given, which means a hub on `localhost`. Regtest gets no hub unless `hubUrl` (or `HUB_API_HOST`, or `hubValidators`) is supplied | Hostname or IP of the xchain-hub config oracle. Required for hub discovery. See [Public Endpoint Defaults](#public-endpoint-defaults). |
| `hubPort` | number | `HUB_PORT` env var or `10000` | Port of the xchain-hub config oracle. Unused when the hub URL is a full `http://` or `https://` URL, which is what `HUB_PORT` alone gets on mainnet/testnet (the public default). |
| `hubPollInterval` | number | `60000` | How often (ms) to re-fetch config from hub after `init()`. |
| `timeout` | number | `30000` | Request timeout in milliseconds applied to all HTTP requests. |
| `retry` | RetryConfig or `false` | See [Retry Configuration](#retry-configuration) | Retry policy for transient errors. Pass `false` to disable retries entirely. |
| `hooks` | SDKHooks object | `{}` | Lifecycle callbacks for requests, responses, errors, and retries. See [Request Hooks](#request-hooks). |
| `pool` | PoolConfig object | See [Connection Pooling](#connection-pooling) | HTTP keep-alive agent settings, or injected `httpAgent` / `httpsAgent` members, for the explorer, encoder, hub and WebSocket clients. |
| `websocketUrl` | string | `WEBSOCKET_URL` env var, falls back to a resolved `explorerUrl` (not the regtest `localhost` explorer fallback, so a zero-config regtest SDK has no WebSocket client) | Hostname of the xchain-explorer WebSocket server. |
| `websocketPort` | number | `WEBSOCKET_PORT` env var, falls back to `explorerPort` | Port of the xchain-explorer WebSocket server. |

### RetryConfig fields

| Field | Type | Default | Description |
|---|---|---|---|
| `maxRetries` | number | `3` | Maximum number of retry attempts after the initial request fails. |
| `baseDelay` | number | `1000` | Base delay in milliseconds for the first retry. |
| `maxDelay` | number | `30000` | Upper bound on retry delay in milliseconds (after backoff). |
| `backoffFactor` | number | `2` | Multiplier applied to the delay on each successive retry. |

### SDKHooks fields

| Field | Type | Description |
|---|---|---|
| `onRequest` | function | Called before every HTTP request. Signature: `(config) => void` where `config` is the axios request config. |
| `onResponse` | function | Called after every successful HTTP response. Signature: `(response) => void`. |
| `onError` | function | Called when a request fails (after all retries are exhausted). Signature: `(error) => void`. |
| `onRetry` | function | Called before each retry attempt. Signature: `(attempt, delay, error) => void`. |
| `onWsConnect` | function | Called when WebSocket connection is established. Signature: `({ url }) => void`. |
| `onWsDisconnect` | function | Called when WebSocket connection is closed. Signature: `({ code }) => void`. |
| `onWsMessage` | function | Called for every WebSocket message received. Signature: `(msg) => void`. |
| `onWsReconnect` | function | Called before each WebSocket reconnect attempt. Signature: `({ attempt, delay }) => void`. |

### PoolConfig fields

| Field | Type | Default | Description |
|---|---|---|---|
| `keepAlive` | boolean | `true` | Enable HTTP keep-alive connections. |
| `keepAliveMsecs` | number | `1000` | Initial delay (ms) between keep-alive packets. |
| `maxSockets` | number | `10` | Maximum concurrent sockets per host. |
| `maxFreeSockets` | number | `5` | Maximum idle sockets to keep open per host. |
| `httpAgent` | `http.Agent` | none | Injected agent used instead of the default keep-alive agent for `http://` and `ws://` connections, for example a SOCKS proxy agent. |
| `httpsAgent` | `https.Agent` | none | Injected agent used for `https://` and `wss://` connections. |

## Config Resolution Priority

When the same setting can be specified in multiple places, the SDK resolves it in this order (highest priority first):

1. **Constructor options**: values passed directly to `new XChainSDK(options)`.
2. **Hub-discovered endpoints**: endpoint URLs and ports fetched from xchain-hub during `init()`. Only applies to `explorerUrl`, `explorerPort`, `encoderUrl`, and `encoderPort`, and skips a service the caller pinned with a constructor option: `explorerUrl` or `explorerPort` pins the explorer and the WebSocket that follows it, `encoderUrl` or `encoderPort` pins the encoder, and `websocketUrl` pins the WebSocket. Environment variables do not pin.
3. **Environment variables**: values read from process environment or a `.env` file.
4. **Public endpoint defaults**: for mainnet/testnet networks only, the public XChain Platform hosts (`https://hub.xchain.io/{COIN}`, `https://explorer.xchain.io`, `https://encoder.xchain.io/{COIN}`; the explorer client adds the coin path itself). See [Public Endpoint Defaults](#public-endpoint-defaults).
5. **Localhost fallback**: the last resort host, used when nothing above supplied a URL. On a regtest network (inherently local) with nothing configured, only the explorer client is built from it (`localhost:8080`); the encoder and WebSocket clients are built only once a URL or port for them is supplied. The default xchain-node stack publishes the explorer on host port `18080`, so use `explorerPort: 18080` / `EXPLORER_PORT=18080`, or include `:18080` in a scheme-bearing explorer URL.

Constructor options always win. Hub discovery fills gaps that explicit options did not cover. Environment variables fill gaps that hub discovery did not cover. For mainnet/testnet, public endpoint defaults fill gaps environment variables did not cover, so a network-only construction (`new XChainSDK({ network: 'bitcoin-mainnet' })`) already has working explorer, encoder, and hub clients with no other configuration. The localhost fallback only applies when no URL was resolved, which on a zero-config construction means the regtest explorer, and on any network means a service given a port option and no URL.

## Environment Variables

The SDK reads these environment variables at construction time. A `.env` file in the working directory is loaded automatically via `dotenv`.

| Variable | Description | Used by |
|---|---|---|
| `NETWORK` | Network string (e.g. `bitcoin-mainnet`). See [Network Strings](#network-strings). No default in the SDK itself; the interactive REPL (`npm run repl`) defaults to `bitcoin-regtest` when it is unset. | Explorer client, Hub connector, REPL |
| `SDK_API_PORT` | Port for the JSON-RPC microservice API server. Default: `3005`. | API server (`npm run api`) |
| `SDK_API_KEY` | Bearer token required for all API server methods except `ping`. No default; the server warns and rejects all non-ping calls when unset. | API server (`npm run api`) |
| `SDK_API_MAX_BATCH` | Maximum calls accepted in one batch request. A non-numeric or non-positive value falls back to the default rather than disabling the cap. Default: `20`. | API server (`npm run api`) |
| `XCHAIN_CONTRACTS_DIR` | Path to the xchain-contracts checkout that `bin/sync-templates.js` reads the contract templates from when it regenerates `src/contract/templates.js`. Default: the `xchain-contracts` directory beside the SDK checkout. | Template sync (`bin/sync-templates.js`) |
| `SDK_API_RATE_LIMIT` | Requests allowed per window, per credential (per source address when unauthenticated). A junk value falls back to the default; an explicit `0` disables the limiter, which is the only way to turn it off. Default: `300`. | API server (`npm run api`) |
| `SDK_API_RATE_WINDOW_MS` | Length of the rate-limit window. Default: `60000` (1 minute). | API server (`npm run api`) |
| `EXPLORER_URL` | Hostname or IP of the xchain-explorer server. | Explorer client |
| `EXPLORER_PORT` | Port of the xchain-explorer server. | Explorer client |
| `ENCODER_URL` | Hostname or IP of the xchain-encoder server. | Encoder client |
| `ENCODER_PORT` | Port of the xchain-encoder server. | Encoder client |
| `ENCODER_API_KEY` | API key sent as a header to the xchain-encoder service; also usable as the `encoderApiKey` client option. With no `encoderUrl` or `encoderPort` constructor option to pin it, a hub overlay can repoint the client, and the key then goes to whatever encoder host the hub named. Treat as a credential. | Encoder client |
| `HUB_API_HOST` | Hostname or IP of the xchain-hub server. | Hub connector |
| `HUB_PORT` | Port of the xchain-hub server. | Hub connector |
| `HUB_URL` | Full hub base URL used by the interactive REPL (`npm run repl`), as an alternative to `HUB_API_HOST` + `HUB_PORT`. | REPL |
| `HUB_API_KEY` | API key sent with hub calls as `x-api-key`. Required whenever the hub runs keyed. Treat as a credential. | Hub connector |
| `XCHAIN_MCP_WIF` | Agent signing key for the MCP server's write tools. **Never logged or echoed.** Must be set together with `XCHAIN_MCP_POLICY`; with either missing the server starts read-only. Configured by the operator, never by the conversation. See [MCP Quickstart](../../ai-agents/mcp-quickstart.md). Treat as a credential. | MCP server |
| `XCHAIN_MCP_POLICY` | Path to the `AgentSession` policy JSON that bounds what the agent may spend. Required alongside `XCHAIN_MCP_WIF`; a policy with no spend ceiling is refused, because the MCP rail has no human in the loop. | MCP server |
| `XCHAIN_INDEXER_PATH` | Path to a sibling `xchain-indexer` checkout, used by `bin/check-preflight-drift.js` to hash the indexer's action handlers. Read first: when set it is authoritative, and the checker never falls back to the sibling. When unset, the checker reads `XCHAIN_INDEXER_DIR`, then falls back to `../xchain-indexer`. Development tooling only. | Drift checker |
| `XCHAIN_INDEXER_DIR` | Second name for the `xchain-indexer` checkout path, read by `bin/check-preflight-drift.js` and the SDK's indexer parity tests only when `XCHAIN_INDEXER_PATH` is unset. When it is read it is just as authoritative: the checker never falls back to the sibling. Default: `../xchain-indexer`. Development tooling only. | Drift checker |
| `XCHAIN_REQUIRE_SIBLINGS` | Makes `bin/check-preflight-drift.js` treat an unresolved `xchain-indexer` checkout as a finding instead of a skip, so a CI job whose checkout step was dropped fails loudly rather than reporting success having compared nothing. Only the exact value `1` enables it, and it overrides `XCHAIN_ALLOW_NO_INDEXER`. No default. Development tooling only. | Drift checker |
| `XCHAIN_ALLOW_NO_INDEXER` | Declares that this run has no `xchain-indexer` checkout on purpose (a standalone SDK clone), so `bin/check-preflight-drift.js` exits 0 and says it compared nothing instead of failing. Only the exact value `1` enables it, and `XCHAIN_REQUIRE_SIBLINGS=1` overrides it. No default: when unset, an unresolved indexer checkout FAILS the gate, because a missing directory is an accident of layout rather than a decision. Development tooling only. | Drift checker |
| `CORS_ORIGIN` | CORS origin for the JSON-RPC microservice API server. Disabled when unset. | API server (`npm run api`) |
| `STOP_CHECK_INTERVAL` | Poll interval in milliseconds for `sdk.start()`'s shutdown loop, which sleeps this long between checks of the stop flag set by `sdk.stop()`. Only relevant when running the SDK as a long-lived process. Default: `5000`. | `sdk.start()` |
| `COSIGNER_TOKEN` | Shared bearer token for the optional MuSig2 co-signer sidecar (`createCoSignerApp`). The sidecar is a local service: bind it to loopback and gate it with this token. No default; see [MULTISIG](../wallet/multisig.md). | Co-signer sidecar |
| `XC_ROLLCALL_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `ROLLCALL_ACTIVATION` in the SDK's copy of the activation registry, so the copy reads the row as the venue's armed indexers and hubs do. `armed` (or `genesis`/`on`/`true`/`yes`) arms at BTC height `0`; a bare non-negative integer arms at that height; `off`/`inert`/`false`/`no`/`none` and unset leave it inert, and anything else is refused with a process warning and stays inert. Applied when a row is read, from the environment as it stands then. mainnet and testnet are fixed in source and cannot be moved from the environment. Never set outside a regtest venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_ROLLCALL_GATES_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `ROLLCALL_GATES_ACTIVATION` (ROLLCALL v1, the consensus-gate list roll calls carry) in the SDK's registry copy. Same grammar and inert default as `XC_ROLLCALL_REGTEST_ACTIVATION`; set identically on every hub, indexer and SDK process in the venue. mainnet and testnet are fixed in source. Never set outside a regtest venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_MIRROR_ADMISSION_ACTIVATION` | **Regtest only.** Arms the per-coin `regtest` entries of `MIRROR_ADMISSION_ACTIVATION` and `MIRROR_ADMISSION_CONSUMER_ACTIVATION` (the mirror-admission heights) and the `regtest` entry of `ANCHOR_ATTEST_BARRIER_ACTIVATION` in the SDK's registry copy, one variable for the whole barrier family. Same grammar and inert default as `XC_ROLLCALL_REGTEST_ACTIVATION`; the armed form arms at height `0`. mainnet and testnet are fixed in source. Never set outside a regtest venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_ANCHOR_FOLD_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entries of both `ANCHOR_FOLD_ACTIVATION` and `ARCHIVE_SECTION_VERDICT_STATE_HASH_ACTIVATION` in the SDK's registry copy, because the section-scoped verdict is armed only with the fold. `armed`, `genesis` or `on` arms at DOGE height `0`; a non-negative integer arms at that height. Unset or `off` leaves both gates inert; anything else is refused with a warning and leaves them inert. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_ANCHOR_ROW_ROOT_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `ANCHOR_ROW_ROOT_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves it inert; anything else is refused with a warning and leaves it inert. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_ANCHOR_STAKE_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entries of `ANCHOR_BUNDLE_ORDER_ACTIVATION`, `ARCHIVE_MATCH_COUNT_ACTIVATION` and `STAKE_WEIGHT_COLLATION_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves them inert; anything else is refused with a warning and leaves them inert. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_ANCHOR_SLASH_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entries of `SLASH_GRID_ACTIVATION` and `SLASH_LEDGER_CONSOLIDATION_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves both gates inert; anything else is refused with a warning and leaves both gates inert. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_AMOUNTS_PRICE_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entries of `DISPENSER_SEND_AMOUNT_COMPARE_ACTIVATION` and `PRICE_FEE_BATCH_LANDED_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves both gates inert; anything else is refused with a warning and leaves both gates inert. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_AMOUNTS_PRICE_REGTEST_TIME` | **Regtest only.** Arms the `regtest` entries of `AMOUNT_REPRESENTABILITY_ACTIVATION`, a time-keyed gate in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that value (a unix time in seconds). Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_CONTRACTS_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entries of `VOTE_CALLBACK_BINDING_REQUIRES_USABLE_METHOD` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_LISTS_MARKET_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entries of the height-keyed LISTS MARKET gates, among them `LIST_REFERENCE_REQUIRES_VALID_LIST`, so pre-flight judges an invalid LIST reference against the venue's armed height rather than genesis. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gates inert; anything else is refused with a warning and leaves them inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) and pre-flight mirrors (`src/preflight/activation.js`) |
| `XC_LISTS_MARKET_REGTEST_TIME` | **Regtest only.** Arms the `regtest` entries of the time-keyed LISTS MARKET gates, among them `DISPENSER_SETTLEMENT_PRICE_ACTIVATION`, which pre-flight words into its disclosures. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that value (a unix time in seconds). Unset or `off` leaves the gates inert; anything else is refused with a warning and leaves them inert. | Activation registry copy (`src/consensus/gate_registry.js`) and pre-flight mirrors (`src/preflight/activation.js`) |
| `XC_REMOTE_TOKEN_ADMISSION_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `REMOTE_TOKEN_ADMISSION_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_PASS_PROGRESS_RETIREMENT_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `PASS_PROGRESS_RETIREMENT_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_SLASH_HISTORICAL_SET_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `SLASH_HISTORICAL_SET_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_ANCHOR_REWARD_COPY_SELECTION_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `ANCHOR_REWARD_COPY_SELECTION_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_TOKEN_SUPPLY_REPRESENTATION_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `TOKEN_SUPPLY_REPRESENTATION_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_DISPENSER_FIAT_PRICING_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `DISPENSER_FIAT_PRICING_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_BRIDGE_POLICY_APPLY_ORDER_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `BRIDGE_POLICY_APPLY_ORDER_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_VM_EMISSION_AMOUNT_FORMAT_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `VM_EMISSION_AMOUNT_FORMAT_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_EXECUTE_FEE_CAP_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `EXECUTE_FEE_CAP_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_EXECUTE_NATIVE_METERED_GAS_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `EXECUTE_NATIVE_METERED_GAS_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_VOTE_V3_TICK_EXISTENCE_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `VOTE_V3_TICK_EXISTENCE_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_MATCH_ORIGIN_OPEN_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `MATCH_ORIGIN_OPEN_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_MATCH_EQUAL_PRICE_OLDEST_FIRST_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `MATCH_EQUAL_PRICE_OLDEST_FIRST` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_REASSEMBLE_CHUNK_PARENT_STATUS_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `REASSEMBLE_CHUNK_PARENT_STATUS_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_UNSTAKE_DELEGATED_ROW_JOURNAL_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `UNSTAKE_DELEGATED_ROW_JOURNAL_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_ANCHOR_CHECKPOINT_SEQ_BIND_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `ANCHOR_CHECKPOINT_SEQ_BIND_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_DIVIDEND_EMPTY_ALLOW_LIST_DENIES_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `DIVIDEND_EMPTY_ALLOW_LIST_DENIES_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_AIRDROP_ZERO_LEGS_OMITTED_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `AIRDROP_ZERO_LEGS_OMITTED_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_TICK_NORMALIZE_REGTEST_ACTIVATION` | **Regtest only.** Arms the `regtest` entry of `TICK_NORMALIZE_ACTIVATION` in the SDK's registry copy. `armed`, `genesis` or `on` arms at `0`; a non-negative integer arms at that height. Unset or `off` leaves the gate inert; anything else is refused with a warning and leaves the gate inert. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |
| `XC_ATTEST_CHAIN_RESPONSE_REGTEST_ACTIVATION` | **Regtest only.** Moves the `regtest` entry of `ATTEST_CHAIN_RESPONSE_ACTIVATION` in the SDK's registry copy. The committed regtest entry is already `0`, so unset, `off`, `armed`, `genesis` or `on` all leave it at `0`; a non-negative integer moves it to that height, which is how a venue keeps requests below it on the mirror path. Anything else is refused with a warning and leaves the committed entry. Set identically on every process in the venue. | Activation registry copy (`src/consensus/gate_registry.js`) |

The `XC_*` arming variables exist because the SDK carries a byte-identical copy of the shared activation rows the indexer, hub, sync and explorer carry, and that copy arms its regtest entries from the same variables by the same grammar (`src/consensus/gate_registry/regtest_env.js`). The SDK drives no roll call and admits no mirror row itself; honouring the levers keeps its reading of a row identical to the venue's, so a consensus-identity comparison across the venue's processes does not diverge on the SDK. Regtest ships inert on purpose, and a venue sets each lever **identically** on every process it arms.

## Hub Discovery

The SDK can auto-discover explorer and encoder endpoints by querying an xchain-hub instance. This is useful in dynamic or multi-chain deployments where service locations may change.

**How it works:**

1. Pass `hubUrl` (and optionally `hubPort`) to the constructor.
2. Call `await sdk.init()` after construction.
3. `init()` calls `getAllConfig()` on the hub via JSON-RPC, retrieves the full platform config, and extracts the explorer and encoder endpoints for your configured `network`.
4. The SDK re-initializes the explorer and encoder clients with the hub-discovered endpoints, respecting any explicit options you already provided (explicit options always take precedence).
5. After the initial fetch, `init()` starts a polling timer (default: every 60 seconds) that re-fetches hub config and re-initializes clients if endpoints change.

**When `init()` is required:** Only when you rely on hub discovery to resolve service endpoints. If you provide explicit `explorerUrl`/`encoderUrl` in the constructor, `init()` is optional.

**Graceful fallback:** If `init()` fails to reach the hub but both `explorerUrl` and `encoderUrl` were already provided explicitly, the SDK logs a warning and continues with the explicit config. If the hub is unavailable and no explicit URLs were provided, `init()` throws an error.

**Stopping polling:** Call `sdk.stop()` to halt hub polling and clean up the timer. This is important in server-mode applications during graceful shutdown.

```javascript
// Hub discovery is safe to call multiple times; each call re-fetches config
await sdk.init();
await sdk.init(); // re-fetches and re-resolves (safe)
```

```mermaid
sequenceDiagram
    participant App
    participant SDK
    participant Hub

    App->>SDK: new XChainSDK(hubUrl, hubPort)
    App->>SDK: init()
    SDK->>Hub: getAllConfig(), JSON-RPC
    Hub-->>SDK: platform config, explorer and encoder endpoints for network
    SDK->>SDK: re-initialize explorer and encoder clients, explicit options take precedence
    loop every 60 seconds
        SDK->>Hub: re-fetch config
        Hub-->>SDK: config
        SDK->>SDK: re-initialize clients if endpoints changed
    end
```

## Public Endpoint Defaults

When only `network` is specified (no explicit service URLs, no environment overrides, and the network is not regtest), the SDK applies public XChain Platform endpoint defaults so you can query mainnet or testnet with minimal config:

| Service | Default URL |
|---|---|
| Hub | `https://hub.xchain.io/{COIN}` |
| Explorer | `https://explorer.xchain.io` |
| Encoder | `https://encoder.xchain.io/{COIN}` |

`{COIN}` is the coin prefix derived from your `network` (e.g. `BTC` for `bitcoin-mainnet`, `TBTC` for `bitcoin-testnet`). These defaults use HTTPS on port 443; no port number is appended.

Regtest networks get no public defaults because regtest stacks are inherently local. With nothing else configured, the explorer falls back to `localhost:8080`, but the default xchain-node stack publishes it on host port `18080`. Point at that stack with `explorerPort: 18080` / `EXPLORER_PORT=18080`, or with `explorerUrl: 'http://localhost:18080'` / `EXPLORER_URL=http://localhost:18080`. A URL that includes a scheme is used verbatim, so its port must be in the URL instead of a separate port setting. The encoder (needed for any write) and the WebSocket client stay unset until their URLs or ports are supplied; the WebSocket client can also follow an explicit explorer endpoint.

```javascript
// Minimal config: hub, explorer, and encoder all resolve to the public platform
const sdk = new XChainSDK({ network: 'bitcoin-mainnet' });
// Equivalent to:
// { explorerUrl: 'https://explorer.xchain.io',
//   hubUrl: 'https://hub.xchain.io/BTC',
//   encoderUrl: 'https://encoder.xchain.io/BTC' }
```

## API Server Mode

The SDK ships an optional JSON-RPC HTTP server that exposes all SDK methods over a network interface. This is useful for integrating the SDK into non-Node environments or for running it as a shared microservice.

**Starting the server:**

```bash
SDK_API_PORT=3005 SDK_API_KEY=mysecret NETWORK=bitcoin-mainnet npm run api
```

The server listens on `SDK_API_PORT` (default `3005`). Every method except `ping` requires a `Bearer` authorization header whose value matches `SDK_API_KEY`. If `SDK_API_KEY` is not set, the server starts but rejects all non-ping calls with HTTP 401.

**Example call:**

```bash
# Health check (no auth required)
curl -X POST http://localhost:3005 \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"ping","params":{}}'

# Create an action (auth required)
curl -X POST http://localhost:3005 \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer mysecret' \
  -d '{"jsonrpc":"2.0","id":2,"method":"create_action","params":{"action":"SEND","params":{"tick":"MYTOKEN","amount":"100","destination":"bc1q..."}}}'
```

The API server accepts the same environment variables as the SDK constructor (`NETWORK`, `EXPLORER_URL`, `ENCODER_URL`, `HUB_API_HOST`, etc.) and runs `sdk.init()` automatically when `HUB_API_HOST` is configured.

## Network Strings

The `network` option identifies both the blockchain and the network tier. It determines which coin prefix the explorer client uses when building API paths.

| Network String | Coin Prefix | Blockchain | Network |
|---|---|---|---|
| `bitcoin-mainnet` | `BTC` | Bitcoin | Mainnet |
| `bitcoin-testnet` | `TBTC` | Bitcoin | Testnet |
| `bitcoin-regtest` | `RBTC` | Bitcoin | Regtest |
| `litecoin-mainnet` | `LTC` | Litecoin | Mainnet |
| `litecoin-testnet` | `TLTC` | Litecoin | Testnet |
| `litecoin-regtest` | `RLTC` | Litecoin | Regtest |
| `dogecoin-mainnet` | `DOGE` | Dogecoin | Mainnet |
| `dogecoin-testnet` | `TDOGE` | Dogecoin | Testnet |
| `dogecoin-regtest` | `RDOGE` | Dogecoin | Regtest |

## Retry Configuration

The SDK automatically retries requests that fail due to transient errors. By default, up to 3 retries are attempted with exponential backoff and ±25% random jitter.

**Retryable conditions:**

- HTTP 429 (Too Many Requests)
- HTTP 502 (Bad Gateway)
- HTTP 503 (Service Unavailable)
- HTTP 504 (Gateway Timeout)
- Network errors: `ECONNRESET`, `ECONNREFUSED`, `EPIPE`
- Timeouts: `ECONNABORTED`

**Retry-After header support:** When the server returns a `Retry-After` header (on 429 responses), the SDK parses it, supporting both integer seconds (`120`) and HTTP-date format (`Wed, 21 Oct 2015 07:28:00 GMT`); and waits exactly that long instead of the computed backoff. The delay is still capped at `maxDelay`.

**Backoff formula:** `delay = baseDelay * backoffFactor^attempt`, capped at `maxDelay`, with ±25% jitter applied.

### Custom retry settings

```javascript
const sdk = new XChainSDK({
    network: 'bitcoin-mainnet',
    retry: {
        maxRetries:    5,
        baseDelay:     500,    // start at 500ms
        maxDelay:      60000,  // cap at 60 seconds
        backoffFactor: 3       // triple each time
    }
});
```

### Disabling retry

Pass `false` to disable all retry logic. Requests will fail immediately on any error.

```javascript
const sdk = new XChainSDK({
    network: 'bitcoin-mainnet',
    retry:   false
});
```

### Observing retries via hooks

Use the `onRetry` hook to log retry attempts:

```javascript
const sdk = new XChainSDK({
    network: 'bitcoin-mainnet',
    hooks: {
        onRetry: (attempt, delay, error) => {
            console.warn(`Retry #${attempt} in ${delay}ms after: ${error.message}`);
        }
    }
});
```

## Connection Pooling

The explorer and encoder clients share an HTTP keep-alive agent. A host that must route traffic differently, such as through a SOCKS proxy, injects `httpAgent` and `httpsAgent`; every connection (explorer, encoder, hub and the live WebSocket) then picks one by URL scheme, with `https://` and `wss://` using `httpsAgent`, and never uses the other scheme's agent. Keeping connections open reduces latency for repeated requests to the same host. The default settings suit most applications; tune them for high-throughput workloads.

**Default pool settings:** keepAlive `true`, keepAliveMsecs `1000`, maxSockets `10`, maxFreeSockets `5`.

### High-throughput example

```javascript
const sdk = new XChainSDK({
    network:     'bitcoin-mainnet',
    explorerUrl: 'explorer.example.com',
    pool: {
        keepAlive:      true,
        keepAliveMsecs: 500,
        maxSockets:     50,
        maxFreeSockets: 20
    }
});
```

### Disabling keep-alive

```javascript
const sdk = new XChainSDK({
    network:     'bitcoin-mainnet',
    explorerUrl: 'explorer.example.com',
    pool: {
        keepAlive: false
    }
});
```

## Request Hooks

Hooks are lifecycle callbacks that fire at key points in the request pipeline. They receive read-only context and are intended for logging, metrics, and debugging. Not for modifying requests.

| Hook | When it fires | Signature |
|---|---|---|
| `onRequest` | Before every HTTP request is sent | `(config) => void`: `config` is the axios request config object |
| `onResponse` | After every successful HTTP response | `(response) => void`: `response` is the full axios response object |
| `onError` | After all retries fail | `(error) => void`: `error` is the final axios error |
| `onRetry` | Before each retry delay | `(attempt, delay, error) => void` |

### Example: logging all requests and responses

```javascript
const sdk = new XChainSDK({
    network:     'bitcoin-mainnet',
    explorerUrl: 'explorer.example.com',
    hooks: {
        onRequest: (config) => {
            console.log(`[SDK] --> ${config.method.toUpperCase()} ${config.baseURL}${config.url}`);
        },
        onResponse: (response) => {
            console.log(`[SDK] <-- ${response.status} ${response.config.url}`);
        },
        onError: (error) => {
            console.error(`[SDK] ERR ${error.message}`);
        },
        onRetry: (attempt, delay, error) => {
            console.warn(`[SDK] Retry #${attempt} in ${delay}ms: ${error.message}`);
        }
    }
});
```

## Code Examples

### Explicit config (no hub)

Provide all service URLs directly. No async initialization needed.

```javascript
const XChainSDK = require('./index.js');

const sdk = new XChainSDK({
    network:      'bitcoin-mainnet',
    explorerUrl:  'explorer.example.com',
    explorerPort: 8080,
    encoderUrl:   'encoder.example.com',
    encoderPort:  3003,
    timeout:      15000
});

// Use immediately; no init() required
const balances = await sdk.getBalances('bc1qmyaddress');
```

### Hub discovery

Let the hub resolve all service endpoints automatically.

```javascript
const XChainSDK = require('./index.js');

const sdk = new XChainSDK({
    network: 'bitcoin-mainnet',
    hubUrl:  'hub.example.com',
    hubPort: 10000
});

await sdk.init(); // fetches endpoints from hub, starts polling

const balances = await sdk.getBalances('bc1qmyaddress');

// Graceful shutdown
sdk.stop();
```

### Mixed: explicit options + hub fills gaps

Provide some endpoints explicitly; let hub fill in the rest.

```javascript
const XChainSDK = require('./index.js');

const sdk = new XChainSDK({
    network:     'bitcoin-mainnet',
    explorerUrl: 'my-explorer.example.com',  // explicit; hub cannot override this
    hubUrl:      'hub.example.com'           // hub will provide encoder endpoints
});

await sdk.init(); // hub provides encoderUrl/encoderPort; explorerUrl stays as given

const result = await sdk.send(
    { tick: 'MYTOKEN', amount: '10', destination: 'bc1qrecipient' },
    { pubkey: '02abc...', change: 'bc1qchange', utxos: [...] }
);
```

### Custom retry

Aggressive retry for an unreliable network.

```javascript
const XChainSDK = require('./index.js');

const sdk = new XChainSDK({
    network:     'dogecoin-mainnet',
    explorerUrl: 'explorer.example.com',
    timeout:     60000,
    retry: {
        maxRetries:    10,
        baseDelay:     2000,
        maxDelay:      120000,
        backoffFactor: 2
    }
});
```

### Hooks logging

Log all SDK network activity to a file or monitoring system.

```javascript
const XChainSDK = require('./index.js');
const fs = require('fs');

function log(msg) {
    fs.appendFileSync('sdk.log', new Date().toISOString() + ' ' + msg + '\n');
}

const sdk = new XChainSDK({
    network:     'litecoin-mainnet',
    explorerUrl: 'explorer.example.com',
    hooks: {
        onRequest:  (cfg)             => log(`--> ${cfg.method.toUpperCase()} ${cfg.url}`),
        onResponse: (res)             => log(`<-- ${res.status} ${res.config.url}`),
        onError:    (err)             => log(`ERR ${err.message}`),
        onRetry:    (n, delay, err)   => log(`RETRY #${n} in ${delay}ms: ${err.message}`)
    }
});
```

### Environment variable config

Set variables in `.env` and construct the SDK with no options at all.

```bash
# .env
NETWORK=bitcoin-mainnet
EXPLORER_URL=explorer.example.com
EXPLORER_PORT=8080
ENCODER_URL=encoder.example.com
ENCODER_PORT=3003
```

```javascript
const XChainSDK = require('./index.js');

// All config read from .env / process.env
const sdk = new XChainSDK();

const balances = await sdk.getBalances('bc1qmyaddress');
```

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
