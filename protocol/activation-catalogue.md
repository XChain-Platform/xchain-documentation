<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# Activation Module Catalogue

This page is the discovery index for activation modules referenced by the indexer's
`src/protocol_changes` registry. The module prefixes below are stable lookup identifiers, not ACTION
names. A module can export companion constants in addition to its activation map.

For current thresholds, use [Flag-Day Values](./flag-days.md). For gate evaluation, network key
selection, activation cohorts, and straggler behavior, use
[Protocol Activation](./protocol-activation.md). This catalogue deliberately does not copy threshold
values because those values can be repinned.

The **Unit** column is the registry unit of the principal activation row. `time` compares block time,
`height` compares a block or anchor height, `epoch` compares the ROLLCALL epoch height, `ruleset`
selects a named train ruleset, and `constant` means the principal row is a fixed value rather than a
per-network threshold. `mixed` means the module contains more than one kind of registry payload.
Follow the linked protocol activation guide before assuming that two height-keyed modules read the
same chain or field.

## A through E

| Module prefix | Principal registry row | Unit |
|---|---|---|
| `active_stake_collation_activation` | `ACTIVE_STAKE_COLLATION_ACTIVATION` | height |
| `address_identity_policy_activation` | `ADDRESS_IDENTITY_POLICY_ACTIVATION` fixes token-policy checks to compare stored address identities and gated SEND handoffs to combine case variants of one recipient. | height |
| `airdrop_leg_cap_activation` | `AIRDROP_LEG_CAP_ACTIVATION` bounds AIRDROP legs before expansion and charges every TICK LIST entry against one action-wide holder-lookup allowance. | height |
| `airdrop_native_fee_tally_activation` | `AIRDROP_NATIVE_FEE_TALLY_ACTIVATION` | height |
| `airdrop_native_fee_tally_rollback_activation` | `AIRDROP_NATIVE_FEE_TALLY_ROLLBACK_ACTIVATION` | height |
| `airdrop_zero_legs_omitted_activation` | `AIRDROP_ZERO_LEGS_OMITTED_ACTIVATION` | height |
| `amount_representability_activation` | `AMOUNT_REPRESENTABILITY_ACTIVATION` | time |
| `anchor_activation` | `ANCHOR_ACTIVATION` | height |
| `anchor_archive_fold_term_activation` | `ANCHOR_ARCHIVE_FOLD_TERM_ACTIVATION` | height |
| `anchor_bundle_order_activation` | `ANCHOR_BUNDLE_ORDER_ACTIVATION` | height |
| `anchor_checkpoint_seq_bind_activation` | `ANCHOR_CHECKPOINT_SEQ_BIND_ACTIVATION` | height |
| `anchor_empty_fold_reject_activation` | `ANCHOR_EMPTY_FOLD_REJECT_ACTIVATION` | height |
| `anchor_fold_activation` | `ANCHOR_FOLD_ACTIVATION` | height |
| `anchor_fold_reissue_source_author_activation` | `ANCHOR_FOLD_REISSUE_SOURCE_AUTHOR_ACTIVATION` | height |
| `anchor_preactivation_status_activation` | `ANCHOR_PREACTIVATION_STATUS_ACTIVATION` | height |
| `anchor_replay_status_node_class_activation` | `ANCHOR_REPLAY_STATUS_NODE_CLASS_ACTIVATION` reads the stale-replay anchor statuses as node-class verdicts rather than evidence when the anchor reward proof binds a DOGE anchor row, at the BTC block that derives the reward. | height |
| `anchor_reward_activation` | `ANCHOR_REWARD_ACTIVATION` and related anchor/archive reward gates | height |
| `anchor_reward_copy_selection_activation` | `ANCHOR_REWARD_COPY_SELECTION_ACTIVATION` | height |
| `anchor_row_root_activation` | `ANCHOR_ROW_ROOT_ACTIVATION` | height |
| `anchor_stable_due_activation` | `ANCHOR_STABLE_DUE_ACTIVATION` gives the elected leader a fixed due block, 144 BTC blocks after the oldest content a bundle owes, before the backup ranks unlock. Read at the bundle's newest `SNAPSHOT_BLOCK`; UNARMED on mainnet and testnet. | height |
| `anchor_supersession_marker_activation` | `ANCHOR_SUPERSESSION_MARKER_ACTIVATION` admits ANCHOR version 4, a checkpoint bundle whose sections carry the quorum-signed `supersedes_from` and `rules_digest` pair, read at the bundle's `SNAPSHOT_BLOCK`. UNARMED on mainnet and testnet. | height |
| `archive_body_digest_activation` | `ARCHIVE_BODY_DIGEST_ACTIVATION` admits `BODY_SHA256` on ANCHOR archive wrappers, read at the wrapper's BTC `SNAPSHOT_BLOCK`, and rejects an archive whose decompressed JSON does not match it. | height |
| `archive_match_count_activation` | `ARCHIVE_MATCH_COUNT_ACTIVATION` | height |
| `archive_orphan_geometry_activation` | `ARCHIVE_ORPHAN_GEOMETRY_ACTIVATION` | height |
| `archive_rollback_author_scope_activation` | `ARCHIVE_ROLLBACK_AUTHOR_SCOPE_ACTIVATION` | height |
| `archive_rollcall_presence_activation` | `ARCHIVE_ROLLCALL_PRESENCE_ACTIVATION`, the `archive_publish` set: `oracle_publish` minus the sources absent from the latest rolled roll call | height |
| `archive_section_verdict_activation` | `ARCHIVE_SECTION_VERDICT_STATE_HASH_ACTIVATION` | height |
| `archive_v1_reissue_refusal_activation` | `ARCHIVE_V1_REISSUE_REFUSAL_ACTIVATION` | height |
| `attest_admission_activation` | `ATTEST_ADMISSION_ACTIVATION` | height |
| `attest_batch_sig_bound_activation` | `ATTEST_BATCH_SIG_BOUND_ACTIVATION` bounds ATTEST batch signature work by signature count and unique public key at the processing chain's landing height. | height |
| `attest_broadcast_fee_activation` | `ATTEST_BROADCAST_FEE_CAP` | constant |
| `attest_callback_batch_position_activation` | `ATTEST_CALLBACK_BATCH_POSITION_ACTIVATION` | height |
| `attest_chain_response_activation` | `ATTEST_CHAIN_RESPONSE_ACTIVATION`, retained for replay and format compatibility. Current answers are recorded on Dogecoin, never Bitcoin. `ATTEST_CHAIN_RESPONSE_END` ends that era at BTC testnet block 169121 and is unarmed elsewhere. | height |
| `attest_contract_request_refusal_activation` | `ATTEST_CONTRACT_REQUEST_REFUSAL_ACTIVATION` refuses new contract attestation requests on chains where validators do not answer them. | height |
| `attest_mirror_lap_scan_activation` | `ATTEST_MIRROR_LAP_SCAN_ACTIVATION` scans ATTEST mirror requests in pinned laps over local rows and charges the per-block cap only to binds. | height |
| `attest_refused_v0_slot_activation` | `ATTEST_REFUSED_V0_SLOT_ACTIVATION` stops a refused user-broadcast ATTEST v0 request from holding its request id's single v0 slot. UNARMED on mainnet and testnet. | height |
| `attest_relay_activation` | `ATTEST_RELAY_ACTIVATION` | height |
| `attest_relay_fee_activation` | `ATTEST_RELAY_FEE_ACTIVATION` | height |
| `attest_relay_response_deadline_activation` | `ATTEST_RELAY_RESPONSE_DEADLINE_ACTIVATION` | time |
| `attest_request_cap_activation` | `ATTEST_REQUEST_CAPS` | constant |
| `attest_response_mirror_activation` | `ATTEST_RESPONSE_MIRROR_ACTIVATION` | height |
| `attest_responsible_pay_activation` | `ATTEST_RESPONSIBLE_PAY_ACTIVATION`, the request-block gate paying a fulfilled ATTEST fee to the recomputed responsible set instead of the signer subset the settling response carries | height |
| `attest_responsible_widening_activation` | `ATTEST_RESPONSIBLE_WIDENING_ACTIVATION` | height |
| `attest_zero_conf_activation` | `ATTEST_ZERO_CONF_ACTIVATION` | height |
| `batch_airdrop_leg_weight_activation` | `BATCH_AIRDROP_LEG_WEIGHT_ACTIVATION` | height |
| `bet_feed_list_edit_activation` | `BET_FEED_LIST_EDIT_ACTIVATION` | height |
| `bigint_surface_strip_heights` | `BIGINT_SURFACE_STRIP_ACTIVATION` | height |
| `bridge_checkpoint_v3_section_activation` | `BRIDGE_CHECKPOINT_V3_SECTION_ACTIVATION` | height |
| `bridge_escrow_anchor_match_activation` | `BRIDGE_ESCROW_ANCHOR_MATCH_ACTIVATION` | height |
| `bridge_escrow_release_scope_activation` | `BRIDGE_ESCROW_RELEASE_SCOPE_ACTIVATION` scopes bridge escrow reads through action blocks, so releases without a carrying transaction are counted. | height |
| `bridge_policy_apply_order_activation` | `BRIDGE_POLICY_APPLY_ORDER_ACTIVATION` | height |
| `bridge_policy_detach_activation` | `BRIDGE_POLICY_DETACH` | height |
| `bridge_policy_refusal_record_activation` | `BRIDGE_POLICY_REFUSAL_RECORD_ACTIVATION` | height |
| `bridge_row_fields_terminal_activation` | `BRIDGE_ROW_FIELDS_TERMINAL_ACTIVATION` | height |
| `bridge_tick_hardening_activation` | `BRIDGE_TICK_HARDENING_ACTIVATION` refuses bridge locks and policy rows whose destination copy cannot fit the token namespace. | height |
| `callback_compensation_activation` | `CALLBACK_COMPENSATES_EVERY_DEBITED_HOLDER` | height |
| `capability_coverage_fail_closed_activation` | `CAPABILITY_COVERAGE_FAIL_CLOSED_ACTIVATION` keeps ATTEST and PRICE stake reads held until the advertised hub coverage reaches their snapshot anchor. | height |
| `capability_snapshot_proof_activation` | `CAPABILITY_SNAPSHOT_PROOF_ACTIVATION` | height |
| `caret_ref_strict_activation` | `CARET_REF_STRICT_ACTIVATION` | height |
| `checkpoint_commitment_activation` | `CHECKPOINT_COMMITMENT_ACTIVATION` | height |
| `checkpoint_supersede_activation` | `CHECKPOINT_SUPERSEDE_ACTIVATION`, the superseding checkpoint marker: `supersedes_from` and `rules_digest` signed into the checkpoint canonical | height |
| `checkpoint_superseder_quorum_activation` | `CHECKPOINT_SUPERSEDER_QUORUM_ACTIVATION` requires a mirrored checkpoint supersession marker to carry its own signature quorum before the indexer lets it replace a checkpoint. UNARMED on mainnet and testnet. | height |
| `contract_delegation_slot_bound_activation` | `CONTRACT_DELEGATION_SLOT_BOUND_ACTIVATION` keeps one live DELEGATE v1 delegation per contract stake slot and retires it with the slot's final stake, so revoking it restores the original stake key. | height |
| `contract_bulk_emission_refusal_activation` | `CONTRACT_BULK_EMISSION_REFUSAL_ACTIVATION` refuses contract-emitted AIRDROP, DIVIDEND, CALLBACK and SWEEP actions. | height |
| `contract_coin_fee_activation` | `CONTRACT_COIN_FEE_ACTIVATION` charges contract fees in coin where XCHAIN is absent. See [start blocks](./flag-days.md#january-update-start-blocks). | height |
| `contract_slash_active_first_activation` | `CONTRACT_SLASH_ACTIVE_FIRST_ACTIVATION` | height |
| `contract_work_limit_activation` | `CONTRACT_WORK_LIMIT_ACTIVATION` bounds contract work per block and closes new XCALL and binding-poll callback work. | height |
| `cooldown_maturity_escrow_reversal_activation` | `COOLDOWN_MATURITY_ESCROW_REVERSAL_ACTIVATION` | height |
| `cross_chain_offer_list_export_activation` | `CROSS_CHAIN_OFFER_LIST_EXPORT` | height |
| `cross_chain_offers_closed_activation` | `CROSS_CHAIN_OFFERS_CLOSED_ACTIVATION` refuses new cross-chain ORDER and SWAP offers on mainnet and testnet. | height |
| `cross_chain_transfers_closed_activation` | `CROSS_CHAIN_TRANSFERS_CLOSED_ACTIVATION` refuses new XBRIDGE locks (versions 0 and 3) on mainnet and testnet, while burns and settle legs stay open. | height |
| `cross_chain_remote_token_activation` | `CROSS_CHAIN_REMOTE_TOKEN_ACTIVATION` | height |
| `cross_chain_royalty_activation` | `CROSS_CHAIN_ROYALTY_ACTIVATION` | height |
| `deploy_chunk_group_activation` | `DEPLOY_CHUNK_GROUP_ACTIVATION` consumes an assembled DEPLOY chunk group once, charges GAS-paying chunked assemblers for decoded bytes and checks fee payment before VM admission. | height |
| `deploy_failed_run_fee_activation` | `DEPLOY_FAILED_RUN_FEE_ACTIVATION` charges a GAS-paying DEPLOY whose constructor reached the VM and failed, capped at the source's held GAS. | height |
| `deploy_fee_cap_activation` | `DEPLOY_FEE_CAP_ACTIVATION` | height |
| `deploy_rejected_chunk_storage_cap_activation` | `DEPLOY_REJECTED_CHUNK_STORAGE_CAP_ACTIVATION` stops a rejected chunked assembler from storing a second source-byte copy already held by its carriers. | height |
| `dispense_cancelling_match_activation` | `DISPENSE_CANCELLING_MATCH_ACTIVATION` | time |
| `dispense_payment_tally_scale_activation` | `DISPENSE_TALLY_EXACT_SCALE` and `DISPENSE_TALLY_LEGACY_SCALE` | constant |
| `dispenser_caps_activation` | `DISPENSER_CAPS_ACTIVATION` | time |
| `dispenser_canonical_wire_activation` | `DISPENSER_CANONICAL_WIRE_ACTIVATION` rejects non-canonical DISPENSER version spellings at the processing chain's own block index. | height |
| `dispenser_delay_protocol_time_activation` | `DISPENSER_DELAY_PROTOCOL_TIME_ACTIVATION` | height |
| `dispenser_fiat_pricing_activation` | `DISPENSER_FIAT_PRICING_ACTIVATION` | height |
| `dispenser_freshness_activation` | `DISPENSER_FRESHNESS_ACTIVATION` | height |
| `dispenser_freshness_proven_use_activation` | `DISPENSER_FRESHNESS_PROVEN_USE_ACTIVATION` | time |
| `dispenser_freshness_shape_activation` | `DISPENSER_FRESHNESS_SHAPE_ACTIVATION` | height |
| `dispenser_ownership_cancel_activation` | `DISPENSER_OWNERSHIP_CANCEL_ACTIVATION` | time |
| `dispenser_refill_policy_activation` | `DISPENSER_REFILL_POLICY_ACTIVATION` | height |
| `dispenser_send_amount_compare_activation` | `DISPENSER_SEND_AMOUNT_COMPARE_ACTIVATION` | height |
| `dispenser_send_legs_activation` | `DISPENSER_SEND_LEGS_ACTIVATION` lets one SEND buy from several dispensers. See [start blocks](./flag-days.md#january-update-start-blocks). | height |
| `dispenser_settlement_price_activation` | `DISPENSER_SETTLEMENT_PRICE_ACTIVATION` | time |
| `dividend_empty_allow_list_denies_activation` | `DIVIDEND_EMPTY_ALLOW_LIST_DENIES_ACTIVATION` | height |
| `empty_allow_list_denies_activation` | `EMPTY_ALLOW_LIST_DENIES` | height |
| `execute_fee_cap_activation` | `EXECUTE_FEE_CAP_ACTIVATION` | height |
| `execute_native_metered_gas_activation` | `EXECUTE_NATIVE_METERED_GAS_ACTIVATION` | height |

## G through P

| Module prefix | Principal registry row | Unit |
|---|---|---|
| `gas_ceiling_exhausted_heights` | `GAS_CEILING_EXHAUSTED_ACTIVATION` | height |
| `guard_emission_depth_increment_activation` | `GUARD_EMISSION_DEPTH_INCREMENT_ACTIVATION` makes each controller-guard level consume the existing two depth steps while ordinary non-EXECUTE emissions keep the execute-only rule. | height |
| `guard_emitted_host_discriminator_activation` | `GUARD_EMITTED_HOST_DISCRIMINATOR_ACTIVATION` | height |
| `guard_gas_single_view_activation` | `GUARD_GAS_SINGLE_VIEW_ACTIVATION` | height |
| `host_error_stack_strip_heights` | `HOST_ERROR_STACK_STRIP_ACTIVATION` | height |
| `host_fault_halt_heights` | `HOST_FAULT_HALT_ACTIVATION` | height |
| `issue_no_tx_replay_activation` | `ISSUE_NO_TX_REPLAY_ACTIVATION` replays valid ISSUE rows from their action block and source when no transaction carried the action. | height |
| `json_stringify_reentry_heights` | `JSON_STRINGIFY_REENTRY_ACTIVATION` | height |
| `ledger_amount_precision_activation` | `LEDGER_AMOUNT_PRECISION_ACTIVATION` | height |
| `ledger_key_merge_activation` | `LEDGER_KEY_MERGE_ACTIVATION` | height |
| `list_address_ref_activation` | `LIST_ADDRESS_REF_ACTIVATION` | height |
| `list_change_rematch_activation` | `LIST_CHANGE_REMATCH_ACTIVATION` | height |
| `list_edit_remove_activation` | `LIST_EDIT_REMOVE_ACTIVATION` | time |
| `list_edit_resolution_activation` | `LIST_EDIT_RESOLUTION_ACTIVATION` | height |
| `list_meta_activation` | `LIST_META_ACTIVATION` | height |
| `list_owner_activation` | `LIST_OWNER_ACTIVATION` | height |
| `list_reference_validity_activation` | `LIST_REFERENCE_REQUIRES_VALID_LIST` | height |
| `list_remove_by_address_id_activation` | `LIST_REMOVE_BY_ADDRESS_ID_ACTIVATION` matches an address-list removal to the stored address id before the address format check. UNARMED on mainnet and testnet. | height |
| `list_share_activation` | `LIST_SHARE_ACTIVATION` | height |
| `list_share_consumer_activation` | `LIST_SHARE_CONSUMER_ACTIVATION` | height |
| `list_share_producer_activation` | `LIST_SHARE_PRODUCER_ACTIVATION` | height |
| `list_tick_coin_activation` | `LIST_TICK_COIN_ACTIVATION` for coin-qualified ticker LIST items and the ISSUE colon-root refusal | height |
| `list_transfer_activation` | `LIST_TRANSFER_ACTIVATION` | height |
| `list_union_activation` | `LIST_UNION_ACTIVATION` | height |
| `mainnet_launch_activation` | `MAINNET_LAUNCH_ACTIVATION` | time |
| `malformed_send_bulk_activation` | `MALFORMED_SEND_BULK_ACTIVATION` keeps malformed SEND destinations on the bounded bulk path at the released activation heights. | height |
| `market_list_source_activation` | `MARKET_LIST_SOURCE_ACTIVATION` | height |
| `match_equal_price_oldest_first_activation` | `MATCH_EQUAL_PRICE_OLDEST_FIRST` | height |
| `match_origin_open_activation` | `MATCH_ORIGIN_OPEN_ACTIVATION` | height |
| `metered_size_limit_heights` | `METERED_SIZE_LIMIT_ACTIVATION` ends a contract whose metered text is over a fixed length with one fixed error before it is compiled. It may start earlier than the two rules above, never later. | height |
| `mirror_admission_activation` | `MIRROR_ADMISSION_ACTIVATION` and `MIRROR_ADMISSION_CONSUMER_ACTIVATION` | height |
| `mirror_admission_margin_activation` | `ADMIT_CHAIN_MARGIN_ACTIVATION` | height |
| `native_stack_terminal_heights` | `NATIVE_STACK_TERMINAL_ACTIVATION` | height |
| `nested_execute_gas_sum_activation` | `NESTED_EXECUTE_GAS_SUM_ACTIVATION` | height |
| `oracle_hourly_window_activation` | `ORACLE_HOURLY_WINDOW_FIRST_ROUND` | constant |
| `oracle_preload_causality_activation` | `ORACLE_PRELOAD_CAUSALITY_REFERENCE_COIN` | constant |
| `oracle_price_age_hourly_activation` | `ORACLE_PRICE_AGE_HOURLY_ACTIVATION` | height |
| `oracle_round_time_activation` | `ORACLE_ROUND_TIME_ACTIVATION` | height |
| `oracle_snapshot_age_causality_activation` | `ORACLE_SNAPSHOT_AGE_CAUSALITY_ACTIVATION` | height |
| `oracle_snapshot_age_seconds_activation` | `ORACLE_SNAPSHOT_AGE_SECONDS_ACTIVATION` | height |
| `oracle_stale_round_visibility_activation` | `ORACLE_STALE_ROUND_VISIBILITY_ACTIVATION` | height |
| `order_complete_residual_refund_activation` | `ORDER_COMPLETE_RESIDUAL_REFUND_ACTIVATION` returns a completed order's unused GIVE escrow to its source. | height |
| `order_expiry_cap_activation` | `ORDER_EXPIRY_CAP_ACTIVATION` caps ORDER, SWAP and DISPENSER expiries per block at `ORDER_EXPIRY_MAX_PER_BLOCK` in ascending action order and keeps expired items still awaiting expiry from being matched or edited. | height |
| `order_match_price_cross_activation` | `ORDER_MATCH_PRICE_CROSS_ACTIVATION` | height |
| `order_match_waiting_price_activation` | `ORDER_MATCH_WAITING_PRICE_ACTIVATION` settles a local ORDER match at the price of the offer already waiting. | height |
| `order_swap_payout_policy_activation` | `ORDER_SWAP_PAYOUT_POLICY_PER_TOKEN` | height |
| `ownership_escrow_holder_activation` | `OWNERSHIP_ESCROW_HOLDER_ACTIVATION` binds an ownership escrow release to the offer that currently holds it. | height |
| `pass_progress_retirement_activation` | `PASS_PROGRESS_RETIREMENT_ACTIVATION` | height |
| `price_batch_admission_activation` | `PRICE_BATCH_ADMISSION_ACTIVATION` | height |
| `price_fee_batch_landed_activation` | `PRICE_FEE_BATCH_LANDED_ACTIVATION` | height |
| `price_landed_median_bound_activation` | `PRICE_LANDED_MEDIAN_BOUND_ACTIVATION`; UNARMED on mainnet and testnet, active from regtest block 0. | height |
| `price_landed_strict_activation` | `PRICE_LANDED_STRICT_ACTIVATION` | height |
| `price_pair_activation` | `PRICE_PAIR_WIDEN_ACTIVATION` | time |
| `price_scale_activation` | `PRICE_V1_CANONICAL_ACTIVATION` and the price format constants | mixed |
| `price_sig_tally_activation` | `PRICE_SIG_TALLY_ACTIVATION` | height |
| `price_wire_trailing_activation` | `PRICE_WIRE_TRAILING_ACTIVATION` | height |
| `price_zero_validity_activation` | `PRICE_ZERO_VALIDITY_ACTIVATION` | time |

## R through X

| Module prefix | Principal registry row | Unit |
|---|---|---|
| `reassemble_chunk_parent_status_activation` | `REASSEMBLE_CHUNK_PARENT_STATUS_ACTIVATION` | height |
| `rejected_holder_scan_activation` | `REJECTED_HOLDER_SCAN_ACTIVATION` rejects holder-independent DIVIDEND and CALLBACK failures before the full holder history is read. | height |
| `remote_token_admission_activation` | `REMOTE_TOKEN_ADMISSION_ACTIVATION` | height |
| `resource_fault_signal_heights` | `RESOURCE_FAULT_SIGNAL_ACTIVATION` | height |
| `retraction_signing_activation` | `RETRACTION_SIGNING_ACTIVATION` | height |
| `return_oversize_heights` | `RETURN_OVERSIZE_ACTIVATION` suppresses and flags a serialized VM return over 65,536 UTF-16 units while keeping the successful run's state. | height |
| `revive_discriminator_activation` | `REVIVE_DISCRIMINATOR_ACTIVATION` | height |
| `rollcall_activation` | `ROLLCALL_ACTIVATION` | epoch |
| `rollcall_gates_activation` | `ROLLCALL_GATES_ACTIVATION` | epoch |
| `same_token_offer_refusal_activation` | `SAME_TOKEN_OFFER_REFUSAL_ACTIVATION` | height |
| `savepoint_cache_invalidation_activation` | `SAVEPOINT_CACHE_INVALIDATION_ACTIVATION` clears id-name and pending status/action memos and disables balance deltas after savepoint rollback, at the processing chain's height. Earlier blocks retain the historical cache behavior. | height |
| `send_caret_pack_key_activation` | `SEND_CARET_PACK_KEY_ACTIVATION` | time |
| `send_gated_total_tick_id_activation` | `SEND_GATED_TOTAL_TICK_ID_ACTIVATION` | time |
| `send_required_fields_activation` | `SEND_REQUIRED_FIELDS_ACTIVATION` | height |
| `settlement_bounds_activation` | `SETTLEMENT_BOUNDS_ACTIVATION` | height |
| `slash_grid_activation` | `SLASH_GRID_ACTIVATION` | height |
| `slash_historical_set_activation` | `SLASH_HISTORICAL_SET_ACTIVATION` | height |
| `slash_ledger_consolidation_activation` | `SLASH_LEDGER_CONSOLIDATION_ACTIVATION` | height |
| `slash_oracle_admission_tail_activation` | `SLASH_ORACLE_ADMISSION_TAIL_ACTIVATION` | height |
| `slash_revive_historical_exemption_activation` | `SLASH_REVIVE_HISTORICAL_EXEMPTION_ACTIVATION` | height |
| `source_payout_list_policy_activation` | `SOURCE_PAYOUT_LIST_POLICY_ACTIVATION` applies the payout token's address lists to DIVIDEND and CALLBACK sources. | height |
| `stake_key_proof_activation` | `STAKE_KEY_PROOF_ACTIVATION` | height |
| `stake_key_reuse_activation` | `STAKE_KEY_REUSE_ACTIVATION` | height |
| `stake_ownership_consistency_activation` | `STAKE_OWNERSHIP_CONSISTENCY_ACTIVATION` uses one stake owner and signer set for membership, weight, burns, unstakes and reverts. | height |
| `stake_snapshot_meter_activation` | `STAKE_SNAPSHOT_METER_ACTIVATION` | height |
| `stake_weight_collation_activation` | `STAKE_WEIGHT_COLLATION_ACTIVATION` | height |
| `state_commitment_activation` | `STATE_COMMITMENT_ACTIVATION` | height |
| `state_key_collation_activation` | `STATE_KEY_COLLATION_ACTIVATION` | height |
| `state_subtree_activation` | `STATE_SUBTREE_ACTIVATION` and `ESCROW_LOCKED_LEAF_ACTIVATION` | mixed |
| `swap_edit_rematch_activation` | `SWAP_EDIT_REMATCH_ACTIVATION` | height |
| `swap_positive_balance_amounts_activation` | `SWAP_POSITIVE_BALANCE_AMOUNTS_ACTIVATION` refuses a same-chain SWAP with an empty or zero balance `GET_AMOUNT` and stops older offers with an empty or zero balance amount from matching. | height |
| `sweep_zero_leg_activation` | `SWEEP_ZERO_LEG_ACTIVATION` | height |
| `sweep_list_sleep_activation` | `SWEEP_LIST_SLEEP_ACTIVATION` keeps sleeping or list-restricted balance ticks at their source across SWEEP routes. | height |
| `swq_source_cap_activation` | `SWQ_SOURCE_CAP_ACTIVATION` | height |
| `tick_cache_null_prototype_activation` | `TICK_CACHE_NULL_PROTOTYPE_ACTIVATION` | height |
| `tick_namespace_activation` | `TICK_NAMESPACE_ACTIVATION` | height |
| `tick_normalize_activation` | `TICK_NORMALIZE_ACTIVATION` | height |
| `token_bridge_activation` | `TOKEN_BRIDGE_ACTIVATION` | height |
| `token_policy_activation` | `TOKEN_POLICY_INHERITANCE_ACTIVATION` | height |
| `token_supply_representation_activation` | `TOKEN_SUPPLY_REPRESENTATION_ACTIVATION` | height |
| `touched_key_cap_activation` | `TOUCHED_KEY_CAP_ACTIVATION` caps the ledger keys one SEND, AIRDROP, DIVIDEND or SWEEP touches, and one BATCH's SEND legs, at `MAX_TOUCHED_KEYS_PER_TX` and keeps a SEND with malformed destinations batched, read at the processing chain's own block index. | height |
| `train_activation` | `TRAIN_ACTIVATION` | ruleset |
| `transaction_payment_activation` | `TRANSACTION_PAYMENT_ACTIVATION` exposes bounded transaction payments between contract calls to the VM. | height |
| `unstake_delegated_row_journal_activation` | `UNSTAKE_DELEGATED_ROW_JOURNAL_ACTIVATION` | height |
| `vm_allocation_meter_activation` | `VM_ALLOCATION_METER_ACTIVATION` charges contracts for the memory their values take before it is used, and refuses at deploy and at run any syntax or built-in the meter does not price. | height |
| `vm_deploy_lint_pkg3_activation` | `VM_DEPLOY_LINT_PKG3_ACTIVATION` | height |
| `vm_emission_amount_format_activation` | `VM_EMISSION_AMOUNT_FORMAT_ACTIVATION` | height |
| `vm_exec_lint_activation` | `VM_EXEC_LINT_ACTIVATION` | height |
| `vm_lint_banned_with_heights` | `VM_LINT_BANNED_WITH_ACTIVATION` | height |
| `vm_lint_destructure_heights` | `VM_LINT_DESTRUCTURE_ACTIVATION` | height |
| `vm_lint_global_alias_activation` | `VM_LINT_GLOBAL_ALIAS_ACTIVATION` | height |
| `vm_lint_nesting_depth_activation` | `VM_LINT_NESTING_DEPTH_ACTIVATION` | height |
| `vm_lint_optional_chain_heights` | `VM_LINT_OPTIONAL_CHAIN_ACTIVATION` | height |
| `vm_lint_syntax_depth_heights` | `VM_LINT_SYNTAX_DEPTH_ACTIVATION` | height |
| `vm_math_exact_arith_activation` | `VM_MATH_EXACT_ARITH_ACTIVATION` makes contract math return exact results or refuse them instead of rounding. | height |
| `vm_native_depth_activation` | `VM_NATIVE_DEPTH_ACTIVATION` ends deep nesting at fixed counts on every host, and keeps the VM's own steps off functions a contract can replace. | height |
| `vm_payable_address_heights` | `VM_PAYABLE_ADDRESS_ACTIVATION` exposes the chain-aware `isPayableAddress` validator to contracts. | height |
| `vote_callback_binding_activation` | `VOTE_CALLBACK_BINDING_REQUIRES_USABLE_METHOD` | height |
| `vote_decide_horizon_activation` | `VOTE_DECIDE_HORIZON_ACTIVATION` limits a VOTE v0 poll that sets `DECIDE_THRESHOLD` to an `END_BLOCK` at most 90 days of blocks after its creation block. | height |
| `vote_settlement_exact_activation` | `VOTE_SETTLEMENT_EXACT_ACTIVATION` | height |
| `vote_v3_tick_existence_activation` | `VOTE_V3_TICK_EXISTENCE_ACTIVATION` | height |
| `xchain_bridge_activation` | `XCHAIN_BRIDGE_ACTIVATION` | height |
| `xchain_fee_mode_all_chains_activation` | `XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION` opens XCHAIN fee payment where the token exists. See [start blocks](./flag-days.md#january-update-start-blocks). | height |
| `xchain_name_reserved_activation` | `XCHAIN_NAME_RESERVED_ACTIVATION` reserves new names containing XCHAIN. See [start blocks](./flag-days.md#january-update-start-blocks). | height |

## Hub registry rows

The hub keeps its own registry rows beside the shared block. A hub key is the module path under
the hub's `src/` joined to the export name. These rows are not in the indexer registry; the table
below names each hub module that pairs with an indexer row in the tables above.

| Hub module path | Paired indexer row | Unit |
|---|---|---|
| `oracle/price_batch_stamp_admission` | `price_batch_admission_activation` | height |

## Maintenance rule

When an indexer change introduces a new `*_activation` or `*_heights` module prefix under
`src/protocol_changes`, add it here in the same change train. Keep the exact lowercase prefix so
repository-wide documentation coverage checks can match the registry reference. Document mutable
thresholds on the generated flag-day page instead of copying them into this catalogue.
