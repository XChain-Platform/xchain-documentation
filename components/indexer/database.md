<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain Platform Indexer: Database Schema

The indexer uses two separate MariaDB databases.

## Decoder Database (Read-Only)

Database name format: `XChain_{CHAIN}_{NETWORK}_Decoder` (e.g., `XChain_BTC_Mainnet_Decoder`)

The indexer reads decoded transaction data and block information from this database. It never writes to it.

## Indexer Database (Read-Write)

Database name format: `XChain_{CHAIN}_{NETWORK}_Indexer` (e.g., `XChain_BTC_Mainnet_Indexer`)

The indexer creates and manages all tables in this database. SQL schema files live in `src/sql/*.sql` and are loaded by `src/db/index.js` to initialize the database on first startup. Tables are organized into several categories:

### Core Tables

| Table | Purpose |
|---|---|
| `blocks` | Block metadata: block_index, block_time, ledger hash, actions hash |
| `transactions` | Transaction records: tx_index, tx_hash, source, block_index |
| `actions` | All processed actions: action_index, tx_index, action type, block_index |

### Ledger Tables

| Table | Purpose |
|---|---|
| `credits` | Token credits (incoming amounts) |
| `debits` | Token debits (outgoing amounts) |
| `escrows` | Token escrows (held amounts for DEX orders, swaps) |
| `balances` | Computed address balances per token (derived from credits - debits) |
| `fees` | Gas fee records (XCHAIN token charges). Post-activation rows include unified gas columns: `gas_cost`, `gas_price`, `xchain_amount`, `payment_mode`, `fee_preference`, `fee_version`. |

### Action-Specific Tables

