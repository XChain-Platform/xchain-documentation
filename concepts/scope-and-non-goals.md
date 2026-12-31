<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# Scope and Non-Goals

XChain is deliberately a **token-and-settlement metalayer**, not a general-purpose world
computer. Knowing what the platform is *not* trying to be is as important as knowing what it
does; it sets correct expectations, avoids comparing XChain against systems built for entirely
different goals, and helps you choose the right tool for a given problem.

This page draws a clear boundary. The [non-goals](#deliberate-non-goals) are design choices,
not missing features; each one is a trade made on purpose in exchange for the platform's core
properties (inherited blockchain security, full determinism, no new consensus to trust). The
[current boundaries](#current-boundaries) are honest limitations of the present design that a
builder should plan around.

---

## In Scope

XChain aims to be the most complete **digital-asset layer** that can run on unmodified
Bitcoin-family blockchains:

- **Tokens** with rich issuance rules: supply caps, decimals, mint windows, allow/block
  lists, permanent locks, force-recall, and pause (see [Tokens](./tokens.md)).
- **A native DEX**: on-chain order book with native-coin settlement, fixed-price dispensers,
  and trustless cross-chain swaps (see [Cross-Chain](./cross-chain.md)). Cross-chain swaps,
  new transfers to another chain and cross-chain contract calls are not open yet. They become
  available in a future release.
- **Moving a token between supported chains** with [XBRIDGE](../protocol/actions/xbridge.md):
  the balance is locked in a protocol escrow address nobody holds a key for (or burned on the
  way back) and the same amount is credited on the destination as a copy named after its home
  chain (such as `BTC.PEPECASH`). That credit needs both the hub federation's signature and
  proof against the origin chain's [signed checkpoint](../protocol/xchain-bridge.md#trust-model).
  It is not trustless because both validator quorums remain trust assumptions. On the
  public networks the bridge is armed on testnet and on mainnet (see
  [Token Bridge](./token-bridge.md)). New transfers to another chain are closed on mainnet and
  testnet from release 1.0.13 on. Tokens that are already on another chain can be sent back.
- **A smart-contract VM** that orchestrates the protocol's validated ACTIONs, can reach the
  outside world through validator-attested HTTPS/AI calls, and can be staked against (see
  [Smart Contracts](./smart-contracts.md)). Contracts on Bitcoin can ask for web data and AI
  answers. Contracts on Litecoin and Dogecoin can in a future release.
- **Data and messaging**: on-chain files, messages, oracle/price feeds, and token-gated
  encrypted content.
- **Permissionless, independent verification**: a full node recomputes the entire state from
  the blockchain (see [Security Model](./security-model.md)). Running your own mainnet node is
  not open yet. It becomes available in a future release.

Everything in scope shares one property: it can be expressed as deterministic rules applied to
data embedded in standard coin transactions, secured by the host chain's existing consensus.
The XBRIDGE destination credit is the one place a balance also rests on the hub federation's
signature, with the origin chain's signed checkpoint as an independent cross-check.

---

## Deliberate Non-Goals

These are things XChain does **not** try to do, on purpose. In each case the alternative would
require giving up one of the platform's foundational guarantees.

### Confidentiality and privacy

All XChain state (balances, transfers, holders, orders, contract state) is **fully public**.
The obfuscation applied to ACTION payloads is not encryption: its key is derived from public
transaction data, so anyone running a node can read everything (see
[Security Model → Obfuscation Is Not Encryption](./security-model.md)). XChain is not a privacy
coin and provides no confidential transactions, shielded balances, or transaction mixing. The
`MESSAGE` action can encrypt message *contents* between two parties, but never hides metadata.

*Why:* public, replayable state is what makes independent verification possible. Confidential
balances would require a fundamentally different cryptographic model. **If you need
confidentiality, do not put the sensitive value on-chain in cleartext.**

### A new blockchain, new consensus, or real-time finality

XChain has no miners, validators, or consensus of its own for transaction ordering, it
inherits all of that from Bitcoin, Litecoin, or Dogecoin (see [Metalayer](./metalayer.md)). A
direct consequence: **XChain operates at block speed.** Confirmation, order matching, and
cross-chain settlement all wait for blocks to be mined. XChain is not a low-latency or
real-time system, has no payment channels or off-chain rollup, and is not suitable for
point-of-sale, gaming, or high-frequency trading. The hub validator network exists only for
configuration, price oracles, cross-chain coordination (swap matching and XCALL relay),
attestation, anchoring, and the XBRIDGE bridge. It never orders transactions and never
custodies base-layer token balances. The one place its signature helps decide a balance is
XBRIDGE, where it authorizes the destination credit and the release from escrow on the way
back; each credit must also agree with the origin chain's
[signed checkpoint](../protocol/xchain-bridge.md#trust-model).

*Why:* inheriting the host chain's proof-of-work is exactly what lets XChain avoid a
sidechain and a new consensus layer for ordering and settling base-layer state; XBRIDGE is the
one place the federation helps decide a balance, cross-checked against the origin chain's signed
checkpoint. Speed is the price of that security.

### A general-purpose "world computer"

XChain contracts are **orchestration logic, not arbitrary state machines**. A contract cannot
mutate the ledger directly; it emits the same validated ACTIONs a user would (see
[Smart Contracts](./smart-contracts.md)). A contract **can** invoke another contract, on the same
chain via [`emit.execute`](../protocol/actions/execute.md), or on another chain via
[`XCALL`](../protocol/actions/xcall.md); but only by emitting a new action that is processed on its own:
there is no synchronous return value, contracts cannot deploy other contracts, and a contract
cannot observe the effects of its own emissions within a single execution (snapshot semantics).
This makes the audit surface small and every state change uniform, but it means XChain is **not** a
platform for synchronous, deeply-composed contract-to-contract DeFi in the EVM sense.

*Why:* constraining contracts to a fixed, audited action set means a contract bug can never
bypass protocol rules or corrupt the ledger.

### Bridging to non-UTXO ecosystems

XChain runs today on Bitcoin-compatible (UTXO) chains. Adding another such chain is a
configuration change, not a protocol change. Support for account-model ecosystems
(Ethereum/EVM, Solana) is **planned**: the roadmap is to extend the same metalayer model to
those chains as first-class supported chains, not to bridge to them. Until that support
ships, cross-chain functionality stays **among the supported UTXO chains**: swaps, references,
cross-chain contract calls ([XCALL](../protocol/actions/xcall.md)), and token transfers
([XBRIDGE](../protocol/actions/xbridge.md)). Swaps and XCALL are coordinated (not custodied) by
the hub. An XBRIDGE credit needs both the hub federation's signature and proof against the
origin chain's signed checkpoint. It is armed on mainnet from BTC height 950000, LTC height 3120000 and DOGE height 6240000.

What stays out of scope on every roadmap: custodial bridge contracts, wrapped external
assets, and pooled cross-ecosystem liquidity.

*Why:* the metalayer technique, embedding and replaying data on an unmodified base chain,
generalizes beyond UTXO chains, but each chain family needs its own carrier design; UTXO
chains share Bitcoin's, which is why they onboard as configuration while account-model
support is a build. Reaching other ecosystems through an outside bridge instead would put
a trust boundary outside the protocol, so new ecosystems arrive as supported chains or not at
all.

---

## Current Boundaries

These are honest limitations of the present design rather than permanent philosophical
positions. Build with them in mind.

### Full verification requires a node or a verified checkpoint

Full trustless replay of XChain state means running the full stack (decoder + indexer) from
genesis. A lighter path now exists: the SDK verifies balance and action inclusion proofs
locally against quorum-signed checkpoints (a Sparse Merkle state root plus a per-block content
root), served as Merkle proofs by the explorer, with cold-start trust optionally rooted in a
DOGE-anchored checkpoint (see [Block Hashes](./block-hashes.md)). This is a federated trust
model: the root of trust is the stake-weighted validator quorum, plus DOGE proof-of-work for
the cold-start anchor, not host-chain-PoW SPV of XChain itself. The path is active on testnet
and regtest, and its mainnet activation heights have passed
([Protocol Activation](../protocol/protocol-activation.md#the-three-cohorts)); mainnet
availability follows the network launch. The reference wallet is already wired in as its first
consumer, verifying balances and action history against the checkpoint locally. Locked-balance
and contract-state proofs ship with the same path but are a separately staged commitment: its escrow
leaf and its contract-state sub-root are both armed on regtest, the three testnets and mainnet. Until you run a node or verify a checkpoint, a lightweight
wallet trusts the explorer it queries, so treat third-party API data as trusted-source unless
you verify it against your own node.

### Minority-chain security tracks the host chain

XChain's finality on each chain is exactly the finality of that chain. Bitcoin-secured tokens
inherit Bitcoin's settlement assurances; tokens on a smaller chain inherit that chain's smaller
security budget, including its greater exposure to deep reorganizations. Choose confirmation
thresholds appropriate to the chain (higher on lower-hashpower chains) for high-value
settlement. The platform's default guidance reflects this: roughly **BTC 6 / LTC 12 / DOGE 60**
confirmations (the cross-chain settlement gate is per-chain and tunable via
`XCHAIN_CONFIRMATIONS_<COIN>`; the utxo-tracker's reorg recovery window is a separate setting,
sized per coin and per network and overridden with `XCHAIN_UNDO_BLOCKS_<COIN>`, see
[UTXO Tracker configuration](../components/utxo-tracker/configuration.md#optional-variables)).

### NFTs are a composition, not a separate primitive

The token model is fungible at the primitive level (ticker + supply + decimals), and there is no
separate NFT ACTION or token type. NFTs are instead a **first-class documented standard**, see the
[NFT Standard](../protocol/nft-standard.md), composed from existing primitives: a supply-1,
zero-decimal `ISSUE` is a consensus-guaranteed one-of-a-kind; parent/child `TICK` names form
owner-proven collections; [`FILE`](../protocol/actions/file.md) / [`LINK`](../protocol/actions/link.md)
attach owner-signed on-chain content; and per-item display follows the
[Token Information Standard](../protocol/token-information-standard.md). This keeps the consensus
rules uniform while giving creators 1-of-1s, editions, and collections that trade on the native DEX
rails. No separate token type and no marketplace contract required.

### Rich metadata lives off-chain

To keep on-chain data minimal, token media and extended metadata are referenced by URI under
the [Token Information Standard](../protocol/token-information-standard.md). That content's
availability depends on where it is hosted; it is not part of the verifiable on-chain state.

---

## Choosing XChain

| XChain is a strong fit for… | Look elsewhere if you need… |
|---|---|
| Tokens secured directly by Bitcoin-family proof-of-work | Confidential balances or private transfers |
| A transparent, auditable, fully-replayable asset ledger | Sub-second / real-time settlement |
| A native DEX and trustless cross-chain swaps among BTC/LTC/DOGE | Deep synchronous DeFi composability (EVM-style) |
| Contracts on Bitcoin that react to real-world data or AI judgments | Interop with Ethereum/Solana assets and liquidity |
| Self-hostable, permissionless, independently verifiable infrastructure | Account-model (EVM / Solidity) smart contracts |

The shortest summary: **XChain is a transparent, multi-chain token layer secured by the base
blockchain. Not a privacy system, not a real-time layer-2, and not an EVM-style world
computer.** Those exclusions are what make its core guarantees hold.

---

*See also: [Metalayer](./metalayer.md) | [Security Model](./security-model.md) | [Smart Contracts](./smart-contracts.md) | [Cross-Chain](./cross-chain.md)*

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
