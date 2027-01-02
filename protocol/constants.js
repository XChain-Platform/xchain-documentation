/*********************************************************************
 *
 * Copyright © 2025–2026 Dankest, LLC
 * Based on XChain Platform by Dankest, LLC – https://dankest.llc
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * This file is part of XChain Platform. Licensed under the GNU Affero
 * General Public License v3.0 or later; see LICENSE.md. A commercial
 * license (without AGPL source-disclosure terms) is available -
 * contact legal@dankest.llc.
 *
 **********************************************************************
 *
 * XChain Protocol: Canonical Size Limits
 *
 * Single documented source of truth for the protocol-level size caps
 * that more than one service enforces independently. These values had
 * drifted apart before (services each re-declared their own copy and
 * applied it to subtly different quantities), which produced a class of
 * silent-failure bugs where one service accepted data another rejected.
 *
 * Plain CommonJS, zero dependencies; require()-able from any service,
 * tool, or test. Each service keeps its own local copy of these values
 * so it stays self-contained for deployment (the services ship as
 * independent containers and do not share a node_modules tree); the
 * cross-service regression suite asserts every local copy equals the
 * value declared here, so the limits can never silently diverge again.
 *
 ********************************************************************/

// Maximum *compiled* on-chain ACTION push, in bytes.
//
// This is measured against the reassembled script push as it appears on
// chain (i.e. the OP_PUSHDATA-prefixed buffer, BEFORE bitcoin.script.decompile
// strips the push prefix. The indexing decoder is the protocol arbiter: it
// drops any transaction whose compiled ACTION push exceeds this value, so the
// encoder must enforce the identical compiled-size ceiling. A transaction the
// encoder produces above this size would be silently dropped by every node.
const MAX_ACTION_DATA_LENGTH = 8192;

// Taproot-envelope payload ceiling, PER-ENCODING by design: only the
// TAPROOT envelope lane gets it; every legacy lane keeps MAX_ACTION_DATA_LENGTH
// (a global raise would multiply the chunk-lane abuse ceiling ~50x for no
// benefit). Measures the REASSEMBLED envelope payload byte length after
// concatenation of the payload pushes, before parse; the envelope's own
// 520-byte push framing is not counted. Note the deliberate difference from
// MAX_ACTION_DATA_LENGTH, which is framing-inclusive of the single on-chain
// push: the two constants measure different things. Enforced identically in
// the block and mempool paths.
//
// DERIVED FROM WEIGHT, NOT CHOSEN AS A ROUND BYTE COUNT. The binding
// limit is MAX_STANDARD_TX_WEIGHT: a reveal over it is non-standard and no node
// relays it, so a ceiling that admits one strands the commit that funded it.
// Payload bytes ride the witness at ~1 WU each, plus ~3 bytes of OP_PUSHDATA2
// framing per 520-byte chunk (~0.58%) and ~480 WU of fixed input/output/control
// -block overhead. Measured against the real script builder: 400,000 payload
// bytes compile to a 402,353-byte tapscript and a 402,789 WU reveal, which is
// OVER the limit; the true maxima are 397,228 bytes with a P2WPKH change output
// and 397,009 with P2TR change plus a stripped-floor pad. 390,000 sits 7,050 WU
// under the limit in the worst reveal shape, which absorbs a larger change
// output and the §3.5 extra reveal inputs/outputs without going non-standard.
// The 400,000 shipped before 2026-07-31 admitted an unbroadcastable band of
// roughly 397,010..400,000 that the encoder built and the validator accepted.
// If this ever rises, re-derive it from MAX_STANDARD_TX_WEIGHT rather than
// picking a number, and re-check the ratio-cap note below.
const ENVELOPE_MAX_PAYLOAD = 390000;

// Bitcoin Core's MAX_STANDARD_TX_WEIGHT policy limit, in weight units. Exported
// so ENVELOPE_MAX_PAYLOAD's derivation above is checkable by a test that builds
// a real max-payload envelope rather than trusting the arithmetic in a comment.
const MAX_STANDARD_TX_WEIGHT = 400000;

// Bytes added by the OP_PUSHDATA2 push prefix (1-byte opcode + 2-byte
// little-endian length) when a 256..65535-byte payload is compiled into the
// on-chain script. For a single such push the compiled length is therefore
// (decoded payload bytes + OP_RETURN_PUSH_OVERHEAD); smaller payloads use a
// 1- or 2-byte prefix, and multi-segment encodings add one prefix per segment.
// This is why the authoritative cap is enforced on the *compiled* length, not
// on the decoded character count.
const OP_RETURN_PUSH_OVERHEAD = 3;

// Maximum smart-contract source code size, in bytes (64 KiB). Enforced by the
// SDK (pre-flight validation), the indexer (DEPLOY processing) and the VM
// (isolate limit). These were each declared independently and are kept in
// lockstep by the same regression suite.
const MAX_CODE_SIZE = 65536;

// Cross-contract calls (emit.execute). Maximum call depth: a user-submitted
// EXECUTE runs at depth 0; each emit.execute hop adds 1. Enforced by the VM at
// emit time and re-validated by the indexer when it processes the emission.
const VM_MAX_CALL_DEPTH = 4;

// Minimum caller-funded gas reservation per emit.execute call. Bounds call-tree
// fan-out: every call costs at least (VM_EMISSION + VM_MIN_CALL_GAS) out of the
// caller's own gas budget. Enforced by the VM and the indexer in lockstep.
const VM_MIN_CALL_GAS = 5000;

// ── Cross-CHAIN contract calls (emit.crossExecute / XCALL) ──────────────────
// Enforced by the VM at emit time and re-validated host-side by the indexer
// (processEmission + actions/xcall.js); the target chain re-validates the
// signed dispatch row before injecting. See protocol/cross-chain-calls.md.

// Target-side gas ceiling bounds. The injected execution is fee-less on the
// target chain (the caller pre-paid on the source chain), so the per-call cap
// is much tighter than the same-chain 1M execution ceiling. The minimum equals
// VM_MIN_CALL_GAS.
const XCALL_MIN_GAS = 5000;
const XCALL_MAX_GAS = 200000;

// Cross-chain hop budget: a user-originated call is hop 1; a call emitted from
// a cross-chain-injected execution (or from a result callback) is hop 2; more
// requires a fresh user transaction. Bounds X→Y→X ping-pong, which is
// otherwise free after the first hop (injected executions have no fee payer).
const XCALL_MAX_HOPS = 2;

// Source-chain deadline window (blocks). Must comfortably exceed both chains'
// relay confirmation depths plus federation rounds; expiry past deadline_block
// is synthesized deterministically by every source-chain indexer.
const XCALL_MIN_DEADLINE_BLOCKS = 10;
const XCALL_MAX_DEADLINE_BLOCKS = 4000;

// Return payload cap, bytes (pre-base64). The payload is mirrored to every
// indexer and ANCHOR-archived on DOGE; an oversize return becomes status
// 'payload_too_large' with an EMPTY payload (deterministic. Never truncated).
const XCALL_MAX_RETURN_BYTES = 1024;

// Deterministic per-block injection cap on each target chain. Overflow carries
// forward to the next block in (snapshot_block, call_id) order. Never dropped.
const XCALL_MAX_CALLS_PER_BLOCK = 25;

// Age-out window (seconds of consensus block time, measured from a mirrored
// result row's quorum-signed effective_time) past which the SOURCE chain retires
// a result row it can never deliver.
//
// A result row whose call_id matches no local XCALL v0 request is rejected on
// every block and pruned by nothing (pruning is keyed on a recorded callback),
// so a handful of such rows permanently occupy the head of the
// XCALL_MAX_CALLS_PER_BLOCK delivery slice and starve every real result behind
// them. The mirrored row carries no deadline_block of its own, so the age-out
// clock is effective_time: the federation only signs a result after the request
// is buried at its source chain's relay confirmation depth, and one hour covers
// the deepest of those windows (BTC 6 blocks x 600s, LTC 12 x 150s, DOGE 60 x
// 60s). A request still absent an hour past effectiveness is absent because its
// branch is gone, not because this node is behind, and no honest reorg brings it
// back. Where a local request DOES exist (routing mismatch, or a definitively
// unquorate result), its own deadline_block is the exact age-out clock and this
// window is not used.
//
// Retirement is CONSENSUS-VISIBLE: it mints an action row and frees a slot in a
// capped per-block pass, which decides which block a real callback lands in. It
// is therefore flag-day gated (XCALL_RESULT_ORPHAN_RETIREMENT in the indexer's
// protocol_changes.js) and anchored to a rollback-able action_index, so a
// source-chain reorg that restores the missing request also erases the
// retirement and the result delivers normally.
const XCALL_RESULT_ORPHAN_GRACE_SECONDS = 3600;

// ── ATTEST expiry sweep ─────────────────────────────────────────────────────
// Deterministic per-block cap on the ATTEST v0 deadline-expiry sweep.
// Each expired request synthesizes an ATTEST v2 action that flips the request to
// 'expired' and fires its callback, so an unbounded sweep lets a single block
// inherit an arbitrary backlog: one block's processing time (and its actions
// rows) becomes a function of how many requests happened to expire at once,
// which an attacker controls by batching requests with a common deadline.
//
// Overflow carries forward to the next block rather than being dropped: the
// selection is ordered (deadline_block ASC, action_index ASC), a TOTAL order
// because action_index is unique, so the same requests expire in the same order
// on every node, just spread across more blocks. Mirrors the XCALL sibling cap
// above in both value and carry-forward semantics.
//
// CONSENSUS-VISIBLE: the cap decides which block an expiry lands in, which moves
// actions rows, the contract hash and the checkpoint preimage. It ships ungated
// because the fleet-wide replay recomputes all of it.
const ATTEST_MAX_EXPIRIES_PER_BLOCK = 25;

// ── Cross-chain settlement pass ─────────────────────────────────────────────
// Deterministic per-block cap on the CROSS_SETTLE pass, the one
// cross-chain pass that had none: the indexer looped every finalized, effective,
// unsettled match its hub mirror carried, so a mirror backlog injected an unbounded
// number of escrow-releasing actions into a single block transaction, the same
// block-processing-timeout shape the two caps above exist to prevent.
//
// Overflow carries forward rather than being dropped: the selection is ordered
// (snapshot_block ASC, match_id ASC) over quorum-agreed row content, a total order,
// so every operator takes the identical capped prefix and the remainder settles in
// the next block. Mirrors both sibling caps in value and carry-forward semantics.
//
// CONSENSUS-VISIBLE, like both siblings: the cap decides which block a settlement
// lands in. CROSS_SETTLE_PER_BLOCK_CAP in the indexer's protocol_changes.js gates
// the behavior, and the gate is armed at genesis on every network, including
// mainnet. The mainnet genesis arm is replay-safe because indexed mainnet history
// contains no finalized cross-chain match for the cap to defer. The capped prefix
// therefore applies to every historical and future block on every network, and
// overflow carries forward in the total order above. The value below defines the
// capped quantity, while the gate remains the authority for when it applies.
// Keep both facts aligned with the indexer's registry and settlement pass.
const CROSS_SETTLE_MAX_PER_BLOCK = 25;

// ── Cross-chain bridge (protocol/xchain-bridge.md) ──────────────────────────
// Finalized bridge transfer records the XBRIDGE settle pass applies per DESTINATION
// CHAIN per block. Overflow carries forward in (snapshot_block, transfer_id) order
// and is never dropped, the XCALL and CROSS_SETTLE discipline.
//
// Unlike CROSS_SETTLE_MAX_PER_BLOCK above, this cap needs no separate gate. It
// ships inside XCHAIN_BRIDGE_ACTIVATION, below which no chain has ever applied an
// XBRIDGE settle leg. There is no bridge-settlement history for it to reinterpret.
// CROSS_SETTLE keeps its gate even though that gate is armed at genesis everywhere.
//
// Canonical authority for xchain-indexer/src/protocol/constants.js.
const XBRIDGE_MAX_PER_BLOCK = 25;

// ── Token-policy inheritance (protocol/token-bridge.md) ─────────────────────
// Finalized policy snapshots applied per block per chain, at the head of the
// XBRIDGE pass and before any in-leg at that block. Lower than the transfer cap
// because one snapshot is up to six injected actions, each rewriting a full list
// membership, where one transfer is a single credit. Overflow carries forward in
// (snapshot_block, snapshot_id) order across ticks and policy_seq within a tick.
const XPOLICY_MAX_PER_BLOCK = 5;

// Ceiling on the membership of a list a bridged token may carry. No cap existed
// before: LIST items are variadic, the only bound was MAX_ACTION_DATA_LENGTH on one
// action, and every edit persists a complete membership, so a list grew without
// limit across edits. Every snapshot carries the FULL membership and every
// destination rewrites it on apply, so the origin's list length is write
// amplification on every chain holding a copy.
//
// Refused at ISSUE format 7 opt-in and declined at the hub's signing step; never a
// hash input, so a later flag day can raise it.
const XPOLICY_MAX_MEMBERS = 10000;

// Shared-list shares, shared edits and merged unions may each resolve to at most this many
// members. A union may name at most LIST_UNION_MAX_MEMBERS direct member lists.
const LIST_SHARE_MAX_MEMBERS = 10000;
const LIST_META_NAME_MAX_BYTES = 64;
const LIST_META_DESCRIPTION_MAX_BYTES = 512;
const LIST_UNION_MAX_MEMBERS = 16;

// ── Token-gated content (PC-29) ─────────────────────────────────────────────
// Fixed fractional scale for comparing FILE.GATE_MIN_AMOUNT thresholds against a
// holder's balance. The wallet scales both sides to this many fractional digits
// as BigInt (packages/core THRESHOLD_SCALE); the indexer compares with mathjs
// bignumber. A threshold carrying MORE decimal places than this is
// unrepresentable on the wallet side, so the two implementations would disagree
// on the last digit for values neither considers malformed. The indexer therefore
// bounds a threshold's decimal places at min(gate tick divisibility,
// THRESHOLD_SCALE) rather than at divisibility alone.
//
// Cross-repo twin: xchain-wallet packages/core THRESHOLD_SCALE. These two must
// move together or the disagreement returns.
const THRESHOLD_SCALE = 18;

const MULTIPART_FILE_MAX_PARTS = 65535;
const MULTIPART_FILE_MAX_BYTES = 262140000000;
const FILE_MULTIPART_ACTIVATION_TIME = {
    mainnet: 0,
    testnet: 1794787200,
    regtest: 0,
};

// ── Chunked DEPLOY (DEPLOY v4 carriers + DEPLOY v2/v3 assemble) ─────────────
// A contract whose base64(code) exceeds the single-tx budget is split across
// ordered DEPLOY v4 carrier actions and reassembled by a DEPLOY v2/v3 keyed on
// the CODE_HASH. Enforced by the indexer (deploy_chunk + deploy assembly) and
// the SDK (chunkHelper splitter) in lockstep.

// Maximum number of chunks one DEPLOY may assemble. base64(MAX_CODE_SIZE) is
// ~87.4 KB; at the conservative per-chunk part budget below that is ~12 chunks,
// so 16 leaves headroom while bounding assembler work + chunk-table DoS.
const MAX_DEPLOY_CHUNKS = 16;

// Maximum bytes of base64 code carried by a single DEPLOY v4 carrier's CODE_PART.
// Sized so the compiled v4 carrier action (action prefix + 64-char CODE_HASH +
// indices + the part) stays comfortably under MAX_ACTION_DATA_LENGTH including
// the OP_PUSHDATA2 prefix. The SDK splits at this size; the indexer rejects a
// larger part (belt-and-suspenders; the decoder already drops oversize pushes).
const MAX_DEPLOYCHUNK_PART_BYTES = 7800;

// ── BATCH command cap (BATCH_ISSUANCE_LIMITS) ───────────────────────────────
// Maximum number of ;-separated sub-commands one BATCH action may carry. The
// count is the raw semicolon-separated list after the `BATCH|<VERSION>|`
// prefix, including empty elements, so 250 commands plus a trailing `;`
// counts as 251 and is over the cap. Checked FIRST, before every other
// batch-level rule. A denial-of-service bound on indexer processing cost
// (every parse-valid sub-command costs an ACTION_INDEX, mappings and,
// on failure, an invalid row), not a product quota: an issuer with 500
// children uses two transactions.
//
// Enforced by the indexer (actions/batch.js `this.commandLimit`) and the SDK
// (batchLimits.js `BATCH_COMMAND_LIMIT`), each its own local copy; this
// cross-service regression suite (protocol-constant-claims.test.js) asserts
// both copies and every prose claim equal this value.
//
// Gated by BATCH_ISSUANCE_LIMITS in the indexer's protocol_changes.js: active
// from genesis on testnet/regtest, and armed on mainnet since 1786838400
// (2026-08-16T00:00:00Z) - see protocol/actions/batch.md. Below that instant
// mainnet history enforces no command cap at all; this constant is the value
// the gate gives it.
const BATCH_COMMAND_LIMIT = 250;

// ── BATCH weighted cost budget (BATCH_COST_WEIGHTING) ───────────────────────
// At/after the BATCH_COST_WEIGHTING activation the flat command count above
// becomes a WEIGHT BUDGET: every sub-command contributes a cost weight and the
// BATCH is refused when the weights SUM to more than this budget. The budget
// is DELIBERATELY the same number as BATCH_COMMAND_LIMIT: with the default
// weight of 1 the sum over an ordinary batch IS its command count, so every
// batch carrying no weighted action is admitted or refused exactly as before,
// including the error string (`invalid: COMMAND (limit)`). The two constants
// are equal today and separately meaningful; do not collapse them into one,
// or a future budget retune silently moves the pre-flag count cap.
//
// Enforced by the indexer (actions/batch.js `weightBudget`) and mirrored by
// the SDK (batchLimits.js `BATCH_WEIGHT_BUDGET`), each its own local copy;
// the cross-service regression suite (protocol-constant-claims.test.js)
// holds all three copies and every prose claim equal to this value.
//
// Armed at genesis (0) on every network, mainnet by the 2026-09-09 genesis arm.
// The budget check replaces BATCH_ISSUANCE_LIMITS's count cap in the same first
// position and reuses its classification of sub-commands, so the indexer reads
// it only where that gate is active: the effective mainnet activation is
// 2026-08-16T00:00:00Z, even though this gate's own mainnet value sits below it.
const BATCH_WEIGHT_BUDGET = 250;

// Per-action COST WEIGHTS for the budget above. An action absent from this
// table weighs the DEFAULT of 1: one action index, its mappings and at most
// one invalid row, roughly constant whatever the action. Two classes cost
// more and are weighted for different reasons:
//
//   - FAN-OUT (AIRDROP, DIVIDEND): the table base is 25 because the
//     recipient count is not on the wire. DIVIDEND stays flat. At or above
//     BATCH_AIRDROP_LEG_WEIGHT_ACTIVATION, AIRDROP multiplies this base by
//     the leg count already present in its wire params; below it AIRDROP is
//     flat. The multiplier lives in the weighing code on both sides, never
//     in this vendored table.
//   - VM (DEPLOY, EXECUTE, XEXEC): contract code runs. 30 is the smallest
//     round weight at which a full batch of worst-case VM sub-commands stays
//     under the 250 ordinary-equivalent bound at every measured cost ratio.
//
// A chunk-carrier DEPLOY (format 4) is DISCOUNTED to the default 1: the
// indexer short-circuits it into chunk storage before the VM path ever runs,
// so it is a row write, not a contract run. The discount lives in the
// weighing code on both sides, never in either table, so the vendored tables
// stay byte-equal with no carve-outs.
//
// THE INVARIANT: every weight is an integer >= 1. That is what keeps the
// cheap count check a sound pre-filter for the weighted one (a count over
// the cap implies a weight sum over the budget), so the count cap is still
// checked first and still reported first.
const BATCH_COMMAND_WEIGHTS = Object.freeze({
    AIRDROP:  25,
    DIVIDEND: 25,
    DEPLOY:   30,
    EXECUTE:  30,
    XEXEC:    30,
});

// ── Stake-weighted quorum (STAKE_WEIGHTED_QUORUM / WI-1) ────────────────────
// Consensus-critical activation: at/above this BTC-anchored snapshot_block the
// federation quorum becomes stake-WEIGHTED (signers' summed source stake must
// exceed 2/3 of total active snapshot stake) instead of count-based (2f+1 of the
// pubkey COUNT).
//
// Keyed on the BTC `snapshot_block` carried by every settlement/checkpoint
// canonical (NOT each chain's local processing height) so the hub and the BTC,
// LTC and DOGE indexers all flip on the SAME anchor. A per-chain local-height
// gate would fork: one snapshot_block lands at different local heights per chain.
// The `network` is also taken from the row, so the gate is env-independent.
//
// Enforced IDENTICALLY by the hub (every PBFT tally engine), the indexer
// (every settlement-signature gate + recovery), and the sdk/explorer/sync
// verifiers. All five keep a local copy of this map; the cross-service
// regression suite asserts they equal these values, so the activation height
// can never silently diverge (a divergence forks the chain).
//
// mainnet is ARMED (2026-07-07) to a concrete near-term height: 961000, the
// BTC-anchored flag-day at which mainnet flips from the count-based quorum
// rule to stake-weighted. BTC anchor ~2026-08-04; hub + ALL indexers (+
// sdk/explorer/sync copies) MUST deploy before this height. testnet/regtest
// activate at genesis so the e2e / regtest stack exercises stake-weighting
// from block 0.
const STAKE_WEIGHTED_QUORUM_ACTIVATION = {
    mainnet: 961000,      // ARMED 2026-07-07: BTC anchor ~2026-08-04; deploy hub + ALL indexers (+ sdk/explorer/sync copies) before this height
    testnet: 0,
    regtest: 0,
};

