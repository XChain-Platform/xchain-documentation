<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# XChain Platform Encoder

## What is xchain-encoder

xchain-encoder is the PSBT encoding service of the XChain Platform. It takes an ACTION string, a set of UTXOs, and a public key, and returns an unsigned Partially Signed Bitcoin Transaction (PSBT) ready for the caller to sign and broadcast. The encoder is fully stateless; it holds no database and no persistent state between calls.

The encoder's sole responsibility is to embed XChain protocol data into a transaction correctly and efficiently. The caller is responsible for signing and broadcasting.

## Features

- **Stateless**: no database, no persistent connections; every call is independent
- **Five encoding formats**: four script-output lanes, OP_RETURN (80B total, 76B user data), P2SH (476B chunks up to 8,192B), P2WSH (the same 476B chunks up to 8,192B) and multisig (~61B/key), plus the [Taproot envelope](../../protocol/taproot-envelope.md) (up to 390,000B of payload in one tapscript witness; Bitcoin and Litecoin only, since Dogecoin has no SegWit). Auto-selection by payload size picks OP_RETURN or P2SH; P2WSH, multisig and the envelope are requested through the `encoding` argument
- **Two-transaction orchestration**: automatic tx1 (fund) → tx2 (spend/reveal) pattern for P2SH and P2WSH with OP_RETURN marker
- **AES-128-CTR obfuscation**: derives key and IV from the first input's txid; applies to OP_RETURN and multisig payloads (behind the `XCHN` magic prefix) and to the P2SH/P2WSH marker output, while script chunks and the Taproot envelope payload stay raw
- **UTXO selection**: largest-first selection, duplicate removal, optional unconfirmed filtering, automatic change output
- **Fee estimation**: byte-accurate transaction size estimation per format via `TxSizeEstimator`; dust floor enforcement
- **Fee rate cap**: configurable maximum fee rate prevents runaway estimates (e.g., regtest feedback loops)
- **Input validation**: centralized parameter validation with typed errors (TypeError/RangeError) for all 16 `createTransaction` parameters
- **Multi-chain support**: Bitcoin, Litecoin, and Dogecoin today, on mainnet, testnet, and regtest (9 network configs with chain-specific dust thresholds; Litecoin uses 5,460 litoshis on all three networks, 10× Bitcoin's 546 satoshis)
- **Replace-By-Fee**: optional RBF signaling via UTXO sequence number
- **Custom outputs**: arbitrary address/value outputs for COINPay native coin payments and other use cases
- **JSON-RPC API**: Express server with Helmet security headers, optional API key authentication, configurable rate limiting, and CORS

## Documentation

| Document | Description |
|---|---|
| [API Reference](api.md) | Complete JSON-RPC reference: all six methods with parameters, request/response examples, and error codes |
| [Format Selection](format-selection.md) | Decision guide and size limits for the five encoding formats |
| [Remote Tracker Profile](../utxo-tracker/trackerless-profile.md) | Fail-closed contract for using an xchain-utxo-tracker on another host |

## Encoding Process

Every encode call follows this sequence. Some steps are format-specific and are noted inline:

1. **Prepend magic prefix**: `XCHN` (4 bytes) is prepended to the ACTION string
2. **Obfuscate** (OP_RETURN and MULTISIGN only); the prefixed payload is encrypted with AES-128-CTR using the first input's txid. P2SH and P2WSH embed the payload directly in the redeem/witness script without this step.
   - Key: first 16 hex characters of the txid (16 bytes when treated as ASCII)
   - IV: next 16 hex characters of the txid (16 bytes when treated as ASCII)
3. **Select format**; the encoder picks the most efficient encoding format based on the obfuscated payload length (see [Format Selection](format-selection.md))
4. **Build transaction**: inputs are selected from the provided UTXOs, outputs are constructed per the chosen format, fees are calculated, and a change output is added if needed
5. **Return PSBT**; the unsigned PSBT is returned to the caller in hex format

## Encoding Formats

### OP_RETURN

Maximum payload: **76 bytes of user data** (80 bytes total per output, including the 4-byte XCHN prefix)

The obfuscated payload is embedded in an `OP_RETURN` output. This is a single transaction; the encoder constructs it, the caller signs and broadcasts once. OP_RETURN outputs are provably unspendable and are the cheapest encoding method. Best for most SEND, ISSUE, and MINT actions.

### P2SH

Maximum payload: **8,192 bytes** (decoder-enforced ceiling), packed in 476-byte chunks across as many outputs as needed

The payload is embedded in a redeem script, which is hashed and locked to a P2SH output in a funding transaction. Payloads larger than a single 476-byte chunk are split across multiple P2SH outputs (one fund tx creates them all, one spend tx reveals them all), up to the shared 8,192-byte compiled-ACTION ceiling. A second spending transaction then reveals the full redeem script in the scriptSig, making the payload visible on-chain. Two transactions must be signed and broadcast in order:

1. **Fund**: locks coin to the P2SH output containing the hashed script
2. **Spend**: spends from the P2SH output, revealing the full script (and therefore the payload) in the scriptSig

The decoder reads the spend transaction's scriptSig to extract the payload.

### P2WSH

Maximum payload: **8,192 bytes** (decoder-enforced ceiling)

Functionally identical to P2SH but uses SegWit. The payload is embedded in a witness script locked to a P2WSH output. The two-transaction pattern is the same:

1. **Fund**: locks coin to the P2WSH output
2. **Spend**: spends from the P2WSH output, revealing the witness script

Because SegWit witness data is discounted when calculating transaction weight, P2WSH is more fee-efficient than P2SH for large payloads. Capacity is the same as P2SH (476-byte chunks up to the 8,192-byte ceiling); the advantage is the fee discount, not a larger payload. Use this for FILE actions, large BROADCAST payloads, or any large payload where that discount matters.

### Multisig

Payload capacity: **60 bytes per multisig output** (two 32-byte key slots carry the payload)

The payload is split across the public key positions of a bare multisig output (`OP_m ... OP_n OP_CHECKMULTISIG`). Each output carries one 64-byte chunk, a 4-byte magic prefix plus 60 bytes of data, spread over two fake 32-byte public keys, so capacity does not grow with additional key slots. This is a single-transaction format. The decoder reads the fake public keys from the output to extract the payload.

Multisig encoding is an alternative for payloads that exceed OP_RETURN's 76-byte user-data limit but where the caller prefers a single-transaction flow. The encoder handles splitting and padding automatically.

## Format Auto-Selection

The encoder selects the most efficient format automatically based on obfuscated payload length. See [Format Selection](format-selection.md) for the full decision logic and size limits.

## UTXO Management

The encoder accepts UTXOs from the caller (typically sourced from xchain-utxo-tracker). It selects the minimum set of inputs needed to cover the output value plus estimated fees, constructs a change output back to the source address if change exceeds the dust threshold, and includes all selected inputs in the PSBT. For deployments where the tracker runs on another host, the [remote tracker profile](../utxo-tracker/trackerless-profile.md) makes that service mandatory and fails closed on missing or unsafe freshness evidence.

Miner fees follow the network's current estimate and relay requirements. The encoder no longer adds a fixed minimum when the network does not require it. Dogecoin's ordinary suggestion stays near the rate that confirms; the Fast choice keeps its existing behavior. The caller may pass an override fee rate. These are network fees, separate from [protocol fees](../../concepts/gas.md).

A mainnet two-step envelope holds some of your change for its second transaction, when there is enough, and returns what it does not use. This does not promise to rebuild an already signed reveal at a new rate.

## API

The encoder exposes a JSON-RPC API via Express with `express-json-rpc-router`.

### Methods

| Method | Description |
|---|---|
| `create_tx` | Encode an ACTION string into a PSBT given UTXOs and a public key |
| `broadcast_tx` | Submit a signed raw transaction hex to the coin node for broadcast |
| `get_utxos` | Fetch the UTXO set for a given address from xchain-utxo-tracker |
| `estimate_fee` | Return low / medium / high fee-rate tiers in base-units/vByte, sourced from the node's `estimatesmartfee` (targets: 6 / 3 / 1 blocks) |
| `ping` | Health check: returns `{ status: "success" }` |
| `health` | Probes hard dependencies (UTXO tracker) and reports their reachability and sync state |

#### Batch entries require an `id`

The encoder refuses an id-less entry in a JSON-RPC batch. Every call object inside a batch array must carry an `id`; an entry without one (a JSON-RPC notification) is not executed and is refused rather than silently dropped, so a caller never mistakes a skipped call for a completed one. Give each batch entry its own `id` and match responses to requests by `id`. The batch size cap is `ENCODER_MAX_RPC_BATCH`.

#### `GET /status` node-tier fields

`GET /status` publishes two node-tier fields next to the tracker readiness fields:

| Field | Meaning |
|---|---|
| `node_tier_checked` | Whether the encoder has checked that its coin node meets the tier the encoder requires. `false` means the check has not completed, so `node_tier_mismatch` carries no evidence yet. |
| `node_tier_mismatch` | `true` when the check ran and the coin node does not meet the required tier. Treat `true` as a deployment fault to fix at the node, not a transient condition. |

Read the two together: only `node_tier_checked: true` with `node_tier_mismatch: false` positively confirms a matching node. See the [remote tracker profile](../utxo-tracker/trackerless-profile.md) for the rest of the `/status` surface.

A machine-readable OpenRPC 1.3.2 spec for all JSON-RPC methods is served at `GET /openrpc.json`.

See the **[API Reference](api.md)** for full per-method parameters, request and response examples, the UTXO object shape, and the JSON-RPC error codes.

## Installation

```bash
git clone https://github.com/XChain-Platform/xchain-encoder.git
cd xchain-encoder
npm install
npm run api
```

## Configuration

| Variable | Required | Default | Description |
|---|---|---|---|
| `NETWORK` | Yes | None | Coin and network (`bitcoin-mainnet`, `dogecoin-testnet`, `litecoin-regtest`, etc.) |
| `NODE_URL` | Yes | None | Coin node RPC host |
| `NODE_PORT` | Yes | None | Coin node RPC port |
| `NODE_USER` | Yes | None | RPC username |
| `NODE_PASSWORD` | Yes | None | RPC password |
| `ENCODER_API_PORT` | No | `3003` | JSON-RPC API port |
| `DUST_AMOUNT` | No | Coin default | Floor in base units on every value output the encoder authors (funding legs, data outputs, change). It can only raise the floor: the coin's consensus dust threshold and its relay-policy soft-dust floor (Dogecoin: 0.01 DOGE, below which each output adds the whole limit to the required relay fee) apply regardless |
| `UTXO_TRACKER_URL` | No | None | xchain-utxo-tracker service host |
| `UTXO_TRACKER_API_PORT` | No | None | xchain-utxo-tracker service port |
| `UTXO_TRACKER_PROFILE` | No | `default` | `default` keeps the historical behaviour, where a tracker that predates the freshness surface fails open; `remote` requires `UTXO_TRACKER_URL` and `UTXO_TRACKER_API_PORT` and fails closed with a typed error on every missing or negative freshness signal. Any other value refuses at startup. See the [remote tracker profile](../utxo-tracker/trackerless-profile.md) |
| `MAX_FEE_RATE_KB` | No | Uncapped | Absolute maximum fee rate in sat/kB |
| `MAX_FEE_RATE_MULTIPLIER` | No | `100` | Caps caller-supplied fee/feePerKb at this multiple of the node's fee estimate (`0` disables) |
| `SUGGESTED_FEE_MAX_PER_VBYTE` | No | `20` on test chains; Dogecoin mainnet has a rule for slow and normal; no ceiling elsewhere | Ceiling on suggested rates in base units per vByte. On Dogecoin mainnet, slow and normal stay near rates that confirm while the mempool fits in a block; Fast keeps the node estimate. A number overrides these defaults on any chain; `0` disables the ceiling. The relay and mempool minimums still apply. Caller-supplied rates and fee safety limits are separate |
| `MAX_CPFP_UPLIFT_SAT` | No | `10000000` | Ceiling, in base units, on the extra fee a transaction spending unconfirmed inputs may add so that its whole mempool package reaches the target rate. Miners select by ancestor fee rate, so a transaction behind cheap unconfirmed parents stays unmined however much it pays on its own bytes. `0` turns package-aware sizing off entirely |
| `FEE_NO_ESTIMATE_RELAY_MULTIPLIER` | No | `10` | Multiple of the node's own relay floor charged on a non-mainnet chain when `estimatesmartfee` has no data to answer with. Ten is the documented recommended rate and some quiet chains' miners do not accept it: on Dogecoin testnet, measured inclusion starts around 0.03 DOGE per kB while 0.0102 sits unmined. Which rate a chain accepts is a property of that chain, so measure and raise it where needed (`100` gives 0.1 DOGE per kB). On mainnet, `estimate_fee` can return default rates when the node answers without an estimate. Building a transaction without a supplied rate still fails when the estimate is missing |
| `FEE_ESTIMATE_SANITY_CEILING` | No | Per chain: `0.01` BTC/kB, `0.01` LTC/kB, `10` DOGE/kB | Absolute per-chain sanity ceiling, in COIN/kB, on the raw `estimatesmartfee` result before anything else sees it, including the caller-facing `MAX_FEE_RATE_KB`/`MAX_FEE_RATE_MULTIPLIER` caps, which derive their own relative ceiling from this anchor rather than bounding it directly. On mainnet, a node feerate above the ceiling is clamped to the ceiling and logged rather than propagated. On a test chain, the same implausible result takes the no estimate path, which uses the node's relay floor multiplied by `FEE_NO_ESTIMATE_RELAY_MULTIPLIER`. Overrides the coin-scale default (parsed with `parseFloat`) for every chain at once; a non-positive or unparseable value keeps the per-chain default, and an unrecognized or missing `NETWORK` coin prefix falls back to the bitcoin-scale default |
| `API_KEY` | No | Disabled | API key for `x-api-key` header authentication |
| `XCHAIN_COMPRESSION_DEFAULT` | No | On | Set to `0`/`false`/`off` to stop compressing FILE payloads by default. A deploy-time lever, not a feature switch: compressed FILEs are unreadable to a reader that predates compression support, so this exists to let the code release and the behaviour change land separately (readers everywhere first, then the encoder). Callers can always override per request with the `compress` parameter |
| `ENCODER_RATE_LIMIT_RPM` | No | `60` | Maximum requests per minute per IP |
| `ENCODER_MAINNET_PRELAUNCH_OVERRIDE` | No | Unset | On a mainnet encoder before the 2027-01-01 launch instant, `create_tx` refuses every action except the validator set (ANCHOR, PRICE format 0, NODEPROOF, ROLLCALL and quorum ATTEST formats). Set to `1` only on the foundation's bootstrap encoder; the encoder logs a warning at start when it is set |
| `ENCODER_MAX_RPC_BATCH` | No | `20` | Maximum calls permitted in one inbound JSON-RPC batch. The router runs `Promise.all` over a batch while the rate limiter counts the batch as a single request, so without this bound one ~1MB array fans out into thousands of concurrent `estimate_fee` / `create_tx` handlers |
| `ENCODER_TRUST_PROXY` | No | `loopback, uniquelocal` | Express `trust proxy` setting. The default recovers the real client IP behind a host proxy (loopback) or a Docker bridge (uniquelocal), and ignores a forged `X-Forwarded-For` when the encoder is exposed directly. Override with `false`, a hop count (e.g. `1`), or an address/CIDR list. Mirrors the hub's `HUB_TRUST_PROXY` |
| `UTXO_TRACKER_MAX_LAG_BLOCKS` | No | `2` | Maximum blocks the utxo-tracker may report as lag (its per-response `sync` field) before `create_tx` refuses to select UTXOs from it and fails with `UTXO_TRACKER_STALE` |
| `NODE_RPC_TIMEOUT` | No | `30000` | HTTP timeout in milliseconds for JSON-RPC calls to the coin node |
| `CREATE_TX_DEADLINE_MS` | No | `150000` | Time limit in milliseconds for one create-transaction build; a non-positive or unparseable value falls back to the default |
| `ENCODER_MAX_CONCURRENT_PROBES` | No | `16` | Concurrency cap for cheap probe requests (`GET /status`, `GET /openrpc.json`), which get their own gate so a monitoring flood cannot consume the budget real work needs. Over the cap a probe is refused immediately with `429` and `Retry-After: 1` rather than queued; `0` disables the cap |
| `ENCODER_TRACKER_PROBE_TTL_MS` | No | `2000` | How long one UTXO tracker sync-status read answers every `GET /status` and `health()` probe; probes inside the window share it and probes arriving while it is in flight join it, so probe traffic cannot spend the tracker's per-IP rate budget and turn a healthy encoder unready. A failed read is held for the same window. `0` reads the tracker on every probe |
| `ENCODER_MAX_CONCURRENT_REQUESTS` | No | `50` | Concurrency cap for everything that is not a probe. Same immediate-`429` behaviour, and `0` likewise disables it |
| `ENCODER_MAX_RESERVED_OUTPOINTS_PER_SCOPE` | No | `5000` | Most outpoints one reservation scope (one client IP with IPv6 grouped by /56, or the library scope) may hold reserved at once, further capped at 1/40 of `ENCODER_MAX_RESERVATIONS`. Inputs the caller supplies, including ones whose parent transaction the encoder attaches, count against a smaller share of 1/10 of that limit (500 at the defaults); inputs the encoder selects from the UTXO tracker use the full share. A build past either share is refused with `RESERVATION_LIMIT` |
| `ENCODER_MAX_RESERVATIONS` | No | `200000` | Most outpoint reservations the encoder holds across all scopes; a new reservation past it is refused with `RESERVATION_LIMIT` rather than growing the table, and no live reservation is evicted to make room |
| `ENCODER_MAX_PREV_TX_BYTES` | No | `1048576` | Largest single parent transaction, in bytes, the encoder fetches from the node to build an input; a larger parent is refused |
| `ENCODER_MAX_PREV_TX_BYTES_PER_BUILD` | No | `8388608` | Total parent transaction bytes one build may fetch |
| `ENCODER_MAX_INFLIGHT_PREV_TX_BYTES` | No | `67108864` | Total parent transaction bytes held in flight across all concurrent builds |
| `ENCODER_MAX_PREV_TX_BYTES_PER_CLIENT` | No | `16777216` | Total parent transaction bytes one client may have in flight at once |
| `ENCODER_MAX_CONCURRENT_PREV_TX_FETCHES` | No | `8` | Most parent transaction fetches the encoder runs against the node at once |
| `ENCODER_MAX_PSBT_BYTES` | No | `10485760` | Largest single PSBT, in bytes, the encoder accepts or returns |
| `ENCODER_MAX_PSBT_BYTES_PER_REQUEST` | No | `33554432` | Total PSBT bytes one request may carry |
| `ENCODER_MAX_PSBT_BYTES_PER_CLIENT` | No | `33554432` | Total PSBT bytes one client may have in flight at once |
| `ENCODER_MAX_INFLIGHT_PSBT_BYTES` | No | `134217728` | Total PSBT bytes held in flight across all requests |
| `ENCODER_RESPONSE_WRITE_TIMEOUT_MS` | No | `30000` | Time limit in milliseconds for writing one response to a client; a client that reads too slowly is cut off and its held resources are released |
| `CORS_ORIGIN` | No | Disabled | CORS origin (`*` to allow all) |
| `ENCODER_MAINTENANCE_FILE` | No | `/tmp/xchain-encoder-maintenance.json` | Path, inside the encoder container, to the maintenance-window sentinel that `GET /status` reads before reporting an unreachable UTXO tracker. When xchain-node's bootstrap stops the tracker for a scheduled publish, it drops a small JSON file here declaring the outage planned; `/status` then folds that in as context alongside the unchanged readiness fields, so the public status board can show "Maintenance" instead of "Degraded" without ever making an unready encoder read ready. Must be set to the same path as xchain-node's `XCHAIN_NODE_ENCODER_MAINTENANCE_FILE`, since that variable is what writes and removes the file this one points at |
| `ENCODER_REPLICAS` | No | `1` (unset) | Deploy-manifest declaration of the horizontal replica count, checked at boot. Any value above `1` is refused: the UTXO outpoint-reservation double-spend guard, the recent-build duplicate refusal and the rate limiter are all in-process, so two replicas could build PSBTs spending the same UTXO or journal one byte-identical transaction as two successes. Unset or empty passes as the default single-replica deploy |
| `ENCODER_INSTANCE_LOCK_FILE` | No | `<tmpdir>/xchain-encoder-<ENCODER_API_PORT>.lock` | Path to the same-host PID lockfile the encoder takes exclusively at boot, so two encoder processes accidentally started on one host fail fast instead of racing UTXO selections. Does not see replicas on other hosts or containers; `ENCODER_REPLICAS` is the cross-host declaration |
| `NODE_OPTIONS` | No | None | Node flags carried into the mocha processes the suite-title pin tooling starts when it records or compares this repo's test titles. Whatever an operator has set is kept and the pin run's own sibling-resolver require is added to it, so an inspector, heap-size or loader flag already in force still applies to the child runs. It configures that tooling only; the encoder API reads none of it |

## Testing

The encoder maintains a comprehensive test suite spanning 11 testing disciplines with 1,342 tests total (measured 2026-07-27). All tests except the root-level regtest integration suite run offline with mocked connectors. No live coin node required.

### Test Scripts

```bash
npm run smoke-test        # Operational health checks (52 tests, <1s)
npm run test:unit         # Isolated method tests (472 tests)
npm run test:integration  # Multi-component pipeline tests (112 tests)
npm run test:boundary     # Edge-case and limit tests (100 tests)
npm run test:chaos        # Failure injection tests (62 tests)
npm run test:regression   # Curated critical-path regression suite (263 tests)
npm run mutate            # Full mutation testing via StrykerJS
npm run mutate:quick      # Incremental mutation check (XChainEncoder.js only)
npm run bench             # Performance benchmarks
npm run bench:full        # Extended benchmarks with JSON output
npm test                  # Regtest integration tests (requires local bitcoind)
```

### Regression Test Suite

The regression suite (`test/regression/`) provides a curated safety net covering all critical encoder paths. It runs entirely offline in under 100ms and is designed to catch regressions after any code change.

| File | Tests | Coverage Area |
|---|---|---|
| `reg-01-encoding-types` | 15+ | All 4 encoding types (OP_RETURN, P2SH, P2WSH, MULTISIGN) |
| `reg-02-obfuscation` | 10+ | AES-128-CTR round-trip, key derivation, TXID sensitivity |
| `reg-03-fee-utxo` | 15+ | UTXO selection, fee calculation, dust floor, change output |
| `reg-04-validator` | 85+ | All input validation functions (validator.js) |
| `reg-05-multi-chain` | 20+ | Bitcoin, Litecoin, Dogecoin configs and dust thresholds |
| `reg-06-p2sh-p2wsh-sequence` | 17+ | Two-transaction tx1->tx2 chaining integrity |
| `reg-07-action-pipeline` | 12+ | Key ACTION types through full encode/decode pipeline |
| `reg-08-api-contract` | 12+ | JSON-RPC parameter flow and PSBT serialization |

### Test Helpers

Shared test utilities in `test/integration/helpers/`:

- **utxoFactory.js**: Encoder, UTXO, and address fixture factories with deterministic TXIDs
- **actionFactory.js**: ACTION payload builders for all supported action types
- **deobfuscate.js**: Payload extraction and AES-128-CTR decryption utilities

## Related

- [Format Selection](format-selection.md): decision guide for choosing an encoding format
- [UTXO Tracker](../utxo-tracker/); the service that supplies UTXOs to the encoder
- [Data Pipeline](../../architecture/data-pipeline.md): full platform ingestion flow
- [Testing](../../developer-guide/testing.md): platform-wide testing philosophy and coverage

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
