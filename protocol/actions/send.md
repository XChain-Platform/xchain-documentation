<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# XChain Platform Action - SEND
This action sends one or more `TICK` to an `ADDRESS`.

## PARAMS
| Name          | Type   | Description                 |
| ------------- | ------ | --------------------------- |
| `VERSION`     | String | Format Version              |
| `TICK`        | String | Ticker name or Ticker ID    |
| `AMOUNT`      | String | Amount of `TICK` to send    |
| `DESTINATION` | String | Address to send `TICK` to   |
| `MEMO`        | String | An optional memo to include |

## Formats

### Version `0` - Single Send
- `VERSION|TICK|AMOUNT|DESTINATION|MEMO`

### Version `1` - Multi-Send (Brief)
- `VERSION|TICK|AMOUNT|DESTINATION|AMOUNT|DESTINATION|MEMO`

### Version `2` - Multi-Send (Full)
- `VERSION|TICK|AMOUNT|DESTINATION|TICK|AMOUNT|DESTINATION|MEMO`

### Version `3` - Multi-Send (Full) with Multiple Memos
- `VERSION|TICK|AMOUNT|DESTINATION|MEMO|TICK|AMOUNT|DESTINATION|MEMO`


## Examples
```
SEND|0|JDOG|1|1ExampleAddressXXXXXXXXXXXXXXXXXXX
This example sends 1 JDOG token to 1ExampleAddressXXXXXXXXXXXXXXXXXXX
```

```
SEND|0|BRRR|5|1ExampleAddressXXXXXXXXXXXXXXXXXXX|BTNS is Awesome
This example sends 5 BRRR tokens to 1ExampleAddressXXXXXXXXXXXXXXXXXXX with a memo
```

```
SEND|1|BRRR|5|1ExampleAddressXXXXXXXXXXXXXXXXXXX|1|1BoogrfDADPLQpq8LMASmWQUVYDp4t2hF9
This example sends 5 BRRR tokens to 1ExampleAddressXXXXXXXXXXXXXXXXXXX and 1 BRRR token to 1BoogrfDADPLQpq8LMASmWQUVYDp4t2hF9
```

```
SEND|2|BRRR|5|1ExampleAddressXXXXXXXXXXXXXXXXXXX|TEST|1|1BoogrfDADPLQpq8LMASmWQUVYDp4t2hF9|BTNS is Awesome
This example sends 5 BRRR tokens to 1ExampleAddressXXXXXXXXXXXXXXXXXXX and 1 TEST token to 1BoogrfDADPLQpq8LMASmWQUVYDp4t2hF9 with a memo
```

## Rules