// EQUIV_HEADER_ACTIVATION (WI-2 bump 2): the BTC-anchored flag-day at/above which every
// consensus canonical is prefixed with a uniform signed header
// `EQUIV|<ENGINE_TAG>|<ROUND_ID>|<VIEW>||<CONTENT>`. This is consensus-breaking (it changes the
// signed preimage of every settlement/checkpoint/price/attestation signature + the config-change
// PBFT canonical), so it is gated, kept byte-identical to the local copies in
// xchain-{hub,indexer,sdk,explorer,sync}/src/consensus/equivocation_header.js by the
// cross-service regression suite, and must deploy hub + ALL indexers atomically. Its sole
// consumer is the SLASH v0 equivocation-slashing action, which is only constructible from
// post-flag-day (header-carrying) messages. Same ARMED height and deploy-by convention as
// STAKE_WEIGHTED_QUORUM_ACTIVATION: mainnet is armed to 961000 (2026-07-07; BTC anchor
// ~2026-08-04), not a disabled placeholder.
const EQUIV_HEADER_ACTIVATION = {
    mainnet: 961000,      // ARMED 2026-07-07: BTC anchor ~2026-08-04; deploy hub + ALL indexers (+ sdk/explorer/sync copies) before this height
    testnet: 0,
    regtest: 0,
};

// Parse and validate each XORACLE content's canonical mirror-admission tail before comparing rounds.
// Reject different-round pairs before a public signature can burn an honest capability bond.
const SLASH_ORACLE_ADMISSION_TAIL_ACTIVATION = {
    mainnet: 0,
    'BTC:testnet': 165450,
    'LTC:testnet': 5155700,
    'DOGE:testnet': 68153400,
    testnet: 165450,
    regtest: 0,
};

// CANONICAL_REORG_BUFFER / SNAPSHOT_BURIAL_ACTIVATION: a hub never resolves a
// capability snapshot at the height it was handed. CapabilitySnapshot subtracts
// CANONICAL_REORG_BUFFER first, because stake state at the tip is not reorg-safe, while the
// wire keeps the RAW height (the signed checkpoint's snapshot_block, the mirrored
// capability_snapshots rows, an ATTEST request's block_index). The convention is that every
// consumer buries exactly once, locally; the defect was that only the hub did, so the three
// verifier families that re-derive the set from on-chain state (indexer attest.js, indexer
// recovery.js, sdk light.js) resolved a different set than the signer whenever a validator's
// stake activated or deactivated inside (H - 6, H]. Burying changes ACCEPTANCE, so it is
// flag-day gated and armed at genesis on every network. Mainnet was ruled on 2026-09-09: the
// indexed mainnet history is ISSUE and ANCHOR only (0 validators, 0 stakes, 0 quorum-signed
// artifacts measured), so burying reinterprets nothing there and a from-genesis replay is the
// witness. Kept byte-identical to the local copies in
// xchain-{hub,indexer,sync,sdk}/src/consensus/snapshot_reorg_buffer.js by the cross-service regression suite.
const CANONICAL_REORG_BUFFER = 6;
const SNAPSHOT_BURIAL_ACTIVATION = {
    mainnet: 0,           // ARMED at genesis by the 2026-09-09 ruling: identity on the indexed mainnet history (ISSUE and ANCHOR only, measured 2026-09-09)
    // ARMED AT GENESIS, operator-ratified 2026-08-18 (pre-launch: every feature active on
    // testnet). Safe because testnet indexer state is REBUILT from the chain before launch and
    // testnet carries no quorum-signed artifacts to reinterpret (0 validators, 0 stakes, 0
    // checkpoints measured live). Mainnet keeps its own ratification.
    testnet: 0,
    regtest: 0,
};

// STATE_COMMITMENT_ACTIVATION (light-client SPV, spec §6.4): the flag-day at/above which
// each indexer computes + commits the additive per-block `state_root` (balances+stakes SMT)
// and `block_merkle_root`. ADDITIVE (the three consensus block hashes + BLOCK_HASH_VERSION are
// untouched), so it is not consensus-breaking by itself; it only adds new committed roots that
// the xchain-sync follower recomputes and HALTS on if they diverge. UNLIKE the two maps above,
// this gates on the chain's OWN local block_index (each chain starts committing its own per-block
// root at its own height); the Phase 2 checkpoint/ANCHOR extension that SIGNS these roots gates on
// snapshot_block. Kept byte-identical to the local copies in xchain-indexer/src/consensus/gates/
// state_commitment_gate.js + xchain-sync/src/consensus/gates/state_commitment_gate.js (and xchain-hub
// at Phase 2) by the cross-service regression suite. ARMED MID-CHAIN 2026-07-07 with per-chain
// '<COIN>:<network>' keys (one shared height cannot fit BTC ~957k and DOGE ~6.28M at once; bare
// network key remains for regtest; coin-less mainnet/testnet lookups stay inert). Same heights
// as the two state-hash gate maps, so ONE deploy-by date governs all Cohort-C flips; each height
// precedes the Cohort-B BTC anchor (961000) as the checkpoint-commitment ordering requires.
const STATE_COMMITMENT_ACTIVATION = {
    'BTC:mainnet':  958500,     // ARMED 2026-07-07 at tip 957062; ~10 days of margin
    'LTC:mainnet':  3143000,    // ARMED 2026-07-07 at tip 3138154; ~8 days
    'DOGE:mainnet': 6291000,    // ARMED 2026-07-07 at tip 6280094; ~7.5 days
    'BTC:testnet':  145000,     // ARMED 2026-07-07 at tip 143299
    'LTC:testnet':  4805000,    // ARMED 2026-07-07 at tip 4797675
    'DOGE:testnet': 67000000,   // ARMED 2026-07-07 at tip 66498605 (fast chain, wide margin)
    regtest: 0,                 // armed from genesis: fresh regtest stacks exercise the roots end to end
};

// CHECKPOINT_COMMITMENT_ACTIVATION (light-client SPV, spec §6.1/§6.3, Phase 2): the flag-day at/above
// which the quorum-signed checkpoint canonical (and the on-chain ANCHOR) COMMIT the additive
// `state_root` + `block_merkle_root` (with their version bytes) that STATE_COMMITMENT_ACTIVATION made
// the indexer compute in Phase 1. Post-flag-day the checkpoint canonical string gains
// `|STATE_ROOT|STATE_ROOT_VERSION|BLOCK_MERKLE_ROOT|BLOCK_MERKLE_VERSION` and each section of the ANCHOR
// checkpoint bundle (v0) carries the roots on DOGE; pre-flag-day both keep their old shape and the roots
// are absent. (The restarted wire set is v0/v1/v2, see ANCHOR_ACTIVATION below.) Consensus-relevant
// for signature verification (the signed preimage changes), so it must deploy hub + ALL indexers + the
// SDK/explorer verifiers atomically.
//
// UNLIKE STATE_COMMITMENT_ACTIVATION (which gates on each chain's OWN local block_index, since each chain
// computes its own per-block root), this gates on the BTC-anchored `snapshot_block` carried by every
// checkpoint canonical, exactly like STAKE_WEIGHTED_QUORUM_ACTIVATION / EQUIV_HEADER_ACTIVATION, so the
// hub and the BTC/LTC/DOGE indexers all flip the SIGNED shape on the same anchor. The operator MUST pick
// a snapshot_block at/after which every checkpointed chain is already past its own STATE_COMMITMENT
// flag-day (else the engine would have no roots to sign). Kept equal to the registry row
// checkpoint_commitment_activation.CHECKPOINT_COMMITMENT_ACTIVATION every repo's registry parts carry
// (sync reads it at checkpoint.js to decide whether to expect the roots) by the cross-service
// regression suite. Same
// ARMED height and deploy-by convention as the maps above: mainnet is armed to 961000
// (2026-07-07; BTC anchor ~2026-08-04), not a disabled placeholder.
const CHECKPOINT_COMMITMENT_ACTIVATION = {
    mainnet: 961000,      // ARMED 2026-07-07: BTC anchor ~2026-08-04; deploy hub + ALL indexers (+ sdk/explorer/sync copies) before this height
    testnet: 146000,      // ARMED 2026-07-22 (commit 0e418c8c): first BTC-testnet anchor past all three STATE_COMMITMENT testnet thresholds; was 0, which forced the SPV root suffix from testnet genesis before the indexer computes roots, so the hub refused to sign every testnet checkpoint
    regtest: 0,
};
// CHECKPOINT_SUPERSEDE_ACTIVATION: the BTC snapshot_block height at/above which a state checkpoint
// may carry `supersedes_from` (H, the lowest block a retroactive gate move changed) and `rules_digest`
// (the applied-rules digest the replaying indexer reports). A hub sets both on the first checkpoint it
// finalizes after its indexer replays from H; every later checkpoint leaves them null. When both are
// present the checkpoint canonical gains `'|SUPERSEDE|' + supersedes_from + '|' + rules_digest` after
// the root suffix and before the EQUIV wrap, and readers report every earlier checkpoint on the same
// (chain, network) at or above supersedes_from as superseded (a reader rule, never an UPDATE). Below
// the height a checkpoint carrying the fields is refused at propose, co-sign and persist.
//
// Read with coin BTC at the snapshot_block on every side. Consensus-relevant for signature
// verification (the signed preimage changes), so hubs and every verifier (indexers, SDK, explorer,
// sync) must run the new code before the armed height.
//
// Mainnet runs from genesis. Testnet is armed per chain by the <COIN>:testnet keys; the bare
// testnet key is only the fallback. Regtest is 0 so the rail drill exercises it.
const CHECKPOINT_SUPERSEDE_ACTIVATION = {
    mainnet: 0,
    'BTC:testnet': 158557,
    'LTC:testnet': 4949697,
    'DOGE:testnet': 68035864,
    testnet: 9999999999,
    regtest: 0,
};

// ANCHOR_REWARD_ACTIVATION (anchor-reward re-derivation): the flag-day at/above which the validator
// anchor reward stops being TRUSTED from the hub over a key-authenticated JSON-RPC (since retired)
// and is instead
// DERIVED by every indexer from the on-chain ANCHOR bytes. Post-flag-day the hub emits a publisher-
// bearing ANCHOR checkpoint bundle (v0 of the restarted wire set, whose sections carry the SPV roots)
// carrying the elected publisher pubkey plus a 2f+1 `oracle_publish` attestation (XANCPUB) over the
// `anchor_bundle` reward tuple; the indexer verifies that quorum and credits the publisher with
// ANCHOR_REWARD_AMOUNT (a frozen consensus constant, NEVER from the wire). Below the flag-day the
// legacy anchor wire applies and the PUBLISHER tail an anchor carries earns no derived credit.
// Consensus-relevant (the
// credited reward becomes a COLLECT-spendable per-block ledger row), so it must deploy hub + ALL
// indexers atomically. Like CHECKPOINT_COMMITMENT_ACTIVATION / STAKE_WEIGHTED_QUORUM_ACTIVATION it gates
// on the BTC-anchored `snapshot_block` carried by every ANCHOR canonical. Kept byte-identical to the
// local copies in xchain-{hub,indexer}/src/consensus/gates/anchor_reward_gate.js by the cross-service regression
// suite. Same ARMED height and deploy-by convention as the maps above: mainnet is armed to 961000
// (2026-07-07; BTC anchor ~2026-08-04), not a disabled placeholder.
const ANCHOR_REWARD_ACTIVATION = {
    mainnet: 961000,      // ARMED 2026-07-07: BTC anchor ~2026-08-04; deploy hub + ALL indexers (+ sdk/explorer/sync copies) before this height
    testnet: 0,
    regtest: 0,
};

// ANCHOR_REWARD_AMOUNT: the frozen validator anchor-publish reward, signed into the XANCPUB attestation
// by the hub and re-derived by the indexer (never from the wire). Changing it is itself a flag-day.
const ANCHOR_REWARD_AMOUNT = '10.00000000';

// ARCHIVE_REWARD_ACTIVATION (archive-reward re-derivation): the flag-day at/above which the
// anchor_archive reward stops riding the key-authenticated hub JSON-RPC rail (since retired) and is
// instead
// DERIVED by every indexer from the on-chain ANCHOR archive-head bytes (v1 of the restarted wire set,
// carrying the same PUBLISHER + 2f+1 XANCPUB attestation tail the v0 bundle carries, attested over an
// 'anchor_archive' canonical keyed on MATCH_BATCH_SEQ). This retires the last insider-with-key
// reward-forge surface the per-chain ANCHOR_REWARD flag-day left open. Below the flag-day the legacy
// tail-less archive wire applies and an archive head's PUBLISHER tail earns no derived credit.
// Consensus-relevant, same
// deploy rules and snapshot_block gating as ANCHOR_REWARD_ACTIVATION; kept byte-identical to the
// local copies in
// xchain-{hub,indexer}/src/consensus/gates/anchor_reward_gate.js by the cross-service regression suite.
const ARCHIVE_REWARD_ACTIVATION = {
    mainnet: 963000,      // ARMED 2026-07-16, RE-PINNED 2026-08-12 off 969500 onto the shared pre-freeze train boundary (tip 959,853 on 07-27 at ~144 blocks/day + 21d); deploy every consumer before this era
    testnet: 0,
    regtest: 0,
};

// ANCHOR_ACTIVATION: the DOGE height (per network) at/above which the ANCHOR wire set restarts at
// version 0 (v0 = the per-network checkpoint bundle, v1 = the archive head with its publisher tail,
// v2 = the archive continuation chunk). Every ANCHOR mined BELOW this height, of any version, is
// invalid ('invalid: ANCHOR before activation'); at/above it versions 0/1/2 parse, version 3 (the
// archive fold) parses only once ANCHOR_FOLD_ACTIVATION is also active, and every other version
// byte is 'invalid: VERSION (unknown)'. Keyed on the action's OWN DOGE block_index
// (data['BLOCK_INDEX'] at parse time, anchor_actions.block_index_doge), never on SNAPSHOT_BLOCK or
// the checkpointed height: the row being judged is the anchor itself. Mainnet 6360000 has
// activated: the DOGE tip passed it near 2026-09-03 (tip 6371762 on 2026-09-12) with no arming
// ruling, and the 2026-10-09 ruling accepts it as live with the value unchanged.
// Testnet 67858600 is 24 blocks above its last pre-restart anchor (67858576) and is already past.
// Neither is 0, because both carry pre-restart history (mainnet 56 rows, testnet 11, measured
// 2026-08-30): at 0 the gate can never fire, so the retired wires fall through to the restarted
// version table and are read as shapes they are not. The old per-chain version 0 would report as a
// checkpoint bundle carrying SPV roots and a publisher attestation, and the old tail-less version 1
// as an archive head with a publisher tail; on mainnet those rows carry state_root NULL 36/36 and
// no publisher_attestations field at all 56/56. Regtest is 0: its stacks are rebuilt from genesis.
// Operator rulings 2026-08-30.
const ANCHOR_ACTIVATION = {
    mainnet: 6360000,
    testnet: 67858600,
    regtest: 0,
};

// Gates validation that an archive head's MATCH_COUNT equals its archive member count.
// Mainnet is active from genesis; testnet is armed per chain by the <COIN>:testnet keys
// (the bare testnet key is the fallback); regtest is genesis-active.
const ARCHIVE_MATCH_COUNT_ACTIVATION = {
    mainnet: 0,
    'BTC:testnet': 155001,
    'LTC:testnet': 4906040,
    'DOGE:testnet': 67962387,
    testnet: 9999999999,
    regtest: 0,
};

// Gates validation of CHAIN sections and PUBKEY pairs in ascending byte order.
// Mainnet is active from genesis; testnet is armed per chain by the <COIN>:testnet keys
// (the bare testnet key is the fallback); regtest is genesis-active.
const ANCHOR_BUNDLE_ORDER_ACTIVATION = {
    mainnet: 0,
    'BTC:testnet': 155001,
    'LTC:testnet': 4906040,
    'DOGE:testnet': 67962387,
    testnet: 9999999999,
    regtest: 0,
};

// ARCHIVE_REWARD_AMOUNT: the frozen archive-publish reward, signed into the archive XANCPUB
// attestation by the hub and re-derived by the indexer (never from the wire). Kept equal to the
// hub's historical default (ANCHOR_REWARD_PER_PUBLISH). Changing it is itself a flag-day.
const ARCHIVE_REWARD_AMOUNT = '10.00000000';

// ANCHOR_REWARD_DERIVE_ACTIVATION (Option C, derive-on-BTC-side): the flag-day at/above
// which anchor + archive reward derivation RELOCATES from the DOGE indexer to the BTC indexer.
// ANCHOR is DOGE-only, but capability staking (hence the resolvable stake source the reward write
// needs) is BTC-only, so the DOGE-side derivation gated by ANCHOR_REWARD_ACTIVATION /
// ARCHIVE_REWARD_ACTIVATION silently DROPS every publisher reward. At/above this gate the DOGE
// indexer skips the reward write, the hub INSERTs one append-only `anchor_reward_attestations`
// row per attested reward tuple after the XANCPUB quorum resolves (mirrored via hub_db_sync), and
// the BTC indexer derives the reward from the mirrored row (re-verifying the XANCPUB sigs against
// its own local oracle_publish/stake set at snapshot_block) into validator_rewards at
// block_index = snapshot_block. Consensus-relevant (COLLECT-spendable), same snapshot_block gating
// and atomic-deploy rules as ANCHOR_REWARD_ACTIVATION. It CANNOT ride the 961000/963000 boundaries
// (already live on testnet/regtest, so no coordinated flip window; and one gate must cover both
// the `anchor_bundle` and `anchor_archive` reward families). Kept byte-identical to the local copies in
// xchain-{hub,indexer}/src/consensus/gates/anchor_reward_gate.js by the cross-service regression suite.
// Active from genesis on every network. Testnet was armed at 0 by the 2026-08-11 operator
// ruling: it was re-genesised with no pre-flag history, so there is no legacy set to diverge
// from and no mid-upgrade window to protect, and it is where the relocated derive path gets
// exercised first. Mainnet was armed at 0 by the 2026-09-09 ruling: 0 anchor reward
// attestations and 0 validator_rewards rows exist on any mainnet chain (measured 2026-09-09),
// so no derived reward is reinterpreted, and a from-genesis replay is the witness.
const ANCHOR_REWARD_DERIVE_ACTIVATION = {
    mainnet: 0,           // ARMED at genesis by the 2026-09-09 ruling: identity on the indexed mainnet history (ISSUE and ANCHOR only, measured 2026-09-09)
    testnet: 0,           // ARMED at genesis 2026-08-14 per the 2026-08-11 operator ruling
    regtest: 0,
};

// ANCHOR_REWARD_MIRROR_MATURITY (the fleet-agreed mirror-completeness watermark, in BTC
// blocks). Derivation under the gate above does NOT mature a mirrored attestation at
// snapshot_block: that height is the one the XANCPUB signing set was resolved at and is
// already in the past when the row is written (the hub writes only after the DOGE anchor is
// buried, after the publisher failover ladder, and after the hub-to-hub federation hop), so
// keying maturity on it let two nodes with different mirror contents derive the same reward
// at different BTC heights. A row instead matures at snapshot_block + this constant, and a
// node whose attestation mirror is not provably caught up defers the block rather than
// deriving a partial set. It moves the block a COLLECT-spendable reward materializes at, so
// it is a hashed value frozen with the map above; changing it needs its own flag-day. Kept
// byte-identical to xchain-{hub,indexer}/src/consensus/gates/anchor_reward_gate.js.
const ANCHOR_REWARD_MIRROR_MATURITY = 144;   // ~24h of BTC blocks

// ANCHOR_FOLD_ACTIVATION (ANCHOR v3, archive fold): the DOGE height (per network) at/above
// which the ANCHOR wire set gains a fourth version. v3 carries the same per-chain checkpoint
// sections as v0 plus, optionally, one archive section bound to one of those sections by an
// explicit WRAPPER_SECTION_INDEX, so a network emits ONE anchor transaction per cycle instead
// of a separate v0 bundle and v1/v2 archive pair. v0, v1 and v2 freeze byte-for-byte and stay
// parseable forever; this gate only ever ADDS the new version, never narrows an existing one.
// Below the height a version-3 anchor is 'invalid: VERSION (unknown)', exactly like any
// version this restart never shipped. See protocol/actions/anchor.md.
//
// Consensus-relevant (it changes which version bytes parse and moves the archive leg's signed
// bytes onto whichever chain section's WRAPPER_SECTION_INDEX names), so it must deploy hub +
// ALL indexers atomically, like every sibling ANCHOR gate. Keyed on the anchor's OWN DOGE
// block_index, the ANCHOR_ACTIVATION convention, never on SNAPSHOT_BLOCK.
//
// Mainnet is active from genesis. Testnet is armed per chain by the <COIN>:testnet keys;
// the bare testnet key is only the fallback.
// Regtest stays null unless XC_ANCHOR_FOLD_REGTEST_ACTIVATION arms both fold gates together.
const ANCHOR_FOLD_ACTIVATION = {
    mainnet: 0,
    'BTC:testnet': 155001,
    'LTC:testnet': 4906040,
    'DOGE:testnet': 67962387,
    testnet: 9999999999,
    regtest: null,
};

// ANCHOR_ROW_ROOT_ACTIVATION: the shared height gate for ANCHOR v3 archive form 2. The DOGE
// indexer requires the row at both the mined DOGE block_index and the wire's BTC snapshot_block;
// canonical and light clients read the BTC height. LTC entries preserve the shared registry
// shape but have no LTC-plane consumer. Bare public-network keys remain the UNARMED fallback.
// Regtest is unpinned until XC_ANCHOR_ROW_ROOT_REGTEST_ACTIVATION arms it.
const ANCHOR_ROW_ROOT_ACTIVATION = {
    'BTC:mainnet': 981280,
    'LTC:mainnet': 3234805,
    'DOGE:mainnet': 6509936,
    mainnet: 9999999999,
    'BTC:testnet': 167982,
    'LTC:testnet': 5205393,
    'DOGE:testnet': 68206700,
    testnet: 9999999999,
    regtest: null,
};

// Terminates legacy v1 anchor_archive rewards only where ANCHOR_FOLD_ACTIVATION is also active.
// Mainnet is active from genesis; testnet is armed per chain, and regtest exercises the term
// from genesis once the fold is armed.
const ANCHOR_ARCHIVE_FOLD_TERM_ACTIVATION = {
    mainnet: 0,
    'BTC:testnet': 156230,
    'LTC:testnet': 4912984,
    'DOGE:testnet': 67989993,
    testnet: 9999999999,
    regtest: 0,
};

