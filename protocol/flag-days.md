<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025-2027 Dankest, LLC -->
<!-- GENERATED FILE. Do not edit: run `node bin/generate-flag-days.js`. -->

# Flag-Day Values

**This page is generated** from `xchain-indexer/src/protocol_changes.js`, its part files
under `src/protocol_changes/`, the time-keyed activation modules beside them, and
`protocol/constants.js`. Do not edit it by hand: run `node bin/generate-flag-days.js`
from the repository root and commit the result.

Every other page in this documentation set names the **gate** and links here
instead of quoting a date, because a flag-day value is not a fact about the
protocol, it is the current setting of a constant, and it has been repinned
before. One generated page moves on a repin; a dozen sentences do not.

For what a flag day is, how `isEnabled` evaluates it, which cohort a gate
belongs to, and what happens to a node that misses one, see
[Protocol Activation](./protocol-activation.md).

## January update start blocks

These are the start blocks of the January update.

Each rule starts at the named chain's own block height, inclusive. Below it the earlier rule remains.
Regtest starts at 0. Bitcoin already accepts XCHAIN fees; its payment behavior stays the same.

| Rule | Chain | Mainnet block | Testnet block | Regtest block | What changes |
|---|---|---:|---:|---:|---|
| `xchain_fee_mode_all_chains_activation.XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION` | BTC | 982743 | 169647 | 0 | XCHAIN fee payment where the token exists |
| `xchain_fee_mode_all_chains_activation.XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION` | LTC | 3240640 | 5207211 | 0 | XCHAIN fee payment where the token exists |
| `xchain_fee_mode_all_chains_activation.XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION` | DOGE | 6523921 | 68227557 | 0 | XCHAIN fee payment where the token exists |
| `contract_coin_fee_activation.CONTRACT_COIN_FEE_ACTIVATION` | BTC | 982743 | 169647 | 0 | contract fees without an XCHAIN token |
| `contract_coin_fee_activation.CONTRACT_COIN_FEE_ACTIVATION` | LTC | 3240640 | 5207211 | 0 | contract fees without an XCHAIN token |
| `contract_coin_fee_activation.CONTRACT_COIN_FEE_ACTIVATION` | DOGE | 6523921 | 68227557 | 0 | contract fees without an XCHAIN token |
| `xchain_name_reserved_activation.XCHAIN_NAME_RESERVED_ACTIVATION` | BTC | 982743 | 169647 | 0 | new names containing XCHAIN are reserved |
| `xchain_name_reserved_activation.XCHAIN_NAME_RESERVED_ACTIVATION` | LTC | 3240640 | 5207211 | 0 | new names containing XCHAIN are reserved |
| `xchain_name_reserved_activation.XCHAIN_NAME_RESERVED_ACTIVATION` | DOGE | 6523921 | 68227557 | 0 | new names containing XCHAIN are reserved |
| `dispenser_send_legs_activation.DISPENSER_SEND_LEGS_ACTIVATION` | BTC | 982743 | 169647 | 0 | one SEND can buy from several dispensers |
| `dispenser_send_legs_activation.DISPENSER_SEND_LEGS_ACTIVATION` | LTC | 3240640 | 5207211 | 0 | one SEND can buy from several dispensers |
| `dispenser_send_legs_activation.DISPENSER_SEND_LEGS_ACTIVATION` | DOGE | 6523921 | 68227557 | 0 | one SEND can buy from several dispensers |

Install the update, and the latest wallet, before the first start block of the chain you use.

## Native EXECUTE metering height gate