| Table | Purpose |
|---|---|
| `addresses` | One row per ADDRESS action, valid or not: the preferences a v0 sets (require memo, etc.) plus the status every ADDRESS reads back by. A v1 controller bind writes the row with no preferences; its binding lives in `address_controllers` |
| `airdrops` | AIRDROP distribution records |
| `batches` | BATCH action container records |
| `bet_feeds` | BET betting-market definitions (format 0). The creating `action_index` is the market's id |
| `bet_feed_statuses` | BET market lifecycle history (open, closed, resolved, resolved_void, cancelled, expired) |
| `bets` | Individual wagers placed on a market (format 2) |
| `bet_statuses` | Per-wager settlement history (open, won, lost, refunded) |
| `bet_cancels` | BET market cancellation records (format 1), which refund every open wager in full |
| `bet_resolves` | BET market resolution records (format 3), the only path that pays the oracle its fee |
| `bet_edits` | BET list edit records (format 4), each repointing a feed to new allow and block lists; the latest valid edit sets the effective lists |
| `broadcasts` | BROADCAST messages and general-purpose data feeds. Betting markets are `bet_feeds`, not broadcasts |
| `callbacks` | CALLBACK action records |
| `coinpays` | COINPAY native-coin payments settling an ORDER_MATCH obligation: the amount paid, its `txid`/`vout`, and the obligation it discharges. When one transaction settles more than one obligation, each row's `coin_amount`/`vout` name the specific output that paid THAT obligation, not just the transaction's first output. Testnet and regtest already behave this way; mainnet activates the change at `2026-08-16T00:00:00Z` |
| `destroys` | DESTROY (burn) records |
| `dispensers` | DISPENSER vending machine definitions |
| `dispenser_cancels` | DISPENSER cancellation records |
| `dispenser_closes` | DISPENSER close events |
| `dispenser_edits` | DISPENSER modification records |
| `dispenser_expires` | DISPENSER expiration events |
| `dispenser_statuses` | DISPENSER status change history |
| `dispenses` | Individual dispense events triggered by sends. `get_amount` records the coin attributed to that specific event; when one payment fills several dispenses in the same transaction, each row's `get_amount` is its share of the payment rather than the payment's full amount. Testnet and regtest already behave this way; mainnet activates the change at `2026-08-16T00:00:00Z` |
| `dividends` | DIVIDEND distribution records |
| `files` | FILE upload metadata |
| `file_manifests` | Multipart FILE manifests: one row per manifest action, with its source, file hash, declared part count and total bytes |
| `file_parts` | Multipart FILE parts: one row per part action, with its source, file hash, part position, byte length, part digest and block |
| `file_completions` | Multipart FILE assembly verdicts: one row per completing action, naming its manifest action; `complete` when the earliest part at every position matches the manifest hash and byte total, otherwise `mismatch` |
| `issues` | ISSUE (token creation/update) records |
| `links` | LINK cross-reference records |
| `lists` | LIST definitions |
| `list_edits` | LIST modification records |
| `list_items` | LIST member items |
| `list_items_invalid` | Rejected LIST items |
| `list_transfers` | LIST ownership transfers, one row per valid format 3 TRANSFER |
| `list_metas` | LIST names and descriptions, one row per valid LIST format 4 or 5 |
| `messages` | MESSAGE records (plaintext and encrypted) |
| `mints` | MINT supply creation records |
| `orders` | ORDER (DEX) listing records |
| `order_cancels` | ORDER cancellation records |
| `order_edits` | ORDER modification records |
| `order_expires` | ORDER expiration events |
| `order_matches` | ORDER match (trade execution) records |
| `order_statuses` | ORDER status change history |
| `sends` | SEND transfer records |
| `xbridges` | XBRIDGE action records: one row per broadcast lock/burn (v0=lock XCHAIN, v1=burn XCHAIN, v3=lock a token, v4=burn a bridged copy), valid or refused. The system-injected settle legs (v2/v5) write no row here; see `bridge_settlements` |
| `sleeps` | SLEEP action records |
| `swaps` | SWAP (cross-chain) records |
| `swap_cancels` | SWAP cancellation records |
| `swap_edits` | SWAP modification records |
| `swap_expires` | SWAP expiration events |
| `swap_matches` | SWAP match records |
| `swap_statuses` | SWAP status change history |
| `sweeps` | SWEEP transfer records |
| `tokens` | Authoritative token state (supply, decimals, owner, locks, description) |
| `coinpay_obligations` | Native coin payment obligations created by an ORDER_MATCH: `payer_address_id` (coin-offering party), `payee_address_id` (token-selling party), `coin_id`, `coin_amount`, `expiration` (Unix timestamp) |
| `coinpay_statuses` | COINPay obligation status change history (pending_coinpay / fulfilled / expired / cancelled) |
| `coinpay_expires` | COINPAY_EXPIRE event records: each row links the expire action to the original obligation |
| `deploy_chunks` | Individual DEPLOY v4 carrier chunks for chunked smart contract upload. Keyed by `(source_id, code_hash, chunk_index)`; DEPLOY assembler reads only valid chunks and takes the lowest `action_index` per position |
| `anchor_actions` | Per-action ANCHOR records, keyed `(action_index, section_index)`. Versions: 0=checkpoint bundle, 1=archive head + publisher attestation, 2=archive continuation, 3=folded checkpoint + archive bundle (at or above `ANCHOR_FOLD_ACTIVATION`). Archive versions write one row at `section_index` 0; a v0 bundle writes one row per per-chain section, all sharing the bundle's `action_index`; a v3 writes those same chain rows plus, when it carries an archive, one archive row at `section_index` = `SECTION_COUNT`. Stores signed state hashes, `match_batch_seq`, `archive_b64` (gzip chunk), and `validator_signatures`. Enables full platform state recovery from a chain parse alone |
| `attests` | ATTEST action records (all versions). Version 0=request (emitted by a VM contract via `xchain.attestation.request`), version 1=response (validator PBFT bundle with `validator_signatures` JSON). Correlated by `request_id`; lifecycle tracked via `request_status` on v0 rows |
| `attest_validator_stats` | Cross-attestation accountability rollup keyed by `(validator_pubkey, provider_id)`. Tracks `fulfilled_count`, `missed_count`, `slashed_count`, and `quality_score` (0..1). Updated incrementally; recomputed from surviving records on reorg |
| `xcalls` | XCALL action records (v0=request, v2=expire). Each v0 row tracks a cross-chain contract call: `call_id`, `target_chain`, `target_contract_index`, `method`, `request_status` (pending/completed/expired), and the callback delivery outcome |
| `cross_chain_matches` | Hub-mirrored cross-chain DEX match rows. Populated by `hub_db_sync`; contains both legs (a/b chain, action_index, tick, amount, payout addresses) and the `validator_signatures` the hub federation signed |
| `cross_chain_settlements` | Settlement records for cross-chain DEX matches on this chain. One row per settled match leg; used for idempotency so a match is never applied twice. Rolled back by `action_index` |
| `cross_chain_calls` | Hub-mirrored cross-chain contract call rows (XCALL dispatch + result phases). Populated by `hub_db_sync` |
| `cross_chain_call_executions` | Records the system-injected XEXEC action that executed a cross-chain call on this chain. One row per `call_id` (idempotency) |
| `cross_chain_call_callbacks` | Records the system-injected callback EXECUTE delivered to the source contract after a cross-chain call result is processed. One row per `call_id` (idempotency) |
| `bridge_transfers` | Hub-mirrored bridge transfer rows. Populated by `hub_db_sync`; carries the source leg (chain, action_index, address), the destination (chain, address), the signed `tick`, `decimals` and `amount`, and the `validator_signatures` the `cross_chain` quorum signed. The XBRIDGE pass injects the settle leg from a finalized row |
| `bridge_settlements` | Settlement records for applied bridge legs on this chain. One row per `(transfer_id, kind)`, where `kind` separates a transfer settle from an applied policy snapshot; used for idempotency so a leg is never applied twice. Rolled back by `action_index` |
| `remote_token_snapshots` | Hub-mirrored federation-finalized token facts from remote chains. Versions are keyed by signed `snapshot_id`; consumers select the newest finalized row by `snapshot_block`, `source_action_index` and `snapshot_id`. From `remote_token_admission_activation` a consumer on chain C at block B selects only among rows whose signed `admit_block_<c>` is at or below B, and waits for the hub's `remote_token_snapshots` height watermark to cover B before it reads. Source-chain retractions remove affected versions by `coin` and `source_action_index` |
| `list_share_mirrors` | Maps a shared list's home chain and home root index to this chain's bridge-owned mirror list. Rolled back by `action_index` |
| `policy_snapshots` | Hub-mirrored per-token policy snapshots (allow list, block list, tick sleep) for a bridged copy. Populated by `hub_db_sync`; append-only, latest-wins by `policy_seq`, on the same terms as `state_checkpoints`. Membership arrays are transport and are verified against the signed `policy_hash` on apply |
| `list_snapshots` | Hub-mirrored quorum-signed shared-list versions, append-only by home chain, home list root index and `seq`. Version 1 carries the full membership; later versions carry only the members added and removed. Membership is verified against the signed `members_hash` on apply |
| `full_node_verifications` | Validated full-node possession-proof records. One row per (epoch, passing validator) from a NODEPROOF v0 verdict. Presence within `PROOF_WINDOW_BLOCKS` of a block gates the full-node reward tranche |
| `rollcalls` | ROLLCALL epoch closes, BTC side. One row per epoch that reached its close block: `epoch_height` (PK), `snapshot_block` (where the responsible set was resolved), `close_block`, and `rolled` (0 = the epoch counted for nobody, recorded so the K-streak knows which epochs to skip) |
| `rollcall_signers` | Signatures collected from ROLLCALL actions on the Dogecoin side: `(epoch_height, pubkey)` PK, `sig`, the `ledger_hash` as carried (the BTC close discards a mismatch), `publisher`, `action_index`, and the DOGE `block_index` |
| `rollcall_absences` | Responsible-set members that did not sign a rolled epoch: `(epoch_height, source_id)` PK, `close_block`, and `evicted` (1 = this absence completed a K-streak and evicted the source at that close) |
| `rollcall_actions` | One row per valid ROLLCALL action on the DOGE side, so an explorer can list an action whose every pubkey was already landed (rollcall_signers keeps only first-seen pubkeys): `action_index` PK, `block_index`, `epoch_height`, `ledger_hash` as carried, `publisher`, `gates` (the v1 GATES field, NULL on v0), `carried_count` (verified signatures carried) and `first_seen_count` (of those, pubkeys new to the epoch). It decides nothing: the BTC close still reads rollcall_signers only |
| `rollcall_gates` | The consensus-gate list each verified signer re-signed in a ROLLCALL v1 at a rolled epoch: `(epoch_height, pubkey)` PK, `close_block`, and `gates_json` (a sorted JSON array of `<module>.<EXPORT>` keys). Written by the epoch close from `ROLLCALL_GATES_ACTIVATION` on and read by the rules-aware attestation set filter, which selects an epoch by `close_block` so a replay reads exactly what the live run read |
| `gated_files` | Token-gated FILE metadata (format 0): `gate_ticker`, `encryption_method`, `key_hash` (groups pack members), and `raw_data` (ciphertext bytes) |
| `pubkeys` | Address-to-public-key mapping, populated from the decoder at index time. Keyed by `address_id` |
| `icons` | Token icon cache: source URL, fetch/generation status, and generated PNG hash. Keyed by `token_id`; managed by the icon-fetch pipeline, not by block processing |

