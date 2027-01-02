<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# XChain Platform Action - AIRDROP
This action airdrops `TICK` supply to one or more lists.

## PARAMS
| Name                | Type   | Description                 |
| ------------------- | ------ | --------------------------- |
| `VERSION`           | String | Format Version              |
| `TICK`              | String | Ticker name or Ticker ID    |
| `AMOUNT`            | String | Amount of `TICK` to airdrop |
| `LIST_ACTION_INDEX` | String | `ACTION_INDEX` of a `LIST`  |
| `MEMO`              | String | An optional memo to include |

## Formats

### Version `0` - Single Airdrop
- `VERSION|TICK|AMOUNT|LIST_ACTION_INDEX|MEMO`

### Version `1` - Multi-Airdrop (Brief)
- `VERSION|LIST_ACTION_INDEX|TICK|AMOUNT|TICK|AMOUNT|MEMO`

### Version `2` - Multi-Airdrop (Full)
- `VERSION|TICK|AMOUNT|LIST_ACTION_INDEX|TICK|AMOUNT|LIST_ACTION_INDEX|MEMO`

### Version `3` - Multi-Airdrop (Full) with Multiple Memos
- `VERSION|TICK|AMOUNT|LIST_ACTION_INDEX|MEMO|TICK|AMOUNT|LIST_ACTION_INDEX|MEMO`

## Examples
```
AIRDROP|0|GAS|1|1234
This example airdops 1 GAS to every holder on a list with ACTION_INDEX 1234
```

```
AIRDROP|2|GAS|1|1234|BRRR|2|4321
This example airdops 1 GAS to every holder on a list with ACTION_INDEX 1234 and 2 BRRR to every holder on a list with ACTION_INDEX 4321
```

## Rules

## Notes
- `AIRDROP` requires a fee. The fee may be paid in `XCHAIN` (deducted from the sender's balance) or in native coin via a qualified coin output in the same transaction; on Litecoin and Dogecoin, XCHAIN payment opens from `XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION` when XCHAIN exists on the chain. Before that block, or without the token, the native-coin output is required. See [Gas and Fees](../../concepts/gas.md) and [start blocks](../flag-days.md#january-update-start-blocks).
- The fee is priced on the unified gas schedule as `AIRDROP_PER_RECIPIENT` for each address the airdrop actually reaches, after the token's `ALLOW_LIST` and `BLOCK_LIST` are applied. `UNIFIED_FEES` is active from genesis on every network; the indexer still carries the earlier per-database-hit model behind that gate, but no current network runs it. See the hub's [gas schedule](../../components/hub/api.md) for the values.
- Format versions `1`, `2` and `3` carry several legs, and each leg is priced on its own recipient count. A leg paid from the `XCHAIN` balance is debited its own fee. When paying in native coin, size the fee output to cover the sum of every leg's fee; inside a `BATCH` the same output also pays for the batch's other commands.
- Contract-emitted AIRDROP is refused from `CONTRACT_BULK_EMISSION_REFUSAL_ACTIVATION`. Earlier historical emissions paid no separate fee; their `AMOUNT` was still debited from the source.
- At or above the `AIRDROP_ZERO_LEGS_OMITTED_ACTIVATION` height a valid `AIRDROP` writes no ledger rows for a leg whose amount is zero: no zero-value debit from `SOURCE` and no zero-value credit to a recipient, so those rows stay out of the ledger hash and the block-content Merkle root. The `AIRDROP` stays valid and its fee is charged as before. Below the height the zero-value rows are written. The height is armed on testnet at each chain's own height and live from genesis on mainnet, and a regtest venue arms it with `XC_AIRDROP_ZERO_LEGS_OMITTED_REGTEST_ACTIVATION`.
- `DROP` `ACTION` can be used for shorter reference to `AIRDROP` `ACTION`
- `AIRDROP` to `ADDRESS` `LIST` sends `AMOUNT` of `TICK` to each address on the list
- `AIRDROP` to `TICK` `LIST` sends `AMOUNT` of `TICK` to holders of each `TICK` on the list
- Format version `0` allows for a single airdrop
- Format version `1` allows for repeating `TICK` and `AMOUNT` params to enable multiple airdrops to a single list
- Format version `2` allows for repeating `TICK`, `AMOUNT` and `LIST` params to enable multiple airdrops to multiple lists
- Format version `3` allows for repeating `TICK`, `AMOUNT`, `LIST`, and `MEMO` params to enable multiple airdrops to multiple lists with multiple memos
- Format version `0`, `1`, and `2` allow for a single optional `MEMO` field to be included as the last PARAM
- Use `^` (caret) as prefix when passing `TICK_ID` for `TICK` field (^1234 = `TICK_ID` 1234)

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
