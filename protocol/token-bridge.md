<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# XChain Platform: Token Bridge

> **Note:** Cross-chain swaps, new transfers to another chain and cross-chain contract calls are coming soon. They open on mainnet once they are rock solid. Returning a bridged token to its home chain stays open.

The [Cross-Chain Bridge](./xchain-bridge.md) gives XCHAIN, the platform's own fee token, a
shadow balance on every chain it runs on. This document describes the same mechanism opened up
to any issuer's token: one supply on its origin chain, provably backed one for one in a
protocol-owned escrow, with shadow balances anyone can mint and redeem elsewhere. See
[`XBRIDGE`](./actions/xbridge.md) for the wire action (versions `3`, `4` and `5`) and
[Token Bridge](../concepts/token-bridge.md) for the issuer-facing explanation.

**New transfers are closed.** New transfers to another chain are closed on mainnet and testnet from release 1.0.13 on. Tokens that are already on another chain can be sent back. From the start height of its chain, a new transfer
(`XBRIDGE` version `0` or `3`) is refused and the tokens stay with the sender. A transfer that was
locked before that height still arrives. Regtest stays open. See
[XBRIDGE](./actions/xbridge.md#new-transfers-are-closed).

## Who this is for

- **Quote assets.** A stablecoin issuer who issues on one chain and wants the same supply
  spendable on the others, so every token on those chains can be listed against it locally with
  no `COINPAY` leg.
- **Project tokens.** An issuer with a community on more than one chain who wants one supply and
  one price rather than three independent issuances that drift apart.

## Principle

Nothing here is specific to XCHAIN except which chain is the origin. The origin chain is
wherever the token was issued (`ISSUE`, not necessarily BTC): its escrow lives there, lock
happens there, burn happens on a bridged copy, and a copy never bridges onward. Spoke-to-spoke
travel is two hops through the origin, so every token has exactly one escrow and the invariant
stays per token per destination chain, exactly as it does for XCHAIN.

No key can touch a bridged row. The escrow is the origin chain's keyless role address
(`ADDRESS.BRIDGE_<COIN>`); the bridged copy on the destination is owned by that chain's own
keyless bridge role address, not by any issuer key. An owner key could set lists, bind a
controller, or transfer the row, all of which milestone 1 keeps off the bridged copy entirely
(see [What does not generalize](#what-does-not-generalize)). With a keyless owner, nobody can,
and the row's own locks are belt and braces.

## Naming: the bridged row lives under its origin chain's root

The bare-name question decides whether this is usable at all: three options were weighed, and
only one survives a squatter.

- **Same bare name, required free on every destination.** Fails the day one squatter registers
  the name on one chain for one issuance fee; a stablecoin's expansion would be blockable by
  anyone.
- **A mapping registry.** Nothing on the wire says two tokens on two chains are one asset, the
  map is state somebody has to administer, and it confuses users.
- **Origin-rooted namespace (adopted).** A token native to BTC lands on DOGE and LTC as
  `BTC.<NAME>`; a token native to DOGE lands on BTC as `DOGE.<NAME>`.

`BTC`, `LTC` and `DOGE` are reserved ticks on every chain, and the platform's subasset parent
gate refuses any child whose parent does not exist or is owned by another address. The bridge
creates the root row itself the first time a token from that origin arrives: protocol-owned,
supply zero, every lock set. From that block a user `ISSUE` of `<COIN>.anything` on that chain
fails with the ordinary parent-owner refusal, and no new guard is needed for children. This is
the same origin-badge convention wrapped tokens use elsewhere: the name on the wire says where
the asset is native, there is no registry, and squatting cannot block anyone. Wallets and
explorers render the bare name with an origin badge (`BTC.PEPECASH` shows as "PEPECASH,
bridged from BTC"). The one bare-name exception is XCHAIN itself, reserved on every chain and
needing no root.

### Two limits in milestone 1

Both are refused at lock time, so no transfer can strand:

- **Dotted origin names.** A subasset (`BTC.PEPE.CASH`) would need an intermediate row the
  bridge does not yet create; a lock or opt-in of a dotted native tick is refused with
  `invalid: TICK (subassets are not bridgeable yet)`. A later milestone walks the prefix and
  creates the missing intermediate rows.
- **Length.** A native tick that would not fit once rooted (origin prefix plus a dot) is refused
  with `invalid: TICK (too long to bridge)`.

## The bridged row on the destination

Created by the first settle leg for that tick on that chain, the way the XCHAIN row is created
on first use:

1. **The root row** (`<ORIGIN>`), if absent: owned by this chain's own bridge role address for
   that origin, uncapped supply, zero decimals, every lock set, mint permanently disabled. One
   per origin chain per destination chain, ever.
2. **The child row** (`<ORIGIN>.<NAME>`): the same owner and locks, decimals taken from the
   signed transfer record, uncapped supply (nothing off the origin can ever mint it, and a
   copied cap would go stale the moment the origin's own `MAX_SUPPLY` changes). Nothing else is
   copied from the origin: the bridged row starts with no description, no lists, no
   controller.

If the child row already exists, a later settle leg compares the signed decimals against it:
equal applies normally; unequal with zero supply re-parameterizes the row (the same rule every
token gets: decimals may move until supply exists); unequal with supply refuses the leg outright
and logs it, rather than silently drifting two chains' views of the same token's precision.

Supply on a bridged row moves only by a settle-in (up) and a burn (down): a broadcast `ISSUE` of
a coin-rooted tick is refused by the ordinary parent-ownership gate, and a `DESTROY` of a bridged
row is refused in favor of the burn leg of `XBRIDGE`.

## Issuer opt-in

Bridgeability is a property the token owner sets on the origin row, **default off**, through
[`ISSUE` format `7`](./actions/issue.md#version-7---bridge-opt-in):

- `BRIDGE_CHAINS`: which destination chains a lock may target. Empty means unchanged, so a
  later format `7` can extend the list without restating it.
- `MIN_DEPTH`: the minimum confirmation depth the federation waits for on this token's locks. The
  effective depth is the larger of the platform default and `MIN_DEPTH`. The owner can change it
  up or down until `LOCK_BRIDGE` freezes it. Each lock stamps the value in force at its own block,
  so a later change does not affect a transfer already in flight.
- `LOCK_BRIDGE`: freezes both fields forever, the holder's assurance against the owner (and
  against a new owner after an ownership transfer, which inherits both fields).

A lock checks the origin row's `BRIDGE_CHAINS` at its own block; a destination not on the list
is refused with `invalid: TICK (not bridgeable to DEST_COIN)`. Removing a chain from
`BRIDGE_CHAINS` only stops new locks; it never touches balances already bridged, and burns are
always allowed, so an issuer can close a door but never strand anyone on the other side of it.

## What does not generalize

- **Trust.** [Cross-Chain Bridge: Trust model](./xchain-bridge.md#trust-model) applies
  unchanged, and matters more here: every general-token credit needs both the `cross_chain`
  quorum's signature and proof against the origin chain's quorum-signed ANCHOR checkpoint
  before any effect. This replaces the earlier milestone-1 hub-trusted mint, but still assumes
  the two quorums did not both lie. A third-party issuer bridging real value should read that
  section before opting in. Mainnet is armed from genesis.
- **Reorg finality.** An applied mint is final and the origin escrow can drop on a reorg (see
  [Reorgs and finality](./xchain-bridge.md#reorgs-and-finality)). For a third-party token that is
  the issuer's own unbacked liability, not the platform's; `MIN_DEPTH` is the issuer's own price
  for that risk, and the token's page shows it.
- **Issuer policy across chains.** Allow lists, block lists, controller bindings and sleep live
  on the origin row and, in milestone 1, do not carry to a bridged copy at all. A regulated
  issuer who needs a block on one chain to also hold on another cannot rely on this milestone.
  Milestone 1 keeps the two states mutually exclusive rather than silently under-enforcing: a
  token with any live list or controller binding cannot opt into bridging, and a bridged token
  cannot set one. Sleep is chain-local by the same reasoning: sleeping the origin stops new
  locks but never touches outstanding copies, which keep trading, and burns still release.
  Behind `TOKEN_POLICY_INHERITANCE_ACTIVATION` the list and sleep half of this exclusion lifts;
  see [Policy inheritance](#policy-inheritance) below. Controller bindings never lift on their
  own (a controller names a local contract; nothing about it is portable to another chain).

**Milestone ladder:** plain, undotted tokens with no policy first; then activation on a proven
network; then policy inheritance and generic (any-coin) lists; mainnet arming last, gated the
same way XCHAIN's own bridge is.

## Policy inheritance

Once `TOKEN_POLICY_INHERITANCE_ACTIVATION` is active on a network, a token's allow list, block
list and sleep state are no longer mutually exclusive with bridging: the issuer's policy is
signed once on the origin row and **inherited** on every bridged copy, never re-issued per
chain. See the platform's `policy-propagation` specification for the full mechanism; the
shape that matters to a reader of this page:

- **One list, everywhere.** The origin's `ALLOW_LIST` and `BLOCK_LIST` membership is signed by
  the `cross_chain` quorum into a `policy_snapshots` row (the same mirror channel
  `bridge_transfers` rides) and materialized on each destination as its own local lists, owned
  by that chain's bridge role address so no user key can edit them (`invalid: LIST_ACTION_INDEX
  (bridge-owned)`, [`LIST`](./actions/list.md)). Sleep carries the same way, as an injected
  `SLEEP`.
- **A confirmed lag, not a live mirror.** Between an origin-side edit and its effect on a copy:
  the origin's own confirmation depth, a signing round, the mirror, and an `effective_time`
  margin, the same discipline a bridge lock's own finality already accepts. The copy enforces
  the *previous* policy for that window; nothing is retroactive.
  `getappliedpolicy(tick)` (indexer, open read) shows exactly what a given chain has applied and
  as of which origin block.
- **A bounded apply queue.** Each chain applies at most `XPOLICY_MAX_PER_BLOCK` (5) policy snapshots
  per block per chain, before any XBRIDGE settle leg in that block. Overflow carries forward in
  `(snapshot_block, snapshot_id)` order across ticks and `policy_seq` order within a tick, so a
  backlog can extend the confirmed lag. Transfer credits use the separate cap described in
  [XBRIDGE settlement scheduling](./actions/xbridge.md#settlement-scheduling).
- **Detaching a list.** When the origin issuer detaches its allow or block list (an
  [`ISSUE`](./actions/issue.md) format `5` carrying `0` in that field), the next signed snapshot
  carries that list as null. From the destination's `BRIDGE_POLICY_DETACH` activation, read at
  the destination chain's own block height (per-chain heights on
  [Protocol Activation](./protocol-activation.md#cohort-a-riders-that-mint-no-constant)), each
  copy's matching list is detached the same way, by an injected `ISSUE` format `5` with `0`;
  below it, a null list leaves the copy's list attached as before.
  A null list is never materialized as an empty list, which would deny every address.
- **A membership ceiling.** A token whose `ALLOW_LIST` or `BLOCK_LIST` exceeds
  `XPOLICY_MAX_MEMBERS` cannot opt into bridging in the first place
  (`invalid: TICK (policy list exceeds XPOLICY_MAX_MEMBERS)`, [`ISSUE` format
  `7`](./actions/issue.md)). For lists that travel by membership, every snapshot and every
  destination materialization carries the full membership, so this bounds both the mirror's
  transport size and the write amplification on every chain holding a copy. A by-reference side
  is not counted against `XPOLICY_MAX_MEMBERS`.
- **A shared list travels by reference.** At or above `LIST_SHARE_PRODUCER_ACTIVATION`, which
  the hubs read on the BTC snapshot plane, an allow or block list on a bridged token travels by
  reference when it is a shared list (a list shared with a format `2` SHARE) or a chain's mirror
  of one. `gettokenpolicy` answers that side as `<HOME>:<root>` (for example, `DOGE:2701`) and
  repeats the value as `allow_list_ref` or `block_list_ref`. The signed policy snapshot carries
  that reference as a JSON string in its `allow_list` or `block_list` in place of the members,
  and `policy_hash` covers the reference instead of the membership. Editing the shared list
  therefore creates no new policy snapshot, because the list itself travels as cross-chain list
  versions. At or above `LIST_SHARE_CONSUMER_ACTIVATION`, read at the destination's own block
  height, each chain binds its own mirror of the list, or the home list itself on the home chain,
  with one injected [`ISSUE`](./actions/issue.md) format `5` pointer and no `LIST` leg. A reference
  whose mirror does not exist yet waits with nothing applied. Below that gate, a snapshot carrying
  a reference waits without holding up any other token's snapshots. A later full-copy snapshot
  creates a fresh list on the copy rather than editing a shared list. A local or union list keeps
  the full copy.
- **Any-coin list items.** Because one list now has to be enforced identically on every chain a
  token has a copy on, a `LIST` of type `ADDRESS` accepts an address of *any* coin the platform
  runs, not only the chain it was broadcast on; see [`LIST`](./actions/list.md).
- **Controller bindings are the one thing that still does not travel.** A controller names a
  local contract deployed on one chain (`utility.js` runs its `guard` in that chain's own VM);
  nothing about a snapshot can make that contract exist elsewhere. A controller-bound token
  cannot opt into bridging and a bridged token cannot bind one, under this activation or any
  later one, without a separate controller-portability build the platform does not carry today.

## Cross-chain list versions

A list shared with a format `2` [`SHARE`](./actions/list.md) reaches every other chain as a
sequence of `list_snapshots` versions signed by the `cross_chain` quorum. There is at most one
version per network, home chain, home list index and `seq`. Version `1` (`kind` `full`) carries
every member; each later version (`kind` `delta`) carries only the members added and removed,
together with the resulting `members_hash`.

Each version carries a signed admission height for every consuming chain. A consuming chain
applies one list's versions in `seq` order once its own block reaches that height, so every node
of that chain applies a version at the same block. A missing version below a later due one, a
version with no height for that chain, a failed quorum check, or a mirror whose members do not
match the signed `members_hash` halts the consuming indexer instead of committing the block;
skipping a version would fork. The hub's `ANCHOR` archive carries every version, so a node
rebuilt from the archive applies the same sequence.

`LIST_SHARE_PRODUCER_ACTIVATION` is read by the hubs on the BTC snapshot plane and binds the
leader poll, follower validation and archive legs. `LIST_SHARE_CONSUMER_ACTIVATION` is read at
each consuming chain's own block height and binds the apply pass.

## Reads and surfaces

`getbridgeinvariant` (hub) takes an optional tick and, without one, returns the map keyed by
tick with XCHAIN always present. `getpendingbridgetransfers` and `getbridgetransfer` (indexer)
gain the tick, decimals, and effective confirmation depth fields the general case needs. The
explorer, SDK and wallet surfaces are the same ones XCHAIN's own bridge uses, extended with a
tick dimension; see [Token Bridge](../concepts/token-bridge.md) for the issuer- and
holder-facing view.

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
