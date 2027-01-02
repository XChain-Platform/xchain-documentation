<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# XChain Platform Hub: Database Schema

The hub uses a single MariaDB database (e.g., `XChain_Hub`) for all state. The database and all tables are auto-created on first startup. SQL schema files live in `src/sql/*.sql` and are loaded by `src/db/index.js`.

## Time columns

Every hub time column is `DATETIME`, which does not stop at the year 2038 as `TIMESTAMP` does. The hub's connection pool pins the session time zone to UTC, so every stored and returned time is a UTC literal. A hub upgraded from an older release retypes its existing `TIMESTAMP` columns in place at startup, idempotently, with no operator step.

## Config Tables

| Table | Purpose |
|---|---|
| `configs` | Service configuration parameters per coin/network/module |
| `consensus_state` | PBFT sequence number and view persistence |

### `configs`

Stores connection parameters (hosts, ports, credentials) for all XChain services. Other services poll this table via `getallconfigs` for service discovery.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `coin` | `VARCHAR(16) NOT NULL` | Chain identifier (BTC, LTC, DOGE) |
| `network` | `VARCHAR(16) NOT NULL` | Network (mainnet, testnet, regtest) |
| `module` | `VARCHAR(64) NOT NULL` | Service name (decoder, indexer, explorer, etc.) |
| `param_name` | `VARCHAR(32) NOT NULL` | Parameter name (host, port, db_name, etc.) |
| `param_value` | `TEXT` | Parameter value |
| `write_seq` | `BIGINT UNSIGNED NOT NULL DEFAULT 0` | Greatest PBFT sequence accepted for this key; storage metadata omitted from `getallconfigs` |
| `updated_at` | `DATETIME` | Last modification time |

**Unique key:** `(coin, network, module, param_name)`

At and above `ORDERED_CONFIG_APPLY_ACTIVATION`, a config row accepts an equal or
greater `write_seq`, so overlapping and disjoint committed rounds converge even
when hubs apply them in different orders. Below activation, updates keep the
legacy last-writer behavior. A consensus-state reset that restarts PBFT sequence
numbers must also clear the config rows or their `write_seq` values, otherwise
the retained rows can refuse new lower sequences.

### `consensus_state`

Persists PBFT state so validators resume at the correct sequence after restart.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `key_name` | `VARCHAR(64) NOT NULL UNIQUE` | State key (e.g., `seq`, `view`) |
| `value` | `TEXT NOT NULL` | State value |
| `updated_at` | `DATETIME` | Last modification time |

## Validator Tables

| Table | Purpose |
|---|---|
| `validators` | Active validator registry with Ed25519 pubkeys |
| `p2p_peers` | Known P2P peers and last-seen timestamps |

### `validators`

Registered validators participating in consensus, oracle rounds, and cross-chain attestation.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `signing_pubkey` | `CHAR(64) NOT NULL UNIQUE` | Ed25519 public key (hex) |
| `addr` | `VARCHAR(255) NOT NULL` | Validator address |
| `status` | `ENUM('active','suspended','removed')` | Current status (default: `active`) |
| `created_at` | `DATETIME` | Registration time |
| `updated_at` | `DATETIME` | Last modification time |

### `p2p_peers`

Tracks known peers in the gossip network for reconnection and discovery.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `addr` | `VARCHAR(255) NOT NULL UNIQUE` | Peer address (host:port) |
| `validator_id` | `VARCHAR(255) NOT NULL` | Associated validator identifier |
| `last_seen_at` | `DATETIME NULL` | Last successful communication |
| `is_seed` | `TINYINT(1)` | Whether this is a seed node (default: 0) |
| `created_at` | `DATETIME` | First discovery time |
| `updated_at` | `DATETIME` | Last modification time |

## Oracle Tables

| Table | Purpose |
|---|---|
| `oracle_submissions` | Per-validator price submissions per round |
| `price_snapshots` | Finalized oracle prices after PBFT consensus (cross-chain unified view) |
| `archive_price_tombstones` | Keys a source-chain retraction deleted from `price_snapshots` after an ANCHOR archive had carried them, owed to the next archive (hub-local, not mirrored) |
| `oracle_prices` | User TOKEN/FIAT oracle prices (PRICE v1) with 24-hour lock window |
| `price_ingest_watermarks` | Per-source-chain fence rejecting stale price pushes after a retraction |
| `oracle_published_rounds` | At-most-once marker for PRICE v0 round broadcasts: intent is recorded before the send, completion after it |

### `price_ingest_watermarks`

One row per source chain, recording how far the hub has processed that chain's price retractions. It is the ingest fence: after a rollback, a late push from the orphaned range must not be accepted just because it arrives after the retraction did.

| Column | Type | Description |
|---|---|---|
| `source_chain` | `VARCHAR(10) NOT NULL` | Primary key: `BTC`, `LTC`, or `DOGE` |
| `retraction_generation` | `BIGINT NOT NULL` | Highest source-chain rollback generation whose retraction the hub has processed |
| `from_action_index` | `BIGINT NOT NULL` | Lower bound of that generation's orphaned range |
| `updated_at` | `DATETIME` | Last update |

A push is rejected at ingest when its `push_generation` is at or below `retraction_generation` **and** its `action_index` is at or above `from_action_index`, which is exactly the already-retracted range.

**Resetting an indexer DB means clearing that chain's row here.** A rebuilt indexer starts its rollback-generation counter over at 0 and, after replay, covers the same action indices again, so every price push it sends matches the rejection condition above and that chain's price rail stops (along with the native-fee and XCHAIN/USD path that reads prices). `xchain-node reset xchain-indexer` clears the row for the chain it resets; an indexer reset performed by hand needs `DELETE FROM price_ingest_watermarks WHERE source_chain = '<CHAIN>';` on the hub DB. The hub logs a warning naming this whenever the fence drops a push, so a missed reset is visible in the hub log rather than silent.

### `oracle_submissions`

Raw price submissions from validators during each oracle round.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `round_number` | `BIGINT NOT NULL` | Oracle round number |
| `coin_pair` | `VARCHAR(20) NOT NULL` | Price pair (BTC/USD, LTC/USD, DOGE/USD) |
| `validator_pubkey` | `CHAR(64) NOT NULL` | Submitting validator's pubkey |
| `price` | `VARCHAR(40) NOT NULL` | Submitted price (8 decimal precision) |
| `sources` | `INT NOT NULL` | Number of price sources used (default: 0) |
| `submitted_at` | `DATETIME` | Submission time |

**Keys:** `(round_number, coin_pair)`, `(validator_pubkey)`

### `price_snapshots`