### State Tables

| Table | Purpose |
|---|---|
| `events` | Event tracking for reorgs and system events |
| `markets` | DEX market data (last price, volume, order depth) |

### Statistics Read-Model Tables

| Table | Purpose |
|---|---|
| `stats_address` | Per-address activity summary keyed by `source_id`, with the first and last action, block, and time plus the latest refresh block |
| `stats_counts` | Exact counters keyed by `(scope, bucket)`, with the counter `value`, newest contributing `last_index`, and latest refresh block |
| `stats_dispenser` | Per-dispenser summary keyed by `dispenser_action_index`, with status, attempt and valid-dispense counts, last dispense time, available stock, lot price, and latest refresh block |
| `stats_market` | Per-market ranking summary keyed by `market_id`, with priced and active flags, exact price, volume, signed and absolute change, native-coin volume, and latest refresh block |
| `stats_members` | Scoped statistics membership keyed by `(scope, entity_id)`, with the member state, newline-delimited counter buckets, and latest refresh block |
| `stats_token` | Per-token summary keyed by `tick_id`, with holder and valid-dispense counts, exact current supply, and latest refresh block |

### Index Tables (Lookup Acceleration)

| Table | Purpose |
|---|---|
| `index_actions` | Normalized action type strings |
| `index_addresses` | Normalized address strings → integer IDs |
| `index_coins` | Normalized coin name strings |
| `index_fiats` | Normalized fiat currency strings |
| `index_memos` | Normalized memo strings |
| `index_mime_types` | Normalized MIME type strings |
| `index_pubkeys` | Normalized public key strings → integer IDs (used by staking delegations) |
| `index_statuses` | Normalized status strings |
| `index_tickers` | Normalized ticker strings → integer IDs |
| `index_transactions` | Normalized transaction hash strings |