// ARCHIVE_SECTION_VERDICT_STATE_HASH_ACTIVATION: the flag-day at/above which a folded v3
// anchor's archive verdict is SECTION-SCOPED. `setAnchorArchiveStatus` stamps only the archive
// row (`match_batch_seq IS NOT NULL AND version <> 2`) instead of the whole action, so a late
// chunk CRC failure on the archive leg can never retroactively invalidate checkpoint sections
// light clients already consumed. This moves a consensus-hashed preimage
// (`xchain-indexer/src/consensus/state_hash.js` and its byte-identical twin
// `xchain-sync/src/consensus/state_hash.js` both gate the class-6 state-hash preimage on the
// archive-head predicate), so it remains an explicit map even though it arms with the fold.
//
// ARMED ONLY WITH THE FOLD in practice: a section-scoped verdict has no folded action to scope
// before v3 exists, so its value must equal ANCHOR_FOLD_ACTIVATION on every network.
//
// Mainnet is active from genesis. Testnet is armed per chain by the <COIN>:testnet keys;
// the bare testnet key is only the fallback.
// XC_ANCHOR_FOLD_REGTEST_ACTIVATION arms this regtest entry with the fold, never ahead of it.
const ARCHIVE_SECTION_VERDICT_STATE_HASH_ACTIVATION = {
    mainnet: 0,
    'BTC:testnet': 155001,
    'LTC:testnet': 4906040,
    'DOGE:testnet': 67962387,
    testnet: 9999999999,
    regtest: null,
};

// ARCHIVE_ROLLCALL_PRESENCE_ACTIVATION: the BTC snapshot_block height at/above which the
// archive leg is elected, signed and judged against the archive_publish capability set instead
// of oracle_publish. At a BTC block b where the oracle_publish set is resolved, archive_publish
// is the stake-weighted oracle_publish set at b minus every row whose source appears in
// rollcall_absences for E*, the latest epoch with rolled = 1 AND close_block <= b; when no such
// epoch exists, or the subtraction leaves no row, it is the full oracle_publish set. Hubs write
// the set into capability_snapshots and the DOGE indexer reads it through the mirror, so a
// member absent from the last roll call no longer counts toward the archive quorum.
//
// Read with coin BTC at the snapshot_block on every side, the DOGE indexer included, and only
// where stake-weighted quorum is active. Consensus-relevant (it moves the archive head and
// wrapper-section quorum verdicts), so hubs must run the new code before the armed height.
//
// Mainnet runs from genesis. Testnet is armed per chain by the <COIN>:testnet keys; the bare
// testnet key is only the fallback. Regtest is 0: with no rolled epoch the set equals oracle_publish.
const ARCHIVE_ROLLCALL_PRESENCE_ACTIVATION = {
    mainnet: 0,
    'BTC:testnet': 158557,
    'LTC:testnet': 4949697,
    'DOGE:testnet': 68035864,
    testnet: 9999999999,
    regtest: 0,
};

// ROLLCALL (validator liveness eviction). A roll call is a signed proof of presence bound to a
// BTC epoch block's ledger_hash: hubs sign, an elected leader lands the signatures on DOGECOIN
// as a ROLLCALL action, and the BTC indexer -- the only place the membership predicate runs --
// closes each epoch by proving that DOGE action the way the anchor rail already proves anchors.
// A source absent for K consecutive ROLLED epochs is evicted by a synthetic UNSTAKE, so its
// stake deactivates and refunds after the cooldown. Nothing is burned: absence is not an offense.
//
// All eight values are CONSENSUS on a SHARED-LEDGER network. They decide which epochs exist, which
// signatures count, and at what BTC height an eviction and a COLLECT-spendable reward materialise,
// so on mainnet and testnet none may be read from the coin registry, env, or
// coins.resolveConfirmations() -- the argument anchor_reward_activation.js makes for its own
// maturity and burial depths. By operator ruling 2026-09-01 that rule is SCOPED to networks with a
// shared ledger: a regtest chain is private, no two regtest venues validate the same blocks, and
// refusing a venue-pinned height only left the AT1-AT10 acceptance suite with nowhere to run. Kept
// byte-identical to xchain-{indexer,hub}/src/consensus/gates/rollcall_gate.js by the cross-service suite.
//
// Keyed on the carried BTC EPOCH_HEIGHT on BOTH chains (the snapshot_block convention of
// STAKE_WEIGHTED_QUORUM_ACTIVATION), never on either chain's local height, so a pre-activation
// roll call is inert on DOGE and on BTC alike and no second DOGE-height flag day exists.
// ARMED on mainnet at genesis (0) by the 2026-09-09 ruling: the indexed mainnet history carries
// 0 validators and 0 roll-calls (measured 2026-09-09), so arming reinterprets nothing there.
// REGTEST ARMS AT 0, but only when the venue OPTS IN with XC_ROLLCALL_REGTEST_ACTIVATION, and the
// 2026-08-31 finding is why the default stays inert: arming a network commits every BTC indexer on
// it to a wired DOGE peer, because the epoch close cannot decide a non-empty responsible set
// without one and defers rather than read silence as absence. A single-coin BTC regtest venue has
// no DOGE peer, so a hardcoded regtest height wedged every such venue at its first close. A venue
// that runs both chains opts in; a BTC-only venue is left alone.
const ROLLCALL_REGTEST_ARMED_HEIGHT = 0;
const ROLLCALL_REGTEST_ENV = 'XC_ROLLCALL_REGTEST_ACTIVATION';
function resolveRegtestActivation(env){
    let raw = (env || {})[ROLLCALL_REGTEST_ENV];
    if(raw === undefined || raw === null) return null;
    let s = String(raw).trim().toLowerCase();
    if(s === '' || s === 'off' || s === 'inert' || s === 'false' || s === 'no' || s === 'none') return null;
    if(s === 'armed' || s === 'genesis' || s === 'on' || s === 'true' || s === 'yes')
        return ROLLCALL_REGTEST_ARMED_HEIGHT;
    if(/^\d+$/.test(s)){
        let h = parseInt(s, 10);
        if(Number.isFinite(h) && h >= 0) return h;
    }
    return null;   // fail CLOSED; the service copies also warn on stderr
}
const ROLLCALL_ACTIVATION = {
    mainnet: 0,           // ARMED at genesis by the 2026-09-09 ruling: identity on the indexed mainnet history (0 validators, 0 roll-calls, measured 2026-09-09)
    testnet: 151200,      // 1008 x 150 = 144 x 1050; tip was 150400 on 2026-08-30, ~5.5 days out
    regtest: resolveRegtestActivation(process.env),   // ARMS AT 0 when the venue sets XC_ROLLCALL_REGTEST_ACTIVATION
};

// ROLLCALL_GATES_ACTIVATION: the EPOCH height at/above which the roll-call is published as ROLLCALL
// v1, carrying a GATES field (the comma-joined, sorted `<module>.<EXPORT>` keys of every shared
// consensus gate the publisher's build knows), the canonical appends sha256(GATES), and the epoch
// close records one rollcall_gates row per verified signer of a ROLLED epoch. The attestation
// capability set then drops, for a request at block H, any validator whose most recent recorded
// list is NOT a superset of the gates active at H; a validator with no recorded list is never
// dropped (liveness eviction owns the never-rolled case). Keyed on rules, never on a release
// version: a release that changes no gate changes nothing here.
//
// Its own height, not ATTEST_ZERO_CONF_ACTIVATION's, because it changes a different canonical on a
// different cadence. Signers sign over the PUBLISHER's list, so a fleet mid-roll across an epoch
// fails to roll that epoch: roll between epochs, never across one, and size the testnet height to a
// roll that lands between them. Regtest is env-derived on the ROLLCALL precedent and ships inert:
// a venue that arms the ROLLCALL rail opts in here separately with XC_ROLLCALL_GATES_REGTEST_ACTIVATION.
// The mainnet and testnet heights are kept value-identical to the local copies in
// xchain-{hub,indexer}/src/consensus/gates/rollcall_gates_gate.js by the parity suite; regtest is not.
const ROLLCALL_GATES_REGTEST_ARMED_HEIGHT = 0;
const ROLLCALL_GATES_REGTEST_ENV = 'XC_ROLLCALL_GATES_REGTEST_ACTIVATION';
function resolveRegtestGatesActivation(env){
    let raw = (env || {})[ROLLCALL_GATES_REGTEST_ENV];
    if(raw === undefined || raw === null) return null;
    let s = String(raw).trim().toLowerCase();
    if(s === '' || s === 'off' || s === 'inert' || s === 'false' || s === 'no' || s === 'none') return null;
    if(s === 'armed' || s === 'genesis' || s === 'on' || s === 'true' || s === 'yes')
        return ROLLCALL_GATES_REGTEST_ARMED_HEIGHT;
    if(/^\d+$/.test(s)){
        let h = parseInt(s, 10);
        if(Number.isFinite(h) && h >= 0) return h;
    }
    return null;   // fail CLOSED; the service copies also warn on stderr
}
const ROLLCALL_GATES_ACTIVATION = {
    mainnet: 0,           // ARMED at genesis
    testnet: 152208,      // SIZED 2026-09-08: the first epoch boundary (151200 + 1008) after the v0.16.0 roll, which lands between the 151200 and 152208 closes
    regtest: resolveRegtestGatesActivation(process.env),   // ARMS AT 0 when the venue sets XC_ROLLCALL_GATES_REGTEST_ACTIVATION
};

// ROLLCALL_INTERVAL_BLOCKS: epoch cadence in BTC blocks. Weekly on the live networks (1008 BTC
// blocks) per the 2026-08-30 ruling; regtest uses 30 so an acceptance run does not mine 2 x 1008.
const ROLLCALL_INTERVAL_BLOCKS = { mainnet: 1008, testnet: 1008, regtest: 30 };

// ROLLCALL_ACCEPT_WINDOW_BLOCKS: how long after the epoch block a signature may still land, in
// BTC blocks. The window endpoint's BTC header stamp is what cuts the DOGE chain (see below).
const ROLLCALL_ACCEPT_WINDOW_BLOCKS = { mainnet: 144, testnet: 144, regtest: 12 };

// ROLLCALL_PROOF_DELAY_BLOCKS: BTC blocks after the window closes before the epoch closes, giving
// the DOGE side time to bury. MUST be >= 1: blocks.block_time for a block is written by
// createBlock AFTER that block's own processing, so the window endpoint must be a strictly
// earlier block than the close or the close reads a timestamp that does not exist yet.
const ROLLCALL_PROOF_DELAY_BLOCKS = { mainnet: 36, testnet: 36, regtest: 2 };

// ROLLCALL_DOGE_MATURITY: DOGE blocks past the window cut before a DOGE indexer's answer is
// admissible, the anchor rail's own burial depth. Bounds the residual: a DOGE reorg deeper than
// this that removes a counted signature after the BTC close cannot be undone from BTC.
const ROLLCALL_DOGE_MATURITY = { mainnet: 60, testnet: 60, regtest: 2 };

// ROLLCALL_EVICT_MISSES (K): consecutive rolled epochs a source must be absent for to be evicted.
// K=2 weekly means an outage shorter than ~6 days can never evict, and 2-3 weeks idle always does.
const ROLLCALL_EVICT_MISSES = 2;

// ROLLCALL_STREAK_LOOKBACK (2K): how many rolled epochs back the K-streak may reach. Bounds an old
// absence so a source that leaves for months and returns starts clean.
const ROLLCALL_STREAK_LOOKBACK = 4;

// ROLLCALL_REWARD_AMOUNT: the frozen rollcall-publish reward, minted on the BTC side to the
// ELECTED LEADER only (never to whoever published first, which would be a fee-bidding race no hub
// can bump). Parity with ANCHOR_REWARD_AMOUNT per the 2026-08-30 ruling; never from the wire.
const ROLLCALL_REWARD_AMOUNT = '10.00000000';

// RETRACTION_SIGNING_ACTIVATION (quorum-class retraction co-signing): the BTC-anchored
// snapshot_block era at/above which a mirror REFUSES an unsigned quorum-class retraction
// broadcast. Kept equal to the registry row
// retraction_signing_activation.RETRACTION_SIGNING_ACTIVATION every repo's registry parts carry
// by the indexer's flag-day placeholder guard suite; a one-sided edit lets the hub sign under
// one era rule while a mirror enforces another, forking the fleet at the boundary (armed
// 2026-07-16).
const RETRACTION_SIGNING_ACTIVATION = {
    mainnet: 963000,      // ARMED 2026-07-16, RE-PINNED 2026-08-12 off 969500 onto the shared pre-freeze train boundary (tip 959,853 on 07-27 at ~144 blocks/day + 21d); deploy every consumer before this era
    testnet: 0,
    regtest: 0,
};

// CROSS_CHAIN_ROYALTY_ACTIVATION (cross-chain royalty match-canonical): the flag-day at/above which
// the validator-signed XMATCH canonical carries the matched orders' royalty payout legs
// (a_payout_legs / b_payout_legs), so a colluding hub cannot strip a royalty from a cross-chain
// match; below it the canonical stays byte-identical to the legacy format, so pre-existing
// signatures keep verifying. Consensus-relevant (the signed preimage changes), so it must deploy
// hub + ALL indexers atomically. Like CHECKPOINT_COMMITMENT_ACTIVATION / ANCHOR_REWARD_ACTIVATION
// it gates on the BTC-anchored `snapshot_block` carried by every XMATCH canonical. The CREATE-side
// acceptance rule (deny a royalty-bearing cross-chain listing while enforcement is impossible) is
// gated separately by the CROSS_CHAIN_ROYALTY entry in the indexer's protocol_changes.js; the
// operator MUST flip this canonical gate first or together with it, NEVER create-side first
// (create-side ON with canonical OFF would put the legs in unsigned mirror fields, the exact
// tamper hole the legs-in-canonical design closes). Kept equal to the registry row
// cross_chain_royalty_activation.CROSS_CHAIN_ROYALTY_ACTIVATION by the cross-service regression
// suite. Same ARMED height and deploy-by convention as the maps above: mainnet is armed to
// 961000 (2026-07-07; BTC anchor ~2026-08-04), not a disabled placeholder.
const CROSS_CHAIN_ROYALTY_ACTIVATION = {
    mainnet: 961000,      // ARMED 2026-07-07: BTC anchor ~2026-08-04; deploy hub + ALL indexers before this height
    testnet: 0,
    regtest: 0,
};

// ATTEST_ADMISSION_ACTIVATION (Pkg 7 / 87441a53 admission rejection): the flag-day at/above
// which the indexer REJECTS an ATTEST v0 request whose responsible set at the request's own
// block is smaller than its REDUNDANCY. Such a request is unservable by construction: the hub
// refuses to start an unfinalizable round (AttestationConsensus.propose skips when
// responsible.length < redundancy, since the indexer requires >= redundancy valid signatures),
// so pre-gate the request would sit pending until deadline expiry. At/above the gate it is
// rejected at admission instead (immediate fee refund path: 'rejected' never escrows). This
// changes on-chain acceptance, so replay below the height must stay bit-identical: below it
// the legacy accept-then-expire behavior is preserved verbatim. Keyed on the request's own
// block_index + network like STAKE_WEIGHTED_QUORUM_ACTIVATION (the shrink this closes comes
// from that gate's source-dedupe), and armed to the SAME anchor so both rules flip together.
// Kept value-identical to the registry row attest_admission_activation.ATTEST_ADMISSION_ACTIVATION
// by the activation-constants parity suite.
const ATTEST_ADMISSION_ACTIVATION = {
    mainnet: 961000,      // ARMED: BTC anchor ~2026-08-04 (same anchor as STAKE_WEIGHTED_QUORUM); deploy ALL indexers before this height
    testnet: 0,
    regtest: 0,
};

// Gate the state-hash class for the batch-completion stamp on a surviving v5 attest head.
// Keep the per-chain testnet values aligned with the consensus gate registry.
const ATTEST_BATCH_HEAD_STATE_HASH_ACTIVATION = {
    'BTC:mainnet':  980201,    // one block above each coin's genesis block: the bundled genesis dumps carry no attest_batch_head section
    'LTC:mainnet':  3154250,
    'DOGE:mainnet': 6498501,
    'BTC:testnet': 156230,
    'LTC:testnet': 4912984,
    'DOGE:testnet': 67989993,
    testnet: 9999999999,
    regtest: 0,
};

// Per-block ATTEST v0 admission caps (framework spec §11.1): the indexer REJECTS an ATTEST v0
// request that would exceed either the per-contract or the network-wide per-block admission
// ceiling (ATTEST_REQUEST_CAPS below). The caps are in force from genesis on every network.
//
// Why a protocol rule rather than a price: an admitted request obliges REDUNDANCY validators to
// make a provider call, and for the `llm` provider that call is a real invoice on each operator's
// own vendor account, while the requester pays a flat VM_ATTEST_REQUEST gas charge that is the
// same for a free HTTP GET as for a paid model. On a fee-bearing network economics bound the
// shape; on testnet neither the coin nor XCHAIN is scarce, so the bound must be consensus.
//
// REFUSAL, not deferral: unlike the three sibling per-block caps (XCALL_MAX_CALLS_PER_BLOCK,
// ATTEST_MAX_EXPIRIES_PER_BLOCK, CROSS_SETTLE_MAX_PER_BLOCK) this caps admission of an action
// already in the block rather than a pass the indexer schedules, so there is no next block to
// carry overflow into. An ATTEST v0 exists only as a VM emission and a failed emission validation
// fails its enclosing EXECUTE, so the refusal lands as a REVERTED EXECUTE: the over-cap request,
// the under-cap requests the same EXECUTE already emitted, and its state writes all roll back
// together, and no ATTEST v0 row is ever stored 'rejected'. The only durable trace is the cap's
// message on contract_executions.error_message. Driven on BTC regtest 2026-09-02.
//
// Counted deterministically from the attests table at (block_index = this block, action_index <
// this action, request_status <> 'rejected'): a total order every node replays identically.

// The cap VALUES applied above. perContract keeps one busy or hostile contract from
// taking the whole ceiling and starving every other contract; perBlock is the number that bounds
// validator spend (at REDUNDANCY 3 and BTC's ~144 blocks/day a full 10/block admits ~1440
// requests/day, i.e. ~4320 provider calls/day across the responsible sets). Sized above any rate
// observed on any network today, so legitimate use never meets them.
const ATTEST_REQUEST_CAPS = {
    perContract: 2,
    perBlock:    10,
};

// ATTEST_RELAY_ACTIVATION (attestation Phase 5 cross-chain delivery): the flag-day
// at/above which the two relay legs of the §12 CrossChainEngine model are accepted on chain:
// ATTEST v3 (an LTC/DOGE-origin request materialized onto BTC, carrying a quorum of cross_chain
// signatures) and ATTEST v4 (the BTC response relayed back to the origin chain, same signature
// rail). Both are new VERSION values on an existing action, so an indexer that has NOT been
// upgraded rejects them as an unknown VERSION while an upgraded one accepts: every indexer and
// hub MUST be deployed before this height, exactly like the sibling maps.
//
// Both legs carry an explicit BTC-anchored SNAPSHOT_BLOCK in their signed canonical, and THAT is
// what this gate is evaluated against, never a local height. Preserving the BTC plane is the whole
// point of the ratified model: CapabilitySnapshot keys the responsible set on a BTC block, and a
// foreign-origin block_index (DOGE ~6.3M / LTC ~3.16M vs BTC ~962K) would break the block-echo
// determinism check with no deterministic anchor. On BTC the v3's own block_index IS the anchor,
// so the responsible set for a relayed request resolves identically to a native one.
//
// The origin-side half of Phase 5 (admitting an LTC/DOGE v0 whose responsible set is empty, so it
// survives long enough to be relayed) is deliberately NOT gated here: it has no BTC anchor to key
// on, and a BTC-derived value compared against an LTC/DOGE local height is already satisfied there
// (the ATTEST_ADMISSION_ACTIVATION plane trap). That half rides the ATTEST_RELAY_ORIGIN block-time
// gate in xchain-indexer/src/protocol_changes.js, which flips every chain at one wall clock.
// Either order of the two gates is safe: origin-first admits requests nothing can service yet and
// they expire on their own deadline (the pre-Phase-5 outcome); BTC-first leaves no origin request
// to relay.
//
// Armed on the shared mainnet cohort anchor. Kept value-identical to the registry row
// attest_relay_activation.ATTEST_RELAY_ACTIVATION by the activation-constants parity suite.
const ATTEST_RELAY_ACTIVATION = {
    mainnet: 963000,      // ARMED 2026-07-30 on the shared BTC anchor, RE-PINNED 2026-08-12 off 969500 with the rest of that cohort; deploy every indexer + hub before this height
    testnet: 0,
    regtest: 0,
};

// BTC snapshot height at which a relayed response reserves two flat broadcast
// allowances from fee escrow before splitting the remainder. Public networks use
// the sentinel until armed; regtest activates at genesis.
const ATTEST_RELAY_FEE_ACTIVATION = Object.freeze({
    mainnet: 0,
    'BTC:testnet': 156230,
    'LTC:testnet': 4912984,
    'DOGE:testnet': 67989993,
    testnet: 156230,
    regtest: 0,
});