- From `DISPENSER_SEND_LEGS_ACTIVATION`, each paid destination in one SEND can serve its dispensers. Write each token the same way throughout one SEND. See [One Payment, Several Dispensers](./dispenser.md#one-payment-several-dispensers) and [start blocks](../flag-days.md#january-update-start-blocks).
- A `TICK` send shall only be considered valid if the `SOURCE` address has balances of the `TICK` to cover the send `AMOUNT`
- A `TICK` send that does _not_ have `AMOUNT` in the `SOURCE` address shall be considered invalid and ignored.
- A valid `TICK` send will debit the `TICK` `AMOUNT` from the `SOURCE` address balances
- A valid `TICK` send will credit the `TICK` `AMOUNT` to the `DESTINATION` address or addresses
- `MEMO` characters **NOT** allowed are :
   - pipe `|` (used as field separator)
   - semicolon `;` (used as command separator)
- **Token-gated transfer rule.** If `TICK` has at least one active gated [`FILE`](./file.md) (a `FILE` recorded `valid` with a non-empty `GATE_TICKER = TICK`), the `SEND` is only valid when it appears in the **same transaction** as a [`MESSAGE` v2](./message.md) (ECIES) addressed to the `DESTINATION`. Typically the sending wallet composes this as `BATCH(SEND, MESSAGE)`. The rule is judged per leg, after legs to the same `DESTINATION` and `TICK` are consolidated: a leg whose `DESTINATION` has no sibling `MESSAGE` is recorded `invalid: gated token transfer requires key handoff message` and moves nothing, while the other legs of a multi-recipient send still settle and sibling actions (if any) survive. The indexer enforces the structural presence of the MESSAGE. Its raw `VERSION` and `DESTINATION` are compared as written: VERSION must be the literal `2`, while DESTINATION resolves only when its first byte is a caret and otherwise receives no whitespace trimming before the address identity comparison. Composers must emit DESTINATION unpadded. The presence check reads VERSION and DESTINATION, never the sibling `MESSAGE`'s own verdict; the wallet enforces cryptographic correctness at unlock time. See [Token-Gated Content](../token-gated-content.md).

  The requirement is CONDITIONAL where the gating files set an unlock threshold (`GATE_MIN_AMOUNT`). Each pack gating `TICK` (same publisher, `GATE_TICKER` and `KEY_HASH`) has an effective threshold equal to the MINIMUM `GATE_MIN_AMOUNT` across its files, and a pack with any threshold-less file is unconditional. A pack requires the handoff when it is unconditional, or when the DESTINATION's balance of `TICK` after this action (its pre-action balance plus everything this action sends it, totalled across all legs) reaches that threshold. The MESSAGE is required if at least one pack requires it; if every pack sits above the recipient's post-send balance, a plain `SEND` with no MESSAGE is valid and the recipient deliberately receives no key. See [Token-Gated Content](../token-gated-content.md).

  How that total is summed depends on [`SEND_GATED_TOTAL_TICK_ID_ACTIVATION`](../flag-days.md), which is live from genesis on mainnet. Before the gate is active, the total is summed per `DESTINATION` and literal `TICK` as written, so spelling variants of one tick are measured apart. Once the gate is active, it is summed per `DESTINATION` and resolved `TICK_ID`, so variants of one tick, for example a different letter case or the `^<tickid>` form, count together toward the threshold. The gate changes only whether the handoff is owed; it never changes which legs settle.

  A gated `FILE` stays active once it is recorded `valid`. No later action supersedes, retires or revokes it: republishing content under a new key adds a pack beside the old one, and a transfer of the token's ownership leaves the former issuer's packs counting. Only a chain reorg that rolls back the block holding the `FILE` removes it.

  The `GATE_TICKER = TICK` match depends on how `TICK` is written. At or above `SEND_CARET_PACK_KEY_ACTIVATION`, a `^<tickid>` `TICK` is resolved to the ticker name before the match. Below it (the gate is live from genesis on every network), `TICK` is matched as written, so a `SEND` that writes it as `^<tickid>` finds no gated `FILE` and owes no handoff. See [Index ID References](../index-id-references.md).

```mermaid
flowchart TD
    Start["Each consolidated SEND leg (TICK, DESTINATION)"] --> Gated{"TICK has a valid gated FILE,<br>non-empty GATE_TICKER?<br>(valid gated FILEs stay active)"}
    Gated -->|"no"| PlainOK["Plain SEND is valid, no MESSAGE needed"]
    Gated -->|"yes"| Threshold{"Any pack gating TICK is unconditional,<br>no GATE_MIN_AMOUNT,<br>or DESTINATION's post-send TICK balance<br>reaches that pack's effective threshold?<br>(action total per literal TICK before<br>SEND_GATED_TOTAL_TICK_ID_ACTIVATION,<br>per resolved TICK_ID once it is active)"}
    Threshold -->|"no pack requires it"| PlainOK
    Threshold -->|"yes, at least one pack requires it"| NeedMsg["MESSAGE v2 (ECIES) to DESTINATION<br>required in the same transaction"]
    NeedMsg --> Present{"Sibling MESSAGE v2 present<br>in the same transaction?"}
    Present -->|"yes"| Valid["This leg is valid"]
    Present -->|"no"| Rejected["This leg is rejected; other legs and sibling actions survive"]
```

## Notes
- `TRANSFER` action can be used for compatability with BRC20/SRC20 `TRANSFER`
- Format version `0` allows for a single send
- Format version `1` allows for repeating `AMOUNT` and `DESTINATION` params to enable multiple transfers
- Format version `2` allows for repeating `TICK`, `AMOUNT` and `DESTINATION` params to enable multiple transfers
- Format version `3` allows for repeating `TICK`, `AMOUNT`, `DESTINATION`, and `MEMO` params to enable multiple transfers
- Format version `0`, `1`, and `2` allow for a single optional `MEMO` field to be included as the last PARAM
- Use `^` (caret) as prefix when passing `TICK_ID` for `TICK` field (^1234 = `TICK_ID` 1234)
- Always write `DESTINATION` as a full address. `SEND.DESTINATION` is not resolved on input: a `^<id>` there fails the address format check, so that leg is recorded `invalid: DESTINATION (format)` and moves nothing while the transaction fee is still spent (the other legs of a multi-recipient send still settle); see [Index ID References](../index-id-references.md)

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
