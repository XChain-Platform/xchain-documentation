<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain Platform Action - SWAP

> **Note:** Cross-chain swaps, new transfers to another chain and cross-chain contract calls are coming soon. They open on mainnet once they are rock solid. Swaps between tokens on the same chain work today.

This action allows for swapping tokens across XChain platform supported blockchains.

## PARAMS
Note: this table groups `GIVE_OWNERSHIP` and `GET_OWNERSHIP` with related ownership fields for readability. In the actual wire format (see Formats below), `GIVE_OWNERSHIP` appears immediately after `GIVE_AMOUNT` and `GET_OWNERSHIP` appears immediately after `GET_AMOUNT`.

| Name                | Type   | Description                                                       |
| ------------------- | ------ | ----------------------------------------------------------------- |
| `VERSION`           | String | Format Version                                                    |
| `GIVE_COIN`         | String | `COIN` name (BTC, LTC, DOGE, etc)                                 |
| `GIVE_TICK`         | String | Ticker name or Ticker ID                                          |
| `GIVE_AMOUNT`       | String | Quantity of `GIVE_TICK` to escrow in the swap                     |
| `GET_COIN`          | String | `COIN` name (BTC, LTC, DOGE, etc)                                 |
| `GET_TICK`          | String | Ticker name or Ticker ID                                          |
| `GET_AMOUNT`        | String | Quantity of `GET_TICK` requested in return                        |
| `GET_ADDRESS`       | String | Address to receive `GET_TICK` on `GET_COIN` network               |
| `EXPIRATION`        | String | Timestamp of when swap should expire, in Unix time                |
| `ALLOW_LIST`        | String | `ACTION_INDEX` of a `LIST` of addresses allowed to match swap     |
| `BLOCK_LIST`        | String | `ACTION_INDEX` of a `LIST` of addresses NOT allowed to match swap |
| `GIVE_OWNERSHIP`    | String | When `1`, escrow ownership of `GIVE_TICK` instead of a balance amount (default `0`) |
| `GET_OWNERSHIP`     | String | When `1`, require the matcher to currently own `GET_TICK` and transfer that ownership (default `0`) |
| `MEMO`              | String | An optional memo to include                                       |
| `SWAP_ACTION_INDEX` | String | `ACTION_INDEX` of existing `SWAP`                                 |

## Formats

### Version `0` - Create Swap
- `VERSION|GIVE_COIN|GIVE_TICK|GIVE_AMOUNT|GIVE_OWNERSHIP|GET_COIN|GET_TICK|GET_AMOUNT|GET_OWNERSHIP|GET_ADDRESS|EXPIRATION|ALLOW_LIST|BLOCK_LIST|MEMO`

### Version `1` - Cancel Swap
- `VERSION|SWAP_ACTION_INDEX|MEMO`

### Version `2` - Edit Swap
- `VERSION|SWAP_ACTION_INDEX|EXPIRATION|ALLOW_LIST|BLOCK_LIST|MEMO`

## Examples
```
SWAP|0|BTC|RAREPEPE|1||BTC|PEPECASH|10000000.00000000||1ExampleAddressXXXXXXXXXXXXXXXXXXX||||Swapping my RAREPEPE for 10M PEPECASH
This example creates a swap 1 RAREPEPE for 10,000,000.00000000 PEPECASH and includes a memo
```

```
SWAP|1|1234|Cancelling swap, no takers, much disappoint
This example cancels an existing SWAP with `ACTION_INDEX` 1234 and includes a memo
```

```
SWAP|2|1234|1767254400|||Extending SWAP until Jan 1 2026
This example updates an existing SWAP with `ACTION_INDEX` 1234, extends the `EXPIRATION` time, and includes a memo
```

```
SWAP|0|BTC|JDOG||1|LTC|WOWCOIN|5000000.00000000||LJDogZS6tQcSxwfxhv6XKKjcyicYA4Feev||||Selling JDOG ownership cross-chain for 5M WOWCOIN
This example sells JDOG (BTC-chain) ownership for 5,000,000 WOWCOIN on LTC. `GET_ADDRESS` is the LTC payout address for the matched WOWCOIN.
```

```
SWAP|0|BTC|JDOG||1|LTC|WOWPEPE||1|LJDogZS6tQcSxwfxhv6XKKjcyicYA4Feev||||Swap JDOG ownership for WOWPEPE ownership cross-chain
This example swaps ownership of JDOG (BTC chain) for ownership of WOWPEPE (LTC chain); each chain transfers its own leg against the signed match (see [Residual reorg risk](../cross-chain-dex.md#residual-reorg-risk)). `GET_ADDRESS` is the LTC address that will become the new owner of WOWPEPE for this order's SOURCE.
```

## Rules
- `GET_COIN` value must be a valid coin network (BTC, LTC, DOGE, etc)
- `GET_ADDRESS` value must be a valid address on the given `GET_COIN` coin network (BTC, LTC, DOGE, etc.)
- `SWAP_ACTION_INDEX` must point to a valid `ACTION_INDEX` on the current `COIN` network
- At or above the `MATCH_ORIGIN_OPEN_ACTIVATION` height, SWAP matching starts only from a swap whose latest status is `open`. A match dispatched from a swap that is already `complete`, `cancelled` or `expired` (a LIST rematch plan that reaches a swap its earlier step completed, or the match a SWAP cancel dispatches from the swap it has just cancelled) stops at the gate before any candidate is looked up, so escrow already settled or refunded is not settled again. Below the height the match runs as before. The height is live from genesis on mainnet, unarmed on testnet, and armed on regtest by `XC_MATCH_ORIGIN_OPEN_REGTEST_ACTIVATION`.

### Same-Token Offers