// ATTEST_RESPONSIBLE_WIDENING_ACTIVATION (attestation Phase 4 liveness, spec §8.2): the flag-day
// at/above which a request's responsible set WIDENS by one slot per window once the round has
// visibly failed to finalize, instead of staying pinned to the REDUNDANCY validators the hash
// order picked at admission.
//
// THE HOLE IT CLOSES. The responsible set is drawn from on-chain STAKE alone
// (getcapabilityvalidators filters on stake and MIN_STAKE, with no liveness input), because the
// set has to be derivable identically by every hub and every indexer from chain state. A
// validator that is staked and serving nothing therefore keeps its slot forever, and every
// request whose hash order lands on it needs `redundancy` signatures from a set that can only
// produce `redundancy - 1`. The round cannot finalize, every retry dies on the consensus round
// timeout, and the request burns its whole deadline window and expires with zero responses.
// Measured on BTC testnet4 2026-09-02: request 77f37a86..., redundancy 3, responsible set of 3
// with one member that has never connected to the federation. Leader rotation does not help,
// because it moves who goes FIRST, never who may SIGN.
//
// WHY IT CANNOT KEY ON LIVENESS. Hubs disagree about who is reachable, so any rule of the form
// "skip a member that looks silent" forks the set. The ladder is therefore a pure function of
// chain height, exactly like the leader-rotation and model-fallback ladders it sits beside: the
// set widens on a schedule whether or not anyone is actually down, and a healthy round finalizes
// long before the first widen step is reached.
//
// WHAT IT DOES NOT RELAX. `redundancy` VALID signatures are still required to finalize, so the
// independent-replication count the request asked for is unchanged. Widening only grows the pool
// of validators permitted to supply them, and only after the assigned set has demonstrably
// failed for WIDEN_START_STEP windows.
//
// MONOTONICITY, which is what makes the two sides safe to evaluate at different heights. The hub
// derives its step from the indexer tip it polled; the indexer derives the v1 verify filter's
// step from the block the RESPONSE landed in, which is always at or above that tip. So the
// indexer's set is always a SUPERSET of the one the signing hub used, and a signature authorized
// at proposal time can never be rejected at validation time.
//
// The gate is evaluated on the REQUEST's own block, not the response's, so a request admitted
// below the height never widens and one admitted above always may: the rule for a given request
// is fixed the moment it is admitted and cannot change mid-window.
//
// Kept value-identical to the local copies in xchain-{hub,indexer}/src/consensus/gates/attest_responsible_widening_gate.js
// by the activation-constants parity suite.
const ATTEST_RESPONSIBLE_WIDENING_ACTIVATION = {
    mainnet: 0,           // ARMED at genesis by the 2026-09-09 ruling: identity on the indexed mainnet history (0 attestations, measured 2026-09-09)
    testnet: 150780,      // ARMED 2026-09-02. Tip was 150760 at 17:08Z running 20 min/block, so ~20 blocks (~6.5h). Sized to OUR fleet's deploy wave, not to the community's, and the SAFETY comes from deploy ORDER rather than from this margin: only an upgraded hub can PRODUCE a widened ATTEST v1, so indexers upgraded before hubs leaves no divergence window even if the height arrives mid-deploy.
    regtest: 0,           // ARMED at genesis so the e2e venue exercises the ladder
};

// The ladder's own constants. FROZEN, and deliberately NOT the hub's operator-tunable
// ATTESTATION_CONFIRMATIONS / ATTESTATION_LEADER_ROTATION_BLOCKS: those two shape only which hub
// goes first, which no validator checks, whereas these shape WHO MAY SIGN, which every indexer
// checks. Sourcing them from per-hub config would let one operator's tuning fork the set.
//
// PROPORTIONAL TO THE REQUEST'S OWN WINDOW, not a fixed block count. A fixed window sized to sit
// after leader rotation's cap of 3 never fires at all inside a short deadline: the case this
// exists for (deadlineBlocks 10, confirmations 3) leaves 7 serviceable blocks and rotation alone
// consumes every one of them. So the serviceable span is divided into `maxSlots + 1` equal
// segments, one per widening level, exactly as attestation_escalation.modelIndex divides the same
// span across approved models.
//
// maxSlots 2 bounds how far the pool can grow: enough to absorb two dead members of a set, small
// enough that the deterministic assignment stays the dominant property. The first segment is
// always the unwidened set, so a healthy round never sees a widened set at all.
const ATTEST_RESPONSIBLE_WIDENING = {
    confirmations: 3,
    maxSlots:      2,
};

// ATTEST_RESPONSE_MIRROR_ACTIVATION (attestation response mirror): the flag-day at/above which a
// finalized attestation response stops being an on-chain ATTEST v1 transaction that a validator
// broadcasts and pays a Bitcoin fee for, and instead rides the hub mirror the way PRICE rounds do.
// Below the height an attestation costs TWO on-chain transactions (the v0 request inside the
// EXECUTE the user already paid for, plus the validator-paid v1 response) and the contract callback
// fires only when the v1 mines. At or above it the responsible set's finalized artifact is written
// to the hub's attestation_responses table, gossiped to the whole federation, streamed to every
// indexer through the hub mirror, and applied at a block that is a pure function of the SIGNED
// effective_time and the indexer's own chain state. The full history still reaches the chain in
// periodic ATTEST v5/v6 batches, so a node replaying the chain alone re-derives every callback.
//
// The gate is evaluated on the REQUEST's own BTC block, not the response's, exactly like
// ATTEST_RESPONSIBLE_WIDENING_ACTIVATION and ATTEST_ADMISSION_ACTIVATION: the rule for a given
// request is fixed the moment it is admitted, so no request can be admitted under one regime and
// answered under the other while the fleet crosses the height. The same height selects the
// CANONICAL the responsible set signs (the mirror-era canonical appends the signed effective_time),
// so the two eras never share a signature. A relayed request (a v0 admitted on LTC or DOGE) is
// served on BTC as its ATTEST v3 materialization and the v3's BTC block keys the gate.
//
// Unlike the widening ladder, deploy ORDER cannot cover a straddle here: an upgraded hub stops
// broadcasting v1 entirely, so an indexer that has not upgraded would simply never see the
// response. The height is therefore armed past a SYNCHRONIZED fleet window (hubs, indexers and
// explorer together, the HUB_SCHEMA_VERSION 4->5 flip) with no request straddling it.
//
// Kept value-identical to the registry row attest_response_mirror_activation.ATTEST_RESPONSE_MIRROR_ACTIVATION
// by the activation-constants parity suite.
const ATTEST_RESPONSE_MIRROR_ACTIVATION = {
    mainnet: 0,           // ARMED at genesis; the mirror response path applies from the first mainnet request.
    testnet: 151324,      // ARMED 2026-09-07 at the chain tip on the operator ruling: exercising the mirror on testnet is the point of this train, so it activates on deploy rather than waiting on a future height.
    regtest: 0,           // ARMED at genesis so the e2e mirror venue exercises the mirror path
};

// ATTEST_ZERO_CONF_ACTIVATION (the zero-confirmation flip): the flag-day at/above which, keyed on
// the REQUEST's own BTC block, (A) a hub serves the request at the tip it was mined at instead of
// waiting ATTESTATION_CONFIRMATIONS blocks, (B) the frozen widening ladder runs its second stage
// (ATTEST_RESPONSIBLE_WIDENING_V2: starts at the request block, one headroom slot from step 0), and
// (C) the applier falls through an inert candidate mirror row to the next one. One height for all
// three because each is consensus-adjacent: A feeds the leader slot and model index every hub in a
// round must agree on, B shapes who may sign, C decides which row binds. The responsible set is
// still resolved CANONICAL_REORG_BUFFER blocks below the request on both sides; the wait only ever
// protected the hub's own provider spend against a reorged request.
//
// ORDERING: wherever this is non-null it must be >= both ATTEST_RESPONSE_MIRROR_ACTIVATION and
// ATTEST_RESPONSIBLE_WIDENING_ACTIVATION, and both must be non-null there (the hub refuses boot
// otherwise off regtest; the indexer's parity suite asserts it). Testnet is sized after the INDEXER
// wave is confirmed complete, because change C is indexer-only and an old indexer strands a request a
// new one binds. Floor on testnet: 151324.
//
// Kept value-identical to the registry row attest_zero_conf_activation.ATTEST_ZERO_CONF_ACTIVATION
// (the hub's src/attestation/attest_zero_conf_gate.js reads it)
// by the activation-constants parity suite.
const ATTEST_ZERO_CONF_ACTIVATION = {
    mainnet: 0,           // ARMED at genesis together with the mainnet response mirror.
    testnet: 151800,      // SIZED 2026-09-08 (tip 151483 at 07:32Z, about 5 blocks/h): above the 151324 mirror floor and past the v0.16.0 indexer-then-hub roll; keyed on the request block.
    regtest: 0,           // ARMED at genesis so the e2e mirror venue exercises the flip
};

// ATTEST_RESPONSIBLE_WIDENING_V2: the widening ladder's second stage, selected by
// ATTEST_ZERO_CONF_ACTIVATION on the request block. startOffset 0 starts the ladder AT the request
// block (named startOffset, not confirmations, because it is a ladder-start offset and the hub's
// ATTESTATION_CONFIRMATIONS is a different knob). headroom 1 grants one extra slot from step 0, so a
// set holding one member that can never sign finalizes inside the first segment with no clock at
// all. maxSlots 2 is kept, so the pool can reach redundancy + 3. Headroom widens who may EARN, never
// who is CHARGED: the persisted assignment and the missed_count charge stay on the unwidened slice.
//
// Kept value-identical to the local copies in xchain-{hub,indexer}/src/consensus/gates/attest_responsible_widening_gate.js
// by the activation-constants parity suite.
const ATTEST_RESPONSIBLE_WIDENING_V2 = {
    startOffset: 0,
    headroom:    1,
    maxSlots:    2,
};

// ATTEST_BROADCAST_FEE_CAP: the per-provider broadcast-fee allowance a fulfilled ATTEST settle pays the leader,
// denominated in NATIVE coin (whole coins, not satoshis) and converted to XCHAIN at the oracle
// price read at the SETTLE block. The allowance is paid FLAT rather than metered against the
// settling transaction's actual miner fee: that number comes from each node's own decoder and is
// not consensus-hashed, so keying a spendable reward on it would put per-node decoder output into
// the ledger.
//
// PROVIDERS holds the shipped per-provider figure; DEFAULT covers a provider registered through an
// operator ATTESTATION.PROVIDERS overlay that this map does not name; HARD_MAX clamps every
// resolved value including an overlay's, which is what keeps the bound consensus-visible instead
// of operator-controlled (without it a hostile overlay drains a request author's whole escrow into
// the leader's pocket). Consensus-visible the moment the gate arms, so a change needs its own
// flag-day exactly as the height does.
const ATTEST_BROADCAST_FEE_CAP = {
    DEFAULT:  '0.00010000',
    HARD_MAX: '0.00100000',
    PROVIDERS: {
        http_get: '0.00010000',
        llm:      '0.00010000',
    },
};

// ORACLE_FEE_OUTPUT_ACTIVATION (PRICE v1 oracle usage fee): the flag-day
// at/above which the DECODER persists a native-coin output paying a DISPENSER's
// ORACLE_ADDRESS into transaction_outputs, so the indexer's validateOracleFee can see the
// fee that was actually paid. Keyed on BLOCK TIME (not height) because dispensers settle on
// BTC, LTC and DOGE, whose heights diverge; compared with the same >= semantics the indexer's
// protocol_changes gates use.
//
// The mainnet value is NOT free to choose: capturing a second output on a data-bearing
// transaction makes it fan out to two rows in getDecoderBlockData, and BELOW the indexer's
// FIX_OUTPUT_FANOUT flag-day (protocol_changes.js, mainnet block_time 1786060800) such a
// transaction is a consensus-critical fault that HALTS the block. This gate must therefore
// never precede FIX_OUTPUT_FANOUT; it is armed to exactly the same instant so capture begins
// in the same block the collapse does. Below it a Mode B create against a fee-bearing oracle
// is rejected with 'missing oracle fee output' whether or not the payer paid, which is the
// fail-closed direction and costs nothing while no mainnet chain holds a dispenser.
// testnet/regtest are genesis-on, matching FIX_OUTPUT_FANOUT there.
//
// Vendored byte-equal into xchain-decoder/src/protocol/constants.js; the parity suites keep
// the two copies and the indexer's FIX_OUTPUT_FANOUT timestamp in lockstep.
const ORACLE_FEE_OUTPUT_ACTIVATION = {
    mainnet: 1786060800,  // 2026-08-07 00:00:00 UTC, the contract-era flag-day FIX_OUTPUT_FANOUT rides
    testnet: 0,
    regtest: 0,
};

// ORACLE_FEE_SET_CAPTURE_ACTIVATION (PRICE v1 oracle usage fee, set-membership capture): the
// flag-day at/above which the DECODER captures a DISPENSER v2 (edit/refill) oracle-fee output
// by SET MEMBERSHIP over EVERY open Mode B dispenser of the paying SOURCE, instead of the one
// top-ranked row the legacy lookup picks. Keyed on BLOCK TIME with the same >= semantics as
// ORACLE_FEE_OUTPUT_ACTIVATION, which it never precedes: set capture only widens a capture
// that gate has already switched on.
//
// WHY IT EXISTS: a v2 payload names its target by DISPENSER_ACTION_INDEX, an id in the
// INDEXER's action space the decoder does not maintain, so the decoder resolves the oracle by
// SOURCE address. Capture is an address EQUALITY test, so when one source holds several open
// Mode B dispensers with DIFFERENT oracle addresses, a refill of any row but the top-ranked
// one resolves the wrong oracle, NOTHING is captured, and the indexer (which resolves the
// exact DISPENSER_ACTION_INDEX target) rejects a valid refill after the payer's native payment
// is already spent. Testing membership over the whole set captures the right output for every
// row; the extra outputs a multi-oracle source's refill may also capture are ones the indexer
// ignores, which is the over-capture direction the decoder's advisory open-view calls safe.
//
// CONSENSUS-AFFECTING: it changes the set of outputs persisted to transaction_outputs, so an
// ungated widening breaks from-genesis byte-identity and forks validators. The legacy
// single-pick therefore stays live BELOW the gate, and a re-decode of pre-flag-day history
// reproduces exactly what the fleet wrote live.
//
// null would mean DISARMED (never active), the fail-closed default no network sits at any
// more. Mainnet was armed by the 2026-09-09 ruling at its base gate's own instant, the earliest
// the ordering above permits: mainnet holds no dispenser (measured 2026-09-09), so no capture is
// reinterpreted and a from-genesis replay is the witness. regtest holds no agreed history (its
// chains are recreated per run), so it is genesis-on and exercises the set path in the venues.
//
// DEPLOY DEADLINE, once an instant is armed: EVERY decoder on that network MUST be running the
// armed value before the instant, or the fleet splits on the first refill of a source holding
// more than one open Mode B dispenser.
//
// Vendored byte-equal into xchain-decoder/src/protocol/constants.js; the conformance suite
// keeps the two copies in lockstep and refuses a value that precedes
// ORACLE_FEE_OUTPUT_ACTIVATION.
const ORACLE_FEE_SET_CAPTURE_ACTIVATION = {
    mainnet: 1786060800,  // ARMED by the 2026-09-09 ruling at its base gate's own instant, the earliest the ordering above permits; identity on the indexed mainnet history (0 dispensers, measured 2026-09-09)
    // ARMED AT GENESIS (instant 0 = always in force), operator-ratified 2026-08-18 under the
    // pre-launch ruling that every feature must be ACTIVE on testnet. This gate fixes a defect
    // that spends a payer native coin and gives nothing back, so a public testnet WILL hit it.
    // Safe at 0 because testnet decoder/indexer state is REBUILT from the chain before launch.
    testnet: 0,
    regtest: 0,
};

// AMOUNT_REPRESENTABILITY_ACTIVATION: the block-time boundary at/above which an
// amount must be a plain unsigned decimal numeral whose integer part fits the
// ledger's DECIMAL(60,18) capacity. Below it the legacy text-shape validator is
// preserved so replay does not re-grade committed actions.
//
// Mainnet is active from genesis. Testnet has live history, so it is armed per coin at the
// COIN:testnet instants below rather than from genesis, and the bare testnet key keeps the
// sentinel. Regtest is genesis-active so replay exercises it.
const AMOUNT_REPRESENTABILITY_ACTIVATION = {
    mainnet: 0,
    'BTC:testnet': 1791061097,
    'LTC:testnet': 1791061097,
    'DOGE:testnet': 1791061097,
    testnet: 9999999999,
    regtest: 0,
};

// DISPENSER_EXPIRY_REALIGN_ACTIVATION (dispenser soft-expire measurement point): the flag-day
// at/above which the DECODER soft-expires open dispensers AFTER the block's transaction loop
// instead of before it, putting its measurement point where the INDEXER's already is. Keyed on
// BLOCK TIME with the same >= semantics as ORACLE_FEE_OUTPUT_ACTIVATION, because dispensers
// settle on BTC, LTC and DOGE, whose heights diverge.
//
// WHY IT EXISTS: the two services expire the same dispenser at opposite ends of the same block.
// The decoder runs db.deleteOpenDispensers BEFORE its transaction loop and then loads the
// open-dispenser address set the loop tests every output against, so on the FIRST block whose
// header time passes an expiration the dispenser is already out of that set. The indexer runs
// utility.processExpirations AFTER its transaction loop (XChainIndexer.js, next to
// processBetPasses), so for every transaction in that same block it still treats the dispenser
// as open. The indexer only ever sees outputs the decoder persisted, so a native payment to
// that dispenser on the boundary block is dropped by the decoder and no DISPENSE ever reaches
// the indexer: the payer's coin is spent and nothing is dispensed for it. That is money-bearing
// and unreachable by any in-memory re-seed, because transactions preceding an edit in the block
// are already past.
//
// At/above the gate the soft-expire moves to the end of the block loop, inside the same block
// transaction, so both services measure expiry at the identical point and a boundary block
// yields the same DISPENSE set on both sides.
//
// CONSENSUS-AFFECTING: it changes the set of outputs persisted to transaction_outputs on
// boundary blocks, so an ungated move breaks from-genesis byte-identity and forks validators.
// The legacy block-start soft-expire therefore stays live BELOW the gate, and a re-decode of
// pre-flag-day history reproduces exactly what the fleet wrote live.
//
// null would mean DISARMED (never active), the fail-closed default no network sits at any
// more. Mainnet was armed at genesis by the 2026-09-09 ruling: mainnet holds no dispenser
// (measured 2026-09-09), so no expiry is reinterpreted and a from-genesis replay is the witness.
// regtest holds no agreed history (its chains are recreated per run), so it is genesis-on and
// exercises the realigned path in the regtest venues.
//
// DEPLOY DEADLINE, once an instant is armed: EVERY decoder on that network MUST be running the
// armed value before the instant, or the fleet splits on the first block whose header time
// passes an open dispenser's expiration.
//
// Vendored byte-equal into xchain-decoder/src/protocol/constants.js; the conformance suite
// keeps the two copies in lockstep.
const DISPENSER_EXPIRY_REALIGN_ACTIVATION = {
    mainnet: 0,           // ARMED at genesis by the 2026-09-09 ruling: identity on the indexed mainnet history (0 dispensers, 0 dispenses, measured 2026-09-09)
    // ARMED AT GENESIS (instant 0 = always in force), operator-ratified 2026-08-18 under the
    // pre-launch ruling that every feature must be ACTIVE on testnet. This gate fixes a defect
    // that spends a payer native coin and gives nothing back, so a public testnet WILL hit it.
    // Safe at 0 because testnet decoder/indexer state is REBUILT from the chain before launch.
    testnet: 0,
    regtest: 0,
};

// DISPENSER_CANCEL_GRACE_ACTIVATION (dispenser cancellation grace capture): the flag-day
// at/above which the DECODER keeps a just-expired dispenser in the block loop's payment
// CAPTURE SET for a grace window past its expiration. Keyed on BLOCK TIME with the same >=
// semantics as DISPENSER_EXPIRY_REALIGN_ACTIVATION, because dispensers settle on BTC, LTC
// and DOGE, whose heights diverge.
//
// WHY IT EXISTS: the indexer keeps a CANCELLED dispenser fillable past its own expiration.
// It excludes `cancelling` rows from its expiration pass (xchain-indexer/src/db.js
// getExpiredItems, `s2.status='open'`), keeps them matchable through
// `status IN ('open','cancelling')` in findMatchingDispensers, and closes only at the
// cancel's block time plus DISPENSER_CLOSE_DELAY (3600s). The decoder mirrors no cancel at
// all, by design, so it soft-expires that dispenser at its raw expiration and drops the
// address from the capture set. Cancel a funded dispenser shortly before its expiration and
// a window opens: the indexer still settles fills, the decoder captures no output, and the
// buyer's native coin reaches the seller with no DISPENSE record and no inventory release.
//
// At/above the gate the CAPTURE SET alone widens: a row whose expiration is no older than
// the grace window stays an eligible payment destination even once the soft-expire has
// stamped it. The soft-expire itself, the expiry MARK, the extend mirror, the oracle-address
// resolution and the hard purge all keep their current timing, which confines the change to
// the over-capture direction the decoder's advisory contract (xchain-decoder/src/db.js,
// above extendOpenDispenserExpirationBySource) calls safe. Delaying the MARK instead reaches
// the legacy single-pick oracle resolution, whose ORDER BY ... LIMIT 1 then ranks a dead row
// first and captures nothing at all: the under-capture direction, a second money-bearing
// defect rather than a fix. Widen the capture set, never the mark.
//
// CONSENSUS-AFFECTING: it changes the set of outputs persisted to transaction_outputs, so an
// ungated widening breaks from-genesis byte-identity and forks validators. The unwidened
// capture set therefore stays live BELOW the gate, and a re-decode of pre-flag-day history
// reproduces exactly what the fleet wrote.
//
// null would mean DISARMED (never active), the fail-closed default no network sits at any
// more. Mainnet was armed at genesis by the 2026-09-09 ruling: mainnet holds no dispenser
// (measured 2026-09-09), so no capture is reinterpreted and a from-genesis replay is the
// witness.
//
// DEPLOY DEADLINE, once an instant is armed: EVERY decoder on that network MUST be running
// the armed value before the instant, or the fleet splits on the first block whose header
// time passes a cancelled dispenser's expiration.
//
// Vendored byte-equal into xchain-decoder/src/protocol/constants.js; the conformance suite
// keeps the two copies in lockstep.
const DISPENSER_CANCEL_GRACE_ACTIVATION = {
    mainnet: 0,           // ARMED at genesis by the 2026-09-09 ruling: identity on the indexed mainnet history (0 dispensers, 0 dispenses, measured 2026-09-09)
    // ARMED AT GENESIS (instant 0 = always in force), matching the sibling
    // DISPENSER_EXPIRY_REALIGN_ACTIVATION under the pre-launch ruling that every feature must
    // be ACTIVE on testnet. This gate closes a defect that spends a payer's native coin and
    // gives nothing back, so a public testnet WILL hit it. Safe at 0 because testnet
    // decoder/indexer state is REBUILT from the chain before launch.
    testnet: 0,
    regtest: 0,
};

