<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# XChain Platform Action - ORDER

> **Note:** Cross-chain swaps, new transfers to another chain and cross-chain contract calls are coming soon. They open on mainnet once they are rock solid. Orders on a single chain work today.

This action creates a order to sell an item on the Decentralized Exchange (DEX).

## PARAMS
| Name                 | Type   | Description                                                        |
| -------------------- | ------ | ------------------------------------------------------------------ |
| `VERSION`            | String | Format Version                                                     |
| `GIVE_COIN`          | String | `COIN` name (BTC, LTC, DOGE, etc)                                  |
| `GIVE_TICK`          | String | Ticker name or Ticker ID                                           |
| `GIVE_AMOUNT`        | String | Quantity of `GIVE_TICK` to escrow in the orde                      |
| `GET_COIN`           | String | `COIN` name (BTC, LTC, DOGE, etc)                                  |
| `GET_TICK`           | String | Ticker name or Ticker ID                                           |
| `GET_AMOUNT`         | String | Quantity of `GET_TICK` requested in return                         |
| `GET_ADDRESS`        | String | Address to receive `GET_TICK` on `GET_COIN` network                |
| `EXPIRATION`         | String | Timestamp of when order should expire, in Unix time                |
| `ALLOW_LIST`         | String | `ACTION_INDEX` of a `LIST` of addresses allowed to match order     |
| `BLOCK_LIST`         | String | `ACTION_INDEX` of a `LIST` of addresses NOT allowed to match order |
| `GIVE_OWNERSHIP`     | String | When `1`, escrow ownership of `GIVE_TICK` instead of a balance amount (default `0`) |
| `GET_OWNERSHIP`      | String | When `1`, require the matcher to currently own `GET_TICK` and transfer that ownership (default `0`) |
| `MEMO`               | String | An optional memo to include                                        |
| `ORDER_ACTION_INDEX` | String | `ACTION_INDEX` of existing `ORDER`                                 |


## Formats

### Version `0` - Create Order
- `VERSION|GIVE_COIN|GIVE_TICK|GIVE_AMOUNT|GIVE_OWNERSHIP|GET_COIN|GET_TICK|GET_AMOUNT|GET_OWNERSHIP|GET_ADDRESS|EXPIRATION|ALLOW_LIST|BLOCK_LIST|MEMO`

### Version `1` - Cancel Order
- `VERSION|ORDER_ACTION_INDEX|MEMO`

### Version `2` - Edit Order 
- `VERSION|ORDER_ACTION_INDEX|EXPIRATION|ALLOW_LIST|BLOCK_LIST|MEMO`


## Examples
```
ORDER|0|BTC|RAREPEPE|1|BTC|PEPECASH|10000000.00000000||||Selling my RAREPEPE cuz mom in hospital
This example creates an order to sell 1 RAREPEPE for 10,000,000.00000000 PEPECASH and includes a memo
```

```
ORDER|0|BTC|PEPECOIN|1000|BTC||0.05000000||||Selling PEPECOIN for BTC
This example creates a native coin pair order: sell 1000 PEPECOIN tokens for 0.05 BTC.
GET_TICK is empty (native coin). Matched orders create a COINPay obligation instead of instant settlement.
```

```
ORDER|0|BTC||0.05000000|BTC|PEPECOIN|1000||||Buying PEPECOIN with BTC
This example offers 0.05 BTC to buy 1000 PEPECOIN tokens.
GIVE_TICK is empty (offering native coin). No token escrow occurs for the native coin side.
```

```
ORDER|1|1234|Closing order, no buyers, much disappoint
This example cancels the existing ORDER with `ACTION_INDEX` 1234 and includes a memo
```

```
ORDER|2|1234|4321|||Updating order to only sell to club member addresses
This example updates an existing `ORDER` with `ACTION_INDEX` 1234 and adds an `ACTION_INDEX` to `ALLOW_LIST` 4321 and includes a memo
```

```
ORDER|0|BTC|JDOG||1|BTC||0.50000000||||||Selling JDOG ownership for 0.5 BTC
This example sells ownership of the JDOG tick for 0.5 BTC. `GIVE_OWNERSHIP=1` with empty `GIVE_AMOUNT` escrows the ownership record. Native coin on the GET side creates a COINPay obligation on match; ownership is delivered when COINPay settles.
```

```
ORDER|0|BTC|JDOG||1|BTC|PEPECASH|10000000.00000000||||||Selling JDOG ownership for 10M PEPECASH
This example sells ownership of JDOG for 10,000,000 PEPECASH balance, settled atomically on match.
```

```
ORDER|0|BTC|PEPECASH|100000||BTC|JDOG||1|||||Bidding 100K PEPECASH for JDOG ownership
This example offers 100,000 PEPECASH for ownership of the JDOG tick. The matcher must currently own JDOG; on match, JDOG ownership transfers to this order's SOURCE.
```

```
ORDER|0|BTC|JDOG||1|BTC|PEPECOIN||1|||||Swapping JDOG ownership for PEPECOIN ownership
This example trades ownership of JDOG for ownership of PEPECOIN. Both sides escrow ownership; on match, ownerships swap atomically.
```

