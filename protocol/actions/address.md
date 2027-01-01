<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# XChain Platform Action - ADDRESS
This action configures address specific options.

## PARAMS
| Name                   | Type   | Description                               |
| ---------------------- | ------ | ------------------------------------------|
| `VERSION`              | String | Format Version                            |
| `FEE_PREFERENCE`       | String | Set preference for how `FEE` is used      |
| `REQUIRE_MEMO`         | String | Require a `MEMO` on any received `SEND`   |
| `DISPENSER_PREFERENCE` | String | Set preference for how dispensrs are used |
| `CONTROLLER`           | String | (v1) `ACTION_INDEX` of a contract whose `guard` self-gates one `ACTION_CLASS` of this account. A `transfer` binding is **symmetric**; it gates SENDs both **outbound** (account is `SOURCE`) and **inbound** (account is `DESTINATION`); the guard distinguishes via `from`/`to` |
| `ACTION_CLASS`         | String | (v1) Which class to gate: `transfer`, `trade`, `burn`, `mint`, `stake`, `ownership`, or the catch-all `all` (fallback for any class with no specific binding; most-specific-wins) |
| `COOLDOWN_BLOCKS`      | String | (v1) Drop-cooldown committed at bind: blocks before a later `UNBIND` takes effect. An integer in `[0, 4294967295]` written as plain digits; anything else refuses the bind as `invalid: COOLDOWN_BLOCKS (format)` |
| `UNBIND`               | String | (v1) Only `1` drops the live binding for `ACTION_CLASS`; any other value binds |
| `MEMO`                 | String | An optional memo to include               |

## Formats

### Version `0`
- `VERSION|FEE_PREFERENCE|REQUIRE_MEMO|DISPENSER_PREFERENCE|MEMO`

### Version `1` - Bind/unbind a `CONTROLLER` for one `ACTION_CLASS`
- `VERSION|CONTROLLER|ACTION_CLASS|COOLDOWN_BLOCKS|UNBIND|MEMO`
- Self-signed; the account gates itself. Append-only, with the same cooldown/unbind
  semantics as token bindings. See [Controller-Bound Tokens](../controller-bound-tokens.md#account-address-controllers).
- Before the `ADDRESS_CONTROLLER_FULL_CONTROL` gate, which is not active on mainnet or testnet,
  only a `transfer` (or `all`) binding does anything, and only on a direct `SEND`, a `DEPOSIT`
  or a `WITHDRAW`. The other classes are accepted and recorded but gate nothing.
- From that gate, every class is asked before tokens leave the account, and a binding made
  earlier becomes live without being bound again. The routes per class, and what is never asked,
  are listed in [Account spending control](../controller-bound-tokens.md#account-spending-control).
- Binding and unbinding never run the bound controller. A controller that refuses every action,
  fails, or exhausts its gas ceiling cannot prevent its owner from starting an unbind.

## Examples
```
ADDRESS|0|1||0
This example sets the address to DESTROY fees
```

```
ADDRESS|0|2||0
This example sets the address to DONATE fees
```

```
ADDRESS|0||1|
This example sets the address to require a `MEMO` on any received `SEND`
```

```
ADDRESS|0|||2|
This example allows anyone to open a dispenser on this address
```

## `FEE_PREFERENCE` Options
- `0` = Use the default disposition (same effect as omitting the field; treated as donate to protocol development)
- `1` = `FEE` follows the destroy route. On BTC it lowers supply. On LTC/DOGE from `XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION`, it credits the chain's burn address without lowering shadow supply.
- `2` = `FEE` to donated to protocol development (default)

The gas for `EXECUTE` and `DEPLOY` does not follow this setting: paid from an XCHAIN balance, it follows the same destroy route whatever the preference. See [Gas and Fees](../../concepts/gas.md#fee-collection-and-distribution) and [start blocks](../flag-days.md#january-update-start-blocks).

A community-development option (`3`) has been discussed but is NOT accepted by
consensus at this time: the indexer's valid set is `{0, 1, 2}`
(`xchain-indexer/src/actions/address.js` `validValues`), so a `3` indexes
invalid. This list follows the code; do not emit `3`.

## `DISPENSER_PREFERENCE` Options
- `1` = Only owner can open dispenser on this address (default)
- `2` = Anyone can open dispenser on this address

Regardless of preference, a fresh address (never seen on chain) can have a dispenser opened on it by anyone, and the address's established origin (the `SOURCE` of a prior valid dispenser create on it) can always open additional dispensers; see the origin-standing rule in [`DISPENSER`](./dispenser.md).

## Rules
- **Format `1` refusals** (controller bind/unbind) are the token-binding verdicts in [Bind and unbind rejections](../controller-bound-tokens.md#bind-and-unbind-rejections), less the `TICK` ones. A class whose unbind is still inside its `COOLDOWN_BLOCKS` cooldown refuses both a new bind (`invalid: ACTION_CLASS (already bound)`) and a second unbind (`invalid: ACTION_CLASS (already unbinding)`), so replacing a controller means unbind, wait out the cooldown, then bind.

## Notes
- `ADDR` `ACTION` can be used for shorter reference to `ADDRESS` `ACTION`
- Leaving `FEE_PREFERENCE` blank in a subsequent `ADDRESS` action stores `NULL` in the database, which the indexer reads back as `0` (donate/default). Unlike `DISPENSER_PREFERENCE`, there is no null-guard; the prior preference is not preserved.
- Leaving `DISPENSER_PREFERENCE` blank in a subsequent `ADDRESS` action does not clear an existing preference; it preserves the most recent non-blank value

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
