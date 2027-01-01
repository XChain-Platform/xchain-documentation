<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# XChain Platform Hub: Architecture

## Position in the Data Pipeline

```mermaid
flowchart TD
    NODE["Coin Node<br>(bitcoind / litecoind / dogecoind)"]
    DECODER["xchain-decoder"]
    DECDB[("Decoder DB (MariaDB)")]
    INDEXER["xchain-indexer"]
    IDXDB[("Indexer DB (MariaDB)")]
    EXPLORER["xchain-explorer"]
    SYNC["xchain-sync"]
    REPLICAS["Validator replicas"]
    HUB["xchain-hub<br>- Config oracle (all services poll)<br>- Price oracle (CoinGecko, Kraken, Coinbase, CoinMarketCap)<br>- Cross-chain attestation<br>- SWAP lifecycle tracking<br>- Reorg propagation<br>- Governance"]
    P2P["P2P Validator Network"]

    NODE -->|JSON-RPC| DECODER
    DECODER --> DECDB
    DECDB --> INDEXER
    INDEXER --> IDXDB
    IDXDB --> EXPLORER
    IDXDB --> SYNC
    SYNC --> REPLICAS
    HUB --> SYNC
    HUB <--> P2P
```

The hub sits at the center of the platform. All other services depend on it for configuration discovery. In validator mode, it also serves as the decentralized coordination layer for pricing, cross-chain operations, and governance.

## Operating Modes

```mermaid
flowchart LR
    subgraph STANDALONE["STANDALONE MODE<br>(P2P_VALIDATOR_ADDR not set)"]
        direction TB
        SA_API["api.js<br>Express + JSON-RPC"]
        SA_HUB["XChainHub<br>(orchestrator)"]
        SA_DB["db/index.js<br>MariaDB pool + circuit breaker"]
        SA_NOTE["Config writes go directly to MariaDB.<br>No P2P, no consensus."]
        SA_API --> SA_HUB --> SA_DB
        SA_DB -.-> SA_NOTE
    end

    subgraph VALIDATOR["VALIDATOR MODE<br>(P2P_VALIDATOR_ADDR set)"]
        direction TB
        VA_API["api.js<br>Express + JSON-RPC"]
        VA_HUB["XChainHub<br>(orchestrator)"]
        VA_PEER["PeerManager<br>P2P gossip layer"]
        VA_CONS["Consensus"]
        VA_ORACLE["OracleRound"]
        VA_CROSS["CrossChainEngine"]
        VA_REORG["ReorgHandler"]
        VA_GOV["Governance"]
        VA_REWARD["RewardTracker"]
        VA_SLASH["SlashDetector"]
        VA_SWAP["SwapTracker"]
        VA_DB["db/index.js<br>MariaDB pool + circuit breaker"]

        VA_API --> VA_HUB --> VA_PEER
        VA_PEER --> VA_CONS --> VA_GOV
        VA_PEER --> VA_ORACLE --> VA_REWARD
        VA_PEER --> VA_CROSS --> VA_SLASH
        VA_PEER --> VA_REORG --> VA_SWAP
        VA_GOV --> VA_DB
        VA_REWARD --> VA_DB
        VA_SLASH --> VA_DB
        VA_SWAP --> VA_DB
    end
```

In standalone mode, the hub is a simple config oracle. In validator mode, the `XChainHub` orchestrator wires together all subsystems via event-driven architecture.

## Internal Components

### Event-Driven Wiring

Subsystems communicate via Node.js EventEmitter events rather than direct method calls:

```mermaid
flowchart TD
    ORACLECONS["OracleConsensus"]
    REWARD["RewardTracker"]
    SLASH["SlashDetector"]
    ORACLEPUB["OraclePublisher<br>(queues for DOGE broadcast)"]
    PRICEAGG["PriceAggregator"]
    CHECKPOINT["StateCheckpointEngine"]
    DEXENGINE["CrossChainDexEngine"]
    CALLENGINE["CrossChainCallEngine"]
    BROADCASTER["HubDbBroadcaster<br>(forwards to WebSocket subscribers)"]
    ANCHORPUB["StateAnchorPublisher<br>(queues for DOGE ANCHOR broadcast)"]
    CROSSCHAIN["CrossChainEngine"]
    SWAP["SwapTracker"]
    REORG["ReorgHandler"]
    DOWNSTREAM["downstream indexer notification"]
    GOV["Governance"]
    PARAMAPPLY["parameter application"]

    ORACLECONS -->|round:finalized| REWARD
    ORACLECONS -->|round:finalized| SLASH
    ORACLECONS -->|round:finalized| ORACLEPUB
    PRICEAGG -->|row:inserted| BROADCASTER
    CHECKPOINT -->|row:inserted| BROADCASTER
    DEXENGINE -->|row:inserted| BROADCASTER
    CALLENGINE -->|row:inserted| BROADCASTER
    CHECKPOINT -->|checkpoint:finalized| ANCHORPUB
    CROSSCHAIN -->|attestation:finalized| SWAP
    REORG -->|reorg:confirmed| DOWNSTREAM
    GOV -->|proposal:passed| PARAMAPPLY
```

## Source Files