Finalized price data after PBFT consensus. Cross-chain unified view, populated by either the hub's local PBFT consensus (when running in validator mode) or by `PriceAggregator.receiveValidatedRound()` when an indexer pushes a validated PRICE v0 from any chain. Deduplicated by `round_number` (first valid submission wins).

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `round_number` | `BIGINT NOT NULL` | Oracle round number (= BTC block height) |
| `coin_pair` | `VARCHAR(20) NOT NULL` | Price pair (3 coins × 12 fiats = 36 supported) |
| `price` | `VARCHAR(40)` | Finalized price (8 decimal precision) |
| `reference_block` | `BIGINT NOT NULL` | BTC chain tip when round was triggered (no longer hardcoded to 0) |
| `reference_chain` | `VARCHAR(10) NOT NULL` | Reference chain (default: BTC) |
| `block_timestamp` | `BIGINT NOT NULL` | Block timestamp of reference (default: 0) |
| `validator_count` | `INT NOT NULL` | Number of validators in consensus |
| `consensus_round` | `INT` | Consensus round number (default: 1) |
| `consensus_proof` | `TEXT NOT NULL` | Serialized consensus proof; JSON array of `{pubkey, sig}` for PRICE v0 |
| `status` | `ENUM('finalized','skipped','disputed')` | Round outcome |
| `source_chain` | `VARCHAR(10) NOT NULL` | Chain that carried the PRICE v0 tx (audit/diagnostics, default: DOGE) |
| `source_action_index` | `BIGINT` | Action index of the PRICE v0 tx on source_chain (NULL for hub-finalized) |
| `batch_seq` | `BIGINT UNSIGNED` | ANCHOR v1 archive batch that carried this row; hub-side only, NULL = still owed to an archive |
| `archived_status` | `VARCHAR(20)` | `status` the archive carried; hub-side only |
| `archived_batch_block_time` | `BIGINT` | `batch_block_time` the archive carried; hub-side only |
| `archived_proof_sha` | `CHAR(64)` | `SHA2(consensus_proof, 256)` the archive carried; hub-side only |
| `created_at` | `DATETIME` | Record creation time |

The table is mutated in place (a skipped row upgrades, a v0 row takes a batch proof, `batch_block_time` is stamped late, a finalized row flips to disputed), so a stamped row is pending for the archive again whenever its status, `batch_block_time` or proof digest no longer equals what the archive carried.

**Unique key:** `(round_number, coin_pair)`  
**Keys:** `(coin_pair, reference_block)`, `(coin_pair, block_timestamp)`, `(status)`, `(source_chain)`

### `archive_price_tombstones`

Hub-side only record of the `(round_number, coin_pair)` keys a source-chain retraction deleted from `price_snapshots` after an ANCHOR archive had already carried them, so recovery can delete the key a replayed batch would otherwise resurrect. Filled immediately before the delete; never mirrored to indexers.

| Column | Type | Description |
|---|---|---|
| `round_number` | `BIGINT NOT NULL` | Oracle round of the deleted row |
| `coin_pair` | `VARCHAR(20) NOT NULL` | Price pair of the deleted row |
| `batch_seq` | `BIGINT UNSIGNED` | ANCHOR v1 archive batch that carried the tombstone; NULL = still owed |
| `created_at` | `DATETIME` | Record creation time |

**Primary key:** `(round_number, coin_pair)`

### `oracle_prices`

User TOKEN/FIAT oracle prices published via PRICE v1. Cross-chain aggregated by `PriceAggregator.receiveOraclePrice()` from all chains' indexers. Enforces 24-hour price lock window via `effective_at` column.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `source_address` | `VARCHAR(100) NOT NULL` | Oracle operator's address (PRICE v1 SOURCE) |
| `source_chain` | `VARCHAR(10) NOT NULL` | Chain on which the PRICE v1 tx was published |
| `coin` | `VARCHAR(10) NOT NULL` | Token's chain (BTC/LTC/DOGE) |
| `tick` | `VARCHAR(50) NOT NULL` | Token name (e.g. PEPECASH) |
| `fiat` | `VARCHAR(10) NOT NULL` | Fiat currency code (USD, JPY, EUR, etc.) |
| `value` | `VARCHAR(250) NOT NULL` | Price as decimal string |
| `fee` | `VARCHAR(250)` | Oracle usage fee as decimal (e.g. `0.01` = 1%) |
| `memo` | `VARCHAR(250)` | Optional description |
| `block_time` | `BIGINT UNSIGNED NOT NULL` | block_time of the publishing tx |
| `effective_at` | `BIGINT UNSIGNED NOT NULL` | When this price takes effect (`block_time` for first broadcast, `block_time + 86400` for updates) |
| `action_index` | `BIGINT UNSIGNED NOT NULL` | action_index of the PRICE v1 tx on source_chain |
| `created_at` | `DATETIME` | Record creation time |

**Unique key:** `(source_chain, action_index)` (dedup)  
**Keys:** `(source_address, coin, tick, fiat)`, `(coin, tick, fiat, effective_at)`, `(source_chain)`

### `oracle_published_rounds`

The durable at-most-once marker for PRICE v0 round broadcasts, written by `OraclePublisher`. It records broadcast intent *before* the send and completion *after* it, so a restart never re-broadcasts a round it already paid for. `sent_at`, not `txid`, is the authoritative published signal: a broadcaster can legitimately return no txid. A round left with intent only (`sent_at` NULL) is a crash between the two writes, and startup **quarantines** it rather than re-sending it, because the on-chain outcome is unknown; the operator confirms it and replays by hand.

| Column | Type | Description |
|---|---|---|
| `round` | `BIGINT NOT NULL` | Primary key: PRICE v0 round id; each round keeps its own row, while every round in one batch carries that batch broadcast's txid, so one broadcast covers many rounds |
| `txid` | `VARCHAR(80)` | DOGE txid of the PRICE tx (NULL until confirmed, and may stay NULL if the broadcaster returns none) |
| `intent_at` | `DATETIME DEFAULT CURRENT_TIMESTAMP` | When broadcast intent was durably recorded, before the send |
| `sent_at` | `DATETIME NULL` | When the broadcast completed; NULL means intent only |

**Key:** `idx_sent (sent_at)`

## Cross-Chain Tables

