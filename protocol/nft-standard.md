<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# NFT Standard

Non-fungible tokens on XChain are a **composition of existing primitives, not a special
token type**. There is no NFT ACTION, no NFT flag, and no NFT-specific wire format;
the protocol treats every `TICK` uniformly, and "NFT" is a documented pattern of field
values that the consensus layer already enforces. This document is the canonical
definition of that pattern: what makes a token non-fungible, how collections work, how
content is attached and displayed, and what clients and collectors should verify.

It composes five existing primitives: the [`ISSUE`](./actions/issue.md) ACTION (supply
and locks), parent/child `TICK` names (collections), the [`FILE`](./actions/file.md) and
[`LINK`](./actions/link.md) ACTIONs (content attachment), and the
[Token Information Standard](./token-information-standard.md) (display). No new ACTIONs.
No new fields. No new indexer rules.

---

## What it lets a creator do

- **Issue a unique 1-of-1** whose supply consensus keeps from inflating or splitting
  into fractions. Both guarantees carry activation conditions, set out under
  [Definition](#definition).
- **Issue an edition of N identical prints** (same guarantees, supply N) optionally
  distributed through a public fair-mint window.
- **Build a collection of distinct items** under one parent name, where the chain itself
  proves every item was added by the collection's owner.
- **Attach any number of files of any type** (images, video, audio, PDFs, archives,
  anything) to a token, each attachment owner-signed and chain-verifiable, including
  files stored on a different chain.
- **Sell, vend, airdrop, and trade** through the built-in DEX rails, including selling
  the *issuer rights* to a token, and trading across chains, with no marketplace
  contract required.

---

## Definition

A token follows the NFT pattern when its `ISSUE` satisfies **both**:

| Property | Field | Why it matters |
|---|---|---|
| Indivisible | `DECIMALS` = `0` (or empty; `0` is the default) | The consensus layer rejects a decimal-point fraction of a 0-decimals token in every amount-bearing ACTION (`SEND`, `ORDER`, `SWAP`, `DISPENSER`, `DESTROY`, `AIRDROP`, `DIVIDEND`, `MINT`, …). An exponent-notation fraction such as `1e-1` is rejected only at and above the `AMOUNT_REPRESENTABILITY` flag-day ([Distribution and trading](#distribution-and-trading)). `DECIMALS` is locked while current supply is positive. Burned units do not count toward current supply, so after a full burn the owner can raise `DECIMALS` with another `ISSUE`; a lower value is accepted but has no effect. Raising it takes the token out of the NFT pattern permanently. |
| Permanently capped | `LOCK_MAX_SUPPLY` = `1` | `MAX_SUPPLY` can never be raised. The lock freezes the cap, not minting: an owner re-`ISSUE` whose `MINT_SUPPLY` would take supply past the cap is refused only at and above the `ISSUE_MINT_SUPPLY_CUMULATIVE_CAP` flag-day ([Flag-Day Values](./flag-days.md)). Below it, only `LOCK_MINT_SUPPLY` = `1` stopped the owner minting past the cap. With the cumulative cap active (or `LOCK_MINT_SUPPLY` set from issuance), a 1-of-1 stays a 1-of-1 and an edition of 100 stays 100. |

- `MAX_SUPPLY` = `1` → a **unique** (1-of-1).
- `MAX_SUPPLY` = `N` → an **edition** of N identical prints (fungible within the
  edition, indivisible (the Counterparty rare-art tradition).

### Classification rule for clients

Explorers, wallets, and APIs that present a "collectibles" view should classify a token
as following the NFT pattern when **`DECIMALS = 0` AND `LOCK_MAX_SUPPLY = 1`** on the
token's current record. This is the canonical rule; use it as written so all clients
agree.

Classification is **presentational, not consensus**. Some integer-unit,
locked-supply tokens are currencies, not collectibles. The issuer disambiguates through
the [Token Information Standard](./token-information-standard.md#nft-usage) by declaring
a category of `{ "type": "main", "data": "NFT" }`; clients should treat the TIS
category as the issuer's stated intent and the field rule above as the eligibility
test. Classification alone does not prove the supply bound for a token whose history
predates the `ISSUE_MINT_SUPPLY_CUMULATIVE_CAP` flag-day; the
[collector checklist](#what-a-collector-should-verify) covers that case.
Classification also says nothing about who may mint headroom freed by a burn; that is
controlled by `LOCK_MINT` and is covered by the collector checklist.

### Issuing

A unique 1-of-1, fully minted to the issuer (`DECIMALS` empty defaults to 0):

```
ISSUE|0|PEPECREATURE|1||||1|||1|||||||||||||1|1
MAX_SUPPLY=1, MINT_SUPPLY=1, LOCK_MAX_SUPPLY=1, LOCK_MINT=1, LOCK_MINT_SUPPLY=1
```

An edition of 100, pre-minted to the issuer for manual distribution:

```
ISSUE|0|PEPEPRINT|100||||100|||1|||||||||||||1|1
MAX_SUPPLY=100, MINT_SUPPLY=100, LOCK_MAX_SUPPLY=1, LOCK_MINT=1, LOCK_MINT_SUPPLY=1
```

An edition of 100 distributed by public fair mint; one per address, inside a block
window (see [`MINT`](./actions/mint.md)), capped and locked from the moment of
issuance, before any supply exists:

```
MAX_SUPPLY=100, MAX_MINT=1, DECIMALS=0, LOCK_MAX_SUPPLY=1,
MINT_ADDRESS_MAX=1, MINT_START_BLOCK=<open>, MINT_STOP_BLOCK=<close>
```

**Locking requires a declared cap, not minted supply.** `LOCK_MAX_SUPPLY=1` is valid
whenever the token's `MAX_SUPPLY` is set, in the same `ISSUE` or already on the token
record. Minted supply is not required, so a fair-mint drop locks its cap at creation
and satisfies the [classification rule](#classification-rule-for-clients) from its
first block. The only rejected case is locking with no `MAX_SUPPLY` declared, which
would permanently brick the tick at a cap of nothing.

**Lock both mint paths for a pre-minted NFT.** `LOCK_MINT=1` closes the public
`MINT` command; `MAX_MINT` is only a per-transaction cap and does not enable or
disable minting. A pre-minted unique or edition should set both `LOCK_MINT=1` and
`LOCK_MINT_SUPPLY=1` in its creating `ISSUE`. The `LOCK_MINT_SUPPLY` refusal reads
the token's existing record, so setting it in the creating `ISSUE` that carries
`MINT_SUPPLY` still mints that supply. Afterwards no owner re-issue can mint again,
whatever the network's `ISSUE_MINT_SUPPLY_CUMULATIVE_CAP` state. A fair-mint drop
cannot set `LOCK_MINT` at issuance because that would close the drop; once the drop
has closed, its owner should set `LOCK_MINT=1`. Without that lock, any address can
`MINT` the headroom a `DESTROY` frees, even if the token never used a fair mint.

The SDK provides `sdk.nft.unique()`, `sdk.nft.edition()`, and `sdk.nft.collectionItem()`
builders for the classification fields, plus workflow helpers that submit their output.
The current SDK pre-minted builders leave `LOCK_MINT` unset, so callers that need the
closed shape above must add `lockMint: '1'` and `lockMintSupply: '1'` before submission.
The protocol does not infer intent: an issuer who omits `LOCK_MAX_SUPPLY` has issued an
ordinary token whose supply can later grow, and no client should classify it as an NFT.

---

## Collections

A collection is a **parent `TICK` plus child `TICK`s** using the period-separated
parent/child naming that `ISSUE` already defines:

```
PEPESERIES            ← parent (the collection)
PEPESERIES.GENESIS    ← item 1
PEPESERIES.NIGHTSKY   ← item 2
```

The consensus rules that make this a provenance system already exist in `ISSUE`
validation:

- Creating a new child is valid **only from the current owner of the parent**
  `TICK`, and is rejected while the parent's ownership is escrowed in an open
  ownership offer.
- Editing an existing child by its full period-separated `TICK` depends on
  `CHILD_TOKEN_INDEPENDENT_EDITS_ACTIVATION` (see
  [Flag-Day Values](./flag-days.md)). At or above the gate, the editor needs the
  child's ownership only and parent escrow does not block the edit. Below the
  gate, the editor must own both parent and child, and escrow of either ownership
  record blocks the edit. An edit that identifies the child by its compact `^id`
  reference does not carry a period-separated parent name, so it does not run the
  parent-owner or parent-escrow checks at any height; the child-owner and
  child-escrow checks still apply. The gate is live from genesis on mainnet,
  so full-name mainnet child edits require only the child owner.
- Each child has its **own independent ownership record**; selling the parent's
  ownership does not move the children, and vice versa. Below the independent-edit
  gate, that separate transfer does not by itself grant the buyer full-name edit
  access.

So collection authenticity is chain-native: every item in `PEPESERIES.*` was provably
added by whoever owned `PEPESERIES` at that block, and the parent's ownership history
is the collection's provenance trail. There is no consensus concept of a "complete"
collection; the parent owner may always add items; a creator who wants to declare a
collection closed does so in the collection's TIS metadata or other public statement.

For curated directories of **independently-named** tokens (community submissions that
keep their own ticks rather than living under a parent), see the
[Project Registry Standard](./project-registry.md); an owner-attested roster built
from `LIST` + `LINK`.

**Editions vs collections:** supply N on one tick = N *identical* prints; N *distinct*
items = N child ticks. A collection of editions (e.g. 50 items × 10 prints each) is 50
children, each with `MAX_SUPPLY=10`.

```mermaid
erDiagram
    PARENT_TICK ||--o{ CHILD_TICK : "current owner may ISSUE, rejected while parent ownership is escrowed"
    PARENT_TICK {
        string tick "e.g. PEPESERIES"
        address current_owner
    }
    CHILD_TICK {
        string tick "e.g. PEPESERIES.GENESIS"
        address current_owner "independent record, does not move with the parent"
    }
```

---

## Attaching content

Content attachment uses the existing **`FILE` + `LINK`** flow. Files are uploaded
on-chain with [`FILE`](./actions/file.md), then officially associated with a token by
[`LINK`](./actions/link.md)ing the FILE's `ACTION_INDEX` to the token's `ISSUE`
`ACTION_INDEX`. The FILE goes in `COIN1` / `COIN1_ACTION_INDEX` and the token's `ISSUE`
in `COIN2` / `COIN2_ACTION_INDEX`:

1. `ISSUE` the token.
2. `FILE`: upload the content (any MIME type; raw bytes ride as `rawData`).
3. `LINK`: associate the FILE with the token's `ISSUE`, with `COIN1` = the FILE and
   `COIN2` = the token's `ISSUE`.

`LINK` validation already enforces ownership on the `COIN2` side: when
`COIN2_ACTION_INDEX` resolves to an `ISSUE` on the chain where the LINK is indexed, the
LINK is valid **only if its SOURCE is the current owner of that `TICK`** (and the TICK's
ownership is not escrowed). Anyone can upload files; only the token's owner can
officially associate one with the token through a correctly ordered, same-chain LINK.

**Orientation matters.** Only the `COIN2` side of a `LINK` is owner-validated. A LINK
with the token's `ISSUE` in `COIN1` is accepted from any address, so it is not an
attachment, and clients MUST ignore it when listing a token's attached content.

Properties of the association:

- **Unlimited.** An owner may link any number of files over the token's lifetime:
  artwork, alternate formats, PDFs, audio stems, terms, anything.
- **No display semantics.** The protocol does not rank, select, or interpret linked
  files. A correctly ordered link (FILE in `COIN1`, `ISSUE` in `COIN2`) means exactly
  one thing: *the token's owner attached this*.
  Which file renders as "the art" is decided by the token's
  [TIS metadata](./token-information-standard.md#nft-usage), not by the chain.
- **Cross-chain capable.** `LINK` carries coin fields on both sides, so a token on DOGE
  can attach a file stored on BTC. (The owner check runs only when the `COIN2` `ISSUE`
  is on the chain where the LINK is indexed; when `COIN2` names a remote chain it is
  skipped, so clients should verify the remote side when it matters.)
- **Composes with token gating.** A [token-gated `FILE`](./token-gated-content.md)
  (`GATE_TICKER` = the NFT's tick) makes the content decryptable only by holders,
  an NFT whose art or bonus content unlocks on ownership. The gated-transfer rules
  (`SEND` + `MESSAGE` pairing) apply unchanged.

---

## Display metadata

Display is governed entirely by the
[Token Information Standard](./token-information-standard.md). The token's
`DESCRIPTION` points at TIS JSON (HTTPS URL with optional hash pin, `ipfs:`, `ord:`, or
`ar:` forms), and the TIS document declares what clients render:

- `images` / `audio` / `video` / `files` arrays select and order the media.
- `data_ref: action:<index>` points an entry at an **on-chain `FILE`**; a fully
  on-chain collection uses `data_ref` for every entry, so its display assets carry the
  same permanence as the token itself. Off-chain `data` URLs remain valid for creators
  who prefer them.
- `categories` carries the issuer's `NFT` declaration (see
  [classification](#classification-rule-for-clients)).

Issuers who want their metadata pointer immutable set `LOCK_DESCRIPTION=1`; after
which the `DESCRIPTION`, and therefore the token's TIS location, can never be changed.
Pairing a locked description with a content-addressed pointer (`ipfs:`/`ord:`/`ar:` or
URL`;HASH`) and on-chain `data_ref` entries yields end-to-end immutable presentation.

---

## What a collector should verify

Because "NFT" is a pattern rather than a flag, due diligence is a fixed checklist, all
answerable from chain state:

- ✅ `DECIMALS` is `0` and `LOCK_MAX_SUPPLY` is `1`; otherwise the cap can be raised or supply can split
- ✅ Current `MAX_SUPPLY` and issued supply match the seller's claim (1-of-1 vs edition size)
- ✅ Issued supply is at or below `MAX_SUPPLY`; for a token whose history predates the `ISSUE_MINT_SUPPLY_CUMULATIVE_CAP` flag-day, `LOCK_MINT_SUPPLY` is `1` or the supply history shows no owner re-mint past the cap
- ✅ `LOCK_MINT` is `1`; otherwise any address can `MINT` headroom freed by a `DESTROY`, up to `MAX_SUPPLY`
- ✅ For a collection item: the child was issued while the parent was held by the expected creator (parent ownership history)
- ✅ Linked content: the `LINK` carries the `FILE` in `COIN1` and the token's `ISSUE` in `COIN2`, with `COIN2` on the token's own chain; its SOURCE is the token's owner at link time; for on-chain art, the `FILE` bytes hash-match what's displayed
- ✅ If immutable metadata matters: `LOCK_DESCRIPTION` is set and the TIS pointer is content-addressed
- ✅ For gated content: the `KEY_HASH` matches the key received (see [Token-Gated Content](./token-gated-content.md))

---

## Distribution and trading

All existing rails apply to NFT-pattern tokens, with one exception noted under Trading below:

- **Drops:** `MINT` fair-mint windows (`MAX_MINT`, `MINT_ADDRESS_MAX`,
  `MINT_START_BLOCK`/`MINT_STOP_BLOCK`), [`AIRDROP`](./actions/airdrop.md) to holder
  lists, and [`DISPENSER`](./actions/dispenser.md) vending (pay coin, receive the
  token automatically).
- **Trading:** [`ORDER`](./actions/order.md) (token/token or token/native-coin pairs,
  including cross-chain orders settled by the validator federation) and
  [`SWAP`](./actions/swap.md). Indivisibility is enforced at the amount check: a
  decimal-point fraction such as `0.5` is invalid in every amount-bearing ACTION. An
  exponent-notation spelling such as `1e-1` is rejected at and above the
  `AMOUNT_REPRESENTABILITY` flag-day on a network (see [Flag-Day Values](./flag-days.md)).
  Below it the amount check accepts that spelling, so on such a network the guarantee
  covers decimal-point amounts only. This applies to every token, not only this
  pattern. The one exception to
  "no special cases": below the `CROSS_CHAIN_ROYALTY` flag-day a **cross-chain**
  ORDER or SWAP whose controller guard returns `payoutLegs` is denied at create
  (`invalid: royalty not enforceable cross-chain`), because the proceeds settle on a chain
  that never runs the guard. Same-chain listings and unbound tokens are unaffected.
  See [Cross-chain sales](./controller-bound-tokens.md#cross-chain-sales-cross_chain_royalty).
- **Issuer-rights sales:** `GIVE_OWNERSHIP`/`GET_OWNERSHIP` on ORDER/SWAP/DISPENSER
  sell the token's *ownership record* (the right to link files, edit unlocked fields,
  issue children under a parent), distinct from holding its supply. Ownership trades
  are single-fill and escrow-protected. For a child token below
  `CHILD_TOKEN_INDEPENDENT_EDITS_ACTIVATION`, its buyer must also own the parent to
  edit unlocked fields when using the full period-separated `TICK`; a compact `^id`
  reference does not run the parent checks. At or above the gate, the child's
  ownership is sufficient in either form.
  See [Collections](#collections).

## Royalties

**There are no royalty *fields* on any ACTION, and DEX settlement takes no fee on its
own.** Royalties aren't baked into the wire format or the settlement math; they are a
policy a token **opts into**, enforced by a programmable contract rather than a fixed
protocol rule.

The first-class way to enforce them is **[Controller-Bound Tokens](./controller-bound-tokens.md)**:
a token binds a controller contract (via `ISSUE` v6) whose `guard` the indexer runs when
the token is listed for sale. The guard returns a basis-point split (`payoutLegs`) that
the indexer records on the order and applies to the seller's proceeds at each DEX match;
the creator's cut plus the seller's remainder, conserved exactly. Because the indexer is
the only settlement path, **no marketplace or side venue can route around a bound guard**:
it runs on every action of the class it is bound to, and it needs no custody, so the token
stays natively held and natively tradeable. The binding is opt-in per token, not imposed
platform-wide. Two limits keep that from being an absolute: a binding covers only the
classes it is bound to, so gating listings *and* plain `SEND`s means binding `all`, or
binding `trade` alongside `transfer`; and a controller's own guard emissions are exempt from
its own guard, keyed on controller identity rather than token identity (see
[Reentrancy and determinism](./controller-bound-tokens.md#reentrancy-and-determinism)).

**The split itself covers `ORDER` and `SWAP` sales paid in tokens only.** A sale for coin pays no
split, though the guard can refuse it at create. A `DISPENSER` sale runs the guard
at create as a *veto* and takes no cut: legs returned there are still validated (a malformed
or over-cap set denies the listing) and a valid set is then discarded, and no split is
applied at dispense (see
[Proceeds split](./controller-bound-tokens.md#proceeds-split-royalty-fee-payout_legs)). So a
royalty guard that only *returns legs* is routed around by vending through a dispenser;
enforcing the cut means also denying the dispenser listing from inside the guard.

**Cross-chain listings are denied while the split cannot be enforced.** Below the
`CROSS_CHAIN_ROYALTY` flag-day, an ORDER or SWAP listing on a cross-chain pair whose guard
returns legs is rejected at create rather than settled without the cut. At and above the
flag-day the legs ride the validator-signed match and are applied on the proceeds chain,
and every leg address must re-encode to `GET_COIN` at create; a leg that does not denies the
listing (`invalid: royalty leg not payable on proceeds chain`). See
[Cross-chain sales](./controller-bound-tokens.md#cross-chain-sales-cross_chain_royalty).

Creators who prefer a custody model can instead implement royalties in an ordinary
**marketplace contract** that takes custody via [`DEPOSIT`](./actions/deposit.md) and pays out
the split itself, on sale, via its own `EXECUTE`-triggered emitted `SEND`s; opt-in per
collection, at the cost of the contract holding the token. Such a contract should leave
`meta.ownerWithdraw` unset: it holds other people's listed tokens, and the owner-only
[`WITHDRAW`](./actions/withdraw.md) action runs no contract code at all, so opting in would let
the deployer pull a listed token straight out of custody, bypassing the fee split entirely.

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