| File | Class/Module | Role |
|---|---|---|
| `api.js` | None | Entry point: Express app, JSON-RPC routes, env var validation, starts XChainHub |
| `XChainHub.js` | `XChainHub` | Orchestrator: wires all subsystems, exposes JSON-RPC method handlers |
| `db/index.js` | `Database` | MariaDB connection pool with circuit breaker and exponential backoff |
| `peers/manager.js` | `PeerManager` | WebSocket P2P gossip layer: peer connections, message signing, heartbeats |
| `consensus/pbft.js` | `Consensus` | PBFT consensus for config writes: PRE_PREPARE → PREPARE → COMMIT |
| `validators/identity.js` | `ValidatorIdentity` | Ed25519 key management: signing, verification, key generation |
| `oracle/round.js` | `OracleRound` | Oracle round lifecycle: timer, price fetching, submission broadcast |
| `oracle/consensus.js` | `OracleConsensus` | PBFT consensus for price finalization: trimmed median, propose/prepare/commit |
| `oracle/price_fetcher.js` | `PriceFetcher` | External price API client: CoinGecko, Kraken and Coinbase (all keyless, always active) plus CoinMarketCap (optional, when `COINMARKETCAP_API_KEY` is set) |
| `cross_chain/engine.js` | `CrossChainEngine` | PBFT attestation for cross-chain actions with per-chain-pair validators |
| `cross_chain/swap_tracker.js` | `SwapTracker` | Cross-chain SWAP lifecycle tracking: initiated → attested → executed → settled |
| `anchor/reorg_handler.js` | `ReorgHandler` | Blockchain reorg detection, PBFT consensus, and hub state rollback |
| `validators/governance.js` | `Governance` | Off-chain PBFT voting for parameter changes |
| `anchor/reward_tracker.js` | `RewardTracker` | Per-round XCHAIN reward distribution to oracle participants and anchor-publish reward rows, kept in the hub-local `validator_rewards` ledger only; nothing is pushed to the indexer, which derives anchor rewards from the ANCHOR bytes |
| `validators/slash_detector.js` | `SlashDetector` | Validator misbehavior detection: price deviation, non-participation |
| `oracle/price_aggregator.js` | `PriceAggregator` | Receives validated PRICE v0/v1 actions from indexers, deduplicates by `round_number` (v0) or `(source, action_index)` (v1), writes to `price_snapshots`/`oracle_prices`. EventEmitter: emits `row:inserted` for hub DB sync. |
| `oracle/publisher.js` | `OraclePublisher` | `oracle_publish` capability publisher: deterministic leader rotation, persistent JSONL queue, builds PRICE v0 wire format, broadcasts to DOGE via the encoder pipeline, monitors DOGE balance |
| `peers/encoder_client.js` | `EncoderClient` | Minimal JSON-RPC client for talking to xchain-encoder (`get_utxos`, `create_tx`, `broadcast_tx`): used by `OraclePublisher` |
| `peers/hub_db_broadcaster.js` | `HubDbBroadcaster` | WebSocket subscriber registry; broadcasts `row:inserted` events from `PriceAggregator`, `StateCheckpointEngine`, `CrossChainDexEngine`, and `CrossChainCallEngine` to all connected indexers' `HubDbSync` clients |
| `anchor/checkpoint_engine.js` | `StateCheckpointEngine` | Quorum-signed per-chain ledger/actions/contract hash checkpoints: cadence-leader reads each chain's block-hash triple, collects XCHK_SIGN from peers, finalizes at the federation quorum for the checkpoint's snapshot block (stake-weighted and source-deduped at/above `STAKE_WEIGHTED_QUORUM_ACTIVATION`, otherwise the majority-floored count `max(2f+1, ceil((N+1)/2))`; see [Quorum](#quorum)), writes to `state_checkpoints`, streams via `HubDbBroadcaster`, emits `checkpoint:finalized` |
| `anchor/publisher.js` | `StateAnchorPublisher` | Checkpoint-bundle anchor publisher: listens for `checkpoint:finalized`, batches `cross_chain_matches` archive, and commits every checkpointed chain in ONE DOGE [ANCHOR v0](../../protocol/actions/anchor.md) action per network per publishing cycle (one section per chain, one publisher election per bundle), plus the archive, on the `ANCHOR_INTERVAL_MS` cadence |
| `consensus/full_node_challenge_round.js` | `FullNodeChallengeRound` | Challenge-response rounds that verify `full_node` capability claimants. No node issues the challenge: it is derived from the chain at each epoch height `E` (`seed = ledger_hash(E)` selects an output in the buried block `E - CONFIRM_DEPTH`), and the answer is that output's `scriptPubKey`, which only a real coin full node can read. Each claimant broadcasts a pubkey-bound digest of its answer (`XNODE_ANSWER`); the elected leader proposes the pass list (`XNODE_SIGN_REQ`); verifiers recompute from their own node and co-sign (`XNODE_SIGN`); on quorum the leader broadcasts the on-chain NODEPROOF v0 verdict and sends `XNODE_DONE` so peers stop. Pass rate feeds into the full-node reward tier. See [NODEPROOF](../../protocol/actions/nodeproof.md#the-derived-challenge). |
| `attestation/publisher.js` | `AttestationPublisher` | Subscribes to `AttestationConsensus` `request:finalized` events for Bitcoin contract requests. It writes the signed answer and effective time to `attestation_responses`, delivers the answer through the hub response mirror for application at the first Bitcoin block reaching that time, and records mirror history on Dogecoin in v5/v6 batches, never on Bitcoin. See [response delivery](../../protocol/actions/attest.md#response-delivery-and-dogecoin-recording). |
| `attestation/round.js` | `AttestationRound` | Event-driven lifecycle for Bitcoin contract requests. Polls the Bitcoin indexer for ATTEST v0 rows, selects the responsible validator set by SHA-256 ordering at the request's `block_index`, fetches through the provider, and gossips `ATTEST_PROPOSE` for `AttestationConsensus` to drive to quorum. At and after the contract-request-refusal height, a Litecoin or Dogecoin contract request is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. Accepted requests that later expired are historical behavior below that height. The v3/v4 relay is not in use. Dogecoin records Bitcoin contract answers, never Bitcoin. |
| `attestation/spot_checker.js` | `AttestationSpotChecker` | Spot-checker for synthetic ATTEST v0 requests injected to verify validator honesty. When `AttestationConsensus` finalizes a round, compares the published response against the expected pattern using a provider's `judge_model` comparator. Repeated failures within a 24-hour window trigger a slash proposal via `SlashDetector`. |
| `validators/capability_registry.js` | `CapabilityRegistry` | Tracks per-validator capability state in the `validator_capabilities` table. A capability is active when all three conditions hold: `qualified` (stake >= configured `MIN_STAKE`), `self_test_ok` (local self-test passed), and `enabled` (operator has not opted out). Hot-reloads the capability config file on change. |
| `validators/capability_snapshot.js` | `CapabilitySnapshot` | Locks the validator set for a capability at a block boundary so every hub in the federation computes the same PBFT quorum for a given round. Queries the BTC indexer at the target `blockIndex`; stake state at a given block is on-chain-deterministic, making the snapshot cross-hub identical. Self-test and enabled flags are excluded (those are local per hub). |
| `cross_chain/dex_engine.js` | `CrossChainDexEngine` | Matches cross-chain ORDER/SWAP offers across chain-isolated indexer order books. Polls each chain's `getopencrosschainorders` RPC, pairs compatible offers, drives PBFT finalization via `CrossChainDexConsensus`, writes validator-signed match rows to `cross_chain_matches`, and broadcasts them to indexers via `HubDbBroadcaster`. |
| `cross_chain/dex_consensus.js` | `CrossChainDexConsensus` | PBFT consensus engine for cross-chain DEX match finalization. Each peer independently re-derives and validates the canonical match before co-signing. Drives a 3-phase PBFT round (PROPOSE, PREPARE, COMMIT) with VIEW_CHANGE / NEW_VIEW leader failover. Reused as the base engine for `CrossChainCallEngine` with parameterized message types. |
| `validators/provider_registry.js` | `ProviderRegistry` | Hub-authoritative registry of governance-approved attestation providers. Loads provider definitions from the `configs` table under `module='ATTESTATION_PROVIDER'`; falls back to a built-in `http_get` default so a fresh hub works without prior governance configuration. Hot-reloads on `governance proposal:passed` events. |
| `constants.js` | None | Shared protocol/consensus constants for the oracle price pipeline. Exports `PRICE_MAX` (the per-pair price ceiling enforced during ingestion and aggregation) and `ORACLE_DEVIATION_THRESHOLD` (used by `OracleConsensus`). |
| `bcmath.js` | None | Big-number helpers for cross-chain DEX partial-fill matching. A faithful port of the bignumber utilities in `xchain-indexer` (mathjs bignumber, `bcmul` at precision 18, `bcsub` at precision 64) so hub match quantities stay byte-identical to the indexer's local fill math. |
| `stake_weighted_quorum.js` | None | Consensus-critical stake-weighted quorum predicate (WI-1). The canonical source is `xchain-indexer/src/consensus/stake_weighted_quorum.js`; it is vendored byte-identically into the hub and every other service that tallies PBFT votes or verifies settlement gates (sync, explorer, SDK), and into `xchain-documentation/protocol/reference-impl/consensus/` as the published reference copy. Edit the indexer copy only; every other copy is re-vendored from it. A CI gate (ConsensusPrimitiveConformance) asserts byte-identity across all repos. |
| `equivocation_header.js` | None | Consensus-critical equivocation header builder (WI-2). Exports the key, prefix, and canonical builders only; consumers match the literal `EQUIV|<key>||` prefix with `startsWith` rather than parsing, because keys may themselves contain `|`. Prefixes every PBFT canonical with `EQUIV|<ENGINE_TAG>|<ROUND_ID>|<VIEW>||<CONTENT>` at and above the activation flag-day, making equivocation provable without false-positiving honest view changes. The canonical source is `xchain-indexer/src/consensus/equivocation_header.js`; it is vendored byte-identically into the hub, sync, explorer and SDK, and into `xchain-documentation/protocol/reference-impl/consensus/` as the published reference copy. Edit the indexer copy only. |
| `consensus/gate_registry.js` | `checkpoint_commitment_activation.CHECKPOINT_COMMITMENT_ACTIVATION` | Flag-day gate for the SPV light-client checkpoint-commitment (Phase 2). At and above the activation `snapshot_block`, the checkpoint signing string gains `STATE_ROOT` and `BLOCK_MERKLE_ROOT` fields and every ANCHOR v0 section carries them on DOGE. Gates on the BTC-anchored `snapshot_block` so the hub and all indexers flip the signed shape on the same anchor. |
| `peers/gossip/network_binding.js` | `ENVELOPE_NETWORK_BINDING_ACTIVATION` | Time gate for deployment-network binding on every signed gossip envelope. Below it, wire and signature bytes are unchanged. For the first 24 hours after activation, upgraded hubs emit both the legacy signature and a network-bound signature, accept both forms, and alarm on legacy peers. After the window, legacy consensus messages are refused while a verified legacy heartbeat triggers only the old-software alarm, without peer, advertisement, rules, event, dedup, or relay side effects. Mainnet and testnet ship unarmed; regtest is active from zero. |
| `sql/*.sql` | None | MariaDB table schemas (configs, validators, price_snapshots, oracle_prices, state_checkpoints, capability_snapshots, cross_chain_matches, cross_chain_calls, validator_rewards, governance, telemetry_pings, etc.) |

## P2P Gossip Layer

The `PeerManager` provides the transport layer for all consensus protocols.

```mermaid
flowchart LR
    subgraph A["Validator A"]
        direction TB
        PMA["PeerManager"]
        SUBA["Consensus<br>Oracle<br>CrossChain<br>Governance"]
        PMA -->|message events| SUBA
        SUBA -->|message events| PMA
    end

    subgraph B["Validator B"]
        direction TB
        PMB["PeerManager"]
        SUBB["Consensus<br>Oracle<br>CrossChain<br>Governance"]
        PMB -->|message events| SUBB
        SUBB -->|message events| PMB
    end

    PMA -->|WebSocket outbound| PMB
    PMB -->|WebSocket inbound| PMA
```

### Message Flow

1. Subsystem calls `peerManager.broadcast(type, data)` (or `sendToPeer(addr, type, data)` for a directed message).
2. PeerManager wraps `data` in an envelope, assigns a unique ID, signs with Ed25519 (if identity configured), and adds to `seenIds` dedup cache.
3. Message sent to all connected peers.
4. Receiving PeerManager checks `seenIds`, drops duplicates.
5. Verifies Ed25519 signature against registered validator pubkeys (if `REQUIRE_SIGNATURES=true`).
6. Emits `message` event; relays to other peers (flood-fill gossip).

### Connection Management

- Outbound connections to `SEED_NODES` with exponential backoff (2s base, 60s max).
- Inbound connections on `P2P_PORT` (default 10001).
- Deduplicates bidirectional connections (if both A→B and B→A connect, one is dropped).
- Heartbeat broadcasts every 15 seconds (includes hub software version for upgrade coordination).
- WS ping/pong every 30 seconds to detect dead connections.
- Peer records persisted to `p2p_peers` table.

### Envelope Wire Format

Every message on the gossip layer (regardless of which subsystem produced it) is a single JSON object with the same envelope shape. The subsystem-specific payload lives entirely inside `data`; everything else is transport metadata.

```json
{
  "type":      "CAPABILITY_ACTIVATED",
  "id":        "v1:<sender-addr>:1743690000000:550e8400-e29b-41d4-a716-446655440000",
  "sender":    "<originating-validator-addr>",
  "timestamp": 1743690000000,
  "data":      { },
  "sig_pubkey":"<64-hex-char Ed25519 public key>",
  "sig":       "<128-hex-char legacy Ed25519 signature>",
  "net":       "mainnet",
  "net_sig":   "<128-hex-char network-bound Ed25519 signature>"
}
```

| Field | Type | Description |
|---|---|---|
| `type` | `string` | Message type (see table below). Required; messages without a string `type` are dropped. |
| `id` | `string` | Globally unique message ID, format `v1:<sender-addr>:<unix-ms>:<uuid>`. Used for flood-fill deduplication. Required. |
| `sender` | `string` | Address of the **original** publisher (does not change as the message is relayed). Required. |
| `timestamp` | `number` | Unix epoch milliseconds when the envelope was built. Required (must be a number). |
| `data` | `object` | Subsystem-specific payload. Defaults to `{}` when omitted by the sender. |
| `sig_pubkey` | `string` | Sender's Ed25519 public key, checked against the effective signer set and validator registry before signature verification. |
| `sig` | `string` | Ed25519 signature over the legacy canonical. Below network-binding activation this is the only signature. Above it, it remains so older hubs can receive upgraded heartbeats during rollout. |
| `net` | `string` | Deployment network name. Present at and above `ENVELOPE_NETWORK_BINDING_ACTIVATION`. |
| `net_sig` | `string` | Ed25519 signature over the network-bound canonical. Present with `net`; upgraded receivers use this signature. |

**Signature canonicalization.** Below activation, `sig` covers the legacy fixed-order canonical. Undefined fields are omitted by `JSON.stringify`, preserving the pre-activation bytes:

```js
JSON.stringify({ id, type, sender, timestamp, data, sig_pubkey })
```

At and above activation, `net_sig` covers the same canonical with `net` appended last. For 24 hours upgraded receivers accept a verified legacy canonical but raise an old-software alarm. After that window they refuse legacy consensus messages. A verified legacy `HEARTBEAT` raises only the old-software alarm and cannot register or refresh a peer, publish addresses, affect the rules tally, emit events, enter dedup, or relay. A mismatched `net` is refused before Ed25519 verification and logged separately from an invalid signature. Missing-network messages are checked for signer membership and a valid legacy signature before they can be classified as old software.

The signing key is the sender's Ed25519 validator key. The carried key is checked against the signer set and registry, with the static sender-to-key registry path retained for pre-key-carrying envelopes. When `REQUIRE_SIGNATURES=true`, unsigned messages and messages from unknown senders are rejected; otherwise they are accepted.

**Inbound processing order** (in `PeerManager.handleInbound`): JSON parse → reject non-object/array values → validate `type`/`id`/`sender`/`timestamp` → self-connection guard (drop messages whose `sender` is this node) → dedup against `seenIds` → per-peer rate limit → signature verification → emit `message` (and type-specific events) → relay to all peers except the source connection and the original `sender`.

### Message Types

All types below ride the envelope above; only the `data` payload differs. Every node emits a generic `message` event for any valid inbound envelope; some types additionally emit a typed event.

**Liveness:**

| Type | `data` shape | Purpose |
|---|---|---|
| `HEARTBEAT` | `{ "version": "<hub-version>" }` | Broadcast every `P2P_HEARTBEAT_INTERVAL` (default 15s). Carries the hub software version for upgrade coordination; emits a `heartbeat` event with `(sender, timestamp)`. |

**Capability gossip** (advertises which staking-backed capabilities a validator is running; emits a `capability` event). The receiver additionally requires that `data.pubkey` match the `sender`'s registered validator pubkey; a validator cannot advertise capabilities on behalf of another pubkey.

| Type | `data` shape | Purpose |
|---|---|---|
| `CAPABILITY_ACTIVATED` | `{ "pubkey": "<hex>", "capability": "<name>", "block_at": <block-index> }` | Sender advertises that it has activated `capability` (one of `price`, `cross_chain`, `oracle_publish`, `attestation`, `full_node`). The receiver verifies the stake-backed qualification against the indexer stake snapshot at `block_at` before trusting it; if the snapshot is unavailable it falls back to accepting for liveness. |
| `CAPABILITY_DEACTIVATED` | `{ "pubkey": "<hex>", "capability": "<name>", "block_at": <block-index>, "reason": "<string, optional>" }` | Sender reports that `capability` is no longer active (failed self-test or lost qualification). `reason` carries the self-test failure message when present. |
| `CAPABILITY_SELF_TEST` | `{ "pubkey": "<hex>", "capability": "<name>", "ok": <bool>, "reason": "<string, optional>" }` | Carries a capability self-test result (`ok` true/false, with optional `reason` on failure). Recognized and applied on receipt to the local capability registry. |

**Consensus and coordination** (carried over the same gossip layer; payloads are defined by their respective engines):

| Type | Producer | Purpose |
|---|---|---|
| `PBFT_PRE_PREPARE` / `PBFT_PREPARE` / `PBFT_COMMIT` | `Consensus` | Three-phase PBFT for config writes. |
| `PBFT_VIEW_CHANGE` / `PBFT_NEW_VIEW` | `Consensus` | Legacy config leader view-change protocol. After abandon-and-retry activation these messages are dropped without changing local view. |
| `ORACLE_PRICE_SUBMIT` | `OracleRound` | Per-round price submission for oracle aggregation. |
| `ORACLE_PROPOSE` / `ORACLE_PREPARE` / `ORACLE_COMMIT` | `OracleConsensus` | PBFT finalization of the trimmed-median price. |
| `ATTEST_PROPOSE` / `ATTEST_PREPARE` / `ATTEST_COMMIT` | `AttestationConsensus` | PBFT-style consensus over external attestation responses. |
| `XCHAIN_ATTEST_PROPOSE` / `XCHAIN_ATTEST_PREPARE` / `XCHAIN_ATTEST_COMMIT` | `CrossChainEngine` | Consensus over cross-chain action confirmations. |
| `XCALL_RELAY_PROPOSE` / `XCALL_RELAY_PREPARE` / `XCALL_RELAY_COMMIT` / `XCALL_RELAY_VIEW_CHANGE` / `XCALL_RELAY_NEW_VIEW` / `XCALL_RELAY_FINAL_SYNC` | `CrossChainCallEngine` | PBFT consensus to quorum-sign cross-chain contract call relay rows (`cross_chain_calls`). Reuses the DEX consensus engine with parameterized message types. |
| `XCHK_SIGN_REQ` / `XCHK_SIGN` / `XCHK_FINALIZED` | `StateCheckpointEngine` | Collect a quorum of validator signatures over per-chain ledger/actions/contract hash checkpoints (see [Quorum](#quorum)). |
| `XSNP_SIGN_REQ` / `XSNP_SIGN` / `XSNP_FINALIZED` | Snapshot checkpoint engine in `src/anchor/snapshot_checkpoint/` | Hubs co-sign a BTC snapshot checkpoint (the block hash and state root at the reorg-buried block `snapshotCheckpointBlock(S)`) over the `oracle_publish` set at capability snapshot block S so an LTC or DOGE indexer can prove the hub-mirrored `capability_snapshots` rows at S; this family is separate from XCHK, never writes `state_checkpoints`, and remains unarmed until the train cut. |
| `XANC_SIGN_REQ` / `XANC_SIGN` / `XANC_FINALIZED` / `XANC_BUNDLE_DONE` | `StateAnchorPublisher` | Co-sign the on-chain ANCHOR payload (checkpoint bundle + archive). `XANC_BUNDLE_DONE` carries the txid and the bundle's section list, back-filling `anchor_txid` on every peer's checkpoint rows to prevent duplicate anchoring. |
| `XNODE_ANSWER` / `XNODE_SIGN_REQ` / `XNODE_SIGN` / `XNODE_DONE` | `FullNodeChallengeRound` | Full-node challenge-response protocol. Claimants broadcast a pubkey-bound digest of their computed answer (`XNODE_ANSWER`); the elected leader proposes the pass list (`XNODE_SIGN_REQ`); eligible verifiers co-sign after recomputing independently (`XNODE_SIGN`); on quorum the leader broadcasts the on-chain NODEPROOF v0 verdict and sends `XNODE_DONE` so peers stop. |

Unrecognized types are still deduplicated, signature-checked, and relayed (so the gossip mesh forwards message types a given node may not handle), but produce no local side effect beyond the generic `message` event.

## PBFT Consensus

The consensus engine implements simplified PBFT for config writes:

```mermaid
sequenceDiagram
    participant L as Leader
    participant V as Validators (majority-floored quorum required)
    L->>V: PRE_PREPARE
    Note right of V: Leader proposes config write
    V-->>L: PREPARE
    Note left of L: Validators acknowledge (collect the quorum)
    L->>V: COMMIT
    Note right of V: Leader broadcasts commit
    V-->>L: COMMIT
    Note left of L: Validators confirm (collect the quorum)
    Note over L,V: Apply config to MariaDB
```

### Ordered Config Apply

At or above `ORDERED_CONFIG_APPLY_ACTIVATION`, every committed config delta is
applied and each key retains the value from the greatest PBFT sequence that
wrote it. Older rounds may still add disjoint keys, but cannot replace a newer
value on an overlapping key. The durable `last_seq` also moves forward only.
The sequence stamp is database metadata: `getallconfigs` omits it, and it is not
part of a signed or hashed consensus payload.

The gate uses the leader-stamped BTC block height. It is active from height zero
on regtest and ships unarmed on mainnet and testnet. Below it, config rows and
`last_seq` retain legacy last-writer behavior. Deploy the `configs.write_seq`
migration to every hub before arming the gate, and arm it only while no config
round is in flight, since a round opened below the gate can still apply through
the legacy path after activation.

### Leader Selection

Leader for sequence `N` = `validatorSet[(N + view) % validatorCount]`, where validators are sorted by pubkey.

### Timed-out Config Rounds

At or above `CONFIG_ROUND_ABANDON_RETRY_ACTIVATION`, a config round that does not
reach quorum within `PBFT_TIMEOUT` is abandoned. Its sequence is not reused, the
view remains zero, and the unchanged config retries at later sequence slots until
the submitting hub reaches its next leader slot. A retry therefore cannot conflict
with a different config at the timed-out sequence. Proof-less `PBFT_VIEW_CHANGE`
and `PBFT_NEW_VIEW` messages are dropped after activation.

A retry never lands an older config over a newer one this hub has seen: if any
config commits on the submitting hub after the abandoned round opened, at any
sequence, the retry stops and the call fails with a re-submit message. One call
re-proposes after at most one timed-out round, so it spans at most two timeouts.
A config that commits elsewhere while the retry round itself is open, or that the
submitting hub has not yet received, is ordered like any two concurrent
submissions: the higher sequence wins.

Below activation, the legacy behavior remains: the timed-out leader broadcasts
`PBFT_VIEW_CHANGE`, and a quorum may announce `PBFT_NEW_VIEW`. This legacy path
does not re-propose the timed-out config.

### Quorum

The quorum rule is activation-gated, keyed on the round's BTC-anchored snapshot block and
network. `PREPARE`, `COMMIT` and the legacy config `PBFT_VIEW_CHANGE` path use the
same predicate (`Consensus.quorumMet`), as do the checkpoint and cross-chain engines.

**At or above `STAKE_WEIGHTED_QUORUM_ACTIVATION`:** stake-weighted and source-deduplicated.
Each voting validator's signing pubkey resolves to its stake source in the federation
snapshot, each source counts at most once however many of its keys vote, and the summed
stake must satisfy `3 x tally > 2 x S`, where `S` is the snapshot's total stake over
distinct sources. Three equally weighted sources therefore need all three votes. See
[`protocol/reference-impl/consensus/stake_weighted_quorum.js`](../../protocol/reference-impl/consensus/stake_weighted_quorum.js).

**Below activation:** the legacy signer COUNT `max(2f+1, ceil((N+1)/2))` where
`f = floor((N-1)/3)`, tolerating `f` Byzantine validators out of `N` total. The
simple-majority floor matters for small federations: bare `2f+1` degenerates to a quorum
of 1 at N=3 (f=0), which would let a single validator finalize alone. With the floor,
N=3 requires 2 votes and N=2 requires both.

## Oracle Pipeline

```mermaid
flowchart TD
    subgraph ROUND["Every ORACLE_ROUND_INTERVAL (default 10 min)"]
        S1["1. CHAIN TIP<br>OracleRound reads BTC chain tip from configs table<br>→ currentBtcBlockHeight, currentBtcBlockTime"]
        S2["2. FETCH<br>PriceFetcher queries CoinGecko + Kraken + Coinbase (keyless) + CoinMarketCap (if key set)<br>→ 3 coins x 12 fiats = 36 pairs per source<br>→ compute local median across sources"]
        S3["3. SUBMIT<br>Broadcast ORACLE_PRICE_SUBMIT via gossip<br>→ stored in oracle_submissions table"]
        S4["4. COLLECT<br>Wait ORACLE_SUBMISSION_WINDOW (default 3 min)<br>→ accumulate other validators' submissions"]
        S5["5. AGGREGATE<br>Round leader computes trimmed median:<br>→ sort submissions, discard top/bottom 15%<br>→ median of remaining values"]
        S6["6. SIGN<br>Each validator signs the canonical PRICE v0 payload<br>→ JSON.stringify({round, timestamp, sortedPairs})<br>→ Ed25519 via ValidatorIdentity"]
        S7["7. PROPOSE<br>Leader broadcasts ORACLE_PROPOSE (with sig)"]
        S8["8. PREPARE<br>Validators verify and send ORACLE_PREPARE (with their sig)<br>→ sigs stored on pending.signatures Map<br>→ collect the majority-floored quorum of prepares"]
        S9["9. COMMIT<br>Leader broadcasts ORACLE_COMMIT (with sig)<br>→ collect the majority-floored quorum of commits"]
        S10["10. FINALIZE<br>Store in price_snapshots (status='finalized')<br>→ reference_block = btcBlockHeight (not 0)<br>→ emit round:finalized event with collected sigs<br>→ RewardTracker records the per-round split in the hub-local ledger<br>→ SlashDetector checks for misbehavior<br>→ OraclePublisher queues for DOGE broadcast (if leader)"]

        S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7 --> S8 --> S9 --> S10
    end
```

### oracle_publish Capability Publishing Pipeline

After consensus finalizes a round, the OraclePublisher takes over:

```mermaid
flowchart TD
    S1["1. ROTATION<br>Leader = SHA256(round_number || pubkey) ordering<br>oracle_publish validators sorted deterministically"]
    S2["2. BATCH BUFFER<br>Every hub, leader or not, appends each finalized round to its durable batch buffer<br>→ window leader assembles the hourly batch<br>→ quorum of the price-capable set co-signs it<br>→ window leader only then queues it for broadcast; a round is never broadcast on its own"]
    S3["3. BROADCAST<br>EncoderClient.getUtxos(DOGE_ADDRESS)<br>→ EncoderClient.createTx(payload, P2SH encoding)<br>→ walletSignFn(psbtHex) [operator-provided signer]<br>→ EncoderClient.broadcastTx(signedHex)"]
    S4["4. CONFIRM<br>Remove from queue on successful broadcast"]
    S5["5. FAILOVER<br>Opt-in and off unless ORACLE_PUBLISH_FAILOVER_WINDOW_BLOCKS is set<br>→ follower's staggered timer fires while the window is still not on chain: re-assemble the identical batch<br>→ a hub that has never observed a landed PRICE action declines every takeover"]

    S1 --> S2 --> S3 --> S4 --> S5
```

### Price Sources

| Source | Coverage | Requires API Key |
|---|---|---|
| CoinGecko | 3 coins x 12 fiats (single API call via `vs_currencies`) | Optional (rate limits apply without a key) |
| Kraken | The 17 of the 36 pairs that Kraken lists for these three coins (pairs it does not list are still priced by CoinGecko and Coinbase) | No (public ticker, always active) |
| Coinbase | 3 coins x 12 fiats (one keyless `exchange-rates` call per coin, 3 per round) | No (public endpoint, always active) |
| CoinMarketCap | 3 coins x 12 fiats (single API call via `convert`) | Yes (`COINMARKETCAP_API_KEY`) |

Supported fiat currencies: USD, CAD, AUD, MXN, GBP, JPY, CNY, CHF, BRL, INR, EUR, KRW.

CoinGecko, Kraken and Coinbase are all keyless, so every hub has three uncorrelated upstreams out of the box, and CoinGecko and Coinbase each cover all 36 pairs. CoinMarketCap is added as a fourth source only when `COINMARKETCAP_API_KEY` is configured. The local price for each pair is the median of values from all available sources.

## Hub DB Sync Channel

For geographically distributed deployments, the hub broadcasts row inserts to indexers' local hub DB copies via a WebSocket channel separate from the per-chain sync.

```mermaid
flowchart LR
    subgraph HUB["Hub"]
        direction TB
        PA["PriceAggregator<br>receiveValidatedRound/OraclePrice"]
        EMIT["emit row:inserted"]
        HDB["HubDbBroadcaster<br>WebSocket subs"]
        PA --> EMIT --> HDB
    end

    subgraph IDX["Indexer (HubDbSync client)"]
        direction TB
        XI["XChainIndexer<br>- hubDb (local)<br>- HubDbSync"]
        APPLY["Apply row to local hub DB<br>via INSERT IGNORE"]
        XI --> APPLY
    end

    HDB -->|ws send| XI
```

### REST Bootstrap Endpoints

| Endpoint | Returns |
|---|---|
| `GET /hub-db/snapshot/price_snapshots?since_id=N&limit=10000` | Rows from `price_snapshots` table after `since_id` |
| `GET /hub-db/snapshot/oracle_prices?since_id=N&limit=10000` | Rows from `oracle_prices` table after `since_id` |
| `GET /hub-db/snapshot/cross_chain_matches?since_id=N&limit=10000` | Rows from `cross_chain_matches` after `since_id`; retracted rows excluded |
| `GET /hub-db/snapshot/capability_snapshots?since_id=N&limit=10000` | Rows from `capability_snapshots` after `since_id` |
| `GET /hub-db/snapshot/cross_chain_calls?since_id=N&limit=10000` | Rows from `cross_chain_calls` after `since_id`; retracted rows excluded |
| `GET /hub-db/snapshot/state_checkpoints?since_id=N&limit=10000` | Rows from `state_checkpoints` after `since_id` |
| `GET /hub-db/snapshot/remote_token_snapshots?since_id=N&limit=10000` | Federation-finalized remote token facts after `since_id` |
| `GET /hub-db/snapshot/bridge_transfers?since_id=N&limit=10000` | Signed transfer rows after `since_id`; retracted rows excluded |
| `GET /hub-db/snapshot/policy_snapshots?since_id=N&limit=10000` | Append-only signed token-policy versions after `since_id` |
| `GET /hub-db/snapshot/list_snapshots?since_id=N&limit=10000` | Append-only, quorum-signed shared-list versions after `since_id` |
| `GET /hub-db/snapshot/anchor_reward_attestations?since_id=N&limit=10000` | Quorum-attested ANCHOR publisher reward rows after `since_id` |
| `GET /hub-db/snapshot/attestation_responses?since_id=N&limit=10000` | Finalized ATTEST response rows after `since_id` |
| `GET /hub-db/snapshot/capability_snapshot_proof?snapshot_block=S&capability=C&pubkeys=k1,k2` | The BTC snapshot checkpoint and `stakes_root` proof for the `capability_snapshots` rows at S; not paginated |

### WebSocket Channel

| Path | Auth | Messages |
|---|---|---|
| `/hub-db/subscribe` | `Authorization: Bearer <HUB_API_KEY>` | `{type: 'row:inserted', table, row}` per inserted row |

Indexers bootstrap by fetching the REST snapshots (paginated by `since_id`) then subscribe to the WebSocket for live updates. Failed sends apply backpressure handling, connections exceeding `WS_BACKPRESSURE_LIMIT` buffered messages are dropped.

### Trimmed Median

Given the price-snapshot members' submissions for a coin pair (one value per submitter, each strictly between 0 and `PRICE_MAX`):
1. Sort the values by exact decimal value.
2. Remove `ceil(15% of N)` values from each end, when at least one value remains. The trim is symmetric, so it never moves the middle value or values: the result is the plain median of all the submissions.
3. Take the median. An odd count publishes the middle value; an even count publishes the mean of the two middle values, rounded once to 8 decimals.
4. Even-split gate: for an even count, if either middle value lies more than `ORACLE_DEVIATION_THRESHOLD` (5%) from that mean, the pair is omitted from the round and consumers keep its last finalized price. A median that rounds to zero is omitted the same way.
5. Per-round clamp: the result is bounded to `ORACLE_MAX_CHANGE_PER_ROUND` (25%) either side of the pair's last finalized price, or `XCHAIN_PRICE_MAX_CHANGE_PER_ROUND` (10%) for XCHAIN/USD, and a larger move publishes at the bound. A pair with no finalized price yet is not clamped.

Moving the median outside the range of the honest submissions requires controlling at least half of a pair's submissions, and even a controlling majority moves the published price at most 25% per round (10% for XCHAIN/USD). A follower that priced the pair itself co-signs the leader's value only when it lies within 5% of the follower's own aggregate over the other validators' submissions; when that set has an even count and the leader itself submitted the pair, within 5% of either of its two middle values, since the leader's median of the full set is one of them or a value between them.

## Cross-Chain Attestation

```mermaid
flowchart TD
    S1["1. REQUEST<br>requestattestation(source_chain, source_action_index, dest_chain)"]
    S2["2. PROPOSE<br>The hub that received the request broadcasts XCHAIN_ATTEST_PROPOSE<br>→ includes attestation_id: '{source_chain}:{action_index}:{dest_chain}'<br>→ any hub may propose, and a request for an id already in flight joins that round"]
    S3["3. PREPARE<br>Validators send XCHAIN_ATTEST_PREPARE<br>→ only validators supporting BOTH chains participate<br>→ collect the majority-floored quorum from the eligible validator subset"]
    S4["4. COMMIT<br>Each hub broadcasts XCHAIN_ATTEST_COMMIT once it holds the PREPARE quorum<br>→ collect the majority-floored quorum of commits"]
    S5["5. FINALIZE<br>Store in attestations table (status='attested')<br>→ emit attestation:finalized event<br>→ SwapTracker auto-progresses matching swaps"]

    S1 --> S2 --> S3 --> S4 --> S5
```

### Confirmation Thresholds

Higher on the lower-hashpower chains to approach Bitcoin-comparable settlement assurance. Per-chain, configurable via `XCHAIN_CONFIRMATIONS_<COIN>`.

| Chain | Required Confirmations |
|---|---|
| Bitcoin | 6 |
| Litecoin | 12 |
| Dogecoin | 60 |

### Supported Chain Pairs

BTC-LTC, BTC-DOGE, LTC-DOGE.

### Per-Chain-Pair Validators

Validators declare which chains they support via the `chains` column. Only validators supporting both chains in a pair participate in attestation consensus. Validators with NULL chains support all chain-pairs (backward compatible).

## Reorg Handling

```mermaid
flowchart TD
    S1["1. REPORT<br>reportreorg(chain, reorg_height, timestamp, old_hash, new_hash)<br>→ old_hash/new_hash = the reporter's observed block hash at reorg_height before and after the reorg<br>→ receiving hub verifies new_hash against its OWN indexer (getblockhashes) before broadcasting"]
    S2["2. ALERT<br>Broadcast REORG_ALERT via gossip (carries the hash pair)"]
    S3["3. CONSENSUS<br>PBFT round: XCHAIN_REORG_PREPARE / XCHAIN_REORG_COMMIT<br>→ from REORG_DIGEST_V2_ACTIVATION, the digest binds reorgId, chain, height, timestamp, and newHash only; oldHash remains on the wire as a well-formedness field, so a Byzantine reporter cannot fragment the round by sending each hub a different oldHash; before the gate, the hash pair stays bound<br>→ each hub co-signs ONLY after its own indexer serves new_hash at reorg_height, within height bounds (&le; own tip, &ge; tip - REORG_MAX_DEPTH) and on the federation network; otherwise it abstains<br>→ quorum agreement = that many independent observations"]
    S4["4. ROLLBACK<br>Hub state cleanup:<br>→ DELETE attestations after reorg timestamp for affected chain<br>→ Mark price_snapshots as 'disputed'"]
    S5["5. NOTIFY<br>Store in reorg_attestations table<br>→ emit reorg:confirmed event"]

    S1 --> S2 --> S3 --> S4 --> S5
```

## Governance

```mermaid
flowchart TD
    S1["1. PROPOSE<br>propose(parameter, current_value, proposed_value, rationale)<br>→ only active validators can propose<br>→ stored in governance_proposals (status='voting')"]
    S2["2. GOSSIP<br>Broadcast GOV_PROPOSE via P2P"]
    S3["3. VOTE<br>vote(proposal_id, vote) [approve/reject]<br>→ stored in governance_votes<br>→ broadcast GOV_VOTE via P2P"]
    S4["4. TALLY<br>Automatic tally every 60 seconds:<br>→ check if voting period (7 days) has ended<br>→ quorum: 50% minimum participation<br>→ approval: 2/3+ of validator set<br>→ broadcast GOV_RESULT via P2P"]
    S5["5. APPLY<br>If passed: emit proposal:passed event<br>→ downstream parameter application"]

    S1 --> S2 --> S3 --> S4 --> S5
```

### Constraints

| Rule | Value |
|---|---|
| Voting period | 7 days (`GOV_VOTING_PERIOD`) |
| Quorum | 50% of active validators |
| Approval threshold | 2/3+ of validator set |
| General param change bounds | Max +50% / −33% |
| Slashing param change bounds | Max +25% / −20%, not in use: the hub refuses every proposal on the two slashing thresholds |
| Cooldown after rejection | 14 days before re-proposing same parameter |

## Reward and Slash System

### Rewards

On each finalized oracle round, `RewardTracker` splits `ORACLE_REWARD_PER_ROUND` (default "10.00000000") XCHAIN equally among the validators who submitted a price, floored to the 8-decimal grid, and records one `validator_rewards` row per validator in the hub database. This ledger is hub-local, for `getRewardHistory` and dashboards: nothing is pushed to the indexer (the `pushvalidatorrewards` rail is retired), and the setting does not change what the chain credits. The rewards a `COLLECT` can claim are the rows the indexer itself derives from on-chain actions (see [COLLECT](../../protocol/actions/collect.md#reward-sources)).

### Slash Detection

Four offense types are monitored:

| Offense | Trigger | Description |
|---|---|---|
| `price_deviation` | >5% from consensus | Submission deviates more than `SLASH_DEVIATION_THRESHOLD` from the finalized price |
| `repeated_deviation` | 3+ in 24 hours | Three or more deviations within a rolling 24-hour window |
| `non_participation` | 30+ missed rounds | `SLASH_MISSED_ROUNDS_THRESHOLD` consecutive rounds without a submission |
| `attestation_divergence` | Diverged body on a `byte_equality` provider | A validator's `ok` PROPOSE body hash differs from the quorum-agreed winner; only `byte_equality` providers are checked, and a `provider_error` report never counts |

Detection is recorded in the `slash_proposals` table for governance review. All four offenses are hub-local: the strongest outcome of a governance vote is `validators.status='suspended'`, which excludes the validator from PBFT rounds and leaves on-chain stake untouched. Stake is burned only when the indexer processes a permissionless SLASH proof of equivocation, which no offense in this table produces. See [Decentralization](decentralization.md) for the three penalty lanes.

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
