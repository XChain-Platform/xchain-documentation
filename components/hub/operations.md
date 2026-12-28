<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain Platform Hub: Operations

## Prerequisites

- Node.js 22 (22.x LTS), the platform's canonical runtime, pinned in `.nvmrc`
- MariaDB server
- For validator mode: seed node addresses, Ed25519 private key, price API keys

## Running the Hub

```bash
npm run api
# or directly:
node ./src/api.js
```

On startup, the hub:
1. Loads environment variables from `.env`
2. Creates the MariaDB database if it doesn't exist
3. Creates all tables if they don't exist
4. Starts the `PriceAggregator` (always available, receives PRICE actions pushed by indexers)
5. Starts the `HubDbBroadcaster` and wires it to PriceAggregator's `row:inserted` events
6. Starts the Express JSON-RPC API server with HTTP + WebSocket upgrade handler
7. If `P2P_VALIDATOR_ADDR` is set, activates the full validator stack:
   - P2P gossip layer (WebSocket mesh)
   - PBFT consensus engine
   - Oracle round system (price fetching + aggregation, signs canonical PRICE v0 payload)
   - `OraclePublisher` (`oracle_publish` capability publisher: leader rotation, persistent JSONL queue, DOGE broadcast)
   - Cross-chain attestation engine
   - Reorg handler
   - Governance engine
   - Reward tracker (pushed anchor rewards to the BTC indexer below the anchor-reward flag-days; at or above them each indexer derives them from the ANCHOR bytes) and slash detector
   - `StateCheckpointEngine` (quorum-signs per-chain ledger/actions/contract hash checkpoints; streams to hub DB subscribers)
   - `StateAnchorPublisher` (one publisher election per bundle; commits every chain's checkpoint in one DOGE ANCHOR v0 action per network, plus the match archive, on the `ANCHOR_INTERVAL_MS` cadence)

## Operating Modes

### Standalone Mode

Without `P2P_VALIDATOR_ADDR`, the hub runs as a simple config oracle. Config reads and writes go directly to the database without consensus. This mode is suitable for development, testing, or single-instance deployments.

### Validator Mode

With `P2P_VALIDATOR_ADDR` set, the hub joins the P2P validator network. All config writes go through PBFT consensus, price data is aggregated from multiple validators, and cross-chain actions are attested by a quorum. This mode requires:
- `SIGNING_PRIVKEY_SECRET`: Ed25519 private key for signing messages (deprecated name `SIGNING_PRIVKEY_HEX` is still read)
- `SEED_NODES`: comma-separated list of peer addresses to bootstrap the mesh
- `ORACLE_EPOCH_START`: oracle round-numbering anchor (Unix ms), **identical across the federation**
- `HUB_CAPABILITY_CONFIG`: path to the capability config JSON: `MIN_STAKE` thresholds + per-capability self-test config blocks (see CONFIGURATION.md)
- Price API keys are optional: CoinGecko, Kraken and Coinbase are all keyless and active by default, giving three uncorrelated upstreams without any key. `COINGECKO_API_KEY` improves CoinGecko rate limits; `COINMARKETCAP_API_KEY` enables CoinMarketCap as a fourth source.

#### Recommended: set up a validator with xchain-node

`xchain-node` automates the validator setup so you don't hand-assemble env vars or keys:

```bash
# 1. Generate the signing key, the stake wallet, the DOGE publisher wallet and
#    the capability config (offline, no stack needed). Prints the PUBKEY and
#    the two addresses to fund. Seed nodes and the testnet oracle epoch default.
xchain-node validator init --network testnet --p2p-addr <your-public-host>:10002

# 2. Fund the stake address (testnet BTC, for fees) and the DOGE address
#    (testnet DOGE, spent when this hub publishes price rounds and anchors).

# 3. Stake: mints XCHAIN on testnet if short, then STAKE v1 to the pubkey.
xchain-node validator stake --broadcast

# 4. Decide cross_chain in config/validator/hub-caps/capabilities.json: a BTC
#    RPC endpoint, or list it under DISABLED_CAPABILITIES. oracle_publish is
#    already pointed at the generated DOGE wallet and signer.

# 5. Install/start the hub; it boots in validator mode with your key,
#    capability config and DOGE signer mounted automatically.
xchain-node install master xchain-hub

# Check what you configured at any time:
xchain-node validator status
```

The complete walkthrough is [Run a Validator](../../operations/run-a-validator.md).

A validator only *qualifies* for a capability once its on-chain stake to the
pubkey meets that capability's `MIN_STAKE`, **and** the local self-test for that
capability passes (which needs the config block in `capabilities.json`). A
qualified-but-not-ready validator is still counted in quorum `N`, so a
misconfigured node that skips rounds raises the threshold for everyone without
ever answering. Nothing on-chain penalises that: SLASH burns on equivocation
proofs only, and the hub-local `SLASH_MISSED_ROUNDS_THRESHOLD` lane sets a
`suspended` status no quorum read consults. Where ROLLCALL is active, a source
absent for K consecutive rolled epochs is evicted by deactivation (its stake
refunds after the cooldown; it is not burned). Keep `capabilities.json`
correct, or list capabilities you don't serve under `DISABLED_CAPABILITIES`.

## Docker

The hub is designed to run inside Docker. This excerpt mirrors `xchain-hub/Dockerfile`, which is authoritative:

```dockerfile
FROM node:22.23.4-bookworm@sha256:2bd396628eceb5c999a6e43731fab69d5fb98b94ba9d9d90b5f64575c5178765

RUN mkdir /XChainHub/
COPY ./package.json /XChainHub/package.json
COPY ./package-lock.json /XChainHub/package-lock.json
WORKDIR /XChainHub
RUN npm ci --omit=dev
RUN npm install -g @anthropic-ai/claude-code@2.1.266 @openai/codex@0.130.0

COPY ./src /XChainHub/src
COPY ./docs /XChainHub/docs
COPY ./bin /XChainHub/bin

CMD ["node", "./src/api.js"]
```

The image installs pinned Claude Code and Codex CLIs so the LLM attestation provider can use CLI-backed credentials. No `.env` is baked into the image. Configuration arrives as environment variables, injected by `xchain-node` or passed with `docker run --env-file .env` for a standalone run. The direct `node` command lets `SIGTERM` reach graceful shutdown.

In production, the hub is typically managed by `xchain-node`, which handles container lifecycle, environment variable injection, and network configuration.

## Multi-Instance Deployment

Multiple hub instances can run against the same MariaDB database for high availability. In validator mode, instances also form a P2P mesh for consensus.

Consumer services specify multiple hub endpoints via `HUB_VALIDATORS`:

```env
HUB_VALIDATORS=hub1.local:10000,hub2.local:10000,hub3.local:10000
```

Consumers try each endpoint in order and fall back to the next if one is unreachable. If `HUB_VALIDATORS` is not set, consumers use the legacy `HUB_API_HOST:HUB_PORT` variables.

## API

The hub exposes a JSON-RPC 2.0 API on the configured `HUB_PORT`. See [API Reference](api.md) for full method documentation.

### Health Check

```bash
curl -X POST http://localhost:10000 \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"ping","id":1}'
```

### Authentication

The API has three tiers when `HUB_API_KEY` is set. If no API key is configured, the hub **refuses to boot** in every mode, standalone or validator: unauthenticated write methods would let anyone corrupt the config oracle or drive consensus-affecting writes. Set `HUB_API_KEY`, or set `HUB_ALLOW_UNAUTHENTICATED=true` to explicitly run keyless (regtest/dev only); a hub declared that way runs with all methods open and logs a warning on startup.

1. **Public reads** (no key): informational methods such as `getprice`, `getproposals`, `getvalidators`, `getvotes`, `getvalidatorcapabilities`, plus `GET /api/v1/chain-registry` and `GET /telemetry/summary`. Protected only by the per-IP rate limit.
2. **Sensitive reads** (key required): `getallconfigs`, because its response carries every service's connection parameters including database credentials. The `/hub-db/snapshot/*` and `/hub-db/subscribe` mirror feed is keyed the same way. Emergency opt-out for a staged rollout: `HUB_SENSITIVE_READ_AUTH=0` reopens the sensitive reads while leaving writes keyed.
3. **Writes** (key required): the methods below.

A fourth, narrower key exists for one group of writes. `HUB_REORG_API_KEY`, when set, gates the reorg-push methods (`pushpricereorg`, `pushxcallreorg`, `pushdexreorg`) with a key **separate from `HUB_API_KEY`**, so an indexer can be granted reorg-push rights without being handed the key that also unlocks `getallconfigs` and every other write. It is a bulk-key interim measure that is rolling-deploy safe; the full fix (2f+1 co-signed retractions) rides a later flag-day set. Treat it as a credential.

```mermaid
flowchart TD
    REQ["Incoming API request"] --> TIER{"Method category"}
    TIER -->|"Public read<br>(getprice, getproposals, getvalidators, ...)"| PUB["No key required<br>(rate-limited only)"]
    TIER -->|"Sensitive read<br>(getallconfigs, hub-db snapshot/subscribe)"| SENSKEY{"HUB_API_KEY valid?"}
    TIER -->|"Write<br>(updateconfig, registervalidator, propose, ...)"| WRITEKEY{"HUB_API_KEY valid?"}
    TIER -->|"Reorg-push write<br>(pushpricereorg, pushxcallreorg, pushdexreorg)"| REORGKEY{"HUB_REORG_API_KEY valid?"}

    SENSKEY -->|"yes"| ALLOW["Request allowed"]
    SENSKEY -->|"no"| DENY["Request rejected"]
    WRITEKEY -->|"yes"| ALLOW
    WRITEKEY -->|"no"| DENY
    REORGKEY -->|"yes"| ALLOW
    REORGKEY -->|"no"| DENY
```

| Method | Category |
|---|---|
| `updateconfig` | Config management |
| `registervalidator` | Validator management |
| `rotatevalidator` | Validator management |
| `deregistervalidator` | Validator management |
| `syncvalidators` | Validator management |
| `propose` | Governance |
| `vote` | Governance |
| `requestattestation` | Cross-chain |
| `reportreorg` | Reorg handling |
| `initiateswap` | Swap tracking |
| `pushchaintip` | Oracle / price data |
| `pushpriceround` | Oracle / price data |
| `pushoracleprice` | Oracle / price data |
| `pushpricereorg` | Oracle / price data |
| `pushxcallreorg` | Reorg handling |
| `pushdexreorg` | Reorg handling |
| `anchorflush` | ANCHOR publishing |
| `proposeslashpenalty` | Governance |
| `pauseeffectorspend` | Operations |
| `resumeeffectorspend` | Operations |

### Rate Limiting

The API is rate-limited to 100 requests per minute per IP (configurable via `HUB_RATE_LIMIT_RPM`). Behind a reverse proxy, the limiter keys on `X-Forwarded-For` (Express `trust proxy` defaults to loopback; override with `HUB_TRUST_PROXY`).

Exceeding the limit returns HTTP 429 with a JSON-RPC error body, so a client parsing the response reads the reason rather than a parse failure:

```json
{
  "jsonrpc": "2.0",
  "id": 41,
  "error": {
    "code": -32029,
    "message": "hub rate limit exceeded: 100 requests per 60s per IP (HUB_RATE_LIMIT_RPM); retry after 60s",
    "data": { "limit": 100, "windowMs": 60000, "retryAfterSeconds": 60, "policy": "per-ip", "env": "HUB_RATE_LIMIT_RPM" }
  }
}
```

The response also carries `Retry-After` and the `RateLimit-*` headers, so a client that cannot read the body still learns the limit and the wait.

Callers on loopback or a private range (RFC1918, IPv6 unique-local and link-local) skip the limit by default. That exemption is what lets a node's own indexer rebuild price history from the chain without a raised limit: it pushes one price batch per batch-bearing block as fast as it reads blocks, which is far past 100/min, and it reaches the hub over the container bridge rather than the internet. The check runs on the client IP Express resolves after `trust proxy`, so a public caller arriving through a private-IP reverse proxy is still limited. Set `HUB_RATE_LIMIT_EXEMPT_LOCAL=false` to enforce the cap on every resolved client IP. A loopback or private-range peer that `HUB_TRUST_PROXY` trusts still chooses that IP through `X-Forwarded-For`; the default trusts loopback, RFC1918 and IPv6 unique-local peers, but not link-local peers. Capping trusted peers too needs `HUB_TRUST_PROXY=false` or a list of only the real proxy addresses; the hub warns at boot when that gap is open.

### Public Deployment Behind a Reverse Proxy

With `HUB_API_KEY` set, the three auth tiers above carry the whole access policy, so the reverse proxy can expose the API publicly without an IP allowlist: unauthenticated callers get the public reads and nothing else. Reference Apache vhost shape (443; landing page in DocumentRoot, API proxied):

```apache
ProxyPreserveHost On
ProxyRequests Off
RewriteEngine On

# WebSocket (hub-db live sync) -> hub backend (keyed app-side)
RewriteCond %{HTTP:Upgrade} =websocket [NC]
RewriteRule /(.*) ws://127.0.0.1:10000/$1 [P,L]

# API -> backend: every POST (JSON-RPC; writes + sensitive reads keyed
# app-side), the GET API routes, and the public chain registry. Everything
# else (GET /, static assets) falls through to the landing page.
RewriteCond %{REQUEST_METHOD} =POST [OR]
RewriteCond %{REQUEST_URI} ^/(hub-db|telemetry|api/v1/chain-registry)(/|$) [NC]
RewriteRule ^/?(.*) http://127.0.0.1:10000/$1 [P,L]

ProxyPassReverse / http://127.0.0.1:10000/
```

Do not expose the hub's raw port publicly without `HUB_API_KEY` set: with no key configured, every method (including writes and `getallconfigs`) is open.

## Validator Key Rotation

A validator's **transport identity** is the Ed25519 key in `SIGNING_PRIVKEY_SECRET`; the key it signs P2P consensus envelopes with. Rotating it (routine hygiene, or after a suspected compromise) means changing that key *without* peers dropping the validator with `P2P: Invalid signature`.

Two layers authorize a signing key, and a peer admits an envelope whose signer is in **either**:

| Layer | Source | Scope | Follows on-chain rotation? |
|---|---|---|---|
| **On-chain effective set** | `getactivevalidators` at the BTC tip, polled every `P2P_SIGNER_SET_REFRESH_MS` (default `30000` ms, 30 s) | Federation-wide, authoritative | **Yes: automatically** |
| **Validator registry** | The hub's local `validators` table (`registervalidator` / `rotatevalidator` / `deregistervalidator`) | This hub only (a bootstrap *floor* | No) edited by hand/RPC |

Because the effective set is the union of both, a hub that follows an on-chain validator set picks up a rotation on its own: once the new key is active on-chain, every peer admits it within one refresh interval. The poll **never fails open**, on an upstream error the last-known-good set is retained and the registry remains the floor, so a transient indexer outage can never silently widen who may sign.

> A hub with **no** on-chain validator set (a single-validator prod hub, or a federation still bootstrapping before any stake exists) has an empty effective set, so the registry is the *only* authorization layer. There, rotation is the manual-tools path below.

### Routine rotation (a federation following the on-chain set)

The on-chain rotate is a [`DELEGATE` v0](../../protocol/actions/delegate.md) (capability rotate, BTC-only). It is **additive**; it adds the new key alongside the old one, so there is no signing gap.

1. **Generate the new key** offline (`xchain-node validator init` prints a fresh pubkey, or generate an Ed25519 keypair however you manage keys). Keep the seed offline until step 3.
2. **Broadcast `DELEGATE` v0** from the validator's staking address with `NEW_SIGNING_PUBKEY = <new pubkey>`. The new key becomes active after the **6-block BTC activation delay** (~1 hour), signatures from it are rejected until then.
3. **After the delay, swap the local key:** update the validator's signing material (`SIGNING_PRIVKEY_SECRET`, plus the `signing.key` file if your deployment uses one) to the new seed and **restart the hub**. No hub-registry edit is needed, within ≤ `P2P_SIGNER_SET_REFRESH_MS` of the new key going active on-chain, all peers admit it.
4. **(Optional) retire the old key.** `DELEGATE` v0 leaves the old key valid; broadcast a [`DELEGATE` v2](../../protocol/actions/delegate.md) (capability revoke) for it once the new key is confirmed working. The revoke also takes 6 blocks, so the keys overlap; the new key is live well before the old one is removed.

### Emergency rotation (compromised key)

Run the routine sequence but broadcast the **v2 revoke immediately after** the v0 rotate rather than waiting:

1. `DELEGATE` v0 with the new key (active in 6 blocks).
2. `DELEGATE` v2 revoking the compromised key (deactivates 6 blocks after it confirms).
3. Swap local key material + restart as soon as the new key is active.

During the overlap window both keys are valid; the new key takes effect ~6 blocks before the compromised one is fully revoked, so the validator never loses its slot. (Revoking a compromised *original stake* key is the v2 stake-key revoke, see the [`DELEGATE`](../../protocol/actions/delegate.md) notes.)

```mermaid
sequenceDiagram
    participant Op as Operator
    participant Chain as BTC chain
    participant Peers as Federation peers

    alt Routine rotation
        Op->>Op: 1. generate the new key offline
        Op->>Chain: 2. broadcast DELEGATE v0 with the new key
        Note over Chain: new key active after the 6-block activation delay
        Op->>Op: 3. after the delay, swap local signing key material and restart the hub
        Peers-->>Peers: admit the new key within one refresh interval
        opt optionally retire the old key
            Op->>Chain: 4. broadcast DELEGATE v2 revoking the old key
            Note over Chain: old key deactivates 6 blocks later
        end
    else Emergency rotation
        Op->>Chain: 1. broadcast DELEGATE v0 with the new key, active in 6 blocks
        Op->>Chain: 2. broadcast DELEGATE v2 revoking the compromised key immediately
        Note over Chain: both keys valid during the overlap window
        Op->>Op: 3. swap local key material and restart once the new key is active
    end
```

### Manual registry tools (fallback / pre-chain bootstrap)

When the hub is **not** following an on-chain set (single-validator deployment, or pre-stake bootstrap), edit the registry floor directly over JSON-RPC. Both methods reload and propagate the new set to every running consensus engine immediately. No restart, no raw SQL:

```bash
# Rotate the signing key for the validator at an addr
curl -X POST http://localhost:10000 -H "Content-Type: application/json" \
  -H "X-API-Key: $HUB_API_KEY" \
  -d '{"jsonrpc":"2.0","method":"rotatevalidator","params":{"addr":"validator1.example.com","new_signing_pubkey":"<new 64-hex pubkey>"},"id":1}'

# Remove a validator (by addr, or pass signing_pubkey instead)
curl -X POST http://localhost:10000 -H "Content-Type: application/json" \
  -H "X-API-Key: $HUB_API_KEY" \
  -d '{"jsonrpc":"2.0","method":"deregistervalidator","params":{"addr":"validator1.example.com"},"id":1}'
```

`registervalidator`/`rotatevalidator` are **addr-keyed**: each addr has exactly one active pubkey, and registering or rotating to a new key for an existing addr retires the old row first (no duplicate-active-row ambiguity). After editing the registry, still swap the local `SIGNING_PRIVKEY_SECRET` + restart the affected validator.

### Verifying a rotation

- `getvalidators` reflects the new pubkey at the rotated addr (and the old key is gone).
- On every peer, the federation count holds steady (e.g. an oracle round shows `submitters=N` with no drop) and **no** `P2P: Invalid signature` log lines for the rotated node.
- If the transport signer set ever can't refresh past `P2P_SIGNER_SET_MAX_AGE_MS` (default 10 min), the hub logs `transport signer set STALE … retaining last-known-good`. That is the no-fail-open guard, not a rotation failure, investigate the BTC tip / `getactivevalidators` path.

## ANCHOR Operations

### Forcing an immediate ANCHOR publish

By default the ANCHOR publisher runs on `ANCHOR_INTERVAL_MS` (default 24 h). To trigger an out-of-interval flush (for example after a wallet refill or to verify a new deployment) use `anchorflush`:

```bash
curl -X POST http://localhost:10000 \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $HUB_API_KEY" \
  -d '{"jsonrpc":"2.0","method":"anchorflush","id":1}'
```

The response reports how many anchor rounds were flushed and whether this hub was the elected publisher. A hub that is not the current election leader skips the publish and returns `{"elected":false}`.

## Halting an Effector's On-Chain Spend

Each subsystem that broadcasts on-chain (the oracle publisher, the attestation publisher, the state-anchor publisher, the full-node challenge round) spends real coin. `pauseeffectorspend` stops one of them immediately, **including its primary and leader path**, without restarting the hub. Use it when a publisher is misbehaving, burning funds, or broadcasting against a chain you are about to reorg, and you do not want to take the whole hub down.

```bash
# Halt just the oracle publisher's spending
curl -X POST http://localhost:10000 \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $HUB_API_KEY" \
  -d '{"jsonrpc":"2.0","method":"pauseeffectorspend","params":{"label":"OraclePublisher","reason":"investigating fee spike"},"id":1}'

# Resume it
curl -X POST http://localhost:10000 \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $HUB_API_KEY" \
  -d '{"jsonrpc":"2.0","method":"resumeeffectorspend","params":{"label":"OraclePublisher"},"id":1}'
```

`label` is the effector's guard label: `OraclePublisher`, `AttestationPublisher`, `StateAnchorPublisher`, or `FullNodeChallengeRound`. An unknown label is refused with `no effector registered with label '<label>'` rather than silently doing nothing. `reason` is optional and recorded with the pause.

The pause is **runtime state, not configuration**: it does not survive a hub restart. To disable an effector durably, use its `*_ENABLED` variable (`ORACLE_PUBLISH_ENABLED`, `ATTEST_ENABLED`, `ANCHOR_ENABLED`, `FULLNODE_ENABLED`) in [configuration.md](configuration.md).

## Oracle Metrics

These series are served on the metrics endpoint only when [`METRICS_ENABLED`](./configuration.md#metrics-and-log-shipping) is set.

| Series | Type | Labels | What it tells you |
|---|---|---|---|
| `xchain_oracle_last_finalized_round_timestamp_seconds` | Gauge | None | Unix time of the last oracle round this hub saw finalized; stops advancing when rounds stop reaching quorum. |
| `xchain_oracle_current_round` | Gauge | None | Oracle round number the round timer last opened; flat means the round loop itself is wedged. |
| `xchain_oracle_consecutive_skipped_rounds` | Gauge | None | Trailing streak of oracle rounds that did not finalize. |
| `xchain_oracle_round_timeouts_total` | Counter | None | Oracle rounds evicted before reaching commit quorum, leader and follower seats alike. |
| `xchain_oracle_abandoned_rounds_total` | Counter | None | Oracle rounds this hub watched open and then recorded as abandoned, counted apart from other finalize-phase losses. |
| `xchain_oracle_fallback_rounds_total` | Counter | None | Oracle rounds this hub saw finalize through the fallback proposer because the deterministic leader did not propose. |
| `xchain_oracle_single_source_rounds_total` | Counter | None | Oracle rounds finalized with one uncorrelated price source on a normally-multi-source pair. |
| `xchain_oracle_price_source_live` | Gauge | `source` | `1` when that upstream returned at least one usable price on this hub's last fetch and `0` when it did not; absent before the first fetch. |
| `xchain_oracle_price_source_fetch_attempts_total` | Counter | `source` | Cumulative fetch dispatches per upstream this hub attempted this round, live or dead; the dispatch evidence behind the liveness gauge. |
| `xchain_oracle_price_source_bound_rejects_total` | Counter | `source` | Upstream values dropped on the ingest bound. |
| `xchain_oracle_publisher_published_total` | Counter | None | Oracle price publishes this hub broadcast. |
| `xchain_oracle_publisher_abandoned_total` | Counter | None | Oracle rounds this hub gave up publishing and moved to the dead-letter file. |
| `xchain_oracle_publisher_takeover_attempts_total` | Counter | None | Windows this hub re-assembled to cover a publish leader that went silent. |
| `xchain_oracle_publisher_takeover_published_total` | Counter | None | Takeover windows this hub went on to publish; flat while attempts climb means takeovers are not reaching chain. |
| `xchain_oracle_publisher_takeover_declined_unproven_total` | Counter | None | Takeovers this hub declined because it has never observed an on-chain PRICE batch (a deaf feed, not a healthy leader). |
| `xchain_oracle_publisher_takeover_declined_read_error_total` | Counter | None | Takeovers this hub declined because its own DB could not say whether the window was already on chain. |
| `xchain_oracle_publisher_takeover_read_retry_exhausted_total` | Counter | None | Takeover windows this hub stopped covering after its own DB stayed unreadable through every retry; each remains uncovered until restart. |
| `xchain_oracle_publisher_takeover_deferred_total` | Counter | None | Takeover attempts deferred because the leader may already have a batch in flight. |
| `xchain_oracle_publisher_takeover_unlanded_windows` | Gauge | None | Takeover windows past the election that have not yet reached the send queue. |
| `xchain_oracle_publisher_takeover_armed` | Gauge | None | 1 when a failover window is configured and this hub has proven it would see a leader batch land; 0 means takeover cannot fire. |
| `xchain_oracle_publisher_batch_sign_timeouts_total` | Counter | None | PRICE batch signing rounds that timed out waiting for co-signatures. |
| `xchain_oracle_publisher_last_published_round` | Gauge | None | Last oracle round this hub published; absent until it has published one. |
| `xchain_oracle_publisher_unconfirmed_publishes` | Gauge | None | Publishes this hub broadcast that have not yet reached a block. |
| `xchain_oracle_publisher_set_unresolved` | Gauge | None | 1 while the oracle_publish capability snapshot is unresolved and this hub fails closed and will not publish; tells a dark hub from a healthy one that is simply not the rotation leader. |
| `xchain_oracle_publisher_set_unresolved_spells_total` | Counter | None | Transitions into that fail-closed state. The hub logs one warning when a spell starts and one info line, with its length, when the snapshot resolves again. |

Single-source warning lines now name the live and dead upstreams (for example, `live: coingecko; dead: kraken, coinbase`) and the pairs that went single-source with their submitters, so an operator can tell which source dropped.

## Attestation and Checkpoint Metrics

These series are served under the same [`METRICS_ENABLED`](./configuration.md#metrics-and-log-shipping) switch. Each engine's series stay absent on a hub that does not run that engine.

| Series | Type | Labels | What it tells you |
|---|---|---|---|
| `xchain_attestation_consensus_timeouts_total` | Counter | None | Attestation rounds torn down by the consensus timeout before reaching quorum. |
| `xchain_attestation_poll_errors_total` | Counter | `kind` | Attestation request polls that failed, by cause: `rpc` rejection, `transport` failure or `auth` refusal. |
| `xchain_attestation_last_successful_poll_timestamp_seconds` | Gauge | None | Unix time of the last usable attestation request poll; absent until one succeeds. |
| `xchain_attestation_poll_unsuccessful_seconds` | Gauge | None | Seconds since the last usable attestation poll, or since the first attempt when none has succeeded. |
| `xchain_attestation_failed_rounds` | Gauge | None | Attestation rounds this hub failed to fetch locally that are still inside the round retention window. |
| `xchain_checkpoint_round_timeouts_total` | Counter | None | Checkpoint rounds this hub led that timed out below quorum. |
| `xchain_checkpoint_sub_quorum_finalized_total` | Counter | None | FINALIZED checkpoint broadcasts this hub dropped as a follower for carrying too few signatures. |
| `xchain_checkpoint_malformed_finalized_total` | Counter | None | FINALIZED checkpoint broadcasts this hub dropped as malformed. |
| `xchain_checkpoint_seq_conflicts_total` | Counter | None | Quorum-signed checkpoints refused because a different payload already holds that sequence; any rise is an equivocation report. |
| `xchain_checkpoint_seq_double_sign_refusals_total` | Counter | None | Signature requests refused because this hub already signed a different payload at that sequence. |
| `xchain_checkpoint_cadence_stalls_total` | Counter | None | Checkpoint cadence ticks that were due but this hub could not lead. |
| `xchain_checkpoint_cadence_stalled` | Gauge | None | `1` while the checkpoint cadence is stalled with a named reason, `0` once a round clears it. |
| `xchain_checkpoint_observer_idle` | Gauge | None | `1` when this hub sits outside the checkpoint signer set and deliberately opens no round. |
| `xchain_checkpoint_frozen_tip_ticks` | Gauge | None | Consecutive not-my-slot checkpoint ticks that saw the same BTC block. |
| `xchain_checkpoint_frozen_tip_stall_ticks` | Gauge | None | The tick count at which a frozen tip is metered as a cadence stall; alert when `xchain_checkpoint_frozen_tip_ticks` reaches it. |

## Resilience and Recovery

### Database Connection Recovery

The `Database` class includes a circuit breaker pattern for connection management:

- **Closed** (normal): Connections proceed normally
- **Open** (failing): After consecutive failures, the circuit opens and rejects connections for a cooldown period
- **Half-open** (testing): After the cooldown, a single connection attempt is allowed; success closes the circuit, failure re-opens it

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed: Connections proceed normally
    Open: Rejects connections for a cooldown period
    HalfOpen: A single connection attempt is allowed

    Closed --> Open: consecutive failures
    Open --> HalfOpen: cooldown elapses
    HalfOpen --> Closed: attempt succeeds
    HalfOpen --> Open: attempt fails
```

Connection retries use exponential backoff.

### Database Verification on Startup

On startup, the hub retries database connections with a delay between attempts. This allows the hub to start before the database is fully available (common in Docker orchestration).

### P2P Reconnection

The P2P gossip layer automatically reconnects to peers with exponential backoff:
- Base delay: 2 seconds (configurable via `P2P_RECONNECT_BASE`)
- Maximum delay: 60 seconds (configurable via `P2P_RECONNECT_MAX`)
- Dead connection detection via WebSocket ping/pong every 30 seconds (configurable via `P2P_WS_PING_INTERVAL`); a peer that misses a pong is terminated on the next ping tick
- A separate heartbeat broadcast runs every 15 seconds (configurable via `P2P_HEARTBEAT_INTERVAL`) and carries hub version and consensus-rules information; it is not the dead-connection check

### Single-Node Fallback

A consensus engine uses its single-member branch only when the membership it is working from has zero or one member (`N <= 1`), such as a single-operator regtest stack. Standalone mode, with no `P2P_VALIDATOR_ADDR`, is a separate configuration that performs config reads and writes without consensus.

This is not a fallback for losing peers. Once a federation membership or round snapshot has loaded, disconnected validators still count toward its quorum. An isolated member of a federation cannot finalize alone; the round waits until quorum is reachable again. Before membership has loaded at startup, some engines use authenticated or open peers as a bootstrap fallback. See [Decentralization: Quorum](decentralization.md#quorum).

### Message Deduplication

The P2P layer deduplicates messages using a TTL cache (default: 60 seconds). This prevents message storms from looping through the gossip mesh.

## Troubleshooting

### Hub won't start

- Verify all required environment variables are set (`HUB_PORT`, `HUB_DB_HOST`, `HUB_DB_PORT`, `HUB_DB_NAME`, `HUB_DB_USER`, `HUB_DB_SECRET`)
- Confirm MariaDB is reachable at the configured host and port
- Check that the database user has CREATE DATABASE and CREATE TABLE privileges. On first run the hub creates its own database; if the user lacks that privilege the hub now **exits immediately** with a `Fatal DB error … cannot create the database` message (rather than retrying forever). Either grant the privilege or pre-create the database and grant `ALL` on it.

### Validator mode not activating

- Ensure `P2P_VALIDATOR_ADDR` is set; this is the single switch that activates validator mode
- Verify `SIGNING_PRIVKEY_SECRET` (or the deprecated `SIGNING_PRIVKEY_HEX`) is a valid 64-character hex string (Ed25519 seed)
- Check that `SEED_NODES` contains reachable peer addresses
- Set `ORACLE_EPOCH_START` (Unix ms); the hub refuses to start validator mode without it

### Validator qualifies but never participates

- This means the capability **self-test** is failing. Provide `HUB_CAPABILITY_CONFIG` with the per-capability config blocks (`price.sources`, `cross_chain.chains[*].rpc`, `oracle_publish.doge_address`/`doge_wallet`). Startup logs each failing self-test with the reason.
- Confirm `CAPABILITIES.<cap>.MIN_STAKE` is set for every capability you intend to serve, without a configured threshold the hub treats the capability as **not qualified** (fail-closed; it no longer defaults to a 0 threshold).
- For capabilities you deliberately don't serve, add them to `DISABLED_CAPABILITIES` so the federation doesn't expect participation.

### Oracle rounds not producing prices

- Verify CoinGecko, Kraken and Coinbase (`api.coinbase.com`) are reachable from the hub host (all three are keyless; no API key is required for any of them). CoinMarketCap is optional and only active when `COINMARKETCAP_API_KEY` is set.
- Check `ORACLE_MIN_SUBMISSIONS`, if set higher than the number of connected validators, rounds will not finalize
- Verify peers are connected via `getvalidators` API call
- Check `PRICE_FETCH_TIMEOUT`, external API calls timeout after 10 seconds by default

### Cross-chain attestations stuck at pending

- Verify enough validators support both chains in the chain pair to reach quorum. At/above `STAKE_WEIGHTED_QUORUM_ACTIVATION` that is a source-deduped stake threshold (`3 x tally > 2 x S`), not a head count, so counting validators is not enough on its own; below it, the legacy `max(2f+1, ceil((N+1)/2))` count applies. See [decentralization: Quorum](decentralization.md#quorum)
- Check confirmation thresholds: BTC requires 6, LTC requires 12, DOGE requires 60 (defaults; overridable via `XCHAIN_CONFIRMATIONS_<COIN>`)
- Ensure `PBFT_TIMEOUT` is sufficient for consensus rounds to complete

### Governance proposals not passing

- Proposals require 2/3+ validator approval
- Voting period defaults to 7 days (`GOV_VOTING_PERIOD`)
- Parameter changes are bounded: normal params ±50% increase / -33% decrease; slashing params ±25% increase / -20% decrease
- Rejected parameters have a 14-day cooldown before re-proposal

### ANCHOR publisher not publishing / DOGE wallet low

The ANCHOR publisher logs `StateAnchorPublisher: DOGE balance low` and skips publishing when the wallet balance falls below a minimum threshold. This is the same wallet used by `OraclePublisher` for PRICE v0 broadcasts, both consume DOGE for transaction fees.

- Check the DOGE wallet balance at the address configured in `capabilities.json` under `oracle_publish.doge_address`.
- Refill the wallet to resume publishing. Once funded, either wait for the next `ANCHOR_INTERVAL_MS` cycle or force an immediate flush with `anchorflush` (see above).
- **Cost / runway.** Each anchor *round* broadcasts **one checkpoint bundle per network**, not one transaction per chain: a single ANCHOR v0 carries BTC, LTC and DOGE as sections of the same payload (see [ANCHOR](../../protocol/actions/anchor.md)), and it rides the P2SH lane, so the bundle is a funding transaction plus a reveal transaction. Pending cross-chain matches add the v1 archive head and its v2 continuation chunks on top, and on a busy cycle the archive leg dominates. Fees are **byte-driven**: they scale with the encoded payload at the venue's current fee rate, not with the number of chains, so bundling the three per-chain anchors that this layout replaced saved per-transaction overhead only, not a multiple. Get your own number rather than trusting a constant: read the fee actually paid by one cycle's anchor transactions on your venue, multiply by cycles per day (`ANCHOR_INTERVAL_MS`), then size a refill at roughly `daily_cost × desired_days` with enough margin to stay clear of the low-balance threshold, since the publisher skips publishing entirely while the wallet sits below it. The checkpoint leg's cadence is not a per-hub spend lever on mainnet or testnet: `CHECKPOINT_INTERVAL_BLOCKS` and `ANCHOR_CHECKPOINT_EVERY_N` are pinned fleet-wide to 6 and 1 there, and a set value is ignored with a warning (see CONFIGURATION.md → ANCHOR Publishing). Only regtest honours an override; changing the live cadence is a coordinated code change.
- **Folded publishing (`ANCHOR_FOLD_ACTIVATION`).** On a network where the fold is armed, the archive rides the checkpoint bundle as a v3 archive section in the same cycle. Below `ANCHOR_ROW_ROOT_ACTIVATION`, legacy form 1 can still require v2 continuation transactions. At or above the row-root gate, the archive is form 2: one small DOGE transaction carries `ROW_ROOT` and `ROW_COUNT`, while hubs and explorers retain and serve the exact rows. When the byte budget (`ANCHOR_BUNDLE_MAX_BYTES`) splits checkpoint sections, the root rides the group containing its wrapper section and needs no archive splitter. If the root co-sign misses its sub-deadline, the cycle ships with `ARCHIVE_COUNT` 0 and the rows wait for a later cycle; it never falls back to chunks, and the checkpoint leg is never delayed. One `anchor_bundle` reward covers the whole action and `anchor_archive` is not minted. The hub reads public activation heights only from the shared gate registry and requires a 30-block DOGE reorg margin. See [ANCHOR](../../protocol/actions/anchor.md#version-3-only).
- **Restarts are free** as of the cadence-latch fix; a hub restart restores the checkpoint cadence latch from the last persisted checkpoint and no longer fires an extra (DOGE-spending) off-schedule anchor. Look for `StateCheckpointEngine: cadence latch restored at snapshot block N` in startup logs to confirm.

### Archive row quarantined or backlog not draining

The archive builder verifies every selected row before proposing a legacy body or row root. A
deterministic per-row failure is quarantined so one malformed row cannot hold the page limit and
block otherwise valid rows. Deterministic reasons include signature quorum, policy hash and row
shape failures. Timing conditions such as an unheld row, a superseded checkpoint or a temporary
cap do not quarantine a row.

- Read the quarantine without changing it with `GET /anchor/quarantine`. The response identifies
  `network`, `kind`, `row_key`, `reason`, first and last observation, and attempt count.
- Correlate the row with the single quarantine log line and metric. A follower refusal counts only
  when its identity signature covers the refused row keys; unsigned lists have no weight.
- The leader quarantines after signed refusal weight makes quorum unreachable with that row. Good
  rows selected in the same cycle continue to publish.
- Quarantined rows are reverified every 6 hours and are released automatically when they pass.
  Do not edit the quarantine table or mark a row released by hand.
- If form-2 archiving pauses after the gate, confirm that enough `archive_publish` stake has rolled
  to understand `XANCROOT_SIGN_REQ`. Old hubs drop the new message, and the safe result is
  `ARCHIVE_COUNT` 0 with checkpoints continuing until a root quorum is available.

### Consumers not discovering hub

- Ensure `HUB_VALIDATORS` is set on the consumer side (comma-separated endpoints)
- Verify the hub's `HUB_PORT` matches the port in consumer config
- Check that `CORS_ORIGIN` is configured if consumers are browser-based

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