At or above `SAME_TOKEN_OFFER_REFUSAL_ACTIVATION`, a same-chain Version 0 SWAP is refused with `invalid: cannot trade a token for itself` when `GIVE_TICK` and `GET_TICK` resolve to the same token id. Resolution happens before comparison, so different spellings such as a ticker and its caret `^id` form still identify the same token. Ownership offers are included; cross-chain swaps are outside this rule.

The match handler applies the same gate at the matching block and stops selecting older offers whose resolved token ids are equal. Below the gate, creation and matching retain their earlier behavior. The rule is active from genesis on mainnet and regtest, and armed at a separate height for each testnet chain. See [Flag-Day Values](../flag-days.md) for current thresholds and [Protocol Activation](../protocol-activation.md) for how gates are evaluated.

### Positive Balance Amounts

At or above `SWAP_POSITIVE_BALANCE_AMOUNTS_ACTIVATION`, a same-chain Version 0 SWAP whose GET side transfers a balance must have a `GET_AMOUNT` above zero. The action is refused with `invalid: GET_AMOUNT (must be positive)` when the amount is empty or zero. Ownership GET sides keep their required empty amount, and cross-chain offers remain under the federation's amount checks.

The local match handler applies the same gate to every balance side of both offers before settlement. This prevents an offer opened below the gate from later matching for no proceeds after an edit or list change, while ownership sides retain their required empty amounts. Mainnet and testnet are unarmed until an operator chooses activation heights; regtest is active from genesis. See [Flag-Day Values](../flag-days.md) for the current thresholds.

### Token Ownership Sales
- `GIVE_OWNERSHIP=1` requires SOURCE to be the current owner of `GIVE_TICK`; `GIVE_AMOUNT` must be empty; the ownership record moves into a protocol-held escrow state
- `GET_OWNERSHIP=1` requires the matcher's SOURCE to be the current owner of `GET_TICK`; `GET_AMOUNT` must be empty
- Ownership swaps are **single-fill only**, ownership is indivisible
- Native coin remains unsupported (consistent with existing SWAP behavior); use `ORDER` for ownership-for-coin sales
- Cross-chain ownership transfers honor the existing `GET_ADDRESS` requirement on `GET_COIN`
- While ownership is escrowed, the following actions targeting the escrowed `TICK` are rejected:
  - `ISSUE` Versions 1–5 (description/mint/lock/callback/list edits)
  - `CALLBACK`, `SLEEP`
  - `LINK` using this `TICK`'s `ISSUE` as `COIN2_ACTION_INDEX`
  - `FILE` with `GATE_TICKER` = this `TICK`
  - New child `ISSUE` using this `TICK` as a parent (period-separated name)
  - Additional `ORDER`/`SWAP`/`DISPENSER` ownership offers for this `TICK` from the original owner
- Holder-side actions are unaffected: `SEND`, `MINT` (if mint window open), `DIVIDEND` payouts, `DEPOSIT`/`WITHDRAW`, `DESTROY` of held balance
- Child `TICK`s (e.g. `JDOG.SUB1`) have independent ownership records and are **not** transferred when a parent's ownership is sold. Below the independent child-edit gate, a full-name child edit also requires the parent owner, while a compact `^id` edit does not run parent checks. The gate is live from genesis on mainnet, so mainnet full-name edits require only the child owner; see [NFT Standard collections](../nft-standard.md#collections)
- On match: ownership transfers to the counterparty's SOURCE. On a cross-chain swap each chain transfers its own leg against the signed match, so the two legs settle separately rather than in one step
- On cancel (Version 1) or `EXPIRATION`: ownership returns to the original SOURCE

### Sweep Closure
- When `SWEEP` is broadcast from this swap's SOURCE with `SWAPS=1`, the swap is cancelled and the escrowed `GIVE_TICK` balance (or `GIVE_OWNERSHIP` ownership record) is credited to the SWEEP `DESTINATION` rather than returned to SOURCE (see [`SWEEP`](./sweep.md))

## Notes
- **Cross-chain swaps** (`GET_COIN` ≠ the posting chain) escrow the GIVE side locally and are
  matched + settled by the validator federation. Not the local DEX. The signed match is delivered
  to each chain over the hub mirror and settled from escrow with no per-trade on-chain transaction.
  See [Cross-Chain DEX](../cross-chain-dex.md).

```mermaid
sequenceDiagram
    participant Poster
    participant ChainA as Posting chain
    participant Federation as Validator federation
    participant ChainB as Counterparty chain

    Poster->>ChainA: SWAP v0 create, GET_COIN differs from posting chain
    ChainA->>ChainA: escrow the GIVE side locally
    Note over Federation: matched and settled by the validator federation, not the local DEX
    Federation->>Federation: match the order against a cross-chain counterparty
    Federation->>Federation: sign the match
    Federation->>ChainA: deliver signed match over the hub mirror
    Federation->>ChainB: deliver signed match over the hub mirror
    ChainA->>ChainA: settle from escrow, no per-trade on-chain transaction
    ChainB->>ChainB: settle from escrow, no per-trade on-chain transaction
```

- `SWAP` DOES NOT work with native `COIN` (BTC, LTC, DOGE)
- Use a `DISPENSER` if you want to sell a `TICK` for `COIN` (BTC, LTC, DOGE)
- Use `^` (caret) as prefix when passing `TICK_ID` for `TICK` field (^1234 = `TICK_ID` 1234)
- Use `^` (caret) as prefix when passing an `ADDRESS_ID` for `GET_ADDRESS` (^57 = `ADDRESS_ID` 57); see [Index ID References](../index-id-references.md)
- `GET_ADDRESS` can be null if the `GET_COIN` network is the same as the `SWAP` transaction network (`SOURCE` is used by default)

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