// DISPENSER_PURGE_GRACE_ACTIVATION: the block-time boundary at/above which the
// decoder keeps a soft-expired dispenser until its cancellation grace period has
// passed instead of hard-purging it at the raw expiration time. It is a separate
// gate from DISPENSER_CANCEL_GRACE_ACTIVATION because capture eligibility and row
// retention change independently.
//
// Mainnet is active from genesis. Testnet is armed at the cut's flag day under the
// ruling that every testnet gate arms.
// Regtest is genesis-active so the grace-aware purge path is exercised there.
const DISPENSER_PURGE_GRACE_ACTIVATION = {
    mainnet: 0,
    testnet: 1792454400,
    regtest: 0,
};

// DISPENSER_CANCEL_GRACE_PARENT_FLOOR_ACTIVATION: the block-time boundary
// at/above which the decoder's cancellation capture floor becomes
// min(block time, parent protocol time) - 3600 instead of block time - 3600.
// The earlier parent clock keeps the capture set open across the first block
// past the indexer's close-delay boundary.
//
// Mainnet is active from genesis. Testnet is armed at the cut's flag day under the
// ruling that every testnet gate arms.
// Regtest is genesis-active so the parent-anchored floor is exercised there.
const DISPENSER_CANCEL_GRACE_PARENT_FLOOR_ACTIVATION = {
    mainnet: 0,
    testnet: 1792454400,
    regtest: 0,
};

// DISPENSER_ADDRESS_ID_COLLAPSE_ACTIVATION: the block-time boundary at/above
// which decoder batch registration collapse keys each operating address on the
// address id the dispensers table resolves, instead of its raw address spelling.
// This keeps one registration for values that resolve to the same table key and
// avoids a duplicate-key insert selecting a different dispenser by accident.
//
// Mainnet and regtest are active from genesis, and testnet is armed at its cut flag day.
// At and above the gate, collation-equivalent raw spellings collapse to one resolved
// address id before registration.
const DISPENSER_ADDRESS_ID_COLLAPSE_ACTIVATION = {
    mainnet: 0,
    testnet: 1792454400,
    regtest: 0,
};

// Keep exact integer expiration recognition no earlier than the indexer's
// EXACT_INTEGER_WIRE_FIELDS gate on the same network. The rule changes the
// decoder's payment-output capture set, so every decoder must deploy before an
// armed block-time threshold. Mainnet and regtest are active from genesis.
// Vendor this map value-identically into the decoder and pin it in conformance.
const EXACT_INTEGER_EXPIRATION_ACTIVATION = {
    mainnet: 0,
    testnet: 1792605600,
    regtest: 0,
};

// Widen accepted dispenser expiration values at this block-time threshold.
// Mainnet and regtest are active from genesis. Vendor this map under
// the same declaration name used by the decoder's height-setting tooling, then
// export it with the activation suffix for the canonical flag-day index.
const DISPENSER_WIDE_EXPIRATION_GATES = {
    mainnet: 0,
    testnet: 1792605600,
    regtest: 0,
};

// Stop P2WSH source walkback at each chain's local-height threshold once that
// chain supports segwit. DOGE mainnet is active from genesis; DOGE testnet stays
// unarmed until its history is scanned. Vendor this map value-identically into the
// decoder and pin it in conformance.
const P2WSH_WALKBACK_SEGWIT_GATE_ACTIVATION = {
    BTC:  { mainnet: 0, testnet: 0, regtest: 0 },
    LTC:  { mainnet: 0, testnet: 0, regtest: 0 },
    DOGE: { mainnet: 0, testnet: null, regtest: 0 },
};

// CARRIER_WALKBACK_KEY_BINDING_ACTIVATION: the processing chain's own height at/above
// which source attribution through a script-hash or envelope commit is key-bound
//. The P2SH/P2WSH walk-back reaches the funder only when input 0 reveals
// the encoder's chunk-carrier script whose key hash is the funder's P2PKH, P2WPKH or
// P2SH-P2WPKH hash; a Taproot envelope reaches the funder only when its leaf key
// controls the funder output. Otherwise the source is the output spent. Mainnet is
// active from genesis for the 1.0.0 reindex; testnet arms with the release's other
// new gates. Vendor this map value-identically into the decoder and pin it in
// conformance.
const CARRIER_WALKBACK_KEY_BINDING_ACTIVATION = {
    BTC:  { mainnet: 0, testnet: 165450, regtest: 0 },
    LTC:  { mainnet: 0, testnet: 5155700, regtest: 0 },
    DOGE: { mainnet: 0, testnet: 68153400, regtest: 0 },
};

// CARRIER_CHUNK_TEMPLATE_ACTIVATION: the processing chain's own height at/above
// which a P2SH/P2WSH reveal contributes chunks only from inputs that spend the
// encoder's chunk-carrier script, and a carrier whose data element is a bare opcode
// fails the whole transaction instead of losing that chunk silently. Below it every
// input's first data element is read. Unarmed on the public networks until their
// stored reveals are scanned. Vendor this map value-identically into the decoder and
// pin it in conformance.
const CARRIER_CHUNK_TEMPLATE_ACTIVATION = {
    BTC:  { mainnet: null, testnet: null, regtest: 0 },
    LTC:  { mainnet: null, testnet: null, regtest: 0 },
    DOGE: { mainnet: null, testnet: null, regtest: 0 },
};

// DISPENSER_FRESHNESS_SHAPE_ACTIVATION: the processing chain's own height
// at/above which a non-null get_first_seen result with the wrong shape is fatal
// instead of degrading to the legacy fail-open null.
//
// Mainnet, testnet and regtest exercise the strict path from genesis.
const DISPENSER_FRESHNESS_SHAPE_ACTIVATION = {
    'BTC:mainnet':  0,
    'LTC:mainnet':  0,
    'DOGE:mainnet': 0,
    mainnet:        0,
    testnet:        0,
    regtest:        0,
};

// BATCH_SUBCOMMAND_OUTPUT_CAPTURE_ACTIVATION (payment-output capture through a BATCH): the
// flag-day at/above which the DECODER decides which native-coin outputs to persist by looking
// at a BATCH's SUB-COMMANDS instead of only at the top-level ACTION name. Keyed on BLOCK TIME
// with the same >= semantics as ORACLE_FEE_OUTPUT_ACTIVATION, because the affected settlement
// flows run on BTC, LTC and DOGE, whose heights diverge by millions of blocks.
//
// WHY IT EXISTS: capture reads the top-level action string. `decodedData.startsWith("COINPAY|")`
// is FALSE for `BATCH|0|COINPAY|0|x;COINPAY|0|y`, and the matching `startsWith("DISPENSER|")`
// that resolves oracle-fee addresses is false for a batched DISPENSER, so a BATCH carrying
// either action persists NO settlement output and NO oracle-fee output. The indexer only ever
// sees outputs the decoder persisted, so a batched COINPAY reaches it with an empty
// COIN_DESTINATION and settles nothing, and a batched Mode B DISPENSER is rejected for a missing
// oracle fee whether or not the payer paid. Both are money-bearing: the payer's coin is spent and
// nothing settles. At/above the gate the capture decision runs over the batch's sub-command list,
// split exactly as the indexer's BATCH handler splits it, so a batched COINPAY captures the same
// outputs a top-level COINPAY does.
//
// CONSENSUS-AFFECTING: it changes the set of rows written to transaction_outputs, which changes
// indexer verdicts, which changes the ledger. An ungated flip makes a from-genesis re-decode
// capture outputs the live fleet never captured, so the legacy top-level-only view stays live
// BELOW the gate and pre-flag-day history re-decodes byte-identically.
//
// NEVER ARM IT BELOW two sibling instants, both asserted in the decoder's conformance suite:
//   * the indexer's FIX_OUTPUT_FANOUT. A BATCH is a data-bearing, non-COINPAY row, so the extra
//     captured outputs fan it out to several rows, and BELOW that flag-day the indexer treats
//     that as a consensus-critical fault and HALTS the block. Arming this gate earlier does not
//     merely change a verdict, it stops the chain.
//   * the indexer's BATCH_ISSUANCE_LIMITS, which carries the batch-cumulative settlement ledger.
//     Capture without that ledger lets N COINPAY sub-commands settle N obligations from ONE
//     payment, which is the defect that ledger closes; arming capture first would open it.
//
// Mainnet is armed at the same contract-era instant as BATCH_ISSUANCE_LIMITS, so the
// sub-command view and its cumulative settlement ledger switch together. Testnet and
// regtest are genesis-on, matching BOTH sibling gates there
// (FIX_OUTPUT_FANOUT and BATCH_ISSUANCE_LIMITS are all-zeros off mainnet), so the venues exercise
// the sub-command path from block 0.
//
// DEPLOY DEADLINE, once an instant is armed: EVERY decoder on that network MUST be running the
// armed value before the instant, or the fleet splits on the first BATCH carrying a COINPAY or a
// Mode B DISPENSER.
//
// Vendored byte-equal into xchain-decoder/src/protocol/constants.js; the conformance suite keeps
// the two copies in lockstep and refuses a mainnet arm that this canonical copy does not record.
const BATCH_SUBCOMMAND_OUTPUT_CAPTURE_ACTIVATION = {
    mainnet: 1786838400,  // ARMED 2026-08-14 (operator, pre-launch): 2026-08-16T00:00:00Z, the
                          // SAME instant as BATCH_ISSUANCE_LIMITS carries in the indexer. One
                          // decision, one boundary: arming the issuance rework WITHOUT this one
                          // ships a mainnet where a batched COINPAY spends the coin and settles
                          // nothing, and a batched DISPENSER create never dispenses, because
                          // capture would still read only the top-level ACTION name. DEPLOY
                          // DEADLINE: every decoder on mainnet must run this value BEFORE the
                          // instant, or the fleet splits on the first BATCH carrying a COINPAY
                          // or a Mode B DISPENSER.
    testnet: 0,
    regtest: 0,
};

// ENVELOPE_RECOGNITION_ACTIVATION (spec §7): the LOCAL block height
// at/above which the decoder recognizes Taproot-envelope reveals as
// action-bearing transactions, per host chain and network. Recognition (and
// the §3.8 mixed-carrier/multi-envelope rejections, which activate at the same
// height, except the payload-free carrier case, which waits for
// ENVELOPE_CARRIER_RECOGNITION_ACTIVATION below) is fleet-deterministic: every
// decoder for a chain+network MUST flip at the same height or the fleet forks
// on the first envelope. Keyed on each
// chain's OWN local block height (like STATE_COMMITMENT_ACTIVATION) because
// recognition happens while parsing that chain's blocks. DOGE has no segwit,
// hence no envelope: its entry is null (never active) and must stay null.
// MAINNET HEIGHTS PULLED IN 2026-08-02 by operator decision: BTC 961000 ->
// 960850, LTC 3160000 -> 3153500, both ~6 hours out from a measured tip (BTC
// 960812, LTC 3153356) rather than 2 and 12 days. The envelope is a pre-launch
// feature, and standing policy is that only post-launch features carry
// activation dates; the counter-case names the cheap remedy for a cohort
// already deployed and armed, which is to move the constant rather than rebase.
// The fleet has carried the envelope code since the 08-01 train, so nothing is
// wiped, replayed or rescanned. testnet/regtest stay genesis-active, as they
// always were: this gate only ever applied to mainnet. Every decoder on a chain
// MUST carry these values before its height or the fleet forks on the first
// envelope. Vendored byte-equal into xchain-decoder/src/protocol/constants.js;
// the cross-service regression suite keeps the copies in lockstep. Rollout
// order: decoder before encoder.
const ENVELOPE_RECOGNITION_ACTIVATION = {
    BTC:  { mainnet: 960850, testnet: 0, regtest: 0 },
    LTC:  { mainnet: 3153500, testnet: 0, regtest: 0 },
    DOGE: { mainnet: null, testnet: null, regtest: null },
};

// ENVELOPE_CARRIER_RECOGNITION_ACTIVATION (spec §3.8): the LOCAL block height
// at/above which the decoder counts a RECOGNIZED but payload-free carrier as a
// mixed carrier. Below it, arbitration infers a co-present carrier from the
// payload bytes it contributes (or a chunk marker), so an XCHN OP_RETURN that
// deobfuscates to exactly the magic and nothing after it adds zero bytes and
// the envelope is still accepted as an action. Its own height, separate from
// ENVELOPE_RECOGNITION_ACTIVATION, because that gate is already armed on BTC
// and LTC mainnet: changing what §3.8 refuses is a second recognition change
// that every decoder must flip at the same height, and below it the decoder
// behaves exactly as shipped, so replay of indexed history is byte-identical.
// Keep BTC and LTC genesis-active on every network. Keep DOGE null because it
// has no envelope. Every decoder on a
// chain+network MUST run the value before its height or the fleet forks on
// the first envelope beside a marker-only XCHN OP_RETURN; verify by reading
// the armed map out of each RUNNING container. Vendored byte-equal into
// xchain-decoder/src/protocol/constants.js.
const ENVELOPE_CARRIER_RECOGNITION_ACTIVATION = {
    BTC:  { mainnet: 0, testnet: 0, regtest: 0 },
    LTC:  { mainnet: 0, testnet: 0, regtest: 0 },
    DOGE: { mainnet: null, testnet: null, regtest: null },
};

// ── FILE payload compression (spec Part B) ───────────────────────────────────
//
// COMPRESSION is a trailing optional field on FILE v0:
//   FILE|0|NAME|TYPE|TITLE|MEMO|GATE_TICKER|ENCRYPTION_METHOD|KEY_HASH|GATE_MIN_AMOUNT|COMPRESSION
// Empty/absent = raw (every historical FILE); '1' = deflate-raw. The compressed
// bytes are what live on chain and in every database; the field tells a reader
// how to reconstruct the original byte-exactly.
//
// PRESENTATIONAL, NOT CONSENSUS (spec §5.5). FILE validity rules never inspect
// rawData content, so an indexer that has never heard of this field produces
// identical validity verdicts and identical state. That is why it ships as a
// trailing-field extension rather than a version bump, and it is also why the
// field must NEVER be validated: shipped indexers silently ignore unknown
// trailing fields, so a reader that rejected a malformed COMPRESSION value
// would fork validity across the fleet. Unknown or invalid codes degrade to
// serve-raw, everywhere, always.
const COMPRESSION_CODE_DEFLATE_RAW = '1';

// Serve-side decompression ratio cap, enforced as a STREAMED abort (spec §5.5):
// a crafted payload must not be able to bomb an explorer or wallet. 150:1 is
// chosen against deflate-raw's ~1032:1 theoretical maximum (a 1000:1 cap would
// guard nothing) while clearing real-world text ratios by a wide margin.
//
// There is deliberately no separate absolute output cap: ENVELOPE_MAX_PAYLOAD
// (390,000) makes ~58.5 MB the worst reachable inflation, so an absolute bound
// would be dead configuration. That implied bound is COUPLED to the envelope
// ceiling: if ENVELOPE_MAX_PAYLOAD ever rises, revisit this ratio.
const COMPRESSION_MAX_RATIO = 150;

// Pre-compression input cap on rawData at the encoder (spec §5.2). The encoder
// is a hard single-instance service (lockfile guard), so compression
// must be async/streamed and bounded; this is the bound. It applies to the
// bytes handed IN, before any compression attempt. The encoder never
// decompresses anything.
const COMPRESSION_MAX_INPUT_BYTES = 16 * 1024 * 1024;

// ── PRICE v0 pair-name format ─────────────────────────────────────────────────
//
// A PRICE v0 round names each pair as TICKER/FIAT. The ticker side has always been
// bounded to 5 characters, which cannot express the 6-character gas ticker XCHAIN,
// so the XCHAIN/USD pair the native-coin fee path requires is unrepresentable on
// the wire. Widening the bound to 6 is a CONSENSUS WIRE-FORMAT CHANGE: below the
// activation a round carrying XCHAIN/USD is rejected by every node, at/above it
// every node accepts it, and a one-sided deploy forks.
//
// Only the TICKER side widens. The fiat side stays at 5 because no FIAT_CODE
// exceeds 3 characters (VALID_FIAT_CODES below) and a wider bound there would only
// admit garbage this site does not otherwise validate.
//
// There is deliberately no per-entry-drop behaviour to gate. The pair set is inside
// the signed payload (buildPriceV0Payload reconstructs the signable bytes FROM the
// parsed pairs), so dropping one entry changes the payload and fails every
// signature: a signed round is atomic and MUST be accepted or rejected whole. The
// gate therefore changes exactly one thing, which pairs are well-formed.
//
// TIME-keyed, not height-keyed. A PRICE v0 action is parsed by the indexer of
// whichever chain carried it, and BTC/LTC/DOGE heights diverge, so no single height
// names one cutover. Same rationale as FIX_OUTPUT_FANOUT in
// xchain-indexer/src/protocol_changes.js.
//
// DEPLOY ORDER IS PART OF THIS GATE. Widen every hub and every indexer FIRST, while
// nothing proposes the pair; only then may a leader include XCHAIN/USD in a round.
// Reversed, the hub co-sign gate and ingest reject the whole round, stalling ALL 36
// pairs federation-wide and failing fee validation on every chain 1800s later.
const PRICE_PAIR_TICKER_MAX_LEGACY = 5;
const PRICE_PAIR_TICKER_MAX_WIDE   = 6;

// ARMED at genesis on every network. Mainnet was ruled on 2026-09-09: no PRICE action has
// ever been indexed on any mainnet chain (measured 2026-09-09), so the widened ticker bound
// reinterprets nothing and a from-genesis replay is the witness. Arming at 0 rather than at
// a launch instant is what keeps LTC/DOGE native-coin fees payable from the first mainnet
// block that carries one. The vendored copies carry the byte-equal edit.
// testnet/regtest are genesis-on so the widened format is in force in the suites
// and on every test venue today.
const PRICE_PAIR_WIDEN_ACTIVATION = {
    mainnet: 0,           // ARMED at genesis by the 2026-09-09 ruling: identity on the indexed mainnet history (0 PRICE actions, measured 2026-09-09)
    testnet: 0,
    regtest: 0,
};

// ── PRICE v0 signature-tally ordering ─────────────────────────────────────────
//
// The PRICE v0 tally keeps at most one signature per pubkey. Below this gate the
// pubkey enters the dedupe set on FIRST ENCOUNTER, ahead of the capability check
// and the ed25519 verify; at/above it, only AFTER the signature verifies. The
// one-per-pubkey cap is unchanged in both eras.
//
// Mark-then-verify is order-dependent: a garbage signature carrying a qualified
// oracle's pubkey, placed ahead of that oracle's real one, consumes the dedupe
// slot, so the real signature is skipped as a duplicate and a legitimately
// quorate round is rejected on chain. Every other tally site in the platform is
// verify-then-mark already; PRICE was the last pair.
//
// GATED, unlike the Pkg 13 sites, because PRICE is genesis-active on mainnet
// with a NON-EMPTY price-capability validator set and live history, so the
// emptiness argument that made those ungated-safe does not hold here. The change
// is monotone (the qualified-signer set only grows), which moves not just the
// count and stake-weighted quorum verdicts but the oracle_round REWARD SPLIT
// over that signer set, so an ungated change would make a from-genesis reindex
// diverge from the chain the fleet already agreed on. Below the gate the legacy
// ordering is preserved verbatim and replay stays bit-identical.
//
// Keyed on the round's BTC-anchored BTC_BLOCK_HEIGHT (carried inside the signed
// payload), exactly like STAKE_WEIGHTED_QUORUM_ACTIVATION: PRICE v0 is
// publishable on any chain and BTC/LTC/DOGE heights diverge by millions, so a
// local-height gate would flip LTC/DOGE months early. The hub push carries and
// validates the same field, so hub and indexers key on the identical number.
//
// mainnet is ARMED to 963000, the single BTC-height boundary the whole shared
// mainnet cohort shares after the re-pin of 2026-08-12 (off 969500, onto the
// shared pre-freeze train boundary), rather than a newly minted anchor, and
// deliberately not the nearer 961000 whose deploy train shipped on 2026-07-23 and
// whose height has already passed. Deploy every indexer AND every hub before
// this height; they are peers here, not producer and consumer, so a split fleet
// has the hub finalizing rounds the chain rejects. Kept value-identical to the
// registry row price_sig_tally_activation.PRICE_SIG_TALLY_ACTIVATION by the
// activation-constants parity suite.
const PRICE_SIG_TALLY_ACTIVATION = {
    mainnet: 963000,      // ARMED, RE-PINNED 2026-08-12 off 969500 onto the train boundary shared with RETRACTION_SIGNING; deploy ALL indexers + hubs before this height
    testnet: 0,
    regtest: 0,
};

// PRICE_FEE_BATCH_LANDED_ACTIVATION: native-coin fee pricing reads only price rounds
// whose PRICE batch has LANDED on chain at or before the block being priced.
//
// Without the bound, getLatestPrice selects the newest finalized round the node
// HOLDS. A hub-connected node's oracle mirror holds a round the moment consensus
// finalizes it, one batch window before the batch carrying it is mined; a node that
// reads only the chain cannot hold that round until the batch lands in a block it has
// processed. Both nodes are honest and they price the same fee-bearing action against
// different rounds, so a price move past the fee tolerance inside the landing latency
// produces opposite verdicts on the same action. At/after the height every node bounds
// the selection on the landing block's own clock (price_snapshots.batch_block_time),
// which is comparable on every chain, and the two node kinds converge on the newest
// round the chain itself could have shown them.
//
// Keyed on the PROCESSING chain's own block_index, because fee validation runs per
// chain against that chain's blocks. The bound is ADDED to the existing selection,
// never swapped for it, so arming can only narrow which rounds are selectable.
//
// Mainnet is active from genesis and regtest stays unarmed; testnet is armed per coin at the
// COIN:testnet heights below. It makes the freshest selectable round one batch window old, which fits inside the
// pinned price staleness bound only while the batch cadence ceiling holds, so each network
// arms at a coordinated height once that is proven against its own publisher; a regtest
// stack publishes no batch at all, so its seeded rounds carry no landing clock and arming
// there would leave every USD-priced action unpriceable. Kept value-identical to the registry row
// price_fee_batch_landed_activation.PRICE_FEE_BATCH_LANDED_ACTIVATION by the activation-constants
// parity suite.
const PRICE_FEE_BATCH_LANDED_ACTIVATION = {
    mainnet: 0,
    'BTC:testnet': 155001,
    'LTC:testnet': 4906040,
    'DOGE:testnet': 67962387,
    testnet: null,
    regtest: null,
};

