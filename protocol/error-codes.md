<!--
Copyright © 2025–2027 Dankest, LLC
SPDX-License-Identifier: AGPL-3.0-or-later
Licensed under the GNU Affero GPL v3.0 or later; see LICENSE.md.
A commercial license is available, contact legal@dankest.llc.
-->

# Error Codes

Machine-readable error codes across the XChain Platform HTTP APIs. Stable: codes are append-only; a published code never changes meaning or disappears, so clients (including AI agents) can branch on them safely. Human-readable `error` / `message` text may be reworded at any time; never parse it.

## Explorer REST API

Errors are JSON objects:

```json
{ "error": "human-readable message", "code": "STABLE_CODE" }
```

| Code | HTTP status | Meaning | Retry? |
|---|---|---|---|
| `BAD_REQUEST` | 4xx (the error's own status) | The final explorer error handler's fallback for an error carrying a 4xx status that was not already classified as a body failure or malformed path escape. Route validation uses the narrower codes below, and an unknown lookup is a 404 `NOT_FOUND`; branch on the HTTP status when this fallback code arrives. `POST /{COIN}/api/native_history` is the exception: the UTXO tracker's route validation is passed back unchanged at 400 when `from_height`, `to_height`, `from_time` or `to_time` is outside its unsigned range, `limit` is not a positive integer, or a `from_` bound exceeds its `to_` bound; a limit above 1000 is clamped instead of refused | No: fix the request |
| `MISSING_PARAMETER` | 400 | A required query parameter is absent | No: add the parameter |
| `INVALID_ACTION_INDEX` | 400 | The action index is not a non-negative integer | No |
| `INVALID_BLOCK_INDEX` | 400 | The block index is not a non-negative integer | No |
| `RELAY_INVALID_PROTOCOL` | 400 | `/relay` only accepts http/https URLs | No |
| `RELAY_FETCH_FAILED` | 400 | `/relay` could not fetch the URL | Maybe; the upstream may be transient |
| `PATH_DENIED` | 403 | Path traversal outside the served directory | No |
| `RELAY_DENIED` | 403 | `/relay` refuses private/loopback/metadata destinations (SSRF guard) | No |
| `UNKNOWN_COIN` | 404 | The `{COIN}` prefix is not served by this explorer | No: check `/{COIN}/api/status` |
| `NOT_FOUND` | 404 | No row for that lookup | No |
| `ICON_NOT_FOUND` | 404 | `GET /icon/default.png`: neither the legacy default icon nor the fixed unknown-coin fallback image is installed, so the explorer cannot complete a missing token icon's redirect | No: operator action is required to restore the fallback image |
| `ACTION_NOT_YET_INDEXED` | 404 | The action index lies above what this explorer's indexer has committed so far; the body carries `indexed_through` and the response a `Retry-After` header | Yes: the indexer is catching up; honor `Retry-After` |
| `CHECKPOINT_NOT_FOUND` | 404 | No quorum-signed checkpoint at that height | Maybe: checkpoints lag the tip |
| `RATE_LIMITED` | 429 | Per-IP request budget exhausted (app-wide default 180/min; some routes have tighter limits, see [explorer rate limiting](../components/explorer/configuration.md#rate-limiting)). On `POST /{COIN}/api/native_history`, this may be the UTXO tracker's own 429 passed back once; later requests receive `TRACKER_UNAVAILABLE` until the explorer's pause for that tracker ends | Yes: back off; honor `RateLimit-*` headers and `Retry-After` when present |
| `SERVER_ERROR` | 500 | Unexpected internal failure | Yes: with backoff |
| `UPSTREAM_ERROR` | 502 | The colocated indexer fee service failed. Four indexer proxy routes return it when their indexer call fails: native fee quote, oracle fee quote, fee schedule and action pre-flight (a validator-set proof reports the same failure as `INDEXER_UNAVAILABLE`) | Only when the body carries `"retryable": true`; honor `Retry-After` when set. A bare body is final for the current attempt |
| `RELAY_HASH_MISMATCH` | 502 | `/relay` fetched token metadata whose exact response bytes do not match the SHA-256 pin in the token's stored description | No: the pinned document has changed or the host is serving different bytes |
| `COIN_NOT_AVAILABLE` | 503 | Coin supported but not configured for data requests here | No: use another instance |
| `INDEXER_API_KEY_NOT_CONFIGURED` | 503 | `GET /{COIN}/api/feequoteexact`: this explorer has no `EXPLORER_INDEXER_API_KEY`, so it cannot ask its indexer for the keyed exact EXECUTE quote | No: use another instance, or the operator sets the key |
| `INDEXER_NOT_CONFIGURED` | 501 | The route needs an indexer API this instance lacks for the coin/network: native and oracle fee quote, fee schedule, action pre-flight, and validator-set proof | No: use another instance |
| `SERVICE_UNAVAILABLE` | 503 | The endpoint cannot serve this request | No |
| `INVALID_PARAMETER` | 400 | A query or body parameter is malformed, repeated, over-long, or outside its allowed values; the generic 400 for a parameter refusal when no narrower code below applies. An unclassified 4xx outside route validation is `BAD_REQUEST` | No: fix the request |
| `INVALID_ACTION` | 400 | The `action` parameter is malformed (fee quote and preflight routes). **What is checked:** the explorer refuses a raw value longer than 256 characters, then trims surrounding whitespace and uppercases the value and refuses it unless the result is 1 to 32 characters of `A-Z`, `0-9` and `_`. That pattern is the canonical uppercase form clients should send. Thus `send` and ` SEND ` are accepted, while `send;drop`, `SEND|X` and a blank value are refused. An accepted value is forwarded to the indexer exactly as sent, not in normalized form. A well-formed name that is not an action, such as `FOO`, is answered with HTTP 200 and the indexer's verdict in the body; read that verdict to detect an unknown action | No |
| `INVALID_HEIGHT` | 400 | The `height` parameter is not a non-negative integer (proof routes) | No |
| `INVALID_LIMIT` | 400 | The `limit` parameter is malformed. API list routes: `limit` is not a whole number of at least 1 (a larger value is clamped to the route's maximum, not refused). Checkpoint list: `limit` is not a whole number of at least 1 (a value above 100 reads as 100). `POST /{COIN}/api/history`: `limit` is not an integer from 1 through 100; values above 100 are refused rather than clamped | No |
| `INVALID_RANGE` | 400 | `from` and `to` are not both integers, or `to` is below `from` (block-range proof). `POST /{COIN}/api/history`: `since` or `until` is not a non-negative integer timestamp, or `since` is later than `until` | No |
| `INVALID_INCLUDE` | 400 | `POST /{COIN}/api/history`: `include` is not an array, or an entry is not one of the supported summary fields, `details` and `status`. An absent or null field selects neither summary, and duplicate supported entries are accepted and collapsed | No: fix the request |
| `INVALID_CONTRACT_INDEX` | 400 | The contract index is not a non-negative integer | No |
| `INVALID_SOURCE` | 400 | `GET /{COIN}/api/deploy_chunk_group/{source}`: the `source` path segment is empty | No: fix the request |
| `INVALID_CODE_HASH` | 400 | `GET /{COIN}/api/deploy_chunk_group/{source}`: the `code_hash` query parameter is missing or is not 64 hexadecimal characters | No: fix the request |
| `INVALID_TX_INDEX` | 400 | API and explorer data routes: the `tx_index` path segment is not a non-negative integer | No: fix the request |
| `INVALID_POLL_INDEX` | 400 | API and explorer data routes: the `poll_index` path segment is not a non-negative integer | No: fix the request |
| `INVALID_FEED_INDEX` | 400 | API and explorer data routes: the `feed_action_index` path segment is not a non-negative integer | No: fix the request |
| `INVALID_ROUND_NUMBER` | 400 | API and explorer data routes: the `round_number` path segment is not a non-negative integer | No: fix the request |
| `INVALID_EPOCH_HEIGHT` | 400 | API and explorer data routes: the `epoch_height` path segment is not a non-negative integer | No: fix the request |
| `INVALID_EXECUTION_INDEX` | 400 | API and explorer data routes: the `execution_index` path segment is not a non-negative integer | No: fix the request |
| `INVALID_DISPENSER_INDEX` | 400 | API and explorer data routes: the `dispenser_action_index` path segment is not a non-negative integer | No: fix the request |
| `INVALID_KEY_NUL` | 400 | A contract state key contains a NUL byte | No |
| `KEY_TOO_LONG` | 400 | A contract state key exceeds the VM's maximum state-key size | No |
| `STAKES_BTC_ONLY` | 400 | Validator-set proofs are served for BTC only (`stakes_root` is BTC-only) | No |
| `ROLLCALLS_DOGE_ONLY` | 400 | `GET /{COIN}/api/rollcalls`: ROLLCALL publications are served for DOGE coins only, because only the DOGE indexer records them; BTC epoch closes are at `/{COIN}/api/rollcall_closes` | No: ask a DOGE coin |
| `ROLLCALL_CLOSES_BTC_ONLY` | 400 | `GET /{COIN}/api/rollcall_closes`: ROLLCALL epoch closes are served for BTC coins only, because only the BTC indexer closes epochs; DOGE publications are at `/{COIN}/api/rollcalls` | No: ask a BTC coin |
| `BAD_METHOD` | 400 | Contract simulation: `method` is missing, too long, or contains wire delimiters | No |
| `BAD_PARAMS` | 400 | Contract simulation: `params` is not an array, has too many entries, an over-long entry, or a wire delimiter | No |
| `BAD_CALLER` | 400 | Contract simulation: `caller` is not an address string | No |
| `NO_CHECKPOINT` | 404 | No quorum-signed checkpoint at or above the requested height (proof routes) | Maybe: checkpoints lag the tip |
| `ACTION_NOT_FOUND` | 404 | No such action on this server (action proof) | No |
| `CHECKPOINT_PRE_COMMITMENT` | 409 | The checkpoint predates the state-commitment flag day, so it carries no committed roots to prove against | No: choose a later height |
| `ACTION_BLOCK_NOT_CHECKPOINTED` | 409 | The action's block is not checkpointed yet, so there is no signed `block_merkle_root` to bind the proof to | Yes: after a checkpoint covers the block |
| `SNAPSHOT_NOT_YET_CHECKPOINTED` | 409 | No BTC checkpoint exists at the snapshot height yet (validator-set proof) | Yes: after the chain advances |
| `STAKE_SNAPSHOT_TRUNCATED` | 409 | The indexer marked a capability's stake snapshot at this height truncated (the qualifying validator set overflowed its query cap), so the stake total would be under-counted and no proof is served (validator-set proof) | No: the same height keeps answering this until operators raise the indexer's query cap |
| `CONTRACT_STATE_NOT_COMMITTED` | 409 | `contract_state_root` is not committed at this height, so absence cannot be proven | No: choose a later height |
| `ESCROW_LEAF_NOT_COMMITTED` | 409 | The locked-balance leaf is not committed at this height, so absence cannot be proven | No: choose a later height |
| `STATE_TOO_LARGE` | 413 | Contract simulation: the contract's state exceeds the simulation limits | No |
| `INVALID_JSON_BODY` | 400 | A `POST` body sent as `application/json` is not valid JSON. The status is 415 when the body uses a charset or content encoding the parser does not accept | No: fix the request |
| `BODY_TOO_LARGE` | 413 | A `POST` body exceeds the explorer's ceiling: 2.5 MB on `POST /{COIN}/api/preflight` and `POST /{COIN}/api/feequote`, 256 KB on `POST /{COIN}/api/contract/{contractIndex}/call`, and 10 KB on every other route. Unrelated to `STATE_TOO_LARGE` | No: send a smaller body |
| `SERVER_BUSY` | 429 | The explorer's global in-flight request cap is reached and the request was shed; a second 429 distinct from the per-IP `RATE_LIMITED`, with a `Retry-After` header. On `POST /{COIN}/api/native_history`, this may be the UTXO tracker's own 429 passed back once; later requests receive `TRACKER_UNAVAILABLE` until the explorer's pause for that tracker ends | Yes: back off; honor `Retry-After` |
| `VM_BUSY` | 429 | Contract simulation: too many concurrent simulations, globally or from this client | Yes: back off |
| `INTERNAL_ERROR` | 500 | An unhandled failure while serving a data request | Yes: with backoff |
| `DB_ERROR` | 500 | The database query behind a data request failed | Yes: with backoff |
| `PROOF_STATE_ROOT_MISMATCH` | 500 | The committed `state_root` does not match this server's local state tree | No: the operator must investigate |
| `ACTION_LEAF_NOT_FOUND` | 500 | The action row is not present in its block's leaf set (action proof) | No: the operator must investigate |
| `PROOF_BLOCK_MERKLE_MISMATCH` | 500 | The committed `block_merkle_root` does not match this server's local block tree (action proof) | No: the operator must investigate |
| `STAKE_SNAPSHOT_MALFORMED` | 500 | A capability's stake snapshot at this height cannot yield a stake total (a validator with a blank or missing source, or a missing, non-numeric or negative weight), so no proof is served (validator-set proof) | No: the operator must investigate |
| `NO_STATE_TREE` | 501 | This server does not hold the state tree (proof routes need a full indexer database) | No: use another instance |
| `INDEXER_UNAVAILABLE` | 502 | The indexer API behind a validator-set proof is unreachable | Yes: with backoff |
| `INDEXER_AUTH_REQUIRED` | 503 | The indexer API behind a validator-set proof requires a key this explorer does not carry | No: operator configuration |
| `INDEXER_STAKE_WEIGHTS_UNAVAILABLE` | 502 | The indexer could not supply a capability's stake set at this height (lagging, not ready, or the stake lookup failed), so no validator-set proof is served. The internal error carries a `:<capability>` suffix that the response code drops | Yes: with backoff |
| `COIN_DATA_STALE` | 503 | Indexed data for this coin is stale beyond its maximum tip age and is refused rather than served as current. Distinct from `COIN_NOT_AVAILABLE`: a client retrying `COIN_NOT_AVAILABLE` is misconfigured, one retrying `COIN_DATA_STALE` is waiting out an outage | Yes: with backoff |
| `MIRROR_NOT_CONFIGURED` | 503 | Hub-mirror self-sync is configured for this coin but no hub endpoint is set, so consensus data is refused rather than served stale | No: operator configuration |
| `MIRROR_NOT_BOOTSTRAPPED` | 503 | The hub mirror has not completed its initial bootstrap, so consensus data is unavailable rather than served empty | Yes: with backoff |
| `MIRROR_STALE` | 503 | The hub mirror is stale beyond its configured lag and fail-closed is set | Yes: with backoff |
| `HUB_TABLE_NOT_ON_COPY` | 503 | A hub-local page was requested from a display-only copy whose replica does not hold that table | No: use an installation that holds the table |
| `HUB_LOCAL_TABLE_NOT_MIRRORED` | 503 | A hub-local operational page (peers, consensus state, configs, telemetry pings) was requested for a coin whose hub mirror is self-synced; the mirror never replicates those tables, so the page is refused whatever the mirror's health | No: use an install that reads a co-located hub database |
| `HUB_READ_ERROR` | 503 | The hub answered a hub-served route's read with an error and no cached rows within the stale ceiling were available; the explorer's own database is fine | Yes: with backoff |
| `HUB_UNAVAILABLE` | 503 | A hub-served route could not read its table from the hub over JSON-RPC and no cached rows within the stale ceiling were available; the explorer's own database is fine | Yes: with backoff |
| `VM_QUERY_DISABLED` | 503 | Contract simulation is disabled on this explorer | No: use another instance |
| `VM_QUERY_VM_DRIFT` | 503 | Contract simulation is disabled because the deployed VM is not the canonical one | No: operator action |
| `VM_MODULE_UNAVAILABLE` | 503 | Contract simulation: the VM module is not available on this host | No: use another instance |
| `INVALID_TICK` | 400 | Bridge panel and balance-proof routes (`GET /{COIN}/api/bridge-invariant/{tick}`, `GET /{COIN}/api/bridge-transfers/{tick}`, `GET /{COIN}/api/proof/balance/{address}/{tick}`, `GET /{COIN}/api/proof/locked-balance/{address}/{tick}`): the `tick` path segment is longer than 250 characters or contains a control character; bridge panel routes also use this code for an empty tick | No: fix the request |
| `BRIDGE_INVARIANT_UNAVAILABLE` | 503 | `GET /{COIN}/api/bridge-invariant/{tick}`: this explorer has a hub endpoint, but the hub's bridge-invariant read failed (unreachable, refused, or a degraded health body in place of a result) or returned nothing usable. An explorer with no hub endpoint, or whose hub build predates the read, never answers this code: it answers HTTP 200 `{ "available": false, "reason" }` (see the bridge-invariant note below this table) | Maybe: a failed or degraded hub read may be transient; retry with backoff |
| `BRIDGE_TRANSFERS_UNAVAILABLE` | 503 | `GET /{COIN}/api/bridge-transfers/{tick}`: this explorer holds no hub-mirror source for the coin, or the bridge-transfer read failed | Maybe: a failed read may be transient; a coin with no mirror source answers this every time |
| `APPLIED_POLICY_UNAVAILABLE` | 503 | `GET /{COIN}/api/applied-policy/{tick}`: the coin has no checkpoint source, the explorer cannot read applied policy, or the read failed | Maybe: a failed read may be transient; a coin with no checkpoint source answers this every time |
| `INVALID_CURSOR` | 400 | Keyset paging on API list routes: `before` and `after` were both given (refused on any list, before its cursor support is checked), or the one given is not a single string of decimal digits below 2^53 (signed, fractional, exponent or hex notation, too large, or the parameter repeated). Refused before any query runs. `POST /{COIN}/api/history`: `before` is not a positive safe integer supplied as a JSON number or decimal string; zero is refused. `POST /{COIN}/api/native_history`: the tracker refuses a cursor unless it is the `<height>:<64 lowercase hex txid>` value a previous page returned, and the explorer passes that refusal back unchanged | No: fix the request |
| `CURSOR_UNSUPPORTED` | 400 | Keyset paging on API list routes: `before` or `after` was given on a list that does not page by cursor (a list whose rows can share an action index, such as sends; only lists whose OpenAPI entry documents `before`/`after` accept them). The cursor value is not inspected | No: page with `page` instead |
| `INVALID_SORTORDER` | 400 | List routes, API and explorer feeds alike: `sortorder` is neither `asc` nor `desc` in any letter case | No: fix the request |
| `INVALID_PAGE` | 400 | API list routes: `page` is not a whole number of at least 1 | No: fix the request |
| `INVALID_START` | 400 | Explorer feeds: the `start` offset is not a whole number of at least 0 | No: fix the request |
| `INVALID_SLASH_STATUS` | 400 | `GET /{COIN}/api/slash_proposals/{QUERY}/status` and the matching explorer feed: the status filter is not one of `pending`, `approved`, `rejected` or `expired` (case-sensitive); refused before any hub call | No: fix the request |
| `INVALID_SLASH_PUBKEY` | 400 | `GET /{COIN}/api/slash_proposals/{QUERY}/pubkey` and the matching explorer feed: the validator pubkey filter is not 64 hexadecimal characters; refused before any hub call | No: fix the request |
| `INVALID_TOTAL` | 400 | Explorer feeds: a supplied `total` is not a whole number of at least 0 (an empty or absent `total` is allowed and read as unknown) | No: fix the request |
| `INVALID_TX_HASH` | 400 | Transaction lookups: the hash is neither a 64-character hex transaction id nor one of the synthetic forms the explorer serves (`GENESIS-*`, `XPOLICY-*`, `XBRIDGE*`, `LIST_SHARE*`) | No: fix the request |
| `INVALID_TICK_REF` | 400 | Ticker routes: a `^` reference is not followed by a safe whole-number ticker id | No: fix the request |
| `PAGE_TOO_DEEP` | 400 | API list routes: the requested `page` starts past row 100000, the deepest row served by position. A request carrying `before` or `after` is not held to this cap | No: page by `before`/`after` where the list offers them |
| `INVALID_LENGTH` | 400 | Explorer list feeds (`/{COIN}/explorer/...`): `length` is not a whole number of at least 1 | No: fix the request |
| `INVALID_OFFSET` | 400 | Explorer list feeds on a cursor-paged list: the `offset` cursor a next or previous page continues from is not a whole number. A feed paged by row position never reads it | No: fix the request |
| `INVALID_ADDRESSES` | 400 | Batch address routes (`POST /{COIN}/api/balances`, `POST /{COIN}/api/coinpay_obligations`): the body's `addresses` field is missing, not an array, empty, or holds a non-string entry, and nothing is read. The SDK's client-side pre-flight throws the same code before a request is sent (see [SDK explorer methods](../components/sdk/explorer.md)) | No: fix the request |
| `TOO_MANY_ADDRESSES` | 400 | Batch address routes: more than 20 addresses in one body, counted before duplicates are collapsed, so a body of repeats is refused rather than quietly served | No: send at most 20 per request |
| `INVALID_ADDRESS` | 400 | Batch address routes: one entry is not a well-formed address; the offending entry is echoed (truncated) in the `error` text. On API and explorer data routes, absent, empty, actual `null` and literal `null` path values are no-filter sentinels, and the free-text `getSearch` routes are exempt. Other `address`, `source`, `destination`, `oracle`, `delegator` or `delegate` path segments, plus the counterparty `{address}` on market history and market orders, emit this code when they are not well-formed for the route network; the fixed `error` text is `Invalid address` and names nothing. Cross-chain address lanes accept an address from any configured chain on the same network. Unrelated to the SDK library's own `INVALID_ADDRESS` typed error, which is a separate surface (see [SDK errors](../components/sdk/errors.md)) | No |
| `READ_FAILED` | 200 (per-address) | Batch address routes only: the fallback code inside a per-address `error` object when the inner read failed without supplying a code of its own. The whole-request status is still 200; branch on the entry's own `status` field | Depends on the entry's `status` |
| `TRACKER_NOT_CONFIGURED` | 503 | `POST /{COIN}/api/native_history`: this explorer has no UTXO tracker configured for the coin (`UTXO_TRACKER_URL_<COIN>` or `UTXO_TRACKER_URL`), so it answers this every time | No: use an explorer that serves native history for the coin |
| `TRACKER_UNAVAILABLE` | 502 or 503 | `POST /{COIN}/api/native_history`: the coin's UTXO tracker did not answer (502), or this client is over the explorer's fair-share tracker budget (503, with `Retry-After` when known). The body carries `"retryable": true`; a refusal the tracker itself sends passes through unchanged with its own code. Those codes include `NOT_READY` and the native-history meanings of `BAD_REQUEST`, `INVALID_CURSOR`, `RATE_LIMITED` and `SERVER_BUSY`; an unexpected tracker failure returns 500 with no `code` | Yes: back off and retry |
| `NOT_READY` | 503 | `POST /{COIN}/api/native_history`: the coin's UTXO tracker is still starting up or has not indexed its first block, so it has no history to serve; the tracker's refusal is passed back unchanged and carries no `retryable` field. Unrelated to the encoder's `UTXO_TRACKER_NOT_READY` operational reason | Yes: back off and retry |
| `INVALID_QUOTE` | 400 | `GET /{COIN}/api/price_history`: `fiat` is not a currency code, or `quote` is empty or longer than 250 characters | No: fix the request |
| `INVALID_ASSETS` | 400 | `GET /{COIN}/api/price_history`: `assets` is missing, or holds an empty ticker or one longer than 250 characters or carrying a control character | No: fix the request |
| `TOO_MANY_ASSETS` | 400 | `GET /{COIN}/api/price_history`: `assets` names more than 50 distinct tickers | No: send at most 50 per request |
| `INVALID_INTERVAL` | 400 | `GET /{COIN}/api/price_history`: `interval` is neither `hour` nor `day` | No: fix the request |
| `RANGE_TOO_LARGE` | 400 | `GET /{COIN}/api/price_history`: the `from` to `to` range holds more than 1000 buckets at the chosen interval, and is refused rather than truncated | No: narrow `from` and `to`, or use a wider interval |
| `ORACLE_SOURCE_NOT_CONFIGURED` | 200 (per-source) | `GET /{COIN}/api/price_history`: reported as `sources.oracle.code` with `available: false` when the coin has no co-located hub mirror to read oracle rounds from; the DEX source still answers and the oracle series are listed in `missing` | No: use an explorer with a hub mirror for the coin |
| `FILE_NO_CONTENT` | 404 | The FILE action was published without content, so the raw route has no bytes to serve | No: this action contains no file content |
| `FILE_PART` | 404 | `GET /{COIN}/api/file/{actionIndex}/raw`: the action index is one part of a multipart FILE, not its manifest; parts are never served on their own | No: request the manifest action index exposed as `file_part.manifest_action_index` in the part's action detail |
| `FILE_INCOMPLETE` | 409 | `GET /{COIN}/api/file/{actionIndex}/raw`: the action is a multipart FILE manifest whose parts have not all been received, so no bytes are served. The body adds `parts_received` and `total_parts` | Maybe: retry after the remaining parts are confirmed and indexed. Groups never expire, so one whose parts never arrive answers this indefinitely |
| `FILE_ASSEMBLY_MISMATCH` | 422 | `GET /{COIN}/api/file/{actionIndex}/raw`: every part arrived, but the assembled file does not match its manifest; this is terminal | No: this file will never be served |
| `FILE_PART_CORRUPT` | 500 | `GET /{COIN}/api/file/{actionIndex}/raw`: a stored part fails its recorded byte length or SHA-256 digest, or the assembled length differs from the manifest's `total_bytes`, so no bytes are served | No: the operator must investigate |
| `INVALID_REQUEST_ID` | 400 | Connect-demo receiver (`POST /connect-demo/expect/{id}`, `POST /connect-demo/callback/{id}`, `GET /connect-demo/result/{id}`): `{id}` is not exactly 22 base64url characters | No: fix the request |
| `REQUEST_ID_REUSED` | 409 | `POST /connect-demo/expect/{id}`: the id is already registered and has not expired | No: mint a new id |
| `RECEIVER_FULL` | 503 | `POST /connect-demo/expect/{id}`: the in-memory receiver holds 2,000 live ids, or this client IP holds 20; no `Retry-After` header is sent | Yes: after older ids expire, 10 minutes after registration |
| `REQUEST_ID_NOT_FOUND` | 404 | `POST /connect-demo/callback/{id}`, `GET /connect-demo/result/{id}`: the id was never registered, expired, or was lost when the in-memory receiver restarted | No: register a fresh id and start over |
| `INVALID_NETWORK` | 400 | Anchored row routes (`GET /{COIN}/api/anchor_rows/{NETWORK}/{ROW_ROOT}`, `GET /{COIN}/api/proof/anchor-row/{NETWORK}/{ROW_ROOT}/{LEAF_INDEX}`): `{NETWORK}` is not `mainnet`, `testnet` or `regtest` | No: fix the request |
| `INVALID_ROW_ROOT` | 400 | Anchored row routes: `{ROW_ROOT}` is not 64 lowercase hex characters | No: fix the request |
| `ANCHOR_ROWS_NOT_FOUND` | 404 | Anchored row routes: this explorer's hub mirror holds no anchored row batch for that network and row root | Maybe: the mirror may not have caught up with the anchor yet |
| `INVALID_LEAF_INDEX` | 400 | `GET /{COIN}/api/proof/anchor-row/{NETWORK}/{ROW_ROOT}/{LEAF_INDEX}`: `{LEAF_INDEX}` is not a non-negative safe integer | No: fix the request |
| `ANCHOR_ROW_NOT_FOUND` | 404 | `GET /{COIN}/api/proof/anchor-row/{NETWORK}/{ROW_ROOT}/{LEAF_INDEX}`: the batch exists but `{LEAF_INDEX}` is at or past its `row_count` | No: use an index below the batch's `row_count` |

`UPSTREAM_ERROR` comes in two shapes, and the body tells them apart. A transient indexer failure adds `"retryable": true`, and the response carries `Retry-After` in seconds when the indexer supplied it. Retry after that delay, or with backoff when there is none. A bare body carries no automatic retry signal: the indexer may have refused or judged the request, the failure may be a configuration fault, or the indexer may have reported `INDEXER_INTERNAL`. Do not loop on a bare body; an internal failure may be retried later under the caller's normal backoff policy. The native fee quote, oracle fee quote, fee schedule and action pre-flight routes all follow this rule.

The SDK retries with backoff when an HTTP 502 has no JSON verdict, or when the explorer verdict explicitly says `"retryable": true`; it respects `Retry-After` when present. It surfaces a coded final explorer 502 immediately without retrying, including a bare `UPSTREAM_ERROR` verdict with no `"retryable": true` signal.

The batch address routes fail at two layers, and a client has to read both. A whole-request refusal carries an HTTP 400 with one of the three codes above, or the coin gate's 503 (`COIN_NOT_AVAILABLE` / `COIN_DATA_STALE`), which answers the entire batch rather than being buried per address. A body that is not valid JSON, or is over the 10 KB ceiling, is refused before the route reads it, with `INVALID_JSON_BODY` or `BODY_TOO_LARGE`. Otherwise the response is HTTP 200 and each address may carry an `error` object of `{ code, error, status }`, where `code` is whatever the inner read returned, or `READ_FAILED` when it returned none. A 200 therefore does not mean every address succeeded.

The bridge-invariant route (`GET /{COIN}/api/bridge-invariant/{tick}`) answers HTTP 200 with `{ "available": false, "reason": "<reason>" }` in place of an invariant map when the explorer cannot ask the hub at all. That body means "could not ask", never "no copies exist", so check `available` before reading the body as a map. `reason` is a stable string, append-only like the codes above and scoped to this route:

- `HUB_NOT_CONFIGURED`: this explorer has no hub endpoint configured, so it answers this every time; use an explorer that has one. Unrelated to the SDK library's own `HUB_NOT_CONFIGURED` typed error, which is a separate surface (see [SDK errors](../components/sdk/errors.md)).
- `HUB_METHOD_MISSING`: every hub endpoint answered JSON-RPC `-32601` (method not found) for `getbridgeinvariant`, so the hub build predates the read; it answers this until the hub operator upgrades.

Errors on the Explorer WebSocket channel are a separate surface with their own message shape, including request errors such as `INVALID_CHANNEL`, `INVALID_PARAMS` and `SUBSCRIPTION_LIMIT`, throttling through `RATE_LIMITED`, and catch-up refusals such as `CATCH_UP_TOO_OLD` and `CATCH_UP_REORGED` (resync required). They are listed in full in [Explorer WebSocket](../components/explorer/websocket.md#error-codes), not here.

## JSON-RPC services (encoder, hub, SDK API)

JSON-RPC 2.0 error objects:

```json
{ "jsonrpc": "2.0", "id": 1, "error": { "code": -32602, "message": "..." } }
```

The SDK treats every JSON-RPC body error as final: it does not automatically retry an error response. Callers own retries and may use the guidance below to decide whether and how to issue a new request. The `Retry?` column describes whether a caller-initiated retry may succeed, not SDK retry behavior.

| Code | Meaning | Used by | Retry? |
|---|---|---|---|
| `-32700` | Parse error: invalid JSON | all | No |
| `-32600` | Invalid request envelope | all | No |
| `-32601` | Method not found | all | No |
| `-32602` | Invalid params (validation failure) | all | No: fix params |
| `-32603` | Internal error (node transport failure, encoder failure). A coin-node verdict on a broadcast is `-32010`, not this code | all | Caller may retry with backoff |
| `-32000` | Server error | all | Yes: with backoff |
| `-32001` | Unauthorized: missing/invalid API key (`x-api-key` for encoder/hub, `Authorization: Bearer` for SDK API) | all | No: fix credentials |
| `-32029` | Too many requests (rate limit) | encoder, hub | Yes: back off |
| `-32005` | Too many requests (rate limit) on the **SDK API only**, which does not use `-32029`. Served as HTTP `429` with a `Retry-After` header carrying the seconds until the caller's window resets; the message names the limit and the window | SDK API | Yes: wait out `Retry-After`, then back off |
| `-32010` | Operational error: an expected, caller-actionable condition (`create_tx`, `create_envelope_cancel_tx`, `broadcast_tx`, `estimate_fee`, `get_utxos`). `error.data.reason` carries a stable code from the table below; branch on it, never on `message` | encoder | Depends on `reason` (see below) |

Rate limiting is the one condition with two codes. A client that talks to more than one of
these services must treat `-32029` and `-32005` as the same condition, or key retry on the
HTTP `429` and the `Retry-After` header, which every one of them sets. The explorer's
JSON-RPC endpoint (below) sets the same status and header but sends neither code, so a client
that also calls the explorer keys retry on the status.

### Explorer JSON-RPC endpoint

The explorer serves a JSON-RPC 2.0 dispatcher at `POST /` and at `POST /{COIN}/api/` (the
federation reads), behind the same per-IP rate limiter and in-flight request cap as its REST
routes. Those two guards refuse a JSON-RPC call with their REST body, not a JSON-RPC error
object: HTTP `429` carrying `RATE_LIMITED` or `SERVER_BUSY` from the
[Explorer REST API](#explorer-rest-api) table, with a `Retry-After` header. Check the HTTP
status before requiring a `jsonrpc` envelope in the body. A body on either path that is not
valid JSON is answered with `-32700` (HTTP `400`), and one over the 10 KB body ceiling with
`-32600` (HTTP `413`). The explorer's own errors are the standard codes; it never sends
`-32001`, `-32010`, `-32029` or `-32005`.

### Encoder operational reasons

A `-32010` error always carries `error.data.reason`, a stable string that is append-only like the numeric codes, plus the reason-specific fields listed here. The `message` is encoder-authored prose and may be reworded at any time.

| Reason | Meaning | `data` fields | Retry? |
|---|---|---|---|
| `INSUFFICIENT_FUNDS` | The selected inputs cannot cover the outputs plus fee, or every candidate input is reserved by a transaction built inside the reservation window | `required`, `available`, `outputs`, `fee`; `reservedCandidates` when every candidate is reserved | No: fund the address, or broadcast the pending transaction and wait for its change |
| `NO_UTXOS` | No UTXOs were provided and none were found for the address | none | No |
| `MAINNET_PRELAUNCH` | A mainnet encoder refuses to build any action outside the validator set (ANCHOR, PRICE format 0, NODEPROOF, ROLLCALL, quorum ATTEST) before the mainnet launch instant, unless its operator sets `ENCODER_MAINNET_PRELAUNCH_OVERRIDE` | `opens_at` (Unix seconds of the launch instant) | Yes: after `opens_at` |
| `MAINNET_CROSS_CHAIN_OFFERS_CLOSED` | A mainnet encoder refuses a new cross-chain ORDER or SWAP offer while those offers are closed | `action` (`ORDER` or `SWAP`) | No: use a same-chain offer or wait for a later release |
| `NO_CONFIRMED_UTXO` | Input selection reached the maximum input count without enough value to fund the transaction | `selectedInputCount`, `maximum` | Yes: wait for a larger output to confirm, or consolidate the confirmed outputs |
| `CHANGE_ADDRESS_REQUIRED` | The build would burn significant satoshis as fee; supply a change address | none | No: supply `change` |
| `CHANGE_BELOW_OUTPUT_FLOOR` | An operator-raised authored-output floor would omit otherwise relayable change and make the transaction's actual miner fee exceed the fee-rate cap or burn backstop | `changeSatoshis`, `outputFloor`, `actualFee`, `ceiling` | No: add inputs or adjust the payment amounts |
| `DUPLICATE_TRANSACTION` | A transaction with the same inputs and outputs (same txid) was built inside the reservation window | `txid` | No: broadcast the one already built, or change the inputs or outputs |
| `INPUT_RESERVED` | `options.exactInputs` names outpoints reserved by a transaction built inside the reservation window | `reserved` (outpoints) | No: broadcast that transaction and rebuild, or wait for the reservation to lapse |
| `INPUT_SELECTION_RACE` | Input selection raced a concurrent reservation, so the obfuscation key is bound to an outpoint that is not the first input | `expectedFirstInput`, `actualFirstInput` | Caller may retry the request |
| `RESERVATION_LIMIT` | A live input-reservation limit was reached: this client's share, its smaller share for caller-supplied inputs, or the encoder's global table; no live reservation is evicted to make room | `limit` (`client_share`, `unverified_client_share` or `global`), `maximum` | Yes: retry after another build releases its reservations |
| `UTXO_SET_TOO_LARGE` | `create_tx` and `get_utxos`: the address holds more UTXOs than the encoder will use or return in one set, so it refuses rather than use a partial set | `limit` | No: consolidate the address or pass `utxos` explicitly to `create_tx` |
| `UTXO_TRACKER_ERROR` | The UTXO tracker is unreachable or returned a malformed response | none | Caller may retry with backoff |
| `UTXO_TRACKER_STALE` | The tracker's view lags the node past the configured threshold, or is ahead of the node (an orphaned view), or the tracker reports `synced: false` (the remote tracker profile also refuses an absent `synced`) | `lag`, `tracker_height`, `node_height` | Caller may retry with backoff |
| `UTXO_TRACKER_HALTED` | The tracker is halted (for example after an unrecoverable reorg) | `lag`, `tracker_height`, `node_height`, `halt_reason` | No: operator action |
| `UTXO_TRACKER_NOT_READY` | The tracker has not reconverged its mempool, so an already-spent confirmed output cannot be filtered | `lag`, `tracker_height`, `node_height` | Caller may retry with backoff |
| `NODE_CHAIN_MISMATCH` | The coin node reports a chain that does not match the encoder's configured network, for example a mainnet encoder pointed at a testnet node, or its block-0 hash differs from the coin registry's pinned `chainGenesisHash`, for example a Bitcoin mainnet encoder pointed at a Dogecoin mainnet node. The tier check is skipped when no network is configured and the block-0 check while nothing is pinned; each passes once per process, and a check that cannot read the node is retried on the next request | none | No: operator action, point the encoder at a node on its own network |
| `ENVELOPE_RECOGNITION_UNKNOWN` | The node returned no chain height, so Taproot envelope recognition cannot be confirmed active | none | Caller may retry with backoff |
| `ENVELOPE_NOT_YET_ACTIVE` | Taproot envelope recognition is not active on this network yet, so the envelope is refused rather than built for decoders to ignore | `recognitionHeight`, `chainTip`, `blocksRemaining` | No: use P2WSH until the activation height |
| `ENVELOPE_CANCEL_BELOW_DUST` | The envelope-cancel sweep output would fall below the dust floor | `commitValue`, `fee`, `sweepValue` | No: spend via the reveal or CPFP |
| `ENVELOPE_CANCEL_OUTPOINT_RESERVED` | The commit outpoint the cancel would sweep is reserved by a different transaction built inside the reservation window | `outpoint` | No: broadcast that transaction and rebuild, or wait for the reservation to lapse. Replaying the same cancel is never refused |
| `NODE_REJECTED` | `broadcast_tx`: the coin node refused the signed transaction (for example a double-spend, dust output, or fee below the relay floor) | `node_code` (the node's RPC error code); optional `node_reason` (see below) | No: rebuild and re-sign |
| `TX_ALREADY_IN_CHAIN` | `broadcast_tx`: the coin node already knows the transaction, in its mempool or in a block | `node_code` (the node's RPC error code); optional `node_reason` (see below) | No: the transaction is already broadcast; track its txid |
| `UTXO_TRACKER_UNREACHABLE` | Remote tracker profile only (`UTXO_TRACKER_PROFILE=remote`): the tracker's `get_sync_status` or `get_utxos` call failed (a transport fault, an error reply or a malformed result), and this profile has no fallback. The default profile reports the same failure as `UTXO_TRACKER_ERROR` | none | Caller may retry with backoff |
| `UTXO_TRACKER_SYNC_MISSING` | Remote tracker profile only: the tracker returned an empty sync status, a `get_utxos` reply with no `sync` field, or a `sync` without a numeric `lag`, so the encoder refuses a view the tracker did not vouch for. The default profile builds in this case | none | No: operator action (upgrade or repair the tracker); a wallet may offer a manual retry |
| `NODE_UNREACHABLE` | The coin node did not answer an encoder query, so the requested transaction build or fee quote could not proceed (for example, the connection timed out, was refused, or was reset) | none | Caller may retry with backoff |
| `TX_BELOW_MIN_STANDARD_SIZE` | A single-transaction build would serialize under the coin node's minimum non-witness (stripped) size, so the node would not relay it: Litecoin Core 82 bytes, Bitcoin Core 65, Dogecoin Core none. Input selection first takes another input so a funded change output lifts the build over the floor; this reason means no input was left to do that | `strippedSize` (predicted non-witness bytes), `minimum` (the node floor) | No: add an input, or leave enough for a change output above the dust floor plus its fee |
| `PREV_TX_NOT_FOUND` | `create_tx`: the coin node does not know a transaction the build needs, such as the txid of a caller-supplied UTXO (for a confirmed transaction, the node may lack `txindex=1`); the message names the txid | none | No: check the outpoint, or run the node with `txindex=1` |
| `PREV_TX_UNPARSEABLE` | `create_tx`: the coin node returned previous-transaction bytes the configured coin parser cannot read, or an MWEB-normalized transaction does not match the requested outpoint; the message names the txid | none | No: verify the node serves the configured coin and inspect the named transaction |
| `PREV_TX_FETCH_BUSY` | A previous-transaction fetch waited longer than the node RPC timeout for one of the encoder's bounded fetch slots | `limit` | Yes: retry shortly |
| `REVEAL_LEGS_INSUFFICIENT` | `create_tx`: a P2SH or P2WSH reveal's data legs, which are its only inputs, cannot pay its outputs plus the coin node's relay minimum fee, so the reveal would be invalid (a negative fee) or unrelayable and is refused rather than returned for signing | `legs`, `outputs`, `actualFee`, `minimumRelayFee` | No: not retryable as-is; lower the reveal's outputs, or rebuild the commit with more reveal headroom |
| `ENVELOPE_COMMIT_UNDERFUNDED` | `create_tx`: a signed two-step Taproot envelope commit leaves less for the reveal fee than the encoder's dust or relay minimum, so the reveal is refused | none | No: recover the commit output with `create_envelope_cancel_tx`, then rebuild the commit with enough reveal funding |
| `ENVELOPE_COMMIT_OUTPOINT_RESERVED` | `create_tx` with `options.envelopeCommitHex`: the signed two-step commit's envelope output is reserved by another transaction built inside the reservation window; the holder may be a reveal already built from this commit, a `create_envelope_cancel_tx` sweep, or any `create_tx` that selected the output as an input | `outpoint` | No: broadcast the transaction that holds the output, release that build's reservation with `release_inputs`, or wait for the reservation to lapse |
| `BUILD_DEADLINE_EXCEEDED` | One transaction build ran past the encoder deadline (`CREATE_TX_DEADLINE_MS`, default 150000 ms) and was stopped | `deadlineMs`, `claimedInputCount` | Yes: retry the build |
| `REQUEST_CLOSED` | The request ended before its PSBT could be serialized, so the response can no longer be written or tracked for release | none | No: issue a new request |
| `PSBT_RESPONSE_LIMIT` | The cumulative serialized PSBTs in one request exceed its response byte budget | `limitBytes` | No: split the batch into smaller requests |
| `PREV_TX_CLIENT_LIMIT` | This client IP already holds its share of previous-transaction bytes copied into PSBTs by running builds (`ENCODER_MAX_PREV_TX_BYTES_PER_CLIENT`) | `limitBytes` | Yes: retry after this client's other builds finish |
| `PREV_TX_MEMORY_BUSY` | The encoder reached its global limit for previous-transaction bytes held by running builds (`ENCODER_MAX_INFLIGHT_PREV_TX_BYTES`) | `limitBytes` | Yes: retry shortly |
| `PSBT_CLIENT_LIMIT` | This client IP already holds its share of serialized PSBT bytes in responses it has not yet read (`ENCODER_MAX_PSBT_BYTES_PER_CLIENT`) | `limitBytes` | Yes: read this client's other responses, then retry |
| `PSBT_MEMORY_BUSY` | The encoder reached its global limit for serialized PSBT bytes held by active responses (`ENCODER_MAX_INFLIGHT_PSBT_BYTES`) | `limitBytes` | Yes: retry shortly |

#### `broadcast_tx` `node_reason` values

`node_reason` is optional. When it is absent, the encoder did not map the node's refusal to one of the values below: no known pattern matched, or the node's message carried internal detail and was withheld. These values are stable and append-only like `reason`; clients must treat an unknown value like an absent one and branch on `node_reason`, never on `message`.

| `node_reason` | Meaning |
|---|---|
| `INPUTS_MISSING_OR_SPENT` | One or more inputs are missing or already spent |
| `SPEND_CONFLICT` | An input conflicts with a transaction already in the mempool |
| `REPLACEMENT_FEE` | A replacement transaction does not satisfy the node's replacement rules |
| `TX_ALREADY_IN_CHAIN` | The transaction is already known in the mempool or blockchain |
| `DUST` | An output is below the node's dust threshold |
| `SCRIPT_VERIFY_FAILED` | An input script failed the node's verification rules |
| `MEMPOOL_CHAIN_TOO_LONG` | The transaction would exceed the node's mempool chain limits |
| `MEMPOOL_FULL` | The node's mempool is full |
| `MEMPOOL_MIN_FEE` | The fee is below the mempool's current minimum |
| `MIN_RELAY_FEE` | The fee is below the node's minimum relay fee |
| `INSUFFICIENT_PRIORITY` | The transaction does not meet the node's priority requirement |
| `RATE_LIMITED` | The node rate-limited the request |
| `MAX_FEE_RATE` | The fee exceeds the node's configured maximum fee rate |
| `NODE_WARMING_UP` | The node is still loading and cannot accept the transaction |

## Indexer fee JSON-RPC result codes

The indexer fee methods return these string codes inside a successful JSON-RPC `result`, not in a JSON-RPC `error` object. They are distinct from the numeric envelope errors above, so direct callers must inspect `result.code` even when the envelope itself succeeded:

```json
{ "jsonrpc": "2.0", "id": 1, "result": { "error": "indexer not ready", "code": "INDEXER_NOT_READY", "retryable": true } }
```

| Code | Meaning | Methods | Retry? |
|---|---|---|---|
| `INDEXER_NOT_READY` | The indexer has not finished initializing, or `oraclefeequote` has no indexed block to quote against | `feequote`, `feeschedule`, `oraclefeequote`, `preflight`, `feequotedryrun` | Yes: retry with backoff; the body carries `"retryable": true` |
| `INDEXER_INTERNAL` | The fee computation failed unexpectedly; the indexer logs the failure and returns a generic message | `feequote`, `feeschedule`, `oraclefeequote`, `preflight` | No automatic retry signal: the body carries no `retryable` field and the explorer treats it as final. A caller may retry later, but must not loop on it |

The explorer's four fee proxy routes map both codes to HTTP 502 [`UPSTREAM_ERROR`](#explorer-rest-api). It preserves `"retryable": true` only for `INDEXER_NOT_READY`; `INDEXER_INTERNAL` produces an `UPSTREAM_ERROR` body without a retry signal. Results without a `code`, including input validation refusals, are request verdicts rather than outages.

These result codes follow the same append-only rule as every other code on this page.

## Where the specs live

- Explorer OpenAPI: `https://explorer.xchain.io/openapi.json`
- Encoder OpenRPC: `https://encoder.xchain.io/{COIN}/openrpc.json` (e.g. `https://encoder.xchain.io/TBTC/openrpc.json`)
- Hub OpenRPC: `https://hub.xchain.io/openrpc.json`
- SDK API OpenRPC: served at `/openrpc.json` by `npm run api` (self-hosted)

The SDK library (as opposed to its API server) throws typed error classes instead (see [components/sdk/errors.md](../components/sdk/errors.md).