## Rules

### Native Coin Pairs
- An empty/null `GIVE_TICK` or `GET_TICK` indicates native coin (BTC/LTC/DOGE) on that side
- Both `GIVE_TICK` and `GET_TICK` cannot be empty simultaneously (coin-for-coin is a regular blockchain transaction)
- When `GIVE_TICK` is empty (offering native coin): no balance check, no escrow; the obligation to pay is created at match time and fulfilled via [`COINPAY`](./coinpay.md)
- When `GET_TICK` is empty (requesting native coin): the `GIVE_TICK` tokens are escrowed normally
- Native coin amounts are validated using `COIN_DECIMALS` (8 decimal places for BTC/LTC/DOGE)
- Expiration fees are charged regardless of whether the order involves native coin
- When matched, native coin pairs create a `pending_coinpay` ORDER_MATCH instead of instant settlement
- Cancelling an order with pending COINPay obligations sets status to `cancelling` instead of `cancelled`; obligations must resolve before the order is finalized
- Order expiration with pending COINPay obligations sets status to `expiring`; same deferred finalization

```mermaid
stateDiagram-v2
    [*] --> open: ORDER v0 create
    open --> pending_coinpay: native coin pair matched,<br>ORDER_MATCH created instead of instant settlement
    pending_coinpay --> settled: COINPAY resolves the obligation
    settled --> [*]
    open --> cancelled: ORDER v1 cancel, no pending COINPay obligations
    cancelled --> [*]
    pending_coinpay --> cancelling: ORDER v1 cancel, pending COINPay obligations exist
    cancelling --> cancelled: obligations resolve
    open --> expired: EXPIRATION, no pending COINPay obligations
    expired --> [*]
    pending_coinpay --> expiring: EXPIRATION, pending COINPay obligations exist
    expiring --> expired: obligations resolve
```

### Same-Token Offers

At or above `SAME_TOKEN_OFFER_REFUSAL_ACTIVATION`, a same-chain Version 0 ORDER is refused with `invalid: cannot trade a token for itself` when `GIVE_TICK` and `GET_TICK` resolve to the same token id. Resolution happens before comparison, so different spellings such as a ticker and its caret `^id` form still identify the same token. Ownership offers are included. Cross-chain orders and orders with a native-coin side are outside this rule.

The match handler applies the same gate at the matching block and stops selecting older offers whose resolved token ids are equal. Below the gate, creation and matching retain their earlier behavior. The rule is active from genesis on mainnet and regtest, and armed at a separate height for each testnet chain. See [Flag-Day Values](../flag-days.md) for current thresholds and [Protocol Activation](../protocol-activation.md) for how gates are evaluated.

### Cross-Chain GET_ADDRESS

At or above `ORDER_GET_ADDRESS_COIN`, a Version 0 ORDER's `GET_ADDRESS` must be a valid address on the `GET_COIN` network, the same rule [`SWAP`](./swap.md) applies, and an address valid only on the posting chain is refused with `invalid: GET_ADDRESS (format)`. Below it the address is checked against the posting chain's format instead, so a cross-chain ORDER whose payout address exists only on `GET_COIN` is refused, and one paid to a posting-chain address passes. A same-chain ORDER is unaffected, since `GET_COIN` is the posting chain. A contract address is still accepted only for a token GET side. The rule is active from genesis on mainnet and regtest, and armed on testnet at its own instant. See [Flag-Day Values](../flag-days.md) for current thresholds and [Protocol Activation](../protocol-activation.md) for how gates are evaluated.

### Token Ownership Sales
- `GIVE_OWNERSHIP=1` requires SOURCE to be the current owner of `GIVE_TICK`; `GIVE_AMOUNT` must be empty; the ownership record moves into a protocol-held escrow state. [`SWAP`](./swap.md) and [`DISPENSER`](./dispenser.md) support the same `GIVE_OWNERSHIP=1` flag and place ownership into the same escrow state; all three actions share the "only one open ownership offer at a time" constraint described below.
- `GET_OWNERSHIP=1` requires the matcher's SOURCE to be the current owner of `GET_TICK`; `GET_AMOUNT` must be empty
- Ownership orders are **single-fill only**, ownership is indivisible; the entire order matches against one counterparty or none (no partial fills on the balance side either)
- While ownership is escrowed, the following actions targeting the escrowed `TICK` are rejected:
  - `ISSUE` Versions 0-6 (all edits to an existing tick: description, mint params, lock params, callback params, list params, controller bind/unbind, and re-issuance by the current owner)
  - `CALLBACK`, `SLEEP`
  - `LINK` using this `TICK`'s `ISSUE` as `COIN2_ACTION_INDEX`
  - `FILE` with `GATE_TICKER` = this `TICK`
  - New child `ISSUE` using this `TICK` as a parent (period-separated name)
  - Additional `ORDER`/`SWAP`/`DISPENSER` ownership offers for this `TICK` from the original owner