// PRICE_ZERO_VALIDITY_ACTIVATION: the action block-time boundary at/above which
// PRICE values must lie strictly inside (0, PRICE_MAX), matching the hub's bound.
// Mainnet and regtest are active from genesis. Public testnet uses a future instant so
// existing history is not re-graded.
const PRICE_ZERO_VALIDITY_ACTIVATION = {
    mainnet: 0,
    testnet: 1790812800,
    regtest: 0,
};

// VALID_FIAT_CODES: the accepted FIAT_CODE allow-list for PRICE actions. The indexer's
// config['FIATS'] keys (xchain-indexer/src/config.js) are the on-chain arbiter; this list
// mirrors them in the indexer's insertion order. The SDK validator (VALID_FIAT_CODES) must
// be a byte-equal allow-list so it never refuses a FIAT the protocol accepts (it previously
// drifted, missing EUR and KRW). The cross-service parity test asserts SDK === this list.
const VALID_FIAT_CODES = ['USD', 'CAD', 'AUD', 'MXN', 'GBP', 'JPY', 'CNY', 'CHF', 'BRL', 'INR', 'EUR', 'KRW'];

// GAS_TICK: the protocol gas token's TICK. The indexer's config['GAS']
// (xchain-indexer/src/config.js) is the on-chain arbiter: it names the token
// debited for capability STAKE, VOTE deposits/escrows, contract gas billing,
// and every other gas-denominated flow. The SDK co-signer policy engine keys
// capability-STAKE spending caps to this tick (STAKE v1/v2 carry no TICK
// field). The cross-service parity test asserts indexer === SDK === this value.
const GAS_TICK = 'XCHAIN';

// ── Oracle federation (xchain-hub) ───────────────────────────────────────────
// Canonical source: xchain-hub/src/constants.js. UNLIKE XCALL_MAX_HOPS above, these
// four are NOT in the GOLDEN set of xcall-constants-cross-repo.test.js; the guards that
// diff this published copy against the canonical live in xchain-hub/test/unit (the
// band-constants mirror test for the first two, the clamp-constants mirror test for
// the last two), so a drift here reddens hub CI. No runtime code reads any of them.

// Coarse global sanity ceiling on an ingested price_snapshots value (pre-scale,
// covers pairs like BTC/KRW up to ~$7M BTC with headroom); rejects
// parse-overflow / misplaced-decimal garbage. Per-pair outliers are caught by
// the co-sign deviation gate and multi-submitter aggregation, not here.
const PRICE_MAX = 10_000_000_000;

// Co-sign deviation band for the oracle PREPARE content-validation gate: a
// follower refuses to co-sign a proposed price that deviates more than this
// fraction from its own local aggregate for the pair. MUST be
// federation-uniform: if hubs used different bands, identical aggregates
// could yield different accept/withhold decisions (a liveness divergence on
// the ±band boundary). 0.05 = 5%.
const ORACLE_DEVIATION_THRESHOLD = 0.05;

// Per-round move clamp on the oracle aggregate: a round's median may move at most
// this fraction from the pair's last finalized price, and a larger move publishes
// at the bound, so a genuine move walks there over several rounds. A pair with no
// finalized price yet is not clamped. MUST be federation-uniform. 0.25 = 25%.
const ORACLE_MAX_CHANGE_PER_ROUND = 0.25;

// The tighter clamp for XCHAIN/USD, which is derived from a thin on-platform market
// rather than external feeds; every other pair uses ORACLE_MAX_CHANGE_PER_ROUND.
// 0.10 = 10%.
const XCHAIN_PRICE_MAX_CHANGE_PER_ROUND = 0.10;

// ORACLE_PRICE_AGE_HOURLY_ACTIVATION: canonical authority for registry row
// oracle_price_age_hourly_activation.ORACLE_PRICE_AGE_HOURLY_ACTIVATION. At and
// above a chain's height, the indexer accepts a price snapshot up to
// ORACLE_MAX_PRICE_AGE_HOURLY_SECONDS old instead of the legacy
// ORACLE_MAX_PRICE_AGE_SECONDS limit for fee pricing, fee views, attest
// settlement and VM oracle data. Mainnet is active from genesis, testnet is armed per coin
// at the COIN:testnet heights below, and regtest is genesis-active so tests exercise the rule.
const ORACLE_PRICE_AGE_HOURLY_ACTIVATION = {
    mainnet: 0,
    testnet: 9999999999,
    'BTC:testnet': 154778,
    'LTC:testnet': 4905005,
    'DOGE:testnet': 67956923,
    regtest: 0,
};

// ORACLE_HOURLY_WINDOW_FIRST_ROUND: canonical authority for registry row
// oracle_hourly_window_activation.ORACLE_HOURLY_WINDOW_FIRST_ROUND. This is the
// first oracle round from which hubs group rounds into hourly windows. It is
// keyed on the round number, not local time, so every hub switches at the same
// round. Every armed value must be a multiple of ORACLE_HOURLY_WINDOW_ROUNDS.
// Mainnet and regtest start at round zero, and testnet is armed at the round number below.
//
// ORDERING INVARIANT, graded by OF-11: on each network, every COIN:network key
// of ORACLE_PRICE_AGE_HOURLY_ACTIVATION crosses before the round named by
// ORACLE_HOURLY_WINDOW_FIRST_ROUND finalizes.
const ORACLE_HOURLY_WINDOW_FIRST_ROUND = {
    mainnet: 0,
    testnet: 5082,
    regtest: 0,
};

// ORACLE_ROUND_TIME_ACTIVATION: canonical authority for registry row
// oracle_round_time_activation.ORACLE_ROUND_TIME_ACTIVATION. At and above a
// chain's height, the signed PRICE v0 timestamp is the nominal round start and
// followers refuse any other timestamp. Mainnet is active from genesis, testnet is armed per
// coin at the COIN:testnet heights below, and regtest is genesis-active so tests exercise the rule.
const ORACLE_ROUND_TIME_ACTIVATION = {
    mainnet: 0,
    testnet: 9999999999,
    'BTC:testnet': 155158,
    'LTC:testnet': 4907593,
    'DOGE:testnet': 67966647,
    regtest: 0,
};

// Maximum accepted price age after ORACLE_PRICE_AGE_HOURLY_ACTIVATION: six
// 600-second rounds plus 300 seconds of grace and 300 seconds of landing reserve
// make 4200 seconds, with another 300 seconds of headroom.
const ORACLE_MAX_PRICE_AGE_HOURLY_SECONDS = 4500;

// Oracle rounds carried in one hourly PRICE wire after the hourly-window row.
const ORACLE_HOURLY_WINDOW_ROUNDS = 6;

// Platform-train consensus activation, keyed by PLATFORM VERSION then network to a
// BTC block height. This is the train gate, not a per-feature flag day: a MAJOR
// train (or a consensus-classified hotfix) adds exactly ONE row here and every
// consensus change the train carries branches on the rule set that row names, so a
// train's changes cannot half-activate. A MINOR or PATCH train adds no row and the
// resolution rule below keeps the fleet on the previous entry with no ceremony change.
//
// The clock is the BTC height per network, the same clock the cross-cutting feature
// gates use. It is deliberately not a wall-clock date: protocol time off mainnet is
// median-time-past, and a date gate on a chain whose difficulty can stall for hours
// arms at an hour nobody chose.
//
// Regtest is 0 on every row. Regtest stacks are rebuilt from genesis, so a fresh
// stack exercises the new rule set end to end rather than the migration.
//
// The launch-era mainnet rule sets below are active from genesis. A future MAJOR train
// may use a height above the current tip to provide a rolling-upgrade window, but none
// of the rows published here leaves mainnet dormant.
//
// Each row carries the ruling date, the tip its heights were computed from and the
// window, per the comment discipline the feature gates already follow. Nothing here
// is edited outside a train cut: re-arming an already published height is a new
// train, not an edit.
const TRAIN_ACTIVATION = {
    // The launch rule set and the floor. Zero on every network because there is no
    // earlier rule set to migrate from: the launch binary IS the first rule set, and
    // a floor above genesis would leave the pre-floor range resolving to nothing.
    '1.0.0': { mainnet: 0, testnet: 0, regtest: 0 },
    // The XCHAIN bridge rule set, armed at the v0.19.0 cut. Mainnet is active from
    // genesis, and the checkpoint cross-check is enforced wherever the bridge is armed.
    // Testnet: SIZED 2026-09-16, re-cut 16:33Z, from chain_tip TBTC 152,716 + 71 blocks,
    // which is ceil(10 h / 508.8 s per block measured over the preceding 99 blocks), about
    // 10.0 h. The first sizing (11:53Z, 152,716 itself) was overrun by the chain while the
    // cut waited on the e2e matrix, so the boundary was re-cut from the new tip with a lead
    // long enough to cover that wait plus the roll. That is the rolling-upgrade window the
    // fleet roll must finish inside (over 6x the 90 minute roll budget), and every testnet
    // bridge height below sits above it on the same BTC clock, so a node lacking this rule
    // set halts before it can grade a bridge action.
    '0.19.0': { mainnet: 0, testnet: 152787, regtest: 0 },
    // The mirror-admission rule set, armed at the v0.20.0 cut: the producer and consumer
    // admission maps and the anchor-attest barrier replace the effective_time binding, so a
    // node without them grades an admission-stamped row under the rule it replaced. Mainnet
    // is active from genesis. Testnet: SIZED 2026-09-17 22:45Z, chain_tip TBTC 152,891 + 225
    // blocks, which is ceil(36 h / 576.7 s per block), about 36.0 h. The cadence is measured
    // over a trailing window as long as the lead being sized (53 h here), never the last 99
    // blocks: a 99-block window on a testnet difficulty burst is noise, and it is what pulled
    // the LTC leg of this family two days off its BTC counterpart a day after the first cut.
    // That lead is the rolling-upgrade window the fleet roll must finish inside (24x the 90
    // minute roll budget), and every testnet mirror-admission height sits above it on the same
    // BTC clock, so a node lacking this rule set halts before it can grade an admission-stamped
    // row.
    // RE-SLID 2026-09-23 for the v0.20.1 patch train, after the live tips overran the
    // 2026-09-19 slide before the freeze: margin is 40 h to the nearest armed height, converted
    // at each coin's fastest defensible cadence. Chain_tip TBTC 153,698 at 2026-09-23T15:55Z
    // + 376 blocks, ceil(40 h / 383.04 s per block, the least-squares bound). The
    // mirror-admission family below re-slides onto the same instant plus its own 17 h and 6 h
    // offsets. LTC:testnet mirror admission ships disabled on this train and is
    // untouched by this reslide; it arms on a later train.
    '0.20.0': { mainnet: 0, testnet: 154074, regtest: 0 },
    '0.21.0': { mainnet: 0, testnet: 154566, regtest: 0 },
};

// STAKE v1 signing-key REUSE flag day, keyed on the processing chain's OWN
// block_index, per network AND coin. Canonical authority for the registry row
// stake_key_reuse_activation.STAKE_KEY_REUSE_ACTIVATION, which carries the full rationale;
// the indexer's activation-constant parity suite holds the two value-identical, and a
// one-sided edit forks STAKE v1 admission at the boundary.
//
// Below a chain's height, STAKE v1 refuses any SIGNING_PUBKEY that has EVER held a
// valid stakes row, which permanently burns a key that unstaked voluntarily or that
// ROLLCALL evicted, because neither deletes the row (both stamp deactivation_block).
// At and above it the key is admissible once EVERY row it has held is deactivated AND
// past cooldown (deactivation_block + COOLDOWN_BLOCKS <= the block being parsed);
// a row that is active, pending activation, or still inside cooldown keeps refusing.
// Voluntary unstake and eviction are treated alike.
//
// Height-keyed, not date-keyed: the activation delay and the cooldown this rule
// reasons about are both counted in the processing chain's own blocks, and the
// per-coin COOLDOWN_BLOCKS differ (BTC 1000, LTC 4032, DOGE 10080).
//
// Mainnet and regtest are active from genesis, so both exercise the post-activation
// rule throughout their histories. Testnet is armed ahead
// per coin, at the tip measured 2026-09-11 plus 21 days of that chain's blocks
// rounded up, rather than at genesis: testnet carries live public staking history and
// a genesis arming there would re-grade STAKE v1 actions already in it.
const STAKE_KEY_REUSE_ACTIVATION = {
    'BTC:mainnet':  0,            // ARMED at genesis
    'LTC:mainnet':  0,            // ARMED at genesis; capability STAKE is BTC-only, carried for shape
    'DOGE:mainnet': 0,            // ARMED at genesis; capability STAKE is BTC-only, carried for shape
    mainnet:        0,            // ARMED fallback for a coin with no entry above
    'BTC:testnet':  156000,       // SIZED 2026-09-11: chain_tip 151,991 + 3,024 (21d @144/day) = 155,015, rounded up
    'LTC:testnet':  4897000,      // SIZED 2026-09-11: chain_tip 4,883,971 + 12,096 (21d @576/day) = 4,896,067, rounded up
    'DOGE:testnet': 67920000,     // SIZED 2026-09-11: chain_tip 67,887,900 + 30,240 (21d @1440/day) = 67,918,140, rounded up
    testnet:        null,         // INERT: a testnet coin with no entry above stays on the legacy refusal
    regtest:        0,            // genesis-active so the e2e venue exercises the armed rule
};

// SWEEP zero-amount leg flag day, keyed on the processing chain's OWN block_index,
// per network AND coin. Canonical authority for the registry row
// sweep_zero_leg_activation.SWEEP_ZERO_LEG_ACTIVATION, which carries the full rationale;
// the indexer's activation-constant parity suite holds the two value-identical, and a
// one-sided edit forks the per-block ledger hash at the boundary.
//
// Below a chain's height a SWEEP whose held balance of a tick is exactly 0 writes a
// zero-amount debit and credit leg for that tick, rows that land in the hashed
// credits and debits tables and that testnet history already carries. At and above
// it the tick writes no leg. Every unevaluable case (inert null, unknown network,
// unusable height) keeps writing the legs, which is the deployed behaviour.
//
// Height-keyed, not date-keyed: a SWEEP settles in the processing chain's own block
// and the ledger hash it lands in is that chain's.
//
// Mainnet and regtest are active from genesis, so both exercise the post-activation
// rule throughout their histories. Testnet is armed per coin at the SAME heights as
// STAKE_KEY_REUSE_ACTIVATION on purpose, both gates shipping on one train so the fleet
// rehearses one crossing per coin; the heights sit 21 days of blocks above the tips
// re-measured 2026-09-11 (BTC 151,994, LTC 4,883,984, DOGE 67,888,041), rounded up.
const SWEEP_ZERO_LEG_ACTIVATION = {
    'BTC:mainnet':  0,            // ARMED at genesis
    'LTC:mainnet':  0,            // ARMED at genesis
    'DOGE:mainnet': 0,            // ARMED at genesis
    mainnet:        0,            // ARMED fallback for a coin with no entry above
    'BTC:testnet':  156000,       // SIZED 2026-09-11: chain_tip 151,994 + 3,024 (21d @144/day) = 155,018, rounded up; shared with STAKE_KEY_REUSE_ACTIVATION
    'LTC:testnet':  4897000,      // SIZED 2026-09-11: chain_tip 4,883,984 + 12,096 (21d @576/day) = 4,896,080, rounded up; shared with STAKE_KEY_REUSE_ACTIVATION
    'DOGE:testnet': 67920000,     // SIZED 2026-09-11: chain_tip 67,888,041 + 30,240 (21d @1440/day) = 67,918,281, rounded up; shared with STAKE_KEY_REUSE_ACTIVATION
    testnet:        null,         // INERT: a testnet coin with no entry above keeps writing the legs
    regtest:        0,            // genesis-active so the e2e venue exercises the armed rule
};

// XCHAIN bridge flag day, keyed '<COIN>:<network>' on the block_index of the chain being
// parsed, with the bare network key as the fallback. Canonical authority for the registry
// row xchain_bridge_activation.XCHAIN_BRIDGE_ACTIVATION, which carries the full rationale; the
// indexer's activation-constant parity suite holds the two value-identical, and a one-sided
// edit forks the bridge at the boundary.
//
// At and above a chain's height, XBRIDGE v0 (lock on the origin chain) and v1 (burn on a
// destination chain) are legal and the federation signs transfer records that the
// mirror-injected v2 settle leg applies. Below it a broadcast v0 or v1 is
// 'invalid: XBRIDGE before activation' and no v2 is injected, so pre-activation block
// hashes are unchanged on every chain.
//
// PER COIN, not one height per network: the bridge arms on three chains at once, and their
// tips differ by orders of magnitude (TBTC about 152,110, TLTC about 4,884,193, TDOGE about
// 67,889,993 measured 2026-09-12), so one testnet number is already passed on two of them at
// boot and unreachable on the third.
//
// Mainnet is armed at each coin's XChain genesis height, with a genesis-active fallback.
// The destination checks every credit against the origin chain's quorum-signed ANCHOR
// checkpoint on each network where the bridge is armed.
// Testnet is SIZED AT THE v0.19.0 CUT, one dated instant per chain, from the three chain tips
// and their last-99-block cadences read in one sitting (2026-09-16 16:33Z, the re-cut after
// the 11:53Z sizing was overrun: TBTC 152,716 at 508.8 s per block, TLTC 4,887,644 at 141.8 s,
// TDOGE 67,900,748 at 27.4 s). The two destinations arm ceil(10 h / cadence) blocks above
// their tips and BTC, the origin of the v0 lock, arms ceil(30 h / cadence) above its tip and
// so last in wall clock, because the lock
// handler never checks the destination's own activation; the 3x gap is the band a destination
// cadence can slow by before that ordering breaks. All three sit above the TRAIN_ACTIVATION
// 0.19.0 testnet boundary on the BTC clock. Regtest is genesis-active so the e2e venue
// exercises the armed rule.
const XCHAIN_BRIDGE_ACTIVATION = {
    'BTC:mainnet':  950000,
    'LTC:mainnet':  3120000,
    'DOGE:mainnet': 6240000,
    mainnet:        0,   // fallback for a coin with no entry above
    'BTC:testnet':  152929,       // SIZED 2026-09-16, re-cut 16:33Z: chain_tip 152,716 + 213 (30 h at 508.8 s/blk), about 30.1 h, the origin, last
    'LTC:testnet':  4887898,      // SIZED 2026-09-16, re-cut 16:33Z: chain_tip 4,887,644 + 254 (10 h at 141.8 s/blk), about 10.0 h
    'DOGE:testnet': 67902062,     // SIZED 2026-09-16, re-cut 16:33Z: chain_tip 67,900,748 + 1314 (10 h at 27.4 s/blk), about 10.0 h
    testnet:        9999999999,   // fallback: a testnet coin with no entry above stays dark
    regtest:        0,            // genesis-active so the e2e rail exercises the armed rule
};

// General token-bridge flag day (XBRIDGE v3/v4/v5 and ISSUE format 7), keyed the same way.
// Canonical authority for the registry row token_bridge_activation.TOKEN_BRIDGE_ACTIVATION.
//
// ORDERING INVARIANT, asserted by the indexer's parity suite over this map:
// TOKEN_BRIDGE_ACTIVATION >= XCHAIN_BRIDGE_ACTIVATION per chain and network. The general formats ride
// the same hub engine, the same mirrored transfer table and the same settle pass as
// XCHAIN's, so a train that armed v3 without the XCHAIN bridge behind it would admit locks
// that nothing can ever finalize and that no burn can ever return.
//
// Mainnet is active per coin from one block above its XChain genesis block and the bare
// testnet fallback stays at the sentinel. BTC,
// LTC and DOGE testnet are armed at the v0.21.0 freeze heights, and every mint is proven against the
// origin's anchored checkpoint before any effect. The hub reads this map at BTC's slot
// because snapshot_block is a BTC height, so an arming cut must size BTC to arm last in wall
// clock. Regtest is genesis-active.
const TOKEN_BRIDGE_ACTIVATION = {
    'BTC:mainnet':  980201,
    'LTC:mainnet':  3120001,
    'DOGE:mainnet': 6498501,
    mainnet:        0,   // fallback for a coin with no entry above
    'BTC:testnet': 154567, // set by the v0.21.0 freeze height plan
    'LTC:testnet': 4903068, // set by the v0.21.0 freeze height plan
    'DOGE:testnet': 67951140, // set by the v0.21.0 freeze height plan
    testnet: 9999999999,
    regtest: 0,
};