### Hub Staking Tables

| Table | Purpose |
|---|---|
| `stakes` | Active and historical capability-staking STAKE records (`version` 1=new / 2=top-up): `signing_pubkey_id`, `amount`, `activation_block` (`block_index + 6`), `deactivation_block` (set on UNSTAKE), `status_id`, `source_id`. Capabilities (`price`, `cross_chain`, `oracle_publish`, `attestation`, `full_node`) are derived from a pubkey's aggregate active `amount` against the governance-configured minimums: there is no `tier` column. |
| `unstakes` | Capability UNSTAKE v0 records: `signing_pubkey_id`, `amount`, `cooldown_end_block`, `status_id`; links back to the originating stake by pubkey. The cooldown end is `block_index + STAKING.COOLDOWN_BLOCKS`; the cooldown length is a fixed chain-wide consensus constant (1000 blocks) that changes only through a coordinated consensus upgrade. Contract-targeted UNSTAKE v1 records do **not** appear here; they are written to `contract_unstakes` with a per-contract cooldown (see below). |
| `delegations` | Active and historical DELEGATE records: `signing_pubkey_id`, `activation_block`, `deactivation_block` (set on DELEGATE v2 revoke), `status_id` |
| `validator_rewards` | Per-validator accumulated rewards: `source_id`, `signing_pubkey_id`, `reward_type` (`oracle_round`, `oracle_base`, `oracle_full_node`, `attest_fee`, `rollcall_publish`, `anchor_bundle`, or `anchor_archive`), `round_reference`, `amount`, `block_index`. `attest_fee` rows are derived by the indexer during block processing; a `rollcall_publish` row is derived at the BTC-side ROLLCALL epoch close, paying the frozen `ROLLCALL_REWARD_AMOUNT` to the elected leader of a rolled epoch (an unrolled epoch mints none), and a rollback deletes it with its derive block (see [ROLLCALL](../../protocol/actions/rollcall.md)); the oracle labels (`oracle_round` / `oracle_base` / `oracle_full_node`) are reserved by the schema, but no consensus rail mints them today (which one a rail would use depends on whether the full-node reward tier is active: see [COLLECT](../../protocol/actions/collect.md#reward-population-path)); `anchor_bundle` and `anchor_archive` rows are derived by the indexer from the on-chain ANCHOR bytes at or above their own flag-days (`ANCHOR_REWARD_ACTIVATION` / `ARCHIVE_REWARD_ACTIVATION`); rows below those heights were pushed from the hub via `pushvalidatorrewards` and are restored by ANCHOR full-parse recovery rather than re-derived. One `anchor_bundle` row is written per published bundle, keyed on the bundle's snapshot block, not one per chain. |
| `stake_key_revocations` | Records DELEGATE v2 revocations of the original stake signing key: `source_id`, `signing_pubkey_id`, `deactivation_block`, `action_index`, `block_index`, `status_id`. A later STAKE v2 (higher `action_index`) by the same `(source, pubkey)` clears the revocation. Queried via `createStakeKeyRevocation` / `getStakeKeyRevocation` in `src/db/stakes.js`. |
| `reward_claims` | COLLECT records: `source_id`, `amount`, `status_id`, `block_index` |

Staking tables enforce an activation/deactivation delay via `activation_block` and `deactivation_block` columns. Capability staking (`stakes`) is BTC-only and uses a fixed **6-block** delay. Contract-targeted staking (`contract_stakes`) runs on every chain and uses the fixed per-chain `STAKING.ACTIVATION_DELAY_BLOCKS` consensus constant, calibrated for equivalent ~60-min reorg protection (**6 blocks on BTC, 24 on LTC, 60 on DOGE**); see `protocol/Contract_Staking.md`. Active-stake queries filter by `activation_block <= current_block AND (deactivation_block IS NULL OR deactivation_block > current_block)` to prevent short-range reorgs from affecting the active validator set.

### Contract-Staking Tables

Contract-targeted staking (STAKE v3 / UNSTAKE v1 / DELEGATE v1) is a developer primitive: any registered token can be staked against a smart contract, on any chain. These tables are entirely separate from the capability-staking tables above; they share no state, key off the target contract rather than a built-in capability, and use a per-contract cooldown instead of the global `STAKING.COOLDOWN_BLOCKS`. See `protocol/Contract_Staking.md` for the full spec.

| Table | Purpose |
|---|---|
| `contract_stakes` | STAKE v3 records: `action_index` (PK), `source_id`, `version`, `signing_pubkey_id`, `target_contract_index` (FK to `contracts.action_index`), `tick_id`, `amount`, `status_id`, `block_index`, `activation_block` (`block_index + ACTIVATION_DELAY_BLOCKS`, per-chain: 6 BTC / 24 LTC / 60 DOGE), `deactivation_block` (set on UNSTAKE v1). Active stake for a `(target_contract_index, signing_pubkey_id, tick_id)` triple is the SUM of active rows. |
| `contract_unstakes` | UNSTAKE v1 records (`action_index` (PK), `source_id`, `signing_pubkey_id`, `target_contract_index`, `tick_id`, `cooldown_end_block` (`block_index + contracts.cooldown_blocks`) the per-contract cooldown declared at deploy, **not** the global capability cooldown), `amount`, `status_id`, `block_index`. The block-end sweep credits the remaining (post-slash) amount back to the staker at `cooldown_end_block`. |
| `contract_delegations` | DELEGATE v1 records (signing-pubkey rotation on a contract-targeted stake): `action_index` (PK), `source_id`, `signing_pubkey_id` (the new pubkey), `target_contract_index`, `tick_id`, `status_id`, `block_index`, `activation_block`, `deactivation_block` (set on revoke). |
| `contract_delegation_rotations` | Journal of the rotations the block-start sweep materializes onto the stake ledger: `id` (PK), `target_table` (`contract_stakes` or `contract_unstakes`), `delegation_action_index`, `stake_action_index`, `prev_signing_pubkey_id`, `new_signing_pubkey_id`, `block_index`. When a delegation's `activation_block` is reached, the delegated pubkey is written onto the rows themselves so the VM stake snapshot, the UNSTAKE aggregate and the SLASH deduction all agree on one key; the still-slashable cooldown rows rotate too, so a rotation cannot shield locked tokens from a slash. `prev_signing_pubkey_id` is what a reorg copies back. Gated by the `CONTRACT_DELEGATION_MATERIALIZE` flag day (see [Flag Days](../../protocol/flag-days.md)); empty below it. |

### Slashing Tables

Two slashing systems produce distinct table families.

**Contract-targeted slashing** (triggered by a VM EXECUTE that calls `xchain.contract.slash`):

| Table | Purpose |
|---|---|
| `slash_events` | One row per VM-emitted slash that deducts a non-zero amount: `execution_index` (the EXECUTE), `target_contract_index`, `signing_pubkey_id`, `tick_id`, `amount` slashed, and `destination_id` (resolved BURN address or custom destination). A no-op writes no row. |
| `contract_slash_debits` | Append-only audit log of in-place `amount` reductions on `contract_stakes`/`contract_unstakes` rows. Stores `prev_amount` (pre-slash string) for byte-identical reorg restoration. Keyed by `block_index` for rollback |

**Capability-stake equivocation slashing** (permissionless SLASH wire action, WI-2 bump 2):

| Table | Purpose |
|---|---|
| `capability_slash_events` | One row per SLASH action: `signing_pubkey_id` (the equivocating validator), `capability` membership label (`cross_chain`, `oracle_publish`, `price`, `attestation`, or `config`) derived from the engine tag, `equiv_key` (the shared equivocation key whose first segment is the engine tag), total `amount` burned, `bounty_amount` paid to the submitter, and `treasury_amount` |
| `capability_slash_debits` | Append-only audit log of in-place `amount` reductions on `stakes`/`unstakes` rows. Stores `prev_amount` for byte-identical reorg restoration. Keyed by `block_index` for rollback |

### Capability Snapshot Table

| Table | Purpose |
|---|---|
| `capability_snapshots` | Hub-mirrored validator capability snapshot. One row per `(snapshot_block, capability, signing_pubkey)`. Populated by `hub_db_sync`; lets a non-BTC indexer verify cross-chain match signatures without local capability stakes. `amount` is the source's aggregate active stake (the voting weight under STAKE_WEIGHTED_QUORUM) |

### Controller Policy Tables

| Table | Purpose |
|---|---|
| `token_controllers` | Append-only bind/unbind event log for token-level controller policies (ISSUE action). One row per event keyed by `(tick_id, action_class, contract_index)`. Effective controller at block X is the latest event at or before X; unbind rows gate only until `cooldown_end_block` |
| `address_controllers` | Append-only bind/unbind event log for address-level controller policies (ADDRESS action). Same append-only, read-time-cooldown model as `token_controllers` |
| `contract_permissions` | Per-contract permission manifest declared at DEPLOY time: `permissions` (JSON array of permitted emission action types; NULL = unrestricted), `max_take_bps` (per-contract royalty cap). Immutable after deploy |

### SPV Light-Client Tables

| Table | Purpose |
|---|---|
| `state_tree_roots` | Per-block light-client commitments: `balances_root` (SMT over balance+escrow leaves), `stakes_root` (BTC-only; EMPTY_SMT_ROOT on LTC/DOGE), `contract_state_root` (contract-state sub-tree root; `NULL` where that slot is not armed, which commits the empty root), `state_root` (fixed top-level root), and `block_merkle_root` (per-block content root). Written atomically with each block; rolled back by `block_index` |
| `state_tree_nodes` | Content-addressed, copy-on-write SMT internal node store. Keyed by `node_hash` (SHA-256); stores `left_hash`/`right_hash`. Append-only (INSERT IGNORE); orphaned nodes survive reorgs and are pruned later |
| `state_checkpoints` | Hub-mirrored federation state checkpoint rows. Append-only (supersede-by-seq semantics); not deleted on reorg (hub convergence handles stale rows). Contains `ledger_hash`, `actions_hash`, `contract_hash`, `state_root`, `block_merkle_root`, and `validator_signatures` |
| `escrow_leaf_journal` | Per-block history of the escrow leaf value for each `(address_id, tick_id)`, where the address is always the **locker** and never a recipient. `locked_amount` is the total open-remaining for that key, or `NULL` as a tombstone. The escrow sub-tree is built from this journal rather than from the live `escrows` ledger, because the ledger cannot answer what a leaf held as of a past height once orders have filled. `block_index` gives the touched set for one block and `(address_id, tick_id, id DESC)` serves both the latest value and the as-of-height read behind a proof. `action_index` is provenance only and is `NULL` for multi-action folds. **Written on the source indexer only**: `xchain-sync` replicates these rows rather than deriving them |

### Infrastructure and Utility Tables

| Table | Purpose |
|---|---|
| `pending_hub_pushes` | Durable retry queue for PRICE v0/v1 pushes to the hub. Rows are deleted on successful delivery; failures stay and are retried with backoff by `HubPushQueue`. Rolled back by `action_index` so queued pushes for orphaned actions are purged on reorg |
| `recovery_pending_rewards` | Recovery-only staging table for archived validator reward rows. Populated by `recovery.js` before a reindex; rewards are materialized into `validator_rewards` when the source address first receives its deterministic in-block index ID. NOT replicated by `xchain-sync` |
| `oracle_prices` | Local mirror of the hub's `oracle_prices` table (PRICE v1 user oracle rows). Populated by `hub_db_sync`. Rolled back on reorg by `(source_chain, action_index)` |
| `price_snapshots` | Local mirror of the hub's `price_snapshots` table (PRICE v0 consensus rounds). Populated by `hub_db_sync`. Rolled back on reorg by `reference_block` |
| `anchor_reward_attestations` | Local mirror of the hub's table of the same name: quorum-attested ANCHOR publisher rewards. Populated by `hub_db_sync`, INSERT-IGNORE, never retracted |
| `anchor_reward_attestation_copies` | Every distinct copy of a mirrored `anchor_reward_attestations` tuple, keyed by the tuple plus a digest of `doge_anchor_txid` and `publisher_attestations`. Written by `hub_db_sync` beside the kept row, INSERT-IGNORE, local and append-only, never retracted or rolled back. From `ANCHOR_REWARD_COPY_SELECTION_ACTIVATION` the BTC derive pass reads it so a tuple pays when any copy meets quorum and proves on DOGE; below it nothing reads it |
| `attestation_responses` | Local mirror of the hub's table of the same name: the finalized ATTEST response, carried here instead of as a validator-paid on-chain transaction. Populated by `hub_db_sync`, INSERT-IGNORE, never retracted, and re-paged from the start on every bootstrap because the hub's row id is stripped on apply. TRANSPORT ONLY: the applier re-verifies each row's signatures against the responsible set it resolves from its OWN local request row before the response takes effect, so a row that fails verification is inert rather than a fork. Applied state lives in `attests`, not here |
| `anchor_root_batches` | Optional local mirror of the hub's table of the same name: the exact signed body of each ANCHORED form-2 archive batch, keyed `(network, row_root)`, with `author`, `batch_seq`, `row_count`, `match_count`, `body_json`, `status`, `anchor_txid` and `doge_block`. Populated by `hub_db_sync` only when the connected hub lists it under `optional_tables` in its ready frame; against a hub that does not offer it the table stays empty and is left out of the drain. Proposed, signed and abandoned hub coordination rows are refused and never enter it. A batch row is upserted so a later `anchor_txid` or `doge_block` is kept, the local `id` is a surrogate the mirror allocates, and nothing is hashed or rolled back: a cached body is accepted only after its root matches an on-chain form-2 anchor |
| `anchor_root_rows` | Optional local mirror of the hub's table of the same name: the leaves of each mirrored batch, keyed `(network, row_root, leaf_index)`, with `kind`, `row_key`, `row_json` and `leaf_hash` (text columns are `utf8mb4_bin` so a four-byte character keeps the bytes its leaf hash commits to). Populated by `hub_db_sync` on the same terms as `anchor_root_batches`, INSERT-IGNORE, and a leaf is admitted only once its anchored batch is held. Not rolled back on reorg; during ANCHOR recovery the rows are fetched from a configured row source and verify themselves against the on-chain row root |
| `anchor_reward_reconcile_log` | Pre-image log of validator-reward rows deleted when an ANCHOR reconciles a contested publisher. Stores each deleted row's exact `amount` string and its original `reward_block_index`, so a reorg restore re-inserts it byte-identically, and only when the earn-block itself survives |
| `cross_chain_call_rejections` | Refused XCALL dispatch injections, one row per `call_id`, with the refusal `reason` family, human-readable `detail`, and the attempt count and first/last block. Makes a call that never lands diagnosable instead of silently absent |
| `push_generations` | Per-coin monotonic counter bumped on every rollback and never decremented. Stamped onto hub pushes so the hub can fence stale pushes from an orphaned range (its `price_ingest_watermarks` side) |

### Governance Tables (VOTE)

Token-weighted polls. Each table is keyed by the `action_index` of the VOTE version that wrote it, and rolled back by `block_index`.

| Table | Purpose |
|---|---|
| `polls` | Poll definitions written by VOTE v0. The creating `action_index` is the poll's id |
| `votes` | Individual ballots (VOTE v1): the poll, the voter, the chosen option index, and its `share` (relative weight in split mode, `1` in approval mode) |
| `poll_results` | Per-option tallies written by the system-injected VOTE v2 finalize: counted `total_weight`, distinct `voter_count`, and the `resolved_block` used as the reorg-rollback reset key |
| `vote_delegations` | Standing delegations set or cleared by VOTE v3. A NULL `delegate_address_id` means the delegation was revoked; the latest row per delegator and governance token wins |

### PRICE Action Table

| Table | Purpose |
|---|---|
| `prices` | Raw on-chain PRICE action log (one row per processed PRICE tx). v0 fields: `round_number`, `round_timestamp`, `pair_count`, `pairs_json`, `sig_count`, `sigs_json`. v1 fields: `coin_id`, `tick_id`, `fiat_id`, `value`, `fee`, `memo_id`. Shared: `version`, `source_id`, `validation_status` (PBFT signature check result), `status_id` |

After processing, the indexer pushes validated PRICE actions to `xchain-hub` which deduplicates and writes to the cross-chain `price_snapshots` / `oracle_prices` tables in the hub DB. The `prices` table itself is the per-chain action log; for cross-chain queries, the indexer reads from its **local hub DB** (synced from the hub).

### Virtual Machine Tables

| Table | Purpose |
|---|---|
| `contracts` | Deployed contract records: `action_index` (PK), `source_id` (owner), `code` (MEDIUMTEXT, decoded JS), `code_hash` (SHA-256), `api_version` (default 1), `status_id`, `block_index`, `cooldown_blocks` and `slash_destination_id` (DEPLOY v1+ staking fields, NULL when not stakeable), and the contract identity manifest extracted at deploy: `meta_name` VARCHAR(64), `meta_description` VARCHAR(512), `meta_version` VARCHAR(32), `meta_json` TEXT (all utf8mb4 and nullable). Indexed on `(source_id, code_hash)` in addition to the individual columns, for the pending-assembler lookup below, plus `FULLTEXT INDEX meta_search (meta_name, meta_description)` for the explorer's contract search |
| `contract_state` | Append-only key-value state; each row is one state write keyed by `contract_index` + `state_key`. Latest value per key found via `MAX(id)` subquery. `state_value` of NULL means deleted. Index: `(contract_index, state_key, id DESC)`. Rollback: `DELETE WHERE block_index >= ?` |
| `contract_executions` | EXECUTE/constructor call records: `action_index` (PK), `contract_index`, `caller_id`, `method_name`, `input_params`, `gas_used`, `gas_limit`, `status_id`, `error_message`, `emitted_count`, `block_index`, `assembler_action_index` (indexed; the pending chunked-DEPLOY assembler this constructor row consumed, NULL for an inline or self-completed deploy), `fee_payment_mode` (1 = native, 2 = XCHAIN; the mode the assembler paid its base fee in, read when the group completes) |
| `contract_emissions` | Actions emitted by contract executions: `execution_index` (FK to contract_executions), `emitted_action` (e.g., 'SEND'), `action_index` (the emitted action's own index in the `actions` table), `position` (order within execution) |
| `deposits` | DEPOSIT records: `contract_index`, `source_id`, `tick_id`, `amount`, `status_id`, `block_index`, `action_index` (PK) |
| `withdrawals` | WITHDRAWAL records: `contract_index`, `source_id`, `tick_id`, `amount`, `status_id`, `block_index`, `action_index` (PK) |

**Note:** Contract token balances are tracked via the standard `balances` table using the contract's derived address (`C:<CHAIN>:<action_index>` in `index_addresses`). There is no separate `contract_balances` table. DEPOSIT creates credits/debits between the depositor and the derived address; WITHDRAW does the reverse.

**Contract identity manifest.** Gated by the `CONTRACT_META_REQUIRED` flag day (see [Flag Days](../../protocol/flag-days.md)). The four `meta_*` columns hold what the contract declared about itself in its own exports. They are written **only** when the deploy's status is `valid` and the declared `meta` conforms to the consensus grammar, the same gate `contract_permissions` rows use: on every other row all four stay NULL, so a value larger than the byte rule can never reach a column narrower than it. `meta_json` holds the isolate's serialized bytes verbatim, so unknown keys the author declared survive and a later display field needs no reindex. They are explicitly `utf8mb4` because they carry free-form author text, while the table default is `utf8mb3`; they are born that way rather than widened, so they are not in the `utf8mb4_columns.js` widen set. `meta_search` is the schema's only FULLTEXT index. **None of the four is in any hash preimage**: the contracts leg of `contract_hash` is a fixed four-column SELECT (`action_index`, `source_address`, `code_hash`, `status`), so a contract's block hash is identical with and without a recorded identity. The columns are additive and land through `src/sql/migrations/2026-09-11-contract-meta-columns.sql`; there is no backfill, and a reindex from genesis fills them through the ordinary write path.

**Deferred assembly of chunked DEPLOY groups.** Gated by the `DEPLOY_DEFERRED_ASSEMBLY` flag day (see [Flag Days](../../protocol/flag-days.md)). Below the flag, an assembling DEPLOY (v2/v3) must land after every carrier of its chunk group or it is permanently `invalid: CODE_HASH (no chunks)`. At and above the flag, an assembling DEPLOY that lands early instead goes `pending: CODE_HASH (awaiting chunks)`: its `contracts` and constructor `contract_executions` rows are written at its own action_index exactly as an invalid assembler's are, the base fee is charged, and the status is never mutated afterward. Whichever action then completes the group (the assembler itself, or a later carrier) runs the deployment at that action's own index, and writes `assembler_action_index` on its constructor row pointing back at the pending assembler. A second assembler landing while one is already pending for the same `(source_id, code_hash)` group is `invalid: CODE_HASH (duplicate pending)`. Only the two new `contract_executions` columns record this; no new table, and neither column enters a block-hash preimage.

### Mapping Tables (Cross-References)

| Table | Purpose |
|---|---|
| `mappings_actions` | Maps action_index → address and action_index → ticker for fast lookups |
| `mappings_files` | Maps file action_index → ticker for FILE↔ISSUE links |

## Rollback Behavior

During a blockchain reorganization, the `Rollback` class deletes data from two sets of tables:

**Block tables** (keyed by `block_index`): `blocks`, `transactions`

**Data tables** (keyed by `action_index`): All other tables listed above, including staking tables (`stakes`, `unstakes`, `delegations`, `validator_rewards`, `reward_claims`, `stake_key_revocations`), contract-staking tables (`contract_stakes`, `contract_unstakes`, `contract_delegations`), slashing tables (`slash_events` and `contract_slash_debits` are block-scoped; see below), the `prices` action log, VM tables (`contracts`, `contract_state`, `contract_executions`, `contract_emissions`, `deposits`, `withdrawals`, `contract_permissions`, `deploy_chunks`), attestation tables (`attests`, `anchor_actions`), cross-chain tables (`xcalls`, `cross_chain_settlements`, `cross_chain_call_executions`, `cross_chain_call_callbacks`), and controller/policy tables (`token_controllers`, `address_controllers`, `full_node_verifications`, `gated_files`, `pending_hub_pushes`). The rollback deletes records where `action_index >= firstActionIndex` (the first action at or after the reorg block), then recalculates balances, token state, and markets from the remaining ledger data.

Several tables require special handling beyond a simple bulk delete:

- **`slash_events`, `contract_slash_debits`, `capability_slash_events`, `capability_slash_debits`, `contract_delegation_rotations`, `state_tree_roots`**: Deleted by `block_index` (not `action_index`) because slashes, signing-key rotations and light-client roots are block-scoped.
- **`contract_stakes`, `contract_unstakes`, `stakes`, `unstakes`, `delegations`, `contract_delegations`**: In-place `deactivation_block` stamps written by orphaned UNSTAKE/DELEGATE-revoke actions are reset before the bulk delete. Similarly, in-place `amount` reductions from orphaned SLASH executions are restored from the corresponding `*_slash_debits` rows before those rows are deleted, and in-place `signing_pubkey_id` rotations from an orphaned DELEGATE v1 materialization are restored from `contract_delegation_rotations`.
- **`attests` (v0 rows), `xcalls` (v0 rows)**: Request-status flips (`fulfilled`/`errored`/`expired` and `completed`/`expired`) written as in-place UPDATEs on surviving rows are reset to `pending` before the bulk delete, keyed on `resolved_block >= reorgBlock`.
- **`price_snapshots`, `oracle_prices`**: Not deleted by the generic loops; deleted separately by `reference_block`/`(source_chain, action_index)` respectively.
- **`attest_validator_stats`**: A cross-attestation aggregate with no `action_index` or `block_index` FK; recomputed from surviving response and expired-request rows via `recomputeAttestationValidatorStats`.
- **`state_checkpoints`, `capability_snapshots`**: Intentionally NOT deleted on reorg. Both use append-only / supersede-by-seq semantics so stale rows are harmless; hub-driven convergence closes any divergence window.
- **`anchor_root_batches`, `anchor_root_rows`**: Intentionally NOT deleted on reorg. They are a content-addressed cache of anchored archive batches that block replay does not recreate, and each cached body is checked against its on-chain root before use.

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