- Holder-side actions are unaffected: `SEND`, `MINT` (if mint window open), `DIVIDEND` payouts, `DEPOSIT`/`WITHDRAW`, `DESTROY` of held balance
- Child `TICK`s (e.g. `JDOG.SUB1`) have independent ownership records and are **not** transferred when a parent's ownership is sold, sell each child separately if needed. Below the independent child-edit gate, a full-name child edit also requires the parent owner, while a compact `^id` edit does not run parent checks. The gate is live from genesis on mainnet, so mainnet full-name edits require only the child owner; see [NFT Standard collections](../nft-standard.md#collections)
- On match: ownership transfers atomically to the counterparty's SOURCE
- On cancel (Version 1) or `EXPIRATION`: ownership returns to the original SOURCE
- When matched against a native-coin counterparty: ownership remains in escrow as a `pending_coinpay` obligation and is delivered to the buyer once `COINPAY` settles. From `OWNERSHIP_ESCROW_HOLDER_ACTIVATION`, expiry of one obligation leaves an otherwise open ownership order and its gate in place so it can match again; a cancelling or expiring order releases ownership only when it holds the gate and its last obligation ends. At the activation block, a losing legacy order and its unpaid obligations expire as described under [`DISPENSER`](./dispenser.md#token-ownership-dispensers).

```mermaid
flowchart TD
    A["ORDER v0, GIVE_OWNERSHIP=1<br>SOURCE is current owner of GIVE_TICK"] --> B["Ownership record moves into<br>protocol-held escrow state"]
    B --> C["While escrowed: ISSUE v0-6, CALLBACK, SLEEP,<br>LINK using this TICK's ISSUE, FILE with this GATE_TICKER,<br>new child ISSUE, additional ownership offers<br>all rejected on this TICK"]
    C --> D{"Order resolution"}
    D -->|"matched against token counterparty"| E["Ownership transfers atomically<br>to counterparty's SOURCE"]
    D -->|"matched against native-coin counterparty"| F["Ownership remains in escrow<br>as a pending_coinpay obligation"]
    F --> G{"COINPAY settles?"}
    G -->|"yes"| H["Ownership delivered to the buyer"]
    G -->|"no, obligation expires or is cancelled"| J{"Order remains open after holder activation?"}
    J -->|"yes"| K["Order keeps the ownership gate<br>and can match again"]
    J -->|"no"| I["Ownership returns to original SOURCE"]
    D -->|"cancel (v1) or EXPIRATION"| I
```

### Matching Origin
- At or above the `MATCH_ORIGIN_OPEN_ACTIVATION` height, ORDER matching starts only from an order whose latest status is `open`. A match dispatched from an order that is already `complete`, `cancelling`, `cancelled`, `expiring` or `expired` (a LIST rematch plan that reaches an order its earlier step completed, or the match an ORDER cancel dispatches from the order it has just cancelled) stops at the gate before any candidate is looked up, so escrow already settled or refunded is not settled again. Below the height the match runs as before. The height is live from genesis on mainnet, unarmed on testnet, and armed on regtest by `XC_MATCH_ORIGIN_OPEN_REGTEST_ACTIVATION`.

### Equal-Price Priority
- Candidate orders are ranked best price first. At or above the `MATCH_EQUAL_PRICE_OLDEST_FIRST` height, orders at an equal price are taken oldest first (lowest `ACTION_INDEX` first), the price-time priority rule in which the earlier offer is the maker (see [Cross-Chain DEX](../cross-chain-dex.md#order-offers-partial-fills)). Below the height orders at an equal price are taken newest first (highest `ACTION_INDEX` first). The height is live from genesis on mainnet, armed on testnet at each chain's own height, and armed on regtest by `XC_MATCH_EQUAL_PRICE_OLDEST_FIRST_REGTEST_ACTIVATION`.

### Settlement Price and Amounts

At or above `ORDER_MATCH_WAITING_PRICE_ACTIVATION`, a local match trades at the price of the offer
that was already waiting. A fill never transfers more than either order's remaining `GIVE_AMOUNT`
and never credits more than its remaining `GET_AMOUNT`. When an incoming order completes at a
better waiting price, its unused escrow is returned to its source.

### Sweep Closure
- When `SWEEP` is broadcast from this order's SOURCE with `ORDERS=1`, the order is cancelled and the escrowed `GIVE_TICK` balance (or `GIVE_OWNERSHIP` ownership record) is credited to the SWEEP `DESTINATION` rather than returned to SOURCE (see [`SWEEP`](./sweep.md))

## Notes
- Use `^` (caret) as prefix when passing `TICK_ID` for `TICK` field (^1234 = `TICK_ID` 1234)
- Use `^` (caret) as prefix when passing an `ADDRESS_ID` for `GET_ADDRESS` (^57 = `ADDRESS_ID` 57); see [Index ID References](../index-id-references.md)
- **Cross-chain orders** (`GET_COIN` ≠ the posting chain) escrow the GIVE side locally and are
  matched + settled by the validator federation. Not the local DEX. The match is delivered to
  each chain and settled from escrow with no per-trade on-chain transaction. See
  [Cross-Chain DEX](../cross-chain-dex.md).

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