`EXECUTE_NATIVE_METERED_GAS_ACTIVATION` is live from block 0 on mainnet and activates on testnet at
`BTC:testnet` 169381, `LTC:testnet` 5206635, and `DOGE:testnet` 68222171. Its regtest slot is UNPINNED
and becomes active only when `XC_EXECUTE_NATIVE_METERED_GAS_REGTEST_ACTIVATION` arms it. This gate is height-keyed, so it has
no timestamp row in the time-keyed table below. Its before and after rule is documented under
[EXECUTE](./actions/execute.md#top-level-gas-budget-and-fees).

## ANCHOR row-root height gate

`anchor_row_root_activation.ANCHOR_ROW_ROOT_ACTIVATION` enables ANCHOR v3 archive form 2. The
indexer requires it on both the mined DOGE height and the wire's BTC `SNAPSHOT_BLOCK`; canonical
and light clients use the BTC height. Hubs also require the DOGE tip to clear the DOGE height by
30 blocks before publishing a root. The LTC entries keep the shared registry complete but are
not read by an LTC-plane consumer. All values are height units and are read from the shared gate
registry row.

| Key | Height |
|---|---:|
| `BTC:mainnet` | `981280` |
| `LTC:mainnet` | `3234805` |
| `DOGE:mainnet` | `6509936` |
| `BTC:testnet` | `167982` |
| `LTC:testnet` | `5205393` |
| `DOGE:testnet` | `68206700` |
| `mainnet` fallback | UNARMED |
| `testnet` fallback | UNARMED |
| `regtest` | UNPINNED; arm with `XC_ANCHOR_ROW_ROOT_REGTEST_ACTIVATION` |

Below the gate, form 2 is `invalid: ARCHIVE_COUNT` and hubs publish legacy chunked form 1. At or
above it, new hubs publish form 2 only; legacy forms remain consensus-valid for history and stale
leaders. Public heights are release settings and are resized from chain tips at cut time if needed,
without moving a reached height.

## Wallet signed-policy height gates

These gates change transaction bytes authored by the wallet, without changing how an indexer
grades an action. Public chains switch at the v1.0.13 per-chain heights; regtest exercises each
new policy from genesis.

| Gate | Mainnet | Testnet | Regtest | Active behavior |
|---|---:|---:|---:|---|
| `wallet_cpfp_descriptor_parity.CPFP_DESCRIPTOR_PARITY_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | `0` | CPFP uses descriptor-capped RBF signals and stored flags |
| `wallet_chunk_reveal_policy.CHUNK_REVEAL_POLICY_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | `0` | chunk reveals use the approved fee policy and verify the signed rate |
| `wallet_atomic_fee_rate_policy.ATOMIC_FEE_RATE_POLICY_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | `0` | atomic builds retry at the selected sigop-adjusted fee rate |

## January release height gates

These rows carry the current release heights. An unreached public height can move when the release
pin tool updates every repository together.

| Gate | Mainnet | Testnet | Regtest | Active behavior |
|---|---:|---:|---:|---|
| `attest_contract_request_refusal_activation.ATTEST_CONTRACT_REQUEST_REFUSAL_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | `0` | contract attestation request refusal |
| `contract_bulk_emission_refusal_activation.CONTRACT_BULK_EMISSION_REFUSAL_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | `0` | contract AIRDROP, DIVIDEND, CALLBACK and SWEEP refusal |
| `contract_work_limit_activation.CONTRACT_WORK_LIMIT_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | `0` | block work limit, XCALL closure and binding-poll callback closure |
| `cross_chain_offers_closed_activation.CROSS_CHAIN_OFFERS_CLOSED_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | UNARMED | new cross-chain ORDER and SWAP offer closure on mainnet and testnet |
| `cross_chain_transfers_closed_activation.CROSS_CHAIN_TRANSFERS_CLOSED_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | UNARMED | new cross-chain transfer closure (XBRIDGE versions 0 and 3) on mainnet and testnet |
| `order_match_waiting_price_activation.ORDER_MATCH_WAITING_PRICE_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | `0` | local ORDER settlement at the waiting offer price |


## VM payable-address height gate

The contract gateway exposes `isPayableAddress(address)` only when
`vm_payable_address_heights.VM_PAYABLE_ADDRESS_ACTIVATION` is active. It applies the processing coin and network's native SEND
address rules, including checksum, version bytes, and witness HRP. Escrow templates retain their
legacy address-shape validation while the method is absent.

| Gate | Mainnet | Testnet | Regtest | Active behavior |
|---|---:|---:|---:|---|
| `vm_payable_address_heights.VM_PAYABLE_ADDRESS_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | `0` | contracts can require the same chain-aware address verdict as SEND |

Public chains arm at the v1.0.13 per-chain heights; regtest exercises the full validator from genesis.

## VM allocation-meter height gate

While `vm_allocation_meter_activation.VM_ALLOCATION_METER_ACTIVATION` is active, a contract pays for the
memory a value can take before the value is made. Each syntax form that allocates, such as object
and array literals, spreads, classes and text concatenation, has a price, and so does every
built-in function a contract can reach. The prices are set so that a run spends its gas before it
can exhaust the isolate's memory, and most contracts cost more gas than they do without the gate.
The isolate heap limit is fixed at 512 MB under the gate, whatever `maxMemory` a node configures,
and stays at the configured value where the gate is not active. A run that still reaches the limit
ends as `out_of_memory`, a contract result like any other.

Most prices are one gas for each eight bytes a value can take. A few are higher, because the
engine can later set aside more room than the value first shows:

| What the contract does | Gas |
|---|---|
| Object or array literal | 8, plus 3 for each property or 1 for each array element |
| Arrow function, or a declared or stored function | 8, plus 1 for each variable it can keep in reach |
| A `function` expression used where it is written | 16 |
| A class | 24, plus 8 for each method |
| A write to a property or an array element | 9, plus the room the write adds |
| `new` | 64, plus 1 for each argument, plus what the constructor makes |
| A built-in that runs a contract constructor, or that is handed a view or buffer whose constructor the contract changed | 64 more for each object |
| A call of a function that uses `arguments` | room for the arguments, plus 8, plus 1 for each parameter and variable of the function |
| Joined text, templates and spreads, past the first 500 in one contract source | 16 for each one in the source, each time the contract is run |
| `delete` | 128 |
| The text the VM keeps of a contract's functions, original and metered, past the first 65,536 characters | 1 for each 4 characters, each time the contract is run |
| Text made by `+` or `+=` | 1 for each 4 characters of the whole result, each time it is made |
| A template string | 8, plus 1 for each part, plus 1 for each 4 characters, each joined part counting as 8 more |
| Number arithmetic, comparison and `++` | nothing beyond the ordinary statement charge |

Built-in steps that make nothing still take time, more of it the larger their input is. These pay for the
work they can do, counted before they do it. Parts of a gas add up over a run:

| What the contract does | Gas |
|---|---|
| Comparing two strings of one length with `==`, `===`, a `switch` case or `Object.is`, or any two with `<` | 1 for each 4,096 characters they can share |
| `indexOf`, `lastIndexOf`, `includes`, `split` and `replace` on text | 1 for each 4,096 steps: every place the search can start, times the length of what is looked for, plus 8 for each character |
| `indexOf`, `lastIndexOf` and `includes` of a string in an array | 1 for each 4,096 steps: the elements times the length of the string |
| A `sort` without a comparison function, of text over 64 characters or of objects | 1 for each 4,096 characters each comparison can read, plus the text of each object each time it is asked for |
| A lookup in a `Map` or a `Set`, each group `Map.groupBy` looks up or adds included | a quarter, plus 1 for each 1,024 entries it holds, plus 1 for each 4,096 characters of a text key |
| `forEach` on a `Map` or a `Set` | 1 for each 128 entries, plus what the callback does |
| `%` with a quotient past the safe integers | a half |
| Long straight code | 1 for each 1,024 of its weight: 256 for a call, 64 for an operator the VM rewrites, 16 for a member, 3 for anything else |
| Each `catch` and `finally` that runs | 1 for each 1,024 of the size of its function: 96 for a call, 128 for a `try`, 640 for a `for-of` or an array pattern |
| A `TypeError` the engine raises | 1 for each 32 characters of the contract's longest function |
| `xchain.math` `sqrt`, `log` / `log10` / `pow`, `log2` | 300 / 400 / 900 more |

A run also pays for its own source to be checked and metered, by the tokens in it: the names, numbers,
strings, operators and marks the parser reads, not spaces, comments or the length of a string.

| Tokens in the contract source | Gas, each time the contract is run |
|---|---|
| Up to 6,144 | 1 for each 16, and at least 1 |
| Each one past 6,144 | 14 more |

Every contract in the XChain library has fewer than 4,500 tokens and pays under 300 gas. The most a 64 KB
source can pay is 835,584. The price is the same whether or not a node still holds the metered text, and it is
paid first, so a run that cannot pay ends as `out_of_gas` before its source is checked. A deploy whose
constructor runs pays it in that run; a deploy without a constructor pays it on top of the deploy fee. A call
with a small gas limit must cover it too: 5,000 gas, the least another contract can pass on, is enough for a
source of up to about 6,470 tokens.

Three things have a limit instead of a price, because no price known in advance could cover them. A
prototype chain may be at most 32 objects long, and a run may give existing objects another prototype for
at most 64 links in all: past either it throws `prototype chain is too long` or `too many prototype changes`.
Regular expressions, which can take any time at all on a short text, stay refused: the deploy lint bans the
literal, and `RegExp`, `match`, `matchAll` and `search` are not available.

With these prices gas ends a run long before the clock does. The slowest program known takes under 3 seconds
of an ordinary x86-64 core for the full 1,000,000 gas. So under the gate the wall clock is no longer a
result: a run that is still going after 120 seconds is a host fault. Nothing is stored for it, and the
indexer stops at that block and tries it again.

The meter works by default deny. It prices only the syntax in its closed table, and a form the
table does not name is refused rather than run unpriced. A contract may not use, while the gate is
active:

- a write through `super` (`super.x = v`, `super.x += v`, `super.x++`, or `super.x` inside a
  destructuring pattern), `delete super.x`, or `super[expr]` in any position, reads included;
- a member expression as a destructuring target, such as `({ x: o.a } = s)`, `[o.a] = s`,
  `[o.a = 1] = s` or `[...o.a] = s`; destructure into plain names instead;
- a member expression as the head of a `for-in` or `for-of` loop, such as `for (o.k in s)`;
- getter or setter properties inside an object pattern;
- `new.target`, BigInt literals, `debugger`, `with`, `async` functions, `await`, generators,
  `yield`, `for await` and `import()`, most of which the deploy lint already refuses;
- any syntax a later parser adds, until the table names it.

A deploy that uses one of these forms is refused with
`invalid: CODE_ENCODING (unsupported syntax under the allocation meter)`. Code stored before the
gate armed is checked again on every run: such a run ends as `failed` with
`error: banned syntax: unsupported syntax under the allocation meter` and a fixed charge of 1,000 gas
on top of the source lint, clamped to the ceiling. The names the meter itself uses, such as `__gas`,
are not on the global object, so `globalThis['__gas']` is `undefined`. Built-in functions follow the same rule: one
the price table does not allow, such as `Object.isFrozen` or `Object.isSealed`, throws
`this built-in function is not available` when called. Where the gate is not active none of
this applies, and every contract deploys and runs as before.

| Gate | Mainnet | Testnet | Regtest | Active behavior |
|---|---:|---:|---:|---|
| `vm_allocation_meter_activation.VM_ALLOCATION_METER_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | `0` | allocations are charged before they are made |

Public chains arm at the v1.0.13 per-chain heights. A chain may only be armed at a height where every
function its contracts can reach has a price, where the
native-stack rule is also active, together with the [native-depth gate](#vm-native-depth-height-gate)
at the same height, and with the [metered-size gate](#vm-metered-size-height-gate) at that height or earlier; regtest runs the meter from genesis.

## VM native-depth height gate

While `vm_native_depth_activation.VM_NATIVE_DEPTH_ACTIVATION` is active, a contract that nests too deep
ends the same way on every host, whatever stack its engine runs on. Three rules hold together:

- the VM's own steps around a contract use only functions and objects taken before the contract
  runs, so replacing a built-in such as `String.prototype.charCodeAt` or the global `JSON` changes
  what the contract sees and nothing the VM does;
- nesting is counted, not left to the native stack. One value or JSON text may nest 256 levels, in
  `JSON.parse`, `JSON.stringify`, `flat`, contract state, call arguments and return values. Contract
  frames and built-in functions running inside each other share a budget of 528 levels, so a deep
  `join` or a chain of bound built-ins is counted too. Each running thing takes one level: a contract
  frame, a built-in, a spread, an operator that turns an object into a number or text, a level of a
  nested value. A contract frame takes more when it has many parameters or locals, or holds a long
  argument list while a call runs: one more level for every 32 of them. That counts wherever the list
  stands, in the right side of `*` or `-=` and in a parameter's default too. So about 256 plain calls
  fit inside each other, or 524 built-ins that only call each other. Some built-ins run in two
  or three steps that each count, so recursion through a callback of `map` or `sort` goes 84 deep.
  A function may be bound again at most 64 times.
  `instanceof` on a bound function takes a level for each link plus one, a class with `extends` and no
  constructor takes the levels of one that passes its arguments on, and long argument lists take a level
  for each 64 arguments a built-in passes on. A class of that kind also pays the gas of the constructor it
  leaves out. A
  function whose parameter list runs code (a default that is not a plain literal, or a destructuring
  pattern) counts as two contract frames and pays 64 gas more for each call. The extra frame runs
  the parameter list once: a contract that gets hold of it through `caller` and calls it again ends its run;
- the contract runs on a thread the VM starts with a 64 MB stack, of which the engine may use 56 MB. The
  budget ends a run long before that: the programs known to take the most stack still end on the budget
  when it is 20 times as large. A host that cannot start the thread, or loses it during a run, reports a
  host fault and gives no result, so an indexer stops and tries the block again.

The engine's own `Symbol.hasInstance` function cannot be reached through an optional chain, a
destructuring pattern or a template tag; read it as `f[Symbol.hasInstance]`. A run whose stored state
holds a value nested past 256 levels ends before it starts.

A run past any of these limits ends with `out_of_stack: maximum call depth exceeded` and is charged the
full gas ceiling. A contract cannot catch the fault.

The gate changes more than nesting limits. It switches on the native-stack, host-call bound and
`JSON.stringify` re-entry rules with it, whatever their own gates say. It also moves ordinary gas: a run that
ends in an error the VM wrapper builds (a revert, a refused state write or emit, a failed `xchain.math`
call) costs 64 gas less, because the VM builds that error with the error constructor it took before the
contract ran.

| Gate | Mainnet | Testnet | Regtest | Active behavior |
|---|---:|---:|---:|---|
| `vm_native_depth_activation.VM_NATIVE_DEPTH_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | `0` | deep nesting ends at fixed counts, and the VM uses no function a contract can replace |

Public chains arm at the v1.0.13 per-chain heights. This gate and the
[allocation-meter gate](#vm-allocation-meter-height-gate) start together, at one height. The
[metered-size gate](#vm-metered-size-height-gate) starts at that height or earlier, on purpose: it stands on its
own, and the other two need it. A VM whose tables give a chain any other set of heights refuses to load. Regtest runs all three from genesis.

## VM metered-size height gate

Metering adds the gas charges to a contract's source and keeps a second copy of the text of every function,
so nested functions can turn a few hundred bytes of source into millions of characters. While
`metered_size_limit_heights.METERED_SIZE_LIMIT_ACTIVATION` is active, the VM measures the
metered text a run would use before it compiles anything. A text over the limit ends the run with
`error: contract too large to run once metered`, on every host alike and for only the gas charged so far.

- With the allocation-meter gate active the limit is 1,048,576 characters, fourteen times the largest contract
  in use. It bounds the time and memory a run takes before it has paid any gas. Function text whose price is more than any call can spend is left out of the metered
  text, so it does not count; such a run ends as `out_of_gas`.
- Without it the limit is what the engine compiles in the configured heap: 131,072 characters for each MB of
  `maxMemory`, less 49, which is 1,048,527 at 8 MB.

The largest contract in the template library meters to fewer than 100,000 characters. A deploy over the limit is
refused with `invalid: CONTRACT_MANIFEST (manifest read failed)`, and a contract stored before the gate armed
ends each run as `failed`. Where the gate is not active, such a contract ends by whatever the host's engine does
with it, which can stop an indexer.

| Gate | Mainnet | Testnet | Regtest | Active behavior |
|---|---:|---:|---:|---|
| `metered_size_limit_heights.METERED_SIZE_LIMIT_ACTIVATION` | BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` | BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` | `0` | a contract too large to compile once metered ends with one fixed error |

Public chains arm at the v1.0.13 per-chain heights. This gate may start
earlier than the allocation-meter and native-depth gates, on purpose, and never later. From its height until
theirs the second limit above applies. Regtest runs the limit from genesis.

## Canonical activation maps

These names are exported by [`protocol/constants.js`](./constants.js). The index includes
scheduled, inert, genesis-active, time-keyed, and height-keyed maps so a gate remains
discoverable here even when it has no mainnet date for the table below.

- `ADMIT_CHAIN_MARGIN_ACTIVATION`
- `AMOUNT_REPRESENTABILITY_ACTIVATION`
- `ANCHOR_ACTIVATION`
- `ANCHOR_ARCHIVE_FOLD_TERM_ACTIVATION`
- `ANCHOR_ATTEST_BARRIER_ACTIVATION`
- `ANCHOR_BUNDLE_ORDER_ACTIVATION`
- `ANCHOR_FOLD_ACTIVATION`
- `ANCHOR_REWARD_ACTIVATION`
- `ANCHOR_REWARD_DERIVE_ACTIVATION`
- `ANCHOR_ROW_ROOT_ACTIVATION`
- `ARCHIVE_MATCH_COUNT_ACTIVATION`
- `ARCHIVE_REWARD_ACTIVATION`
- `ARCHIVE_ROLLCALL_PRESENCE_ACTIVATION`
- `ARCHIVE_SECTION_VERDICT_STATE_HASH_ACTIVATION`
- `ATTEST_ADMISSION_ACTIVATION`
- `ATTEST_BATCH_HEAD_STATE_HASH_ACTIVATION`
- `ATTEST_RELAY_ACTIVATION`
- `ATTEST_RELAY_FEE_ACTIVATION`
- `ATTEST_RESPONSE_MIRROR_ACTIVATION`
- `ATTEST_RESPONSIBLE_WIDENING_ACTIVATION`
- `ATTEST_ZERO_CONF_ACTIVATION`
- `BATCH_SUBCOMMAND_OUTPUT_CAPTURE_ACTIVATION`
- `CARRIER_CHUNK_TEMPLATE_ACTIVATION`
- `CARRIER_WALKBACK_KEY_BINDING_ACTIVATION`
- `CHECKPOINT_COMMITMENT_ACTIVATION`
- `CHECKPOINT_SUPERSEDE_ACTIVATION`
- `CHILD_TOKEN_INDEPENDENT_EDITS_ACTIVATION`
- `CONTRACT_COIN_FEE_ACTIVATION`
- `CROSS_CHAIN_ROYALTY_ACTIVATION`
- `DISPENSER_ADDRESS_ID_COLLAPSE_ACTIVATION`
- `DISPENSER_CANCEL_GRACE_ACTIVATION`
- `DISPENSER_CANCEL_GRACE_PARENT_FLOOR_ACTIVATION`
- `DISPENSER_EXPIRY_REALIGN_ACTIVATION`
- `DISPENSER_FRESHNESS_SHAPE_ACTIVATION`
- `DISPENSER_PURGE_GRACE_ACTIVATION`
- `DISPENSER_SEND_LEGS_ACTIVATION`
- `DISPENSER_WIDE_EXPIRATION_ACTIVATION`
- `ENVELOPE_CARRIER_RECOGNITION_ACTIVATION`
- `ENVELOPE_RECOGNITION_ACTIVATION`
- `EQUIV_HEADER_ACTIVATION`
- `EXACT_INTEGER_EXPIRATION_ACTIVATION`
- `LAUNCH_VALIDATOR_SET_ACTIVATION`
- `LIST_ADDRESS_REF_ACTIVATION`
- `LIST_META_ACTIVATION`
- `LIST_OWNER_ACTIVATION`
- `LIST_SHARE_ACTIVATION`
- `LIST_SHARE_CONSUMER_ACTIVATION`
- `LIST_SHARE_PRODUCER_ACTIVATION`
- `LIST_TICK_COIN_ACTIVATION`
- `LIST_TRANSFER_ACTIVATION`
- `LIST_UNION_ACTIVATION`
- `MAINNET_LAUNCH_ACTIVATION`
- `MIRROR_ADMISSION_ACTIVATION`
- `MIRROR_ADMISSION_CONSUMER_ACTIVATION`
- `ORACLE_FEE_OUTPUT_ACTIVATION`
- `ORACLE_FEE_SET_CAPTURE_ACTIVATION`
- `ORACLE_PRICE_AGE_HOURLY_ACTIVATION`
- `ORACLE_ROUND_TIME_ACTIVATION`
- `P2WSH_WALKBACK_SEGWIT_GATE_ACTIVATION`
- `PRICE_FEE_BATCH_LANDED_ACTIVATION`
- `PRICE_PAIR_WIDEN_ACTIVATION`
- `PRICE_SIG_TALLY_ACTIVATION`
- `PRICE_ZERO_VALIDITY_ACTIVATION`
- `RETRACTION_SIGNING_ACTIVATION`
- `ROLLCALL_ACTIVATION`
- `ROLLCALL_GATES_ACTIVATION`
- `SLASH_ORACLE_ADMISSION_TAIL_ACTIVATION`
- `SNAPSHOT_BURIAL_ACTIVATION`
- `STAKE_KEY_REUSE_ACTIVATION`
- `STAKE_WEIGHTED_QUORUM_ACTIVATION`
- `STATE_COMMITMENT_ACTIVATION`
- `SWEEP_ZERO_LEG_ACTIVATION`
- `TICK_NAMESPACE_ACTIVATION`
- `TOKEN_BRIDGE_ACTIVATION`
- `TOKEN_POLICY_INHERITANCE_ACTIVATION`
- `TRAIN_ACTIVATION`
- `XCHAIN_BRIDGE_ACTIVATION`
- `XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION`
- `XCHAIN_NAME_RESERVED_ACTIVATION`

## Contract-era flag day

The coordinated instant that the **Cohort A** contract-era rules switch on,
simultaneously on Bitcoin, Litecoin, and Dogecoin.

| | |
|---|---|
| **Mainnet block time** | `1786060800` |
| **UTC instant** | 2026-08-07 00:00:00 UTC |
| **Gates riding it** | 37 |

7 gates do not ride it and carry a date of its own: `BATCH_ISSUANCE_LIMITS` at 2026-08-16 00:00:00 UTC, `CONTRACT_DELEGATION_MATERIALIZE` at 2026-09-15 00:00:00 UTC, `DISPENSER_ORACLE_PER_TOKEN_PRICE` at 2026-09-15 00:00:00 UTC, `ADDRESS_CONTROLLER_FULL_CONTROL` at 2026-12-30 12:00:00 UTC, `ATTEST_REQUEST_BYTES` at 2026-12-30 12:00:00 UTC, `GATEWAY_OWN_KEY` at 2026-12-30 12:00:00 UTC, `MAINNET_LAUNCH_ACTIVATION` at 2027-01-01 00:00:00 UTC. Each carries the reason it is armed separately in its registration comment, in the file the **Declared in** column names below. For how a gate is evaluated and what happens to a node that misses one, see [Protocol Activation](./protocol-activation.md).

**Testnet is genesis-active by default** for the time-keyed gates, subject to
the derived exceptions below. 48 gates are the exception: `ISSUE_INHERITED_MINT_WINDOW` arms testnet at `1787961600` (2026-08-29 00:00:00 UTC), `DEPLOY_DEFERRED_ASSEMBLY` arms testnet at `1788868800` (2026-09-08 12:00:00 UTC), `CONTRACT_META_REQUIRED` arms testnet at `1789257600` (2026-09-13 00:00:00 UTC), `OWNER_WITHDRAW_OPT_IN` arms testnet at `1790492400` (2026-09-27 07:00:00 UTC), `PRICE_ZERO_VALIDITY_ACTIVATION` arms testnet at `1790812800` (2026-10-01 00:00:00 UTC), `UNIFIED_FEES_SWEEP_CALLBACK` arms testnet at `1790812800` (2026-10-01 00:00:00 UTC), `AMOUNT_REPRESENTABILITY_ACTIVATION` arms testnet at `1791061097` (2026-10-03 20:58:17 UTC), `BROADCAST_FEE_LENGTH` arms testnet at `1791061097` (2026-10-03 20:58:17 UTC), `CONTROLLER_CUSTODY_GUARD` arms testnet at `1791061097` (2026-10-03 20:58:17 UTC), `CONTROLLER_GUARD_LEG_SAVEPOINTS` arms testnet at `1791061097` (2026-10-03 20:58:17 UTC), `DISPENSER_FRESHNESS_PROVEN_USE_ACTIVATION` arms testnet at `1791061097` (2026-10-03 20:58:17 UTC), `DISPENSER_SETTLEMENT_PRICE_ACTIVATION` arms testnet at `1791061097` (2026-10-03 20:58:17 UTC), `JSON_STRINGIFY_HOOK` arms testnet at `1791061097` (2026-10-03 20:58:17 UTC), `LIST_EDIT_REMOVE_ACTIVATION` arms testnet at `1791061097` (2026-10-03 20:58:17 UTC), `PRICE_V1_CANONICAL_ACTIVATION` arms testnet at `1791061097` (2026-10-03 20:58:17 UTC), `APPLY_LENGTH_METER` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `ATTEST_RELAY_RESPONSE_DEADLINE_ACTIVATION` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `DELEGATION_ROTATE_IN_WINDOW` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `DISPENSER_REFILL` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `EXACT_INTEGER_WIRE_FIELDS` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `GAS_CEILING_SUCCESS` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `ITER_SET_METER` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `SEND_GATED_TOTAL_TICK_ID_ACTIVATION` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `SLASH_ATTEST_MULTIROUND_EXEMPT` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `SLASH_XANCPUB_PUBLISHER_PAIR` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `STAKE_DELEGATED_SIGNING_KEY` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `STAKE_SNAPSHOT_DECIMAL_STRINGS` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `STAKE_SNAPSHOT_SLASH_WINDOW` arms testnet at `1791804379` (2026-10-12 11:26:19 UTC), `ARCHIVE_REPLAY_WRAPPER_WATERMARK` arms testnet at `1792303200` (2026-10-18 06:00:00 UTC), `CALLBACK_ARGS_EXACT` arms testnet at `1792303200` (2026-10-18 06:00:00 UTC), `EMISSION_DEPTH_EXECUTE_ONLY` arms testnet at `1792303200` (2026-10-18 06:00:00 UTC), `GUARD_STAKE_SNAPSHOT_DECIMAL_STRINGS` arms testnet at `1792303200` (2026-10-18 06:00:00 UTC), `HOST_CALL_BOUNDS` arms testnet at `1792303200` (2026-10-18 06:00:00 UTC), `PER_ELEMENT_METER` arms testnet at `1792303200` (2026-10-18 06:00:00 UTC), `LEGACY_ANCHOR_REWARD_PIN` arms testnet at `1792454400` (2026-10-20 00:00:00 UTC), `STRING_RECEIVER_METER` arms testnet at `1792454400` (2026-10-20 00:00:00 UTC), `STRING_RESULT_METER` arms testnet at `1792454400` (2026-10-20 00:00:00 UTC), `TOSTRING_SIZE_METER` arms testnet at `1792454400` (2026-10-20 00:00:00 UTC), `ISSUE_CARET_TICK_NO_CREATE` arms testnet at `1792674000` (2026-10-22 13:00:00 UTC), `FILE_MULTIPART` arms testnet at `1794787200` (2026-11-16 00:00:00 UTC), `LINT_REGEX_GROUP_DEPTH` arms testnet at `1794873600` (2026-11-17 00:00:00 UTC), `ORDER_GET_ADDRESS_COIN` arms testnet at `1794873600` (2026-11-17 00:00:00 UTC), `STATE_KEY_STORABLE` arms testnet at `1794873600` (2026-11-17 00:00:00 UTC), `STATE_VALUE_ASTRAL_ESCAPE` arms testnet at `1794873600` (2026-11-17 00:00:00 UTC), `LINT_TOKENIZER_COMPLETE` arms testnet at `1796961600` (2026-12-11 04:00:00 UTC), `ADDRESS_CONTROLLER_FULL_CONTROL` arms testnet at `1798520400` (2026-12-29 05:00:00 UTC), `ATTEST_REQUEST_BYTES` arms testnet at `1798520400` (2026-12-29 05:00:00 UTC), `GATEWAY_OWN_KEY` arms testnet at `1798520400` (2026-12-29 05:00:00 UTC). The reason it cannot be genesis-active there is written in its registration comment under `xchain-indexer/src/protocol_changes/`. The values on this page are otherwise mainnet values only.

**One gate is UNARMED on testnet** (`MAINNET_LAUNCH_ACTIVATION`): testnet carries the sentinel rather than `0`, so a testnet stack has **never** run the post-activation behavior and will not until an operator arms it. A consensus change registered after the public testnet launch cannot be genesis-active there without re-deciding history that outside nodes have already committed. Each names its reason in its registration comment under `xchain-indexer/src/protocol_changes/`.

**Regtest activation is defined per gate.** A regtest slot can be genesis-active,
UNARMED, or armed by an environment override. Read the gate's registration under
`xchain-indexer/src/protocol_changes/` before treating a regtest run as coverage
of its post-activation behavior.

## Mainnet time-keyed gates

| Gate | Block time | UTC instant | Rides | Declared in |
|---|---|---|---|---|
| `ATTEST_CANONICAL_LOWERCASE_ID` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_2.js` |
| `ATTEST_RELAY_ORIGIN` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_2.js` |
| `BATCH_SUBACTION_NORMALIZATION` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `COINPAY_EXPIRE_TOKEN_AMOUNT` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `COINPAY_NATIVE_RECIPROCITY` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `CONTRACT_INDEX_CANONICAL` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `CONTROLLER_GUARD` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_1.js` |
| `COOLDOWN_BLOCKS_INTEGER` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `DELEGATE_REVOKE_NO_REINSERT` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `DEPLOY_BASE64_CODE` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_1.js` |
| `DEPLOY_INIT_STRICT` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `DEPLOY_SLASH_DEST_ADDRESS_VALID` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `DISPENSE_CANCELLING_MATCH_ACTIVATION` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/gates_1.js` |
| `DISPENSER_CAPS_ACTIVATION` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/gates_1.js` |
| `DISPENSER_CLOSE_PER_UNIT` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_2.js` |
| `DISPENSER_OWNERSHIP_CANCEL_ACTIVATION` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/gates_1.js` |
| `FIX_OUTPUT_FANOUT` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `ISSUANCE_FEE_EMISSION_EXEMPT` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_1.js` |
| `ISSUE_MINT_SUPPLY_CUMULATIVE_CAP` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `LEGACY_FEE_NUMERIC_DBHITS` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_4.js` |
| `LOCK_MAX_SUPPLY_EXACT` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_2.js` |
| `MINT_SELF_MINTED_ONLY` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_1.js` |
| `NATIVE_FEE_PRICE_TIME_GATE` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `PARTIAL_UNSTAKE_COLLECT` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_4.js` |
| `SLEEP_RESPECTS_LOCK_SLEEP` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `SYNTH_EXEC_TX_HASH` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_2.js` |
| `UNSTAKE_CONTRACT_COOLDOWN_STRICT` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `UNSTAKE_COOLDOWN_COMPLETION_ACTION` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_3.js` |
| `VM_ATTESTATION_GETRESPONSE` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_2.js` |
| `VM_BALANCE_TOKENINFO` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_1.js` |
| `VM_BANNED_ASYNC` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_2.js` |
| `VM_LINT_HARDENING` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_2.js` |
| `VOTE_BINDING_MINIMUMS` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_1.js` |
| `VOTE_CALLBACK_TIMELOCK` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_1.js` |
| `VOTE_POLL_TICK_VISIBLE` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_2.js` |
| `VOTE_RESPECTS_SLEEP` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_1.js` |
| `XCALL_RESULT_ORPHAN_RETIREMENT` | `1786060800` | 2026-08-07 00:00:00 UTC | contract-era flag day | `protocol_changes/changes_4.js` |
| `BATCH_ISSUANCE_LIMITS` | `1786838400` | 2026-08-16 00:00:00 UTC | own date | `protocol_changes/changes_4.js` |
| `CONTRACT_DELEGATION_MATERIALIZE` | `1789430400` | 2026-09-15 00:00:00 UTC | own date | `protocol_changes/changes_3.js` |
| `DISPENSER_ORACLE_PER_TOKEN_PRICE` | `1789430400` | 2026-09-15 00:00:00 UTC | own date | `protocol_changes/changes_2.js` |
| `ADDRESS_CONTROLLER_FULL_CONTROL` | `1798632000` | 2026-12-30 12:00:00 UTC | own date | `protocol_changes/changes_5.js` |
| `ATTEST_REQUEST_BYTES` | `1798632000` | 2026-12-30 12:00:00 UTC | own date | `protocol_changes/changes_5.js` |
| `GATEWAY_OWN_KEY` | `1798632000` | 2026-12-30 12:00:00 UTC | own date | `protocol_changes/changes_5.js` |
| `MAINNET_LAUNCH_ACTIVATION` | `1798761600` | 2027-01-01 00:00:00 UTC | own date | `protocol_changes/gates_5.js` |

Thresholds keyed on a **block height** rather than a block time (the
validator-era Cohort B rules and the per-chain Cohort C rules) are not listed
here; they are inventoried on
[Protocol Activation](./protocol-activation.md#the-three-cohorts).
