<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# Tokens

Tokens are the primary asset type on the XChain Platform. Any address on any supported chain can create a token, define its rules, and transfer it to others, all using standard blockchain transactions.

## Creating a Token with ISSUE

A token is brought into existence by an `ISSUE` ACTION. The issuing address becomes the token's owner and can update most parameters later, unlessthey have been locked.

Key parameters set at issuance:

| Parameter | Description |
|---|---|
| `TICK` | A 1-to-250-character name. New top-level names have a four-character creation floor once activated; dotted children and `^id` references follow separate rules. Core and future chain roots are reserved. See the canonical [ISSUE token name rules](../protocol/actions/issue.md#token-name-rules). |
| `MAX_SUPPLY` | The ceiling on total supply. Can be up to 10^21 units. Once minted supply reaches this, no further minting is possible. |
| `DECIMALS` | Decimal precision, 0–18. A token with `DECIMALS=8` and a balance of `100000000` displays as `1.00000000`. |
| `MINT_SUPPLY` | Supply minted immediately to the issuing address at `ISSUE` (default 0), not the amount a public `MINT` produces. |
| `MAX_MINT` | Maximum amount of supply a single `MINT` transaction can issue (a per-transaction cap, not a limit on how many mints happen); `0` means no per-transaction cap. |
| `DESCRIPTION` | A short human-readable description. |
| `ALLOW_LIST` | Reference to a `LIST` of addresses permitted to interact with this token. If set, only listed addresses can send or receive transfers of it. |
| `BLOCK_LIST` | Reference to a `LIST` of addresses barred from sending or receiving this token. |
| `MINT_START_BLOCK` | Block height before which minting is not allowed. |
| `MINT_STOP_BLOCK` | Block height after which minting is not allowed. |
| `MINT_ADDRESS_MAX` | Maximum cumulative amount a single address can mint, summed across all its `MINT` transactions. |
| `CALLBACK_BLOCK` | Block height at which the issuer can force-recall tokens. |
| `CALLBACK_TICK` | The token paid to holders during a callback. |
| `CALLBACK_AMOUNT` | How much `CALLBACK_TICK` is paid per unit recalled. |

Only one token per ticker can exist on a given chain and network. The first valid `ISSUE` for a ticker wins; subsequent attempts from different addresses are rejected.

## Updating a Token

The token owner (the address that issued it) can update non-locked parameters by sending another `ISSUE` ACTION for the same ticker. Only parameters that are explicitly set in the update ACTION are changed; omitted parameters retain their current values.

This allows an issuer to, for example, open a mint window by setting `MINT_START_BLOCK` and `MINT_STOP_BLOCK` after the initial issuance, or to attach metadata after the token has been created.

## Locking Parameters

Several parameters can be **locked**: once a lock is set, what it covers cannot be changed again, even by the token owner, and the lock itself can never be unset. Locks are permanent and irreversible.

Locks are applied by including a lock flag in the `ISSUE` ACTION. The lock flags are:

- Supply locks: `LOCK_MAX_SUPPLY` (the ceiling), `LOCK_MAX_MINT` (the per-mint cap), `LOCK_MINT` (the public `MINT` command) and `LOCK_MINT_SUPPLY` (the issuer's own `MINT_SUPPLY`)
- `LOCK_DESCRIPTION`
- `LOCK_SLEEP` (the owner can never pause the token with `SLEEP`)
- `LOCK_CALLBACK` (the token can never be recalled)
- `LOCK_BRIDGE` (the token's bridge settings)

There is no lock for a token's allow list or block list, for a controller binding, or against transferring ownership, so none of these can be frozen the way a locked parameter is.

Locking is a trust mechanism. A token with a locked max supply provably cannot have its ceiling raised. Users and integrations can rely on locked parameters without trusting the issuer; for anything without a lock, they are still relying on the owner.

## Supply Management

**Minting** adds tokens to circulation. A `MINT` ACTION, sent by any address (unless restricted), creates new units up to the `MAX_SUPPLY`. Minting is subject to:
- Mint windows (`MINT_START_BLOCK` / `MINT_STOP_BLOCK`)
- Per-address cumulative mint amount limits (`MINT_ADDRESS_MAX`)
- Per-transaction mint amount limits (`MAX_MINT`)

The token owner mints from the issuance address; public minting (where any address can mint) is also supported, enabling fair-launch token distributions.

**Destroying** tokens removes them permanently. A `DESTROY` ACTION burns a specified amount from the sender's balance, reducing circulating supply. Destroyed tokens cannot be recovered.

## Access Control: Allow Lists and Block Lists

`ALLOW_LIST` and `BLOCK_LIST` reference `LIST` actions by their `ACTION_INDEX`. A list is a set of addresses or tickers defined on-chain.

- **Allow list**: Only addresses on this list may send or receive transfers of the token. Useful for compliance-restricted instruments or private token distributions.
- **Block list**: Addresses on this list cannot send or receive transfers. Useful for sanctions screening or preventing known bad actors from holding an asset.

Both checks apply to the sending address as well as the recipient, so an address dropped from the allow list (or added to the block list) can no longer move the balance it already holds.

Both lists can be updated unless locked. The `LIST` being referenced can itself be updated by its owner, making access control dynamic without requiring a new `ISSUE`.

## CALLBACK: Force-Recall

A token can be set up at issuance to support a forced recall at a future block. When the `CALLBACK_BLOCK` is reached, the issuer can invoke the `CALLBACK` ACTION, which:

1. Collects all outstanding token balances from every holder
2. Pays each holder a specified amount of `CALLBACK_TICK` per unit recalled

This mechanism supports instruments like bonds (repay principal at maturity), stablecoins with a redemption mechanism, or any token that has a defined end-of-life. The terms (callback block, exchange rate, payment token) are set at issuance and optionally locked, so holders know the terms before buying.

## SLEEP: Block New Uses

The `SLEEP` ACTION blocks sends, sweeps, airdrops, and new order or dispenser use of a token until a specified block height. It does not halt already-open dispensers or resting orders. While a token is sleeping:

- Sends, sweeps, and airdrops of the token fail
- New orders and dispensers using the token fail
- A refill edit that adds `GIVE_ESCROW` is rejected

SLEEP is useful for scheduled maintenance, governance votes, or any scenario requiring a temporary block on new token use. It is time-bounded; blocked operations resume automatically at the specified resume block.

## Transfer Validation

Every transfer (SEND, SWEEP, AIRDROP, DIVIDEND, ORDER, DISPENSER) runs the same validation chain before any state change:

```mermaid
flowchart TD
    A["Token exists?<br>Ticker refers to a valid, issued token"] --> B["Sufficient balance?<br>Sender has enough available balance"]
    B --> C["Not sleeping?<br>Token is not in a SLEEP period"]
    C --> D["Allow list check<br>Sender and recipient are both on the allow list, if one is set"]
    D --> E["Block list check<br>Neither sender nor recipient is on the block list, if one is set"]
    E --> F["Memo check<br>Transfer includes a memo, if the recipient requires one"]
    F --> G["Transfer executes"]
```

1. **Token exists**: The ticker must refer to a valid, issued token.
2. **Sufficient balance**: The sender must have enough available (unescowed) balance.
3. **Not sleeping**: The token must not be in a SLEEP period.
4. **Allow list check**: If the token has an allow list, both the sender and the recipient must be on it.
5. **Block list check**: If the token has a block list, neither the sender nor the recipient may be on it.
6. **Memo check**: If the recipient has set a memo requirement via `ADDRESS`, the transfer must include a memo.

All checks must pass for a transfer to execute. Partial execution is not possible.

## Token Metadata: Token Information Standard

Token metadata (images, descriptions, links, audio, video) is stored off-chain and referenced by a URI in the token's description field. The [Token Information Standard](../protocol/token-information-standard.md) defines the expected JSON schema for that metadata document, including fields for name, description, image, and various media types.

This keeps on-chain data minimal while enabling rich off-chain presentation in explorers and wallets.

## Reserved Tickers

Some token names are held by the protocol. An `ISSUE` that tries to create one of them is refused with `invalid: TICK (reserved)`, and the network fee of that transaction is still spent. Upper or lower case makes no difference: `atom` is refused like `ATOM`. The same names are reserved on Bitcoin, Litecoin and Dogecoin.

### Names of XChain itself

| Ticker | Reserved for |
|---|---|
| `BTC` | Bitcoin |
| `LTC` | Litecoin |
| `DOGE` | Dogecoin |
| `XCHAIN` | The platform fee token, issued only by its GAS address on Bitcoin |

### Names held for other blockchains

These are the tickers of other blockchains. They stay free so that nobody can take the name of a chain that XChain may connect to later. Because nobody can create the name itself, nobody can create a name below it either, such as `ATOM.ART`.

| | | | | | | | | | |
|---|---|---|---|---|---|---|---|---|---|
| `ADA` | `ALGO` | `APT` | `ARB` | `ATOM` | `AVAX` | `BASE` | `BCH` | `BNB` | `BSV` |
| `BTG` | `CRO` | `DASH` | `DGB` | `DOT` | `EOS` | `ETC` | `ETH` | `FIL` | `FIRO` |
| `GRS` | `HBAR` | `HOOD` | `HYPE` | `ICP` | `INJ` | `KAS` | `MNT` | `NEAR` | `NEO` |
| `NMC` | `OP` | `POL` | `PPC` | `RVN` | `SEI` | `SOL` | `STX` | `SUI` | `TIA` |
| `TON` | `TRX` | `VET` | `VTC` | `XCP` | `XDP` | `XEC` | `XLM` | `XMR` | `XRP` |
| `XTZ` | `ZEC` | `ZK` | | | | | | | |

The list in the code is `RESERVED_FUTURE_ROOTS` in [`protocol/constants.js`](../protocol/constants.js).

### Other names that are refused

- **Short names:** a new name needs at least four characters. A name below an existing token, such as `MYTOKEN.X`, does not.
- **Names containing XCHAIN:** from the [January start blocks](../protocol/flag-days.md#january-update-start-blocks), a new name such as `MYXCHAIN` is refused. Below an existing token, only the part after the last period counts. Existing tokens keep their names.

The full rules are in the [ISSUE token name rules](../protocol/actions/issue.md#token-name-rules).

See [Gas](./gas.md) for details on the XCHAIN token and its special status.

---

*See also: [Ledger](./ledger.md) | [Gas](./gas.md) | [ISSUE spec](../protocol/actions/issue.md) | [Token Information Standard](../protocol/token-information-standard.md)*

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