| Table | Purpose |
|---|---|
| `attestations` | Cross-chain action attestation records |
| `swap_records` | SWAP lifecycle tracking |
| `reorg_attestations` | Confirmed blockchain reorg events |
| `cross_chain_matches` | PBFT-finalized DEX order match records (dispatch to indexers via hub-DB mirror) |
| `cross_chain_calls` | PBFT-finalized XCALL dispatch and result records (relay to indexers via hub-DB mirror) |
| `bridge_transfers` | PBFT-finalized bridge transfer records: one signed row per confirmed lock or burn, carrying `tick`, `decimals` and `amount`, from which the destination indexer injects the XBRIDGE settle leg (mirror to indexers) |
| `policy_snapshots` | PBFT-finalized per-token policy snapshots (allow list, block list, tick sleep) a destination chain materializes onto a bridged copy. Append-only, latest-wins by `policy_seq`, on the `state_checkpoints` terms (mirror to indexers) |
| `list_snapshots` | PBFT-finalized shared-list snapshot records: one signed row per finalized list version, carrying the three per-chain admission columns (mirror to indexers once the shared-list consumer gate arms) |
| `remote_token_snapshots` | PBFT-finalized remote token facts (tick, decimals, owner) pinned at a `snapshot_block`, one signed row per finalized fact; mirrored to indexers, which read the pinned remote token for cross-chain orders. From `remote_token_admission_activation` (keyed on the row's BTC `snapshot_block`) a row also carries a signed `admit_block_btc` / `admit_block_ltc` / `admit_block_doge` admission map stamped from the hub's admission tips |

### `attestations`

Cross-chain action attestations verified by PBFT consensus. Each attestation confirms that an action on one chain is valid and can be recognized on another.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `attestation_id` | `VARCHAR(100) NOT NULL UNIQUE` | Format: `SOURCE:ACTION_INDEX:DEST` |
| `source_chain` | `VARCHAR(10) NOT NULL` | Originating chain (BTC, LTC, DOGE) |
| `source_action_index` | `BIGINT NOT NULL` | Action index on source chain |
| `dest_chain` | `VARCHAR(10) NOT NULL` | Destination chain |
| `confirmations` | `INT NOT NULL` | Confirmation count (default: 0) |
| `status` | `ENUM('pending','attested','rejected','expired')` | Attestation status (default: `pending`) |
| `validator_count` | `INT NOT NULL` | Number of validators in quorum (default: 0) |
| `consensus_proof` | `TEXT` | Serialized consensus proof |
| `created_at` | `DATETIME` | Record creation time |
| `updated_at` | `DATETIME` | Last modification time |

**Keys:** `(source_chain, source_action_index)`, `(status)`

### `swap_records`

Tracks cross-chain SWAP lifecycle from initiation through settlement.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `source_chain` | `VARCHAR(10) NOT NULL` | Source chain |
| `source_action_index` | `BIGINT NOT NULL` | Source action index |
| `dest_chain` | `VARCHAR(10) NOT NULL` | Destination chain |
| `dest_action_index` | `BIGINT` | Destination action index (set on execution) |
| `attestation_id` | `VARCHAR(100)` | Linked attestation ID |
| `status` | `ENUM('initiated','attested','executed','settled','failed')` | SWAP status (default: `initiated`) |
| `created_at` | `DATETIME` | Record creation time |
| `updated_at` | `DATETIME` | Last modification time |

**Unique key:** `(source_chain, source_action_index)`  
**Keys:** `(status)`, `(attestation_id)`

### `reorg_attestations`

Records confirmed blockchain reorganization events that have been acknowledged by PBFT consensus. Used to roll back affected attestations and price data.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `reorg_id` | `VARCHAR(100) NOT NULL UNIQUE` | Unique reorg identifier |
| `source_chain` | `VARCHAR(10) NOT NULL` | Chain where reorg occurred |
| `reorg_height` | `BIGINT NOT NULL` | Block height of the reorg |
| `reorg_timestamp` | `BIGINT NOT NULL` | Timestamp of the reorg |
| `affected_chains` | `TEXT` | Chains affected by rollback |
| `validator_count` | `INT NOT NULL` | Number of validators in quorum (default: 0) |
| `consensus_proof` | `TEXT` | Serialized consensus proof |
| `status` | `ENUM('confirmed','rejected')` | Reorg acknowledgment status (default: `confirmed`) |
| `created_at` | `DATETIME` | Record creation time |

**Keys:** `(source_chain)`, `(status)`

### `cross_chain_matches`

PBFT-finalized DEX order match records. Each row represents a single fill between two orders (one on each chain). The `id` column doubles as the mirror cursor (`since_id`) used by indexers to stream new rows; rows are append-only. A match may be retracted (e.g. after a reorg) by a follow-up row with `status = 'retracted'`; indexers apply rows in `id` order.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT UNSIGNED AUTO_INCREMENT` | Mirror cursor (since_id) and primary key |
| `match_id` | `VARCHAR(80) NOT NULL UNIQUE` | Deterministic hash of both order refs and `snapshot_block` |
| `snapshot_block` | `BIGINT UNSIGNED NOT NULL` | BTC-anchored block; selects the cross_chain validator set for signature verification |
| `network` | `VARCHAR(20) NOT NULL` | mainnet / testnet / regtest; signed into the canonical so a match cannot settle off-network |
| `a_chain` | `VARCHAR(10) NOT NULL` | Canonical-lower side chain (e.g. BTC) |
| `a_action_index` | `BIGINT UNSIGNED NOT NULL` | Action index of the order on side A's chain |
| `a_kind` | `VARCHAR(10) NOT NULL` | `swap` (full single-fill) or `order` (partial-fillable); default `swap` |
| `a_tick` | `VARCHAR(255)` | Token symbol on side A; NULL = native coin |
| `a_amount` | `VARCHAR(250) NOT NULL` | Fill amount settled in this match |
| `a_filled_before` | `VARCHAR(250) NOT NULL` | Side A's cumulative committed fill before this match (default `0`) |
| `a_ownership` | `TINYINT(1) NOT NULL` | Ownership flag (default 0) |
| `a_payout_addr` | `VARCHAR(255) NOT NULL` | Side A's receive address on side B's chain |
| `b_chain` | `VARCHAR(10) NOT NULL` | Canonical-higher side chain (e.g. LTC) |
| `b_action_index` | `BIGINT UNSIGNED NOT NULL` | Action index of the order on side B's chain |
| `b_kind` | `VARCHAR(10) NOT NULL` | `swap` or `order`; default `swap` |
| `b_tick` | `VARCHAR(255)` | Token symbol on side B; NULL = native coin |
| `b_amount` | `VARCHAR(250) NOT NULL` | Fill amount settled in this match |
| `b_filled_before` | `VARCHAR(250) NOT NULL` | Side B's cumulative committed fill before this match (default `0`) |
| `b_ownership` | `TINYINT(1) NOT NULL` | Ownership flag (default 0) |
| `b_payout_addr` | `VARCHAR(255) NOT NULL` | Side B's receive address on side A's chain |
| `effective_time` | `BIGINT UNSIGNED NOT NULL` | Wall-clock instant at which indexers apply this match (shared clock across chains) |
| `finalizing_view` | `INT NOT NULL` | PBFT view the round finalized at (signed into the EQUIV canonical; default 0) |
| `validator_signatures` | `TEXT NOT NULL` | JSON array of `{pubkey, sig}` over the canonical match, meeting the `cross_chain` quorum at `snapshot_block`: stake-weighted and source-deduped at/above `STAKE_WEIGHTED_QUORUM_ACTIVATION`, otherwise the legacy `max(2f+1, ceil((N+1)/2))` signer count |
| `status` | `VARCHAR(20) NOT NULL` | `finalized` or `retracted` (default `finalized`) |
| `batch_root` | `VARCHAR(64)` | Retained for rows stamped by the retired XDEXANCHOR audit publisher |
| `anchor_txid` | `VARCHAR(64)` | DOGE ANCHOR txid (ANCHOR v1 archive back-fill; legacy XDEXANCHOR rows too) |
| `batch_seq` | `BIGINT UNSIGNED` | ANCHOR v1 archive batch this match was published in (hub-side only) |
| `archived_status` | `VARCHAR(20)` | Match status at last archive publish (a later retraction re-archives the row) |
| `created_at` | `DATETIME NOT NULL` | Record creation time |

**Keys:** `(match_id)` unique, `(snapshot_block)`, `(a_chain, a_action_index)`, `(b_chain, b_action_index)`, `(effective_time)`, `(status)`

### `cross_chain_calls`

PBFT-finalized XCALL dispatch and result records. Each XCALL produces two rows in this table (one per `phase`): a `dispatch` row that target-chain indexers apply to inject the call, and a `result` row that source-chain indexers apply to fire the requester's callback. The `id` column is both the mirror cursor (`since_id`) and the indexers' deterministic injection-order key.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT UNSIGNED AUTO_INCREMENT` | Mirror cursor (since_id) and injection-order key; primary key |
| `call_id` | `VARCHAR(80) NOT NULL` | Deterministic identifier derived from the source-chain VM run |
| `phase` | `VARCHAR(10) NOT NULL` | `dispatch` or `result` |
| `snapshot_block` | `BIGINT UNSIGNED NOT NULL` | BTC-anchored block; selects the cross_chain validator set for signature verification |
| `network` | `VARCHAR(20) NOT NULL` | mainnet / testnet / regtest; signed into the canonical |
| `source_chain` | `VARCHAR(10) NOT NULL` | Chain where the XCALL v0 request originated |
| `source_action_index` | `BIGINT UNSIGNED NOT NULL` | On-chain XCALL v0 action index (retraction key) |
| `source_contract_index` | `BIGINT UNSIGNED NOT NULL` | Requesting contract's action index on the source chain |
| `target_chain` | `VARCHAR(10) NOT NULL` | Chain where the call is executed |
| `target_contract_index` | `BIGINT UNSIGNED NOT NULL` | Target contract's action index on the target chain |
| `method` | `VARCHAR(64) NOT NULL` | Contract method being called |
| `params_json` | `TEXT NOT NULL` | JSON array of string params (SHA-256'd into the canonical) |
| `gas_limit` | `BIGINT UNSIGNED NOT NULL` | Caller-funded target-side gas ceiling |
| `cross_hops` | `INT NOT NULL` | Ping-pong recursion bound signed into the canonical (default 0) |
| `effective_time` | `BIGINT UNSIGNED NOT NULL` | Apply at first block_time >= this value (dispatch: target chain; result: source chain) |
| `finalizing_view` | `INT NOT NULL` | PBFT view the round finalized at (signed into the EQUIV canonical; default 0) |
| `status` | `VARCHAR(20) NOT NULL` | Row lifecycle: `finalized` or `retracted` (default `finalized`) |
| `result_status` | `VARCHAR(20)` | Result phase only: `ok`, `reverted`, `out_of_gas`, `no_contract`, `not_callable`, `payload_too_large`, or `error` |
| `return_payload_b64` | `TEXT` | Result phase only; base64 return value (SHA-256'd into the canonical) |
| `validator_signatures` | `TEXT NOT NULL` | JSON array of `{pubkey, sig}` Ed25519 signatures over the phase canonical, meeting the `cross_chain` quorum at `snapshot_block`: stake-weighted and source-deduped at/above `STAKE_WEIGHTED_QUORUM_ACTIVATION`, otherwise the legacy `max(2f+1, ceil((N+1)/2))` signer count |
| `batch_seq` | `BIGINT UNSIGNED` | ANCHOR archive batch this row was committed in (hub-side only) |
| `archived_status` | `VARCHAR(20)` | Status at archive publish; a drift re-archives the row (hub-side only) |
| `anchor_txid` | `VARCHAR(80)` | DOGE ANCHOR txid of the archiving transaction (hub-side audit; not mirrored) |
| `created_at` | `DATETIME NOT NULL` | Record creation time |

**Unique key:** `(call_id, phase)`. **Keys:** `(source_chain, source_action_index)`, `(target_chain, phase)`, `(effective_time)`, `(status)`, `(batch_seq)`

## External Attestation Tables

| Table | Purpose |
|---|---|
| `attest_published_requests` | Durable at-most-once broadcast marker for legacy, pre-mirror ATTEST v1 response publishes |
| `attest_published_batches` | Durable at-most-once broadcast marker for the periodic ATTEST v5/v6 response batch, one row per window |
| `attestation_fetch_cache` | Per-request cache of a validator's own provider-fetch outcome, so a retry doesn't pay for the same fetch twice |

These tables back external attestations for Bitcoin contracts. Validators fetch from a governance-approved provider and gossip proposals to a PBFT-style quorum. The signed answer and effective time are written to `attestation_responses`; the hub mirror delivers them to the Bitcoin indexer, which applies the answer at the first block reaching that time. A Dogecoin v5/v6 batch records the answer on-chain, never Bitcoin. At and after the contract-request-refusal height, a Litecoin or Dogecoin contract request is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. Accepted requests that later expired are historical behavior below that height. The v3/v4 relay wire format is not in use. These tables are unrelated to the `attestations` table under Cross-Chain Tables, which records cross-chain *action* confirmations. See [response delivery](../../protocol/actions/attest.md#response-delivery-and-dogecoin-recording).

### `attest_published_requests`

The restart-surviving half of the at-most-once guard around `AttestationPublisher`'s legacy broadcast of a finalized ATTEST v1 response below `ATTEST_RESPONSE_MIRROR_ACTIVATION`. Mirror-era requests do not use this table because they have no per-response transaction. For the legacy path, the indexer's pending-request set is the first double-broadcast guard, but an accepted-but-unmined response is still pending there and reads exactly like a request that was never sent, so it cannot stand alone across a restart. This table closes that gap: broadcast intent is recorded here *before* the send, past every remaining no-send exit, and confirmed (`sent_at` + `txid`) after it. `sent_at`, not `txid`, is the authoritative "already broadcast" signal, since a broadcaster can legitimately return no txid. A row left with intent only after a restart is quarantined for an operator to verify on-chain and replay by hand, rather than re-broadcast automatically, because whether the response actually landed is unknown. Same pattern as `oracle_published_rounds` and `anchor_published_checkpoints`.

| Column | Type | Description |
|---|---|---|
| `request_id` | `VARCHAR(80) NOT NULL` | Legacy ATTEST v1 request id; one pre-mirror response broadcast per request |
| `txid` | `VARCHAR(80)` | BTC txid of the ATTEST response tx; NULL until confirmed, and may stay NULL if the broadcaster returns none |
| `intent_at` | `DATETIME DEFAULT CURRENT_TIMESTAMP` | When broadcast intent was durably recorded, before the send |
| `sent_at` | `DATETIME NULL` | When the broadcast completed; authoritative at-most-once marker. NULL means intent only |

**Primary key:** `(request_id)`. **Key:** `idx_sent (sent_at)`

### `attest_published_batches`

The same at-most-once guard as `attest_published_requests`, one level up: it marks the periodic batch that carries a window of finalized responses, rather than a single response. It is a table and not the publisher's buffer file on purpose, because the batch is a money-bearing broadcast on the operator's one Dogecoin wallet, and the buffer lives on the very disk whose exhaustion makes a post-broadcast rewrite fail. A restart reads this back before publishing anything, so a crash between the send and its marker costs an operator check rather than a second fee.

Keyed on `(network, window_start)` rather than on a batch identifier, because the window is the unit of coverage and the batch key is derived from the window bounds, so keying on one is keying on the other. The window is one hour, aligned to the unix hour, and frozen as a protocol constant: those bounds are what the batch key derives from and what the quorum signs, so two hubs on different cadences do not simply publish on two schedules, they propose batches no peer can co-sign. A window with no finalized responses publishes nothing and receives a `skipped` marker; a window with responses publishes one batch under the normal election rule. A skipped window inside the catch-up horizon is checked again on every sweep, so a late response removes the marker and makes the window eligible for publication. A v5 head with `row_count` zero remains valid if one lands, including one produced by an older hub. This policy means a chain-only node can reconstruct every published response but can no longer prove that an hour without a head was quiet. The hour is deliberately not tied to the PRICE batch window, which is a COUNT OF ROUNDS (`ORACLE_BATCH_WINDOW_ROUNDS`, defaulted from a staleness ceiling and settable by an operator) rather than a span of time.

`status` carries the whole state machine. `skipped` means the window was empty on its latest check and is not a coverage gap or quarantine. `intent` is written before the send and means the outcome is unknown; a restart that finds one quarantines that window for an operator rather than republishing, since the transaction may sit in a mempool this hub cannot see. `sent` means this hub has paid for the window. `deadletter` means the content cannot become a batch at all, over the row cap or a body the wire refuses, so the sweep stops retrying it and the content goes to the publisher's append-only dead-letter file. `landed` means a valid, complete batch was found on Dogecoin, and it is authoritative for the whole federation. Before a sweep publishes any pending windows, the publisher makes one range request to the Dogecoin indexer through `getattestbatches`, records matching heads as `landed`, and drops them from that sweep. This chain read fails open: a missing URL, unreachable or older indexer, or malformed answer leaves the normal election and publication path available. The publisher reports these reads through `chainReconcileRuns`, windows resolved by them through `chainReconcileLandedWindows`, and failed reads through `chainReconcileFailures`. A window with no marker is simply unpublished, which is where a window whose signing round found no quorum is deliberately left, since its rows remain in `attestation_responses` and a later attempt rebuilds byte-identical content from them.

**Primary key:** `(network, window_start)`. **Key:** `idx_attest_batch_window (network, status, window_start)`

### `attestation_fetch_cache`

Caches the outcome of this validator's own fetch from an attestation provider for a given ATTEST v0 request. Provider fetches are billed, so without this a retry within the same request's retry window would pay for the identical fetch again; a cache hit returns the earlier recorded outcome (`ok` or `provider_error`) instead of calling the provider a second time. Rows age out on the same retry window the round manager uses and are evicted along with it.

| Column | Type | Description |
|---|---|---|
| `request_id` | `VARCHAR(80) NOT NULL` | ATTEST v1 request id; one billed provider fetch per request per retry window |
| `provider_id` | `VARCHAR(100) NOT NULL` | Provider that was fetched (audit) |
| `status` | `VARCHAR(32) NOT NULL` | `ok` or `provider_error`: the outcome this validator proposed |
| `body` | `LONGBLOB` | Provider response bytes (empty on `provider_error`) |
| `meta` | `MEDIUMTEXT` | Provider meta string (empty on `provider_error`) |
| `model` | `VARCHAR(128)` | Block-pinned fetch model id, for audit |
| `created_at` | `DATETIME DEFAULT CURRENT_TIMESTAMP` | Fetch completion time; rows age out with the retry window |

**Primary key:** `(request_id)`. **Key:** `idx_created (created_at)`

## Governance Tables

| Table | Purpose |
|---|---|
| `governance_proposals` | Parameter change proposals |
| `governance_votes` | Validator votes on proposals |

### `governance_proposals`

Off-chain governance proposals for modifying hub parameters. Proposals have a voting period (default 7 days) and require 2/3+ validator approval.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `proposal_id` | `VARCHAR(100) NOT NULL UNIQUE` | Unique proposal identifier |
| `proposer_pubkey` | `CHAR(64) NOT NULL` | Proposer's Ed25519 pubkey |
| `parameter` | `VARCHAR(100) NOT NULL` | Parameter being changed |
| `current_value` | `TEXT` | Current value of the parameter |
| `proposed_value` | `TEXT NOT NULL` | Proposed new value |
| `rationale` | `TEXT` | Reason for the proposed change |
| `status` | `ENUM('voting','passed','failed','expired')` | Proposal status (default: `voting`) |
| `voting_start` | `DATETIME NOT NULL` | Start of voting period |
| `voting_end` | `DATETIME NOT NULL` | End of voting period |
| `activation_block` | `BIGINT NULL DEFAULT NULL` | Block-anchored activation height for `CAPABILITY_<CAP>_MIN_STAKE` proposals; every hub resolves the threshold for block N as the latest `activation_block <= N`, keeping the capability validator set federation-deterministic. The hub refuses these proposals today. NULL for proposals predating this column or carrying no activation height. |
| `applied_at` | `DATETIME NULL` | When the change was applied (if passed) |
| `created_at` | `DATETIME` | Record creation time |

**Keys:** `(parameter)`, `(status)`

### `governance_votes`

Individual validator votes cast on governance proposals.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `proposal_id` | `VARCHAR(100) NOT NULL` | Proposal being voted on |
| `voter_pubkey` | `CHAR(64) NOT NULL` | Voter's Ed25519 pubkey |
| `vote` | `ENUM('approve','reject')` | Vote cast |
| `signature` | `TEXT NOT NULL` | Ed25519 signature of the vote |
| `created_at` | `DATETIME` | When the vote was cast |

**Unique key:** `(proposal_id, voter_pubkey)`; one vote per validator per proposal

## Incentive Tables

| Table | Purpose |
|---|---|
| `validator_rewards` | Hub-local per-round reward ledger (not a `COLLECT` source) |
| `slash_proposals` | Detected validator misbehavior records |
| `attestation_validator_stats` | Per-validator attestation spot-check outcomes feeding the failure-window slash trigger |

### `attestation_validator_stats`

One row per (validator, spot-checked attestation request): `passed = 1` when the validator's signed response matched the platform's expected answer, `0` when it diverged. The rolling window and threshold decision read live counts from these rows.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `validator_pubkey` | `CHAR(64) NOT NULL` | Validator being spot-checked |
| `provider_id` | `VARCHAR(64) NOT NULL` | Attestation provider the request went to |
| `request_id` | `VARCHAR(128) NOT NULL` | The attestation request checked |
| `block_index` | `BIGINT NOT NULL` | The request's creation block |
| `passed` | `TINYINT(1) NOT NULL` | 1 if the response matched, 0 if it diverged |
| `checked_at` | `DATETIME` | Check time |

**Keys:** unique `(validator_pubkey, request_id)`, `(validator_pubkey, passed)`, `(block_index)`

`block_index` is what keeps the slash trigger reorg-safe: a chain reorg that orphans the request's block deletes the row, so an orphaned failure cannot count toward a slash.

### `validator_rewards`

A hub-local ledger, kept for `getRewardHistory`, `getvalidatorstatus` and dashboards. `RewardTracker` writes one `oracle_round` row per validator for each finalized oracle round (an equal split of `ORACLE_REWARD_PER_ROUND`) plus `anchor_bundle` and `anchor_archive` rows for anchor publishes. Nothing here is pushed to the indexer and the chain mints no oracle round reward, so this table is not a `COLLECT` source: the rewards a `COLLECT` can claim are the rows in the indexer's own `validator_rewards` table (see [COLLECT](../../protocol/actions/collect.md#reward-sources) and the [indexer database](../indexer/database.md)).

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `validator_pubkey` | `CHAR(64) NOT NULL` | Validator's Ed25519 pubkey |
| `round_number` | `BIGINT NOT NULL` | Oracle round that generated the row (the snapshot block for `anchor_bundle`, the batch sequence for `anchor_archive`) |
| `reward_type` | `VARCHAR(20) NOT NULL` | `oracle_round` (default), `anchor_bundle` or `anchor_archive` |
| `amount` | `VARCHAR(40) NOT NULL` | Ledger amount (8 decimal precision) |
| `block_index` | `BIGINT NULL` | Snapshot block an anchor row is recorded against (NULL on `oracle_round` rows) |
| `batch_seq` | `BIGINT NULL` | ANCHOR archive batch associated with this row (NULL when not yet archived) |
| `claimed` | `TINYINT(1) NOT NULL` | Never set by the hub, so it stays at its default of 0; it does not record a payout (default: 0) |
| `created_at` | `DATETIME` | Record creation time |
| `round_qualifier` | `BIGINT NOT NULL` | Part of the ledger key: the snapshot block for `anchor_archive` rows, 0 for every other type (default: 0) |

**Unique key:** `(validator_pubkey, round_number, reward_type, round_qualifier)`. **Keys:** `(validator_pubkey)`, `(round_number)`, `(validator_pubkey, claimed)`, `(batch_seq)`

The `unclaimed_rewards` figure `getvalidatorstatus` returns is the sum of this ledger's rows with `claimed = 0`, a running total of the local ledger and not a balance a `COLLECT` can claim.

### `slash_proposals`

Records detected validator misbehavior for governance review. The offenses recorded here (`price_deviation`, `repeated_deviation`, `non_participation`, `attestation_divergence`) are hub-local: a governance vote can suspend the validator, and on-chain stake is untouched. Stake is burned only when the indexer processes a permissionless SLASH proof of equivocation, which is a separate on-chain path this table does not feed.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `validator_pubkey` | `CHAR(64) NOT NULL` | Offending validator's pubkey |
| `offense_type` | `VARCHAR(30) NOT NULL` | Type: `price_deviation`, `repeated_deviation`, `non_participation`, `attestation_divergence` |
| `round_number` | `BIGINT` | Round where offense occurred (for `attestation_divergence`, a pseudo-round taken from the request id) |
| `evidence` | `TEXT` | Serialized evidence details |
| `status` | `ENUM('pending','approved','rejected','expired')` | Proposal status (default: `pending`) |
| `created_at` | `DATETIME` | Detection time |

**Keys:** `(validator_pubkey)`, `(status)`

## Checkpoint Tables

| Table | Purpose |
|---|---|
| `state_checkpoints` | Quorum-signed per-chain ledger/actions/contract hash snapshots; mirrored to indexers |
| `anchor_published_checkpoints` | Durable at-most-once broadcast marker for the ANCHOR checkpoint publish (hub-local, not mirrored) |
| `anchor_published_archives` | The same at-most-once marker for the ANCHOR archive publish, held per network rather than per batch because a crashed round always rebuilds under a fresh `batch_seq` (hub-local, not mirrored) |
| `snapshot_checkpoints` | Record of which BTC capability snapshot heights have been committed, kept apart from `state_checkpoints` (hub-local, not anchored or mirrored) |
| `capability_snapshots` | Per-block capability validator sets locked at BTC-anchored block boundaries |
| `anchor_reward_attestations` | Quorum-attested ANCHOR publisher rewards; mirrored to indexers |
| `attestation_responses` | Finalized ATTEST responses, written once a round reaches quorum and mirrored to indexers, so a response no longer costs a validator an on-chain transaction. Insert-only; every hub holding the artifact writes its own row, so the id is hub-local |

### `anchor_reward_attestations`

Hub-authored, append-only record of who earned each ANCHOR publish reward. One row is written per attested reward tuple once the publisher-attestation quorum resolves. Mirrored to every indexer through `hub_db_sync` on the same terms as `state_checkpoints`: id-parity `INSERT IGNORE`, never retracted.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT UNSIGNED AUTO_INCREMENT` | Primary key, doubles as the mirror cursor |
| `chain` | `VARCHAR(10) NOT NULL` | Reward's chain (`BTC`/`LTC`/`DOGE`) |
| `network` | `VARCHAR(20) NOT NULL` | `mainnet`, `testnet`, or `regtest` |
| `reward_type` | `VARCHAR(32) NOT NULL` | `anchor_bundle` for a checkpoint bundle (one reward per bundle, whatever the chain count), `anchor_archive` for the match archive |
| `round_reference` | `BIGINT UNSIGNED NOT NULL` | The `checkpoint_seq`, or the match batch sequence for an archive reward |
| `snapshot_block` | `BIGINT UNSIGNED NOT NULL` | BTC block selecting the `oracle_publish` set, and the reward's `block_index` |
| `publisher` | `VARCHAR(64) NOT NULL` | Elected publisher pubkey credited with the reward (lowercase hex) |
| `reward_amount` | `VARCHAR(32) NOT NULL` | **Audit only.** The indexer credits the frozen constant, never this wire value |
| `publisher_attestations` | `TEXT NOT NULL` | JSON `[{pubkey,sig}]`, meeting the `oracle_publish` quorum over the reward canonical at the bundle's snapshot block: stake-weighted and source-deduped at/above `STAKE_WEIGHTED_QUORUM_ACTIVATION`, otherwise the legacy `max(2f+1, ceil((N+1)/2))` signer count (validated per [ANCHOR](../../protocol/actions/anchor.md)) |
| `created_at` | `DATETIME` | Insert time |

**Keys:** unique `(chain, network, reward_type, round_reference, snapshot_block, publisher)`, `(network, snapshot_block)`

Rows are written only after the quorum resolves for an already-finalized checkpoint, so there is nothing to un-finalize: a DOGE reorg cannot un-quorum an attested publish, and a BTC reorg unwinds the derived reward through ordinary block-scoped rollback keyed on `snapshot_block`.

### `state_checkpoints`

Quorum-signed block-level hash checkpoints for each chain. Rows are append-only; a reorged height is superseded by a new row with a higher `checkpoint_seq`. Readers resolve "the" checkpoint for a height as `MAX(checkpoint_seq)`. The `id` column is the mirror cursor (`since_id`) used by the xchain-sync replication layer.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT UNSIGNED AUTO_INCREMENT` | Mirror cursor (since_id) and primary key |
| `chain` | `VARCHAR(10) NOT NULL` | Chain being checkpointed (BTC, LTC, DOGE) |
| `network` | `VARCHAR(20) NOT NULL` | mainnet / testnet / regtest; signed into the canonical |
| `block_index` | `BIGINT UNSIGNED NOT NULL` | Checkpointed block height on `chain` |
| `block_hash` | `VARCHAR(64) NOT NULL` | Chain block hash at `block_index` |
| `ledger_hash` | `VARCHAR(64) NOT NULL` | Indexer `blocks.ledger_hash` (chained) at `block_index` |
| `actions_hash` | `VARCHAR(64) NOT NULL` | Indexer `blocks.actions_hash` (chained) at `block_index` |
| `contract_hash` | `VARCHAR(64) NOT NULL` | Indexer `blocks.contract_hash` (chained) at `block_index` |
| `checkpoint_seq` | `BIGINT UNSIGNED NOT NULL` | Monotonic sequence per `(chain, network)`; replay guard |
| `snapshot_block` | `BIGINT UNSIGNED NOT NULL` | BTC block selecting the `oracle_publish` validator set for signature verification |
| `state_root` | `CHAR(64)` | SPV light-client state root (SMT over balances and stakes); NULL before the CHECKPOINT_COMMITMENT flag-day |
| `state_root_version` | `TINYINT UNSIGNED` | `merkle.js STATE_ROOT_VERSION` the state root was computed under; NULL before flag-day |
| `block_merkle_root` | `CHAR(64)` | SPV per-block content Merkle root; NULL before flag-day |
| `block_merkle_version` | `TINYINT UNSIGNED` | `merkle.js BLOCK_MERKLE_VERSION`; NULL before flag-day |
| `validator_signatures` | `TEXT NOT NULL` | JSON array of `{pubkey, sig}` signatures over the XCHECKPOINT canonical, meeting the `oracle_publish` quorum at the checkpoint's snapshot block: stake-weighted and source-deduped at/above `STAKE_WEIGHTED_QUORUM_ACTIVATION`, otherwise the legacy `max(2f+1, ceil((N+1)/2))` signer count (validated per [ANCHOR](../../protocol/actions/anchor.md)) |
| `anchor_txid` | `VARCHAR(64)` | DOGE ANCHOR txid once published on-chain (hub-side audit only) |
| `batch_seq` | `BIGINT UNSIGNED` | ANCHOR v1 archive batch this checkpoint was published in; hub-side only, NULL = still owed to an archive. The table is append-only, so this column alone marks a published row |
| `created_at` | `DATETIME NOT NULL` | Record creation time |

**Unique key:** `(chain, network, block_index, checkpoint_seq)`. **Keys:** `(chain, network, checkpoint_seq)`

### `snapshot_checkpoints`

Tracks which capability snapshot heights have been committed. It is deliberately separate from `state_checkpoints`: rows here do not enter the state checkpoint cadence, anchoring, mirroring, or follower read paths. Rows are inserted with `INSERT IGNORE`, so a repeated height is a no-op. Hub-local; not mirrored to indexers.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `chain` | `VARCHAR(10) NOT NULL` | Chain of the snapshot height |
| `network` | `VARCHAR(16) NOT NULL` | mainnet / testnet / regtest |
| `block_index` | `BIGINT UNSIGNED NOT NULL` | Snapshot block height |
| `block_hash` | `CHAR(64) NOT NULL` | Block hash at `block_index` |
| `state_root` | `CHAR(64) NOT NULL` | State root committed at the snapshot |
| `state_root_version` | `INT NOT NULL` | Version the state root was computed under |
| `validator_signatures` | `MEDIUMTEXT NOT NULL` | Serialized validator signatures over the snapshot |
| `created_at` | `DATETIME NOT NULL` | Record creation time (default: current time) |

**Unique key:** `uq_snap_ckpt (chain, network, block_index)`

### `anchor_published_checkpoints`

The restart-surviving half of the at-most-once guard around `StateAnchorPublisher`'s DOGE broadcast of an ANCHOR checkpoint. `state_checkpoints.anchor_txid` is stamped only after the broadcast returns, and the existence check used to detect an earlier send resolves txids through mined blocks only, so a crash between an accepted-but-unmined send and that stamp would otherwise leave nothing recording that the DOGE fee was already paid, and the next flush would rebuild and pay for a second anchor. This table closes that gap: broadcast intent is recorded here *before* the send and confirmed (`txid` + `sent_at`) after it, so a restart holds the checkpoint instead of re-spending on it. Same pattern as `oracle_published_rounds` and `attest_published_requests`. Hub-local audit only; deliberately not mirrored to indexers.

| Column | Type | Description |
|---|---|---|
| `chain` | `VARCHAR(10) NOT NULL` | Chain being checkpointed (BTC, LTC, DOGE) |
| `network` | `VARCHAR(20) NOT NULL` | Network (mainnet, testnet, regtest) |
| `checkpoint_seq` | `BIGINT UNSIGNED NOT NULL` | The `state_checkpoints.checkpoint_seq` this marker guards |
| `txid` | `VARCHAR(64)` | DOGE txid once the broadcast returned one; NULL while intent-only |
| `intent_at` | `DATETIME DEFAULT CURRENT_TIMESTAMP` | When broadcast intent was durably recorded, before the send |
| `sent_at` | `DATETIME NULL` | When the broadcast returned a txid; NULL means intent only |

**Primary key:** `(chain, network, checkpoint_seq)`. **Key:** `idx_intent (intent_at)`

### `capability_snapshots`

Records which validators qualified for each capability at a given BTC-anchored block boundary. The hub queries the indexer's `getcapabilityvalidators` RPC and writes one row per qualifying pubkey. All consensus engines read from this table (via `CapabilitySnapshot.getSnapshot()`) to lock the quorum set at a specific block so every hub in the federation sees the same set even as stake drifts mid-round.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT UNSIGNED AUTO_INCREMENT` | Mirror cursor (since_id) and primary key |
| `snapshot_block` | `BIGINT UNSIGNED NOT NULL` | BTC-anchored block boundary this set is locked at |
| `capability` | `VARCHAR(20) NOT NULL` | Capability name (e.g. `cross_chain`) |
| `signing_pubkey` | `VARCHAR(64) NOT NULL` | Ed25519 validator pubkey (64 hex chars) |
| `amount` | `VARCHAR(250) NOT NULL` | Source aggregate active stake at the block (quorum weight under STAKE_WEIGHTED_QUORUM) |
| `source` | `VARCHAR(255) NOT NULL` | Staking address (source) this key signs for; quorum weight is per-source, not per-key. Empty string on pre-activation rows. (default `''`) |
| `created_at` | `DATETIME NOT NULL` | Record creation time |

**Unique key:** `(snapshot_block, capability, signing_pubkey)`. **Keys:** `(capability, snapshot_block)`

## Archive Root Tables

| Table | Purpose |
|---|---|
| `anchor_root_batches` | The exact signed body of each form-2 ANCHOR archive batch, one row per `(network, row_root)`; the anchored rows are offered to indexers as an optional hub-DB mirror table |
| `anchor_root_rows` | The leaves of each stored batch, one row per `(network, row_root, leaf_index)`; the leaves of anchored batches are offered to indexers as an optional hub-DB mirror table |
| `anchor_row_quarantine` | Archive rows the publisher refused to include, kept until they verify again (hub-local, not mirrored) |

### `anchor_root_batches`

At or above `ANCHOR_ROW_ROOT_ACTIVATION` the archive rides the chain as a root and a count, so the rows themselves are kept by hubs and served to anyone who asks. This table holds the batch: its exact signed body and the commitment fields the DOGE ANCHOR action carries. A batch is stored when it is proposed, signed, or fetched from a peer, and a duplicate content address can advance its status but never replaces the stored body.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT UNSIGNED AUTO_INCREMENT` | Mirror cursor (`since_id`); unique, with `(network, row_root)` as the primary key |
| `network` | `VARCHAR(20) NOT NULL` | `mainnet`, `testnet`, or `regtest` |
| `row_root` | `CHAR(64) NOT NULL` | Merkle root of the batch leaves, lowercase hex (`ascii_bin`) |
| `author` | `CHAR(64) NOT NULL` | Pubkey of the leader that authored the batch |
| `batch_seq` | `BIGINT UNSIGNED NOT NULL` | Batch sequence number the leader assigned |
| `row_count` | `INT UNSIGNED NOT NULL` | Number of leaves the root commits to |
| `match_count` | `INT UNSIGNED NOT NULL` | Number of those leaves that are cross-chain matches |
| `body_json` | `LONGTEXT NOT NULL` | The exact signed body, stored byte for byte (`utf8mb4_bin`) |
| `status` | `ENUM NOT NULL` | `proposed`, `signed`, `anchored` or `abandoned` |
| `anchor_txid` | `CHAR(64) NULL` | DOGE ANCHOR txid once known |
| `doge_block` | `BIGINT UNSIGNED NULL` | DOGE block that mined the anchor, once known |
| `created_at` | `DATETIME NOT NULL` | Insert time |
| `updated_at` | `DATETIME NOT NULL` | Last status change |

**Primary key:** `(network, row_root)`. **Keys:** unique `uq_anchor_root_batch_id (id)`, `idx_anchor_root_status (network, status, updated_at)`, `idx_anchor_root_author_batch (network, author, batch_seq)`

Status only moves forward: an anchored batch is terminal, and only an unanchored `proposed` batch can be abandoned. The transition to `anchored` re-issues the batch row and its leaves under fresh ids in one transaction, so a mirror paging by `id` is never served an id lower than one it already holds. Only anchored batches are offered to mirrors.

**Optional mirror table.** `anchor_root_batches` and `anchor_root_rows` are served only to a hub-DB mirror consumer that names them on its subscribe URL (`/hub-db/subscribe?optional=anchor_root_batches,anchor_root_rows`). A hub that offers them lists them under `optional_tables` in its ready frame and answers `/hub-db/snapshot/anchor_root_batches` and `/hub-db/snapshot/anchor_root_rows`. A hub that does not offer them leaves them out of its ready frame and does not serve their snapshot pages, so a consumer reads that absence and drains the other tables as usual, and the tables are absent from that hub's mirror feed. A consumer that asks for nothing gets the stream it always did, so offering these tables does not change the hub schema version.

### `anchor_root_rows`

One row per leaf of a stored batch: the row the archive commits to, with the hash that joins it to the Merkle root. Written in the same transaction as its batch, with `INSERT IGNORE` so a repeated leaf is a no-op. The public rows and proof routes read this table.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT UNSIGNED AUTO_INCREMENT` | Mirror cursor (`since_id`); unique |
| `network` | `VARCHAR(20) NOT NULL` | `mainnet`, `testnet`, or `regtest` |
| `row_root` | `CHAR(64) NOT NULL` | Root of the batch this leaf belongs to |
| `leaf_index` | `INT UNSIGNED NOT NULL` | Position of the leaf in the batch |
| `kind` | `VARCHAR(32) NOT NULL` | Archive row kind (for example `matches`, `calls`, `rewards`, `state_checkpoints`) |
| `row_key` | `VARCHAR(512) NOT NULL` | The row's natural key within its kind (`utf8mb4_bin`) |
| `row_json` | `LONGTEXT NOT NULL` | The row as committed, byte for byte (`utf8mb4_bin`) |
| `leaf_hash` | `CHAR(64) NOT NULL` | Leaf hash the Merkle root is built from, lowercase hex |

**Primary key:** `(network, row_root, leaf_index)`. **Keys:** unique `uq_anchor_root_row_id (id)`, `idx_anchor_root_row_key (network, kind, row_key)`

Mirrors receive only the leaves of anchored batches, after the batch row they belong to.

### `anchor_row_quarantine`

Hub-local record of archive rows the publisher refused to include. Before it proposes a legacy body or a row root, the archive builder verifies every selected row against local state. A row that fails deterministically (signature quorum, policy hash or row shape) is written here and dropped from the archive, so one malformed row cannot hold the page limit and block valid rows; the rest still publish. A timing condition such as an unheld row, a superseded checkpoint or a temporary cap does not quarantine a row. Not mirrored to indexers.

| Column | Type | Description |
|---|---|---|
| `network` | `VARCHAR(32) NOT NULL` | `mainnet`, `testnet`, or `regtest` |
| `kind` | `VARCHAR(32) NOT NULL` | Archive row kind |
| `row_key` | `VARCHAR(512) NOT NULL` | The refused row's natural key |
| `row_hash` | `CHAR(64) NOT NULL` | SHA-256 of the refused row as it was seen |
| `reason` | `VARCHAR(1024) NOT NULL` | Why the row was refused |
| `first_seen` | `DATETIME NOT NULL` | First refusal (default: now) |
| `last_seen` | `DATETIME NOT NULL` | Latest refusal or reverification (default: now) |
| `attempts` | `INT UNSIGNED NOT NULL` | Times the row has been refused (default: 1) |
| `released_at` | `DATETIME NULL` | When the row verified again; NULL while quarantined |

**Primary key:** `(network, kind, row_key)`. **Key:** `idx_anchor_row_quarantine_due (network, released_at, last_seen)`

A repeat refusal updates the row in place, bumps `attempts` and clears `released_at`. A row still quarantined after six hours is reverified and released automatically when it passes. Selection queries for the archive skip rows with an open entry. Read the open entries with `GET /anchor/quarantine` (see [Archive row quarantined or backlog not draining](operations.md#archive-row-quarantined-or-backlog-not-draining)); do not edit the table or release a row by hand.

## Validator State Tables

| Table | Purpose |
|---|---|
| `validator_capabilities` | Per-validator capability qualification and self-test status (local hub view) |

### `validator_capabilities`

Tracks the current qualification and self-test status of each capability for this hub's local validator identity. One row per `(signing_pubkey, capability)` pair. Updated after each stake poll and self-test cycle. This is a local bookkeeping table; it is not mirrored to other hubs.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `signing_pubkey` | `CHAR(64) NOT NULL` | Ed25519 signing pubkey (64 hex chars) |
| `capability` | `ENUM('price','cross_chain','oracle_publish','attestation','full_node') NOT NULL` | Capability being tracked |
| `qualified` | `TINYINT(1) NOT NULL` | Stake amount meets `min_stake[capability]` (default 0) |
| `self_test_ok` | `TINYINT(1) NOT NULL` | Latest `selfTest()` passed (default 0) |
| `enabled` | `TINYINT(1) NOT NULL` | Operator has not opted out via `DISABLED_CAPABILITIES` (default 1) |
| `self_test_at` | `DATETIME NULL` | When the self-test was last run |
| `self_test_msg` | `VARCHAR(255)` | Failure reason from the most recent self-test (NULL on success) |
| `qualified_at_block` | `BIGINT UNSIGNED NULL` | On-chain block where qualification was last computed |
| `created_at` | `DATETIME` | Record creation time |
| `updated_at` | `DATETIME` | Last modification time (auto-updated) |

**Unique key:** `(signing_pubkey, capability)`. **Keys:** `(qualified, capability)`, `(self_test_ok, capability)`, `(enabled, capability)`

## Telemetry Tables

| Table | Purpose |
|---|---|
| `telemetry_pings` | Anonymous installation and heartbeat events from xchain-node installs |

### `telemetry_pings`

Stores anonymous telemetry events submitted by `xchain-node` installs. The connecting IP is never stored; only a keyed HMAC-SHA256 hash is retained (using `TELEMETRY_IP_SALT`) to count distinct sources without logging identifiable data.

| Column | Type | Description |
|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | Primary key |
| `install_id` | `CHAR(36) NOT NULL` | Anonymous UUID generated once per xchain-node installation |
| `country` | `CHAR(2)` | Two-letter country code derived from the connecting IP at ingest; the raw IP is then discarded |
| `region` | `VARCHAR(16)` | Subdivision/state code, best-effort and often NULL, paired with country |
| `ip_hash` | `CHAR(64)` | Keyed HMAC-SHA256(`TELEMETRY_IP_SALT`, ip); counts distinct sources without storing the IP |
| `node_version` | `VARCHAR(32)` | xchain-node version string |
| `os_platform` | `VARCHAR(32)` | `os.platform()` result (linux, darwin, win32) |
| `os_release` | `VARCHAR(64)` | `os.release()` result |
| `arch` | `VARCHAR(16)` | `os.arch()` result (x64, arm64) |
| `docker_version` | `VARCHAR(32)` | Docker engine version (best-effort) |
| `modules` | `JSON` | Array of `{module, coin, network, version, running}` objects |
| `event` | `VARCHAR(24)` | Event type: `install`, `update`, `start`, or `heartbeat` |
| `created_at` | `DATETIME` | Record creation time |

**Keys:** `(install_id)`, `(country)`, `(ip_hash)`, `(created_at)`

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