// Token-policy inheritance flag day, keyed the same way. Canonical authority for the registry
// row token_policy_activation.TOKEN_POLICY_INHERITANCE_ACTIVATION, which carries the full rationale.
//
// At and above a network's height a token's origin-row policy binds every bridged copy:
// the milestone-1 mutual exclusion in ISSUE lifts, LIST address items validate against any
// supported coin at this network (and db.isAddressSleeping judges a foreign-format address
// instead of skipping it), the hub signs XPOLICY snapshots, and the destination applies them
// as the bridged row's own lists and sleep state. Below it every milestone-1 verdict stands
// and no snapshot is signed, so pre-activation block hashes are unchanged on every chain.
//
// TWO ORDERING INVARIANTS, asserted by the indexer's parity suite over this map:
//   TOKEN_POLICY_INHERITANCE_ACTIVATION >= TOKEN_BRIDGE_ACTIVATION per network. Inheritance
//   has nothing to inherit onto until bridged copies can exist.
//   TOKEN_POLICY_INHERITANCE_ACTIVATION >= LIST_EDIT_RESOLUTION_ACTIVATION per chain and
//   network (that map is indexer-local: BTC 963000, LTC 3162000, DOGE 6338000 on mainnet,
//   0 on testnet and regtest). The snapshot read resolves a list AS OF origin_block by
//   walking the edit chain; below that gate the legacy create-index read runs, and the
//   membership the federation signs would not be the membership the chain enforced.
//
// Mainnet is armed per coin at its LIST_EDIT_RESOLUTION_ACTIVATION height; testnet is armed
// per coin at the COIN:testnet heights
// below. Regtest is genesis-active.
const TOKEN_POLICY_INHERITANCE_ACTIVATION = {
    'BTC:mainnet':  963000,
    'LTC:mainnet':  3162000,
    'DOGE:mainnet': 6338000,
    mainnet:        6338000,   // fallback: the highest coin height above
    'BTC:testnet': 154567, // set by the v0.21.0 freeze height plan
    'LTC:testnet': 4903068, // set by the v0.21.0 freeze height plan
    'DOGE:testnet': 67951140, // set by the v0.21.0 freeze height plan
    testnet: 9999999999,
    regtest: 0,
};

// LIST metadata flag day, keyed on the block_index of the chain being parsed.
// Canonical authority for the registry row list_meta_activation.LIST_META_ACTIVATION.
// At and above the height, LIST formats 4 and 5, injected metadata legs and their fee bind.
const LIST_META_ACTIVATION = {
    mainnet: 0,
    testnet: 9999999999,
    'BTC:testnet': 155001,
    'LTC:testnet': 4906040,
    'DOGE:testnet': 67962387,
    regtest: 0,
};

// LIST owner-check flag day, keyed on the block_index of the chain being parsed;
// testnet arms per chain.
// Canonical authority for the registry row list_owner_activation.LIST_OWNER_ACTIVATION.
//
// At and above a network's height a LIST format 1 whose source is not the address that
// created the list it names is 'invalid: LIST_ACTION_INDEX (not owner)'. Below it the edit
// is judged exactly as it always has been.
//
// It is a flag day rather than an unconditional fix because the check RE-VERDICTS indexed
// history: third-party edits are valid below the flag day and list_items is a hashed DERIVED
// table, so refusing them on replay would move block hashes on a live chain. The replay corpus
// being hash-identical below the height is the hard gate on this change.
//
// Mainnet is armed at genesis (height 0) by the 2026-10-07 ruling: identity on the indexed
// mainnet history, which holds 0 LIST actions on every chain (measured 2026-09-09). Each testnet
// chain's height is chosen at a cut, and a non-sentinel public-chain height is required for
// the LIST owner security fix.
const LIST_OWNER_ACTIVATION = {
    mainnet: 0,
    testnet: 9999999999,
    'BTC:testnet': 155001,
    'LTC:testnet': 4906040,
    'DOGE:testnet': 67962387,
    regtest: 0,
};

// LIST sharing flag days, keyed on the block_index of the chain being parsed unless noted.
// Canonical authority for the registry row list_share_activation.LIST_SHARE_ACTIVATION.
// At and above the height, LIST format 2, shared-edit fees and the shared-edit member cap bind.
const LIST_SHARE_ACTIVATION = {
    mainnet: 0,
    testnet: 9999999999,
    'BTC:testnet': 154777,
    'LTC:testnet': 4905004,
    'DOGE:testnet': 67956922,
    regtest: 0,
};

// Canonical authority for the registry row
// list_share_producer_activation.LIST_SHARE_PRODUCER_ACTIVATION. This per-network gate binds
// hub leader polling, follower validation, archive legs and by-reference snapshots.
const LIST_SHARE_PRODUCER_ACTIVATION = {
    mainnet: 0,
    testnet: 154777,
    regtest: 0,
};

// Canonical authority for the registry row
// list_share_consumer_activation.LIST_SHARE_CONSUMER_ACTIVATION. At and above the height, the
// mirror barrier, apply pass and by-reference policy apply bind. Per COIN:network this gate
// must be at or above MIRROR_ADMISSION_CONSUMER_ACTIVATION and
// TOKEN_POLICY_INHERITANCE_ACTIVATION.
const LIST_SHARE_CONSUMER_ACTIVATION = {
    'BTC:mainnet':  963000,
    'LTC:mainnet':  3162000,
    'DOGE:mainnet': 6338000,
    mainnet:        0,   // fallback for a coin with no entry above
    testnet: 9999999999,
    'BTC:testnet': 154777,
    'LTC:testnet': 4905004,
    'DOGE:testnet': 67956922,
    regtest: 0,
};

// Canonical authority for the registry row list_union_activation.LIST_UNION_ACTIVATION. At
// and above the height, LIST type 3 binds. LIST_UNION_ACTIVATION must be at or above
// LIST_SHARE_CONSUMER_ACTIVATION.
const LIST_UNION_ACTIVATION = {
    'BTC:mainnet':  963000,
    'LTC:mainnet':  3162000,
    'DOGE:mainnet': 6338000,
    mainnet:        0,   // fallback for a coin with no entry above
    testnet: 9999999999,
    'BTC:testnet': 154777,
    'LTC:testnet': 4905004,
    'DOGE:testnet': 67956922,
    regtest: 0,
};

// Canonical authority for the registry row list_transfer_activation.LIST_TRANSFER_ACTIVATION.
// At and above the height, LIST format 3 binds.
const LIST_TRANSFER_ACTIVATION = {
    mainnet: 0,
    testnet: 9999999999,
    'BTC:testnet': 154777,
    'LTC:testnet': 4905004,
    'DOGE:testnet': 67956922,
    regtest: 0,
};

// Canonical authority for the registry row
// list_address_ref_activation.LIST_ADDRESS_REF_ACTIVATION. At and above the height, ^<id>
// address items bind.
const LIST_ADDRESS_REF_ACTIVATION = {
    mainnet: 0,
    testnet: 9999999999,
    'BTC:testnet': 154777,
    'LTC:testnet': 4905004,
    'DOGE:testnet': 67956922,
    regtest: 0,
};

// Canonical authority for the registry row
// list_tick_coin_activation.LIST_TICK_COIN_ACTIVATION. At and above the height, coin-qualified
// type-1 LIST items COIN:^<tickid> and COIN:TICK bind. The parser splits at the first colon
// only and treats an item as qualified only when the case-folded prefix is BTC, LTC, DOGE or
// a RESERVED_FUTURE_ROOTS entry; storage preserves the item's exact case. This gate also binds
// AIRDROP's own-coin read and ISSUE's refusal to create a top-level ticker beginning with such
// a root and colon.
//
// LS-81 asserts per COIN:network that wherever LIST_SHARE_CONSUMER_ACTIVATION is armed, this
// gate is armed at or below it, because a mirror of a shared ticker list holds only
// coin-qualified items.
const LIST_TICK_COIN_ACTIVATION = {
    mainnet: 0,
    testnet: 9999999999,
    'BTC:testnet': 154777,
    'LTC:testnet': 4905004,
    'DOGE:testnet': 67956922,
    regtest: 0,
};

// Existing-child edit flag day, keyed on the block_index of the chain being parsed.
// Canonical authority for the registry row
// child_token_independent_edits_activation.CHILD_TOKEN_INDEPENDENT_EDITS_ACTIVATION.
// At and above the height, ISSUE edits of an existing child use the child's owner and
// escrow state without repeating the parent-owner and parent-escrow checks.
const CHILD_TOKEN_INDEPENDENT_EDITS_ACTIVATION = {
    mainnet: 0,
    'BTC:testnet': 157235,
    'LTC:testnet': 4930600,
    'DOGE:testnet': 68012800,
    testnet: 9999999999,
    regtest: 0,
};

// Tick-namespace flag day (R8), keyed on the block_index of the chain being
// parsed. Canonical authority for the registry row tick_namespace_activation.TICK_NAMESPACE_ACTIVATION, which
// carries the full rationale.
//
// At and above a network's height two rules bind in the ISSUE handler, beside the reserved
// guard: a top-level ISSUE that would CREATE a tick shorter than four characters is
// 'invalid: TICK (length)' (creation only, so every short token already issued keeps its
// owner and its admin surface), and every ticker in RESERVED_FUTURE_ROOTS below is
// 'invalid: TICK (reserved)'. Together they hold the root of a chain XChain integrates
// later free on every ledger that exists by then.
//
// Its OWN height rather than TOKEN_BRIDGE_ACTIVATION's: the bridge arms only after the base
// spec's D2 checkpoint cross-check, and the namespace has to close before anyone squats.
// Activation-keyed rather than unconditional because the reserved and length checks run
// ahead of the fee and budget checks, so a mined ISSUE of a listed name that is refused
// today on fee would flip its verdict string on replay.
//
// Mainnet is active per coin from one block above its XChain genesis block; testnet is armed
// per coin at the COIN:testnet heights
// below. Regtest is genesis-active.
const TICK_NAMESPACE_ACTIVATION = {
    'BTC:mainnet':  980201,
    'LTC:mainnet':  3120001,
    'DOGE:mainnet': 6498501,
    mainnet:        0,   // fallback for a coin with no entry above
    'BTC:testnet': 154567, // set by the v0.21.0 freeze height plan
    'LTC:testnet': 4903068, // set by the v0.21.0 freeze height plan
    'DOGE:testnet': 67951140, // set by the v0.21.0 freeze height plan
    testnet: 9999999999,
    regtest: 0,
};

// Chain tickers held free for chains XChain has not integrated yet, refused as
// 'invalid: TICK (reserved)' at and above TICK_NAMESPACE_ACTIVATION. Canonical authority
// for xchain-indexer/src/reservedRoots.js; the indexer's activation-constant parity suite
// holds the two list-identical, ORDER INCLUDED.
//
// Chains only: no tokens that live on someone else's chain, and no spelled-out names.
// Reserving a root reserves its whole ROOT.* subtree through the subasset parent gate, so
// one entry per chain is the entire cost. When a chain is integrated its ticker moves from
// here to the coin registry; both refuse identically, so nothing re-verdicts on the move.
//
// The first 47 were measured free on every live chain and in both genesis manifests on
// 2026-09-11 (120 names, 720 explorer probes). The last 6 were squatted in the mainnet
// genesis manifests and were taken away from those holders by the 2026-10-17 manifest edit
// (operator ruling 2026-10-17), so the bridges can own them; with no row left, all 53 are
// refused outright on a new ISSUE.
const RESERVED_FUTURE_ROOTS = Object.freeze([
    'ADA', 'ALGO', 'APT', 'ARB', 'ATOM', 'AVAX', 'BCH', 'BNB', 'BSV', 'BTG',
    'CRO', 'DGB', 'DOT', 'EOS', 'ETC', 'ETH', 'FIL', 'FIRO', 'GRS', 'ICP',
    'INJ', 'KAS', 'MNT', 'NEO', 'NMC', 'OP', 'POL', 'PPC', 'RVN', 'SEI',
    'SOL', 'STX', 'SUI', 'TIA', 'TON', 'TRX', 'VET', 'VTC', 'XCP', 'XDP',
    'XEC', 'XLM', 'XMR', 'XRP', 'XTZ', 'ZEC', 'ZK',
    'BASE', 'DASH', 'HBAR', 'HOOD', 'HYPE', 'NEAR',
]);

// ---------------------------------------------------------------------------
// The time-keyed mirror barrier family: admission by height
// ---------------------------------------------------------------------------
//
// Eleven barrier hold points in the indexer block loop are keyed on the block's own
// protocol timestamp, and ten of them hold the whole block loop for that stamp's full
// distance plus their grace. Bitcoin consensus accepts a block stamped up to 7200 s
// ahead, so a perfectly VALID block stalls a hub-connected indexer for over two hours
// while /status reports the healthy 'future_block_wait' verdict throughout.
//
// The reason no grace can fix this is a theorem, not a tuning problem. A mirrored row
// binds at block B when its signed effective_time <= t(B), and a producer may mint such
// a row at any wall-clock instant up to t(B) - RELAY_MIN_FUTURE_S. So the SET of rows
// binding at B is not determined until wall clock reaches that instant, and any correct
// barrier under that binding rule must wait for it whatever its grace is.
//
// So the binding rule changes: every mirrored row carries a signed ADMISSION HEIGHT per
// chain that reads it, a row is readable at B on chain C only when admit_blocks[C] <= B,
// and each barrier certifies completeness by comparing a per-table per-chain HEIGHT
// watermark against B rather than a clock against t(B). Heights do not move with stamps,
// so a block stamped 7200 s ahead is height B like any other.
//
// Kept value-identical to the local copies in xchain-{hub,indexer}/src/consensus/gates/mirror_admission_gate.js
// by the activation-constants parity suite.

// ADMIT_MARGIN_BLOCKS: how far ahead of the producer's observed admission tip a row is
// stamped, in BLOCKS of each chain in its map. This is not a new number: producers already
// size their forward margin as DEFAULT_RELAY_MARGIN_BLOCKS (4) blocks of the gating chain
// and then CONVERT it to seconds. On the admission axis the conversion is simply deleted,
// which is why an unknown chain needs no nominal block interval here at all.
//
// A default plus three overrides, never a six-key map:
//   attest responses       1, because their 120 s forward margin was chosen to be as SHORT
//                             as the propagation window allows and converting it back to
//                             blocks would silently lengthen it.
//   oracle prices          1, same reason; effective_at stays the ECONOMIC filter and the
//                             24 h lock window, while admission is what the barrier certifies.
//   anchor-reward attests  144, the existing ANCHOR_REWARD_MIRROR_MATURITY, already frozen
//                             fleet-wide. No producer change: this rail's admission height
//                             already exists.
const ADMIT_MARGIN_BLOCKS = Object.freeze({
    default:                      4,
    attestation_responses:        1,
    oracle_prices:                1,
    anchor_reward_attestations:   ANCHOR_REWARD_MIRROR_MATURITY,
});

// ADMIT_MIN_FUTURE_BLOCKS: a follower refuses any proposal whose admission height for a
// chain is not strictly ahead of that chain's own tip. A row may never be admissible at a
// block that already exists, or a producer could backdate a row into a block its peers
// have already committed.
const ADMIT_MIN_FUTURE_BLOCKS = 1;

// ADMIT_MAX_FUTURE_BLOCKS: the follower's upper bound, PER CHAIN, sized so each chain's
// height window spans the same 3600 s the existing absolute effective_time ceiling already
// allows: ceil(3600 / nominal block interval), with an unknown chain taking BTC's.
//
// A flat block count here would be a silent tightening. Six blocks is an hour on BTC but
// six minutes on DOGE, so a flat [tip + 1, tip + 6] would collapse the federation's
// clock-skew tolerance from 3600 s to 360 s on DOGE and start refusing honest rows between
// hubs whose tips differ by three blocks.
//
// The absolute TIME bounds on effective_time are NOT retired by this. A follower refuses on
// BOTH axes, so a hub with a broken clock and a hub with a wrong tip are each caught by the
// axis that can actually see them.
const ADMIT_MAX_FUTURE_BLOCKS = Object.freeze({
    BTC:      6,      // 600 s nominal
    LTC:     24,      // 150 s nominal
    DOGE:    60,      //  60 s nominal
    default:  6,      // an unrecognised chain takes BTC's interval, as blockIntervalS already does
});

const MIRROR_ADMISSION_REGTEST_ENV = 'XC_MIRROR_ADMISSION_ACTIVATION';
const MIRROR_ADMISSION_REGTEST_ARMED_HEIGHT = 0;

/**
 * Resolve the regtest admission activation from the environment, in the ROLLCALL shape.
 *
 * The armed form resolves to 0 so a drill block sits ABOVE the armed node's threshold and
 * BELOW an inert node's null, which is the only per-process arming seam the codebase has and
 * is what lets BF5 put an armed and an inert indexer on ONE venue and show them binding the
 * same row at different blocks. Fails closed: anything unrecognised leaves regtest INERT and
 * says so, rather than stamping NaN into a height comparison.
 *
 * @param {object} env the process environment, or a stand-in
 * @returns {number|null}
 */
function resolveMirrorAdmissionRegtest(env){
    let raw = (env || {})[MIRROR_ADMISSION_REGTEST_ENV];
    if(raw === undefined || raw === null) return null;
    let s = String(raw).trim().toLowerCase();
    if(s === '' || s === 'off' || s === 'inert' || s === 'false' || s === 'no' || s === 'none') return null;
    if(s === 'armed' || s === 'genesis' || s === 'on' || s === 'true' || s === 'yes')
        return MIRROR_ADMISSION_REGTEST_ARMED_HEIGHT;
    if(/^\d+$/.test(s)){
        let h = parseInt(s, 10);
        if(Number.isFinite(h) && h >= 0) return h;
    }
    console.error('MIRROR ADMISSION: ignoring ' + MIRROR_ADMISSION_REGTEST_ENV + '=' +
                  JSON.stringify(String(raw)) + '; regtest stays INERT. Expected a non-negative ' +
                  'height, "armed", or "off".');
    return null;
}

// MIRROR_ADMISSION_ACTIVATION (the PRODUCER map): the height at/above which a hub stamps an
// admission map into the signed canonical and refuses to finalize a row it cannot stamp.
// MIRROR_ADMISSION_CONSUMER_ACTIVATION (the CONSUMER map): the height at/above which an
// indexer reads that map instead of binding on effective_time <= t(B).
//
// TWO maps, one module, with an ordering rule that is the whole point: every producer height
// is sized strictly BELOW its consumer height, so no row is ever produced legacy and read
// modern. Get that backwards and a consumer above its height reads an admission column that
// the producer below its own height never wrote, and binds nothing.
//
// Keyed by (coin, network), not by network alone. A single per-network height cannot arm a
// family that binds on every chain: one number is an LTC height on an LTC indexer and a BTC
// height on a BTC indexer, so the two legs of one cross-chain match would cross the flag day
// at unrelated instants. The 'COIN:network' key shape is established precedent, not new.
//
// FAIL-CLOSED on every read: a null threshold, a non-finite height or an unknown key reads
// INERT, and INERT is today's behaviour byte for byte. Every read MUST go through a
// Number.isFinite guard; a bare `height >= MAP[key]` arms a null key at height 0, because
// `0 >= null` is true in JavaScript.
//
// Mainnet is active from genesis. Testnet is sized at the release cut from the measured tip
// plus the roll window plus slack, per key, because testnet carries live
// public ledgers and the height is the whole protection. The v7 HUB_SCHEMA_VERSION roll
// completes BEFORE any network's activation height: the heights map rides frames that carry
// no schema_version, so a v7 indexer above the activation against a v6 hub would see no
// heights at all and defer forever under the fail-closed rule.
//
// TESTNET SIZED 2026-09-16 20:41Z, from the three chain tips and their last-99-block cadences
// read in one sitting, read-only, off the public explorer's status and block pages: TBTC
// 152,756 at 498.7 s per block, TLTC 4,887,745 at 146.6 s, TDOGE 67,901,335 at 24.5 s.
//
// LTC AND DOGE RE-CUT 2026-09-17 22:45Z onto the same BTC instant, same method, because that
// 99-block window is not an estimator. LTC testnet then ran at about 82 s per block against
// the 146.6 s assumed, which pulled its producer boundary to 3.2 h out while BTC's stayed
// 53.0 h out, and DOGE's drifted 7.5 h early. Two legs of one cross-chain match would have
// crossed the flag day about two days apart, which is the failure the same-instant rule below
// exists to prevent. BTC is NOT re-cut: its height is keyed to an epoch close and the re-size
// trigger below has not fired. Re-cut tips and cadences: TBTC 152,891 at 576.7 s per block,
// TLTC 4,889,190 at 82.5 s, TDOGE 67,904,912 at 27.7 s.
//
// CADENCE WINDOW. Measure each chain over a TRAILING WALL-CLOCK WINDOW at least as long as the
// lead being sized, never over a fixed block count. At the 2026-09-17 re-cut one LTC tip read
// 8.0 s per block over the last 99 blocks, 43.5 s over 12 h, 82.5 s over 53 h and 111.7 s over
// 168 h; only the window that spans the lead answers the question being asked, and a short
// window sampled during a testnet difficulty burst is noise that ships as a consensus constant.
//
// The BTC PRODUCER height is the first roll-call epoch close at least 24 h above that tip
// (151,200 + 2 x 1008 = 153,216), plus one CANONICAL_REORG_BUFFER of 6. The epoch close is what
// makes the roll legal: a GATES membership change rolls BETWEEN epoch closes and never across
// one, and this places the whole roll, the v7 schema roll included, inside epoch
// [152208, 153216). The extra 6 keeps the rule change off the close block itself, so no hub
// grades that epoch's roll call while its own gate set is changing. The result is a 466-block,
// about 64.5 h lead, which covers the 90-minute roll budget many times over.
//
// LTC and DOGE take the SAME WALL-CLOCK INSTANT converted at their own measured cadence, never
// one shared number: a single height is an LTC height on an LTC indexer and a BTC height on a
// BTC indexer, so the two legs of one cross-chain match would cross the flag day at unrelated
// instants. Each CONSUMER height is its own producer plus 6 h on the same chain, which is the
// ordering rule above in its only safe direction.
//
// RE-SIZE RULE, PER CHAIN and not BTC alone. The v0.19.0 cut's first sizing was overrun by the
// chain while the train waited on its e2e matrix and had to be re-cut from a fresh tip, and the
// v0.20.0 sizing was overrun on LTC by a cadence that nearly halved while BTC's slowed. Before
// the carrying train rolls, re-measure all three tips and project each producer height forward
// at its own window cadence. Re-cut when EITHER holds:
//   1. The fleet has not rolled by the BTC:testnet producer height below, less the blocks a
//      90-minute roll takes at the measured cadence. Re-cut every testnet key here and in both
//      registry twins from the NEXT epoch close, rather than shipping a height the chain passed.
//   2. Any chain's projected crossing sits more than 6 h from the BTC producer's. Re-cut that
//      chain onto the BTC instant. Six hours is the consumer gap below and so the entire
//      ordering margin this family has, in BOTH directions: a leg that crosses early leaves its
//      consumer reading an admission column the other chain's producer has not written yet, and
//      a leg that crosses late leaves the other chain's consumer reading one this leg's producer
//      has not written yet. Both bind nothing.
// Trigger 1 is mechanical, a height comparison. Trigger 2 is a measurement, and LTC testnet's
// cadence varies by more than 2x across windows, so it is re-checked at the cut AND again
// immediately before the roll, not once.
const MIRROR_ADMISSION_ACTIVATION = Object.freeze({
    'BTC:mainnet':  0,   // ARMED at genesis
    'LTC:mainnet':  0,
    'DOGE:mainnet': 0,
    'BTC:testnet':  154234, // set by the v0.21.0 freeze height plan
    'LTC:testnet':  4903068, // set by the v0.21.0 freeze height plan
    'DOGE:testnet': 67936053, // set by the v0.21.0 freeze height plan
    'BTC:regtest':  resolveMirrorAdmissionRegtest(process.env),
    'LTC:regtest':  resolveMirrorAdmissionRegtest(process.env),
    'DOGE:regtest': resolveMirrorAdmissionRegtest(process.env),
});

const MIRROR_ADMISSION_CONSUMER_ACTIVATION = Object.freeze({
    'BTC:mainnet':  0,
    'LTC:mainnet':  0,
    'DOGE:mainnet': 0,
    'BTC:testnet':  154291, // set by the v0.21.0 freeze height plan
    'LTC:testnet':  4903291, // set by the v0.21.0 freeze height plan
    'DOGE:testnet': 67936888, // set by the v0.21.0 freeze height plan
    'BTC:regtest':  resolveMirrorAdmissionRegtest(process.env),
    'LTC:regtest':  resolveMirrorAdmissionRegtest(process.env),
    'DOGE:regtest': resolveMirrorAdmissionRegtest(process.env),
});

const ADMIT_CHAIN_MARGIN_BLOCKS = Object.freeze({
    DOGE: Object.freeze({
        bridge_transfers:       14,
        cross_chain_calls:      14,
        cross_chain_matches:    14,
        list_snapshots:         14,
        policy_snapshots:       14,
        price_snapshots:        16,
        remote_token_snapshots: 14,
    }),
    // LTC testnet bursts leave the hub watermark 5 to 12 blocks behind the tip on the
    // 8-minute round tables, so 12 plus 2 blocks of headroom. price_snapshots waits a
    // 10-minute window: at the burst cadence that trails 12 blocks in 8 minutes it trails
    // 15, plus the same 2, so 17. Both stay inside ADMIT_MAX_FUTURE_BLOCKS.LTC (24).
    LTC: Object.freeze({
        bridge_transfers:       14,
        cross_chain_calls:      14,
        cross_chain_matches:    14,
        list_snapshots:         14,
        policy_snapshots:       14,
        price_snapshots:        17,
        remote_token_snapshots: 14,
    }),
});

const ADMIT_CHAIN_MARGIN_ACTIVATION = Object.freeze({
    mainnet:        0,
    'DOGE:mainnet': 0,
    'DOGE:testnet': 67989993,
    'LTC:mainnet':  0,
    'LTC:testnet':  4949697,
    regtest:        0,
});

// ---------------------------------------------------------------------------
// The anchor-attest barrier's maturity horizon (the family's parent item)
// ---------------------------------------------------------------------------
//
// The anchor-attest member is the one place the family's height rule is measurably WORSE
// than the clock it replaces, because the hub cannot advance that rail's height watermark
// past a snapshot whose deferred reward-attest entry is still queued, and that queue's TTL
// is 6 h. So this member keeps its own maturity-horizon bound BESIDE the height rule rather
// than being superseded by it, and the min() below is what guarantees the barrier can only
// ever open EARLIER than it does today, never later.
//
// The derive pass at block B reads exactly the rows with snapshot_block <= B - 144. Every
// such row was written no later than time(snapshot_block) + the hub's arrival lag, so a
// watermark at or past horizonTime + ANCHOR_ATTEST_ARRIVAL_MARGIN_S certifies the node holds
// every row that pass will read, which is the completeness property in full.
//
// Kept value-identical to the local copies in xchain-{hub,indexer}/src/consensus/gates/anchor_reward_gate.js
// by the activation-constants parity suite.

// ANCHOR_ATTEST_ARRIVAL_MARGIN_S: sized against the hub's whole MEASURED write-lag envelope,
// not the DOGE burial alone. The envelope is about 15 h: up to 6 BTC blocks of checkpoint age
// at flush (about 1 h), the publisher's deferred-write queue TTL of 6 h, a receiver hub's
// re-proof through that SAME queue for up to 6 h more, and about 2 h of raw-stamp skew on the
// networks that are off median-time-past.
//
// 64800 s covers that envelope with 3 h of headroom and still opens 6 h before a nominal
// 144-block span, so a +2 h stamp is absorbed entirely. The earlier 21600 s figure was sized
// on the DOGE burial alone and sits BELOW the publisher's own queue TTL, so it was re-put and
// corrected by measurement. A 144-block stretch shorter than 18 h is a three-sigma event and
// falls back to today's wait through the min(), which is the right way for a fail-closed gate
// to fail.
const ANCHOR_ATTEST_ARRIVAL_MARGIN_S = 64800;   // 18 h

// ANCHOR_ATTEST_BARRIER_ACTIVATION: per NETWORK, not per (coin, network), because this member
// is BTC-only by its call-site guard and a second key would be dead weight. Nothing hashed
// moves across this height: two nodes on either side derive the identical set at the identical
// height and differ only in WHEN they get there. The height exists because a rolling deploy
// would otherwise leave the early-opening node alone in carrying a weaker completeness
// guarantee, and one map removes that window.
const ANCHOR_ATTEST_BARRIER_ACTIVATION = Object.freeze({
    mainnet: 0,           // ARMED at genesis
    // SIZED 2026-09-16 20:41Z, RE-SLID 2026-09-19 and 2026-09-23 on the BTC clock, the same
    // instant as the family's BTC CONSUMER height, so the one member that keeps BOTH
    // completeness certificates gains them together instead of carrying a lone extra rule for
    // 6 h. The measurement, the formula and the re-size rule are with the maps above.
    testnet: 154291, // set by the v0.21.0 freeze height plan
    regtest: resolveMirrorAdmissionRegtest(process.env),   // shares the family's arming seam so one venue lever arms both
});

// MAINNET_LAUNCH_ACTIVATION: the launch gate, keyed by network and measured in unix seconds
// of block time, not height. Only mainnet consults it. Testnet and regtest are open networks
// that the admission check lets through before reading this map, so testnet carries the house
// UNARMED sentinel and regtest 0, value for value the indexer registry row.
const MAINNET_LAUNCH_ACTIVATION = Object.freeze({ mainnet: 1798761600, testnet: 9999999999, regtest: 0 });

// PRELAUNCH_SEED_SOURCES: the source addresses admitted on a mainnet coin before the launch gate
// opens, keyed "<COIN>:mainnet". Each list pins the known issuers, operators, and exchange sources
// that may act during the closed mainnet interval.
const PRELAUNCH_SEED_SOURCES = Object.freeze({
    'BTC:mainnet': Object.freeze([
        '1XChain3M4uRwcHqt4XuhVBUQ8cL4qQsA',
        '1ReserveD3HuFyyiNrs7FVN2S6wEJydND',
        '1AirdropPLR7UaYMtMNN6tRhiVL39tdRrD',
        '1Verify1vi11HodauDsRcsKbzshUyasdW',
        '1Verify2BwbHv7ixwu7nUqpNcoZmMNEZ9',
        '1Verify3UbCvjygFEfFYDMY1pfvRUPiXF',
        '1Verify4AqdJ9Uup5F4rPY7LE92TC21fQ',
        '1Verify5mVLUKjGpSjJHQD5n86kyPM2M1',
        '1GrQbLt8iqX2dXgDupFQU18onuBPuYuPQj',
        '153SLLi79aVNTVAyVSr3eBE1bJnvR9P3jS',
        'bc1qld0kqx298tgad2n7puqeecm0ahx7lt73d08el2',
        'bc1qcld7e0xyj2yv60qytl2tl2uh0uj62tzv33vx3k',
        'bc1qxq7ezdeqejv4quf7ydflce7n59re5lyww7pv3u',
        'bc1q9w2qqxct7efgll5ls5zxe0yj9vshw2kq3mguxf',
        '33rEn6kS5AYBZ6kNBhLf3nkQJu4XYVoUGu',
        '37t67ZoU5QAi5gGqu72KKWMCEFxM2VvwGy',
        '1FeesxM9LTEjBYVTkynK6jfDBgvksuh2WL',
        '1RewardsRQTXMAytLt4bBQvPEscKsSEXt',
        '1Donate1GERVKPW6GFQcnGeTa8dgL6Abyp',
        '1Donate2LkbBrsanwCVRPWZCXAqQcvcqGz',
        '1Donate3GBGSZzzrS9U9gUgURYKscAE6Yn',
    ]),
    'LTC:mainnet': Object.freeze([
        'ltc1qmmcah56dkqp366kqk58q403l987amvhw8f2yus',
        'ltc1qmz4u7a0h0d3hxycsq3wfxmm2h2967r2d576ral',
        'ltc1qjq8enz89uj07q9cpjrlmwnzgntsfn84xv8agnv',
        'ltc1q5py7yusxldws0959fkg98pujuy3nnu7z7s4rjs',
        'LXChainCN6yjHVqqS9tYzYVYZ8CCZcSx72',
        'Lfees7tszAx5Gqam2fuqf6biaX3LXafM4H',
        'Ldonate18tNZcVThKm5MX33EjvhaanJ6Mg',
        'Ldonate2io846q2e7q8dUArh3TNnaq9ENb',
        'Ldonate3FfyqbYQAYxo3qjFLcu28oUdAfn',
    ]),
    'DOGE:mainnet': Object.freeze([
        'DAirdrop9CmEXL2YVb8sMxGztswhi51G3h',
        'DAPCmsM1mAs2x1R7Y33tnzLyvTqK95m6gn',
        'DSGsZveqqLBZ9yYnTKZDMTpxq7r7EkpxQg',
        'D6X8bYYLmWx4ALaPGXrPgALyCsFp7ggets',
        'D7CDavvMwjtiJStdw5T3psCoJW1B8t7QwB',
        'DGasfpttCnTijuuoAdiJ9sXJjG7vQ5pMkW',
        'DFeesjvoMoVqd9UDuwDSAxzHMF5xZFgeG9',
        'DDonate1RBcwGnCRNnVtwuCmQyWW1Gn25f',
        'DDonate2o3Sg4phybp92oFpkmv8S9ZhGSV',
        'DDonate3FCoUgi1bxW5r9c2p75uKTLw9qE',
        'DStake11cTce9dg1juCoPGuowCE9NgtNho',
        'DStake2n3SeDn33CTzZsJHgKuyA8g1ncDx',
        'DStake3aWpemWNPfv1TxLG3LPCX6KyD67i',
        'DStake46hYEN9jQ1vA2Ap47dwBpVcKW4yQ',
        'DStake5yJd2WkDFNuiHviPzsrYe5H9CM7t',
    ]),
});

// Restrict BTC mainnet validator eligibility while the lift remains unarmed.
// Keep testnet and regtest open.
const LAUNCH_VALIDATOR_SET_ACTIVATION = Object.freeze({ mainnet: 980200, testnet: null, regtest: null });
const LAUNCH_VALIDATOR_SET_LIFT_HEIGHT = Object.freeze({ mainnet: 9999999999, testnet: 0, regtest: 0 });
const MAINNET_LAUNCH_VALIDATOR_PUBKEYS = Object.freeze([
    '61bbd679551e9c61e5a60efb21cb4014b26d4d58f331687c1f436b1604278bb3',
    '561d8500315b6b6d08d43008bd53b63362f7bf8e29d8a84a7cca4d13df1cda82',
    '3e57aea273a4dd4b8a437b5adc063a30430c5690f43f549d38051e04f20e2a3c',
    '7c5bc075de5a401873efc349696d8d448e37430d3d4b0a0b5e0cee4a50d53005',
    '7c0ed53b32fde969a44e03e6538f95994de32c27ecdb69409a287e5e3026ca36',
]);

// Derive January maps from the one release-height source; placeholders remain unarmed.
const { activationMaps } = require('../lib/january_release.js');
const {
    XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION,
    CONTRACT_COIN_FEE_ACTIVATION,
    XCHAIN_NAME_RESERVED_ACTIVATION,
    DISPENSER_SEND_LEGS_ACTIVATION,
} = activationMaps();

module.exports = {
    XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION,
    CONTRACT_COIN_FEE_ACTIVATION,
    XCHAIN_NAME_RESERVED_ACTIVATION,
    DISPENSER_SEND_LEGS_ACTIVATION,
    MAX_ACTION_DATA_LENGTH,
    ENVELOPE_MAX_PAYLOAD,
    MAX_STANDARD_TX_WEIGHT,
    OP_RETURN_PUSH_OVERHEAD,
    MAX_CODE_SIZE,
    MAX_DEPLOY_CHUNKS,
    MAX_DEPLOYCHUNK_PART_BYTES,
    BATCH_COMMAND_LIMIT,
    BATCH_WEIGHT_BUDGET,
    BATCH_COMMAND_WEIGHTS,
    VM_MAX_CALL_DEPTH,
    VM_MIN_CALL_GAS,
    XCALL_MIN_GAS,
    XCALL_MAX_GAS,
    XCALL_MAX_HOPS,
    XCALL_MIN_DEADLINE_BLOCKS,
    XCALL_MAX_DEADLINE_BLOCKS,
    XCALL_MAX_RETURN_BYTES,
    XCALL_MAX_CALLS_PER_BLOCK,
    XCALL_RESULT_ORPHAN_GRACE_SECONDS,
    ATTEST_MAX_EXPIRIES_PER_BLOCK,
    CROSS_SETTLE_MAX_PER_BLOCK,
    XBRIDGE_MAX_PER_BLOCK,
    XPOLICY_MAX_PER_BLOCK,
    XPOLICY_MAX_MEMBERS,
    LIST_SHARE_MAX_MEMBERS,
    LIST_META_NAME_MAX_BYTES,
    LIST_META_DESCRIPTION_MAX_BYTES,
    LIST_UNION_MAX_MEMBERS,
    THRESHOLD_SCALE,
    MULTIPART_FILE_MAX_PARTS,
    MULTIPART_FILE_MAX_BYTES,
    FILE_MULTIPART_ACTIVATION_TIME,
    STAKE_WEIGHTED_QUORUM_ACTIVATION,
    EQUIV_HEADER_ACTIVATION,
    SLASH_ORACLE_ADMISSION_TAIL_ACTIVATION,
    CANONICAL_REORG_BUFFER,
    SNAPSHOT_BURIAL_ACTIVATION,
    STATE_COMMITMENT_ACTIVATION,
    CHECKPOINT_COMMITMENT_ACTIVATION,
    CHECKPOINT_SUPERSEDE_ACTIVATION,
    ANCHOR_REWARD_ACTIVATION,
    ANCHOR_REWARD_AMOUNT,
    ARCHIVE_REWARD_ACTIVATION,
    ARCHIVE_REWARD_AMOUNT,
    ANCHOR_ACTIVATION,
    ARCHIVE_MATCH_COUNT_ACTIVATION,
    ANCHOR_BUNDLE_ORDER_ACTIVATION,
    ANCHOR_REWARD_DERIVE_ACTIVATION,
    ANCHOR_REWARD_MIRROR_MATURITY,
    ANCHOR_FOLD_ACTIVATION,
    ANCHOR_ROW_ROOT_ACTIVATION,
    ANCHOR_ARCHIVE_FOLD_TERM_ACTIVATION,
    ARCHIVE_SECTION_VERDICT_STATE_HASH_ACTIVATION,
    ARCHIVE_ROLLCALL_PRESENCE_ACTIVATION,
    ADMIT_MARGIN_BLOCKS,
    ADMIT_MIN_FUTURE_BLOCKS,
    ADMIT_MAX_FUTURE_BLOCKS,
    ADMIT_CHAIN_MARGIN_BLOCKS,
    ADMIT_CHAIN_MARGIN_ACTIVATION,
    MIRROR_ADMISSION_ACTIVATION,
    MIRROR_ADMISSION_CONSUMER_ACTIVATION,
    MIRROR_ADMISSION_REGTEST_ENV,
    MIRROR_ADMISSION_REGTEST_ARMED_HEIGHT,
    resolveMirrorAdmissionRegtest,
    ANCHOR_ATTEST_ARRIVAL_MARGIN_S,
    ANCHOR_ATTEST_BARRIER_ACTIVATION,
    ROLLCALL_ACTIVATION,
    ROLLCALL_REGTEST_ARMED_HEIGHT,
    ROLLCALL_REGTEST_ENV,
    ROLLCALL_GATES_ACTIVATION,
    ROLLCALL_GATES_REGTEST_ARMED_HEIGHT,
    ROLLCALL_GATES_REGTEST_ENV,
    ROLLCALL_INTERVAL_BLOCKS,
    ROLLCALL_ACCEPT_WINDOW_BLOCKS,
    ROLLCALL_PROOF_DELAY_BLOCKS,
    ROLLCALL_DOGE_MATURITY,
    ROLLCALL_EVICT_MISSES,
    ROLLCALL_STREAK_LOOKBACK,
    ROLLCALL_REWARD_AMOUNT,
    RETRACTION_SIGNING_ACTIVATION,
    CROSS_CHAIN_ROYALTY_ACTIVATION,
    ATTEST_ADMISSION_ACTIVATION,
    ATTEST_BATCH_HEAD_STATE_HASH_ACTIVATION,
    ATTEST_REQUEST_CAPS,
    ATTEST_RELAY_ACTIVATION,
    ATTEST_RELAY_FEE_ACTIVATION,
    ATTEST_BROADCAST_FEE_CAP,
    ATTEST_RESPONSIBLE_WIDENING_ACTIVATION,
    ATTEST_RESPONSIBLE_WIDENING,
    ATTEST_RESPONSE_MIRROR_ACTIVATION,
    ATTEST_ZERO_CONF_ACTIVATION,
    ATTEST_RESPONSIBLE_WIDENING_V2,
    ORACLE_FEE_OUTPUT_ACTIVATION,
    ORACLE_FEE_SET_CAPTURE_ACTIVATION,
    AMOUNT_REPRESENTABILITY_ACTIVATION,
    DISPENSER_EXPIRY_REALIGN_ACTIVATION,
    DISPENSER_CANCEL_GRACE_ACTIVATION,
    DISPENSER_PURGE_GRACE_ACTIVATION,
    DISPENSER_CANCEL_GRACE_PARENT_FLOOR_ACTIVATION,
    DISPENSER_ADDRESS_ID_COLLAPSE_ACTIVATION,
    EXACT_INTEGER_EXPIRATION_ACTIVATION,
    DISPENSER_WIDE_EXPIRATION_ACTIVATION: DISPENSER_WIDE_EXPIRATION_GATES,
    P2WSH_WALKBACK_SEGWIT_GATE_ACTIVATION,
    CARRIER_WALKBACK_KEY_BINDING_ACTIVATION,
    CARRIER_CHUNK_TEMPLATE_ACTIVATION,
    DISPENSER_FRESHNESS_SHAPE_ACTIVATION,
    BATCH_SUBCOMMAND_OUTPUT_CAPTURE_ACTIVATION,
    ENVELOPE_RECOGNITION_ACTIVATION,
    ENVELOPE_CARRIER_RECOGNITION_ACTIVATION,
    COMPRESSION_CODE_DEFLATE_RAW,
    COMPRESSION_MAX_RATIO,
    COMPRESSION_MAX_INPUT_BYTES,
    PRICE_PAIR_TICKER_MAX_LEGACY,
    PRICE_PAIR_TICKER_MAX_WIDE,
    PRICE_PAIR_WIDEN_ACTIVATION,
    PRICE_SIG_TALLY_ACTIVATION,
    PRICE_FEE_BATCH_LANDED_ACTIVATION,
    PRICE_ZERO_VALIDITY_ACTIVATION,
    VALID_FIAT_CODES,
    GAS_TICK,
    PRICE_MAX,
    ORACLE_DEVIATION_THRESHOLD,
    ORACLE_MAX_CHANGE_PER_ROUND,
    XCHAIN_PRICE_MAX_CHANGE_PER_ROUND,
    ORACLE_PRICE_AGE_HOURLY_ACTIVATION,
    ORACLE_HOURLY_WINDOW_FIRST_ROUND,
    ORACLE_ROUND_TIME_ACTIVATION,
    ORACLE_MAX_PRICE_AGE_HOURLY_SECONDS,
    ORACLE_HOURLY_WINDOW_ROUNDS,
    TRAIN_ACTIVATION,
    STAKE_KEY_REUSE_ACTIVATION,
    SWEEP_ZERO_LEG_ACTIVATION,
    XCHAIN_BRIDGE_ACTIVATION,
    TOKEN_BRIDGE_ACTIVATION,
    TOKEN_POLICY_INHERITANCE_ACTIVATION,
    LIST_META_ACTIVATION,
    LIST_OWNER_ACTIVATION,
    LIST_SHARE_ACTIVATION,
    LIST_SHARE_PRODUCER_ACTIVATION,
    LIST_SHARE_CONSUMER_ACTIVATION,
    LIST_UNION_ACTIVATION,
    LIST_TRANSFER_ACTIVATION,
    LIST_ADDRESS_REF_ACTIVATION,
    LIST_TICK_COIN_ACTIVATION,
    CHILD_TOKEN_INDEPENDENT_EDITS_ACTIVATION,
    TICK_NAMESPACE_ACTIVATION,
    RESERVED_FUTURE_ROOTS,
    MAINNET_LAUNCH_ACTIVATION,
    PRELAUNCH_SEED_SOURCES,
    LAUNCH_VALIDATOR_SET_ACTIVATION,
    LAUNCH_VALIDATOR_SET_LIFT_HEIGHT,
    MAINNET_LAUNCH_VALIDATOR_PUBKEYS,
};
