<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# XChain Platform Action - EXECUTE
This action executes a method on a deployed XChain VM contract.

## PARAMS
| Name                    | Type    | Description                                        |
| ----------------------- | ------- | -------------------------------------------------- |
| `VERSION`               | String  | Format Version                                     |
| `CONTRACT_ACTION_INDEX` | Integer | Action index of the deployed contract              |
| `METHOD`                | String  | Method name to call on the contract                |
| `PARAMS`                | String  | Additional pipe-delimited method parameters        |

## Formats

### Version `0`
- `VERSION|CONTRACT_ACTION_INDEX|METHOD|...PARAMS`

## Examples
```
EXECUTE|0|12345|transfer|addr1|100
Execute the 'transfer' method on contract 12345, passing 'addr1' and '100' as parameters
```

```
EXECUTE|0|12345|balanceOf|addr1
Execute the 'balanceOf' method on contract 12345, passing 'addr1' as a parameter
```

```
EXECUTE|0|12345|increment
Execute the 'increment' method on contract 12345 with no parameters
```

## Rules
- Available on all chains
- The contract identified by `CONTRACT_ACTION_INDEX` must exist and be in an active (valid) state
- `METHOD` is required, if the contract exports a single function, the method name is ignored; if it exports an object, the named method must exist
- The caller must satisfy the fee rules for the selected native-coin or XCHAIN-balance payment mode
- If execution fails (revert, out of gas, runtime error), the applicable fee is still charged or retained
- All state changes and emitted actions are processed atomically via a database savepoint:
  - If any emitted action fails validation, ALL state changes and ALL earlier emissions are rolled back
  - The applicable top-level fee is still charged or retained (outside the savepoint)
- Each VM run can emit up to 50 platform actions
- The contract's derived address (`C:<CHAIN>:<CONTRACT_ACTION_INDEX>`) is used as the source for all emitted actions; the contract can only spend tokens deposited to its derived address
- `PARAMS` beyond `METHOD` are pipe-delimited and passed to the contract as an array of strings

## Notes
- `CONTRACT_ACTION_INDEX` refers to the action index recorded when the contract was deployed via `DEPLOY`
- The VM executes inside a sandboxed V8 isolate. No access to the host process, filesystem, or network. Bitcoin contracts that need outside-world data emit `ATTEST v0` requests via `xchain.attestation.request(...)`; the validator network delivers the answer asynchronously through a system-synthesized EXECUTE. At and after the contract-request-refusal height, a Litecoin or Dogecoin contract request is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. Accepted requests that later expired are historical behavior below that height. Bitcoin contract answers are recorded on Dogecoin, never Bitcoin, and the v3/v4 relay wire format is not in use.
- Execution is deterministic, all indexer nodes produce identical results for the same block
- Each emitted action gets its own action_index and is processed through the same handler as user-submitted actions
- Emitted actions are recorded in the `contract_emissions` table, linking them to the parent execution
- Use `DEPOSIT` to fund a contract with tokens before calling methods that emit token transfers
- Gas schedule constants (`VM_EXECUTE_BASE`, `VM_COMPUTATION`, `VM_STATE_READ`, `VM_STATE_WRITE`, `VM_EMISSION`, `VM_ATTEST_REQUEST`, etc.) are defined in the gas schedule configuration

## Top-Level Gas Budget and Fees

A top-level `EXECUTE` has no gas-budget or gas-limit field in its wire format. Its four positional
fields are exactly the ones listed under [PARAMS](#params). This differs from a contract-emitted
`EXECUTE`, whose internal emission metadata carries a `gasLimit`.

From `CONTRACT_COIN_FEE_ACTIVATION`, a top-level call also needs the quoted native-coin payment when this chain has no XCHAIN token. Once XCHAIN exists, the ordinary mode rule applies. On LTC/DOGE the XCHAIN lane opens from `XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION`. Calls the protocol makes itself stay free. See [start blocks](../flag-days.md#january-update-start-blocks).

The XCHAIN-balance lane, fee payment mode 2, charges as before: settlement charges actual metered gas at
the gas price, subject to the existing ledger rules.

Native-coin payment has a height-gated boundary:

- Before `EXECUTE_NATIVE_METERED_GAS_ACTIVATION`, a native-paid top-level `EXECUTE` is priced at
  `VM_EXECUTE_BASE` even if the VM consumes more gas, and the VM may run up to the protocol ceiling.
- From `EXECUTE_NATIVE_METERED_GAS_ACTIVATION`, the native fee output buys the execution's gas
  budget. The budget is the whole number of gas units that output pays for, with a floor of
  `VM_EXECUTE_BASE` and a cap at the 1,000,000 protocol gas ceiling. A call that needs more gas
  fails out of gas, its state changes roll back, and the native fee output is kept.

For a native-paid top-level `EXECUTE` at or above the gate, the indexer fee quote dry-runs the call
to obtain a gas estimate, adds a fixed safety margin, applies the same base floor and protocol
ceiling, and returns the converted output amount in the existing `requiredFeeSats` field. The quote
does not create a wire gas field. The gas that an output buys is recomputed at the block where the
call is mined, using that block's oracle price. A quote taken before a price change can therefore buy
less gas, and a call that exhausts the smaller budget keeps its fee. Obtain a fresh exact quote with
`feequoteexact` near the expected mining height and rebuild the fee output before broadcast.

Inside a native-paid `BATCH`, an `EXECUTE` receives only the native output attributed to its 0.01 XCHAIN base fee,
which buys 1,052 gas under the current tolerance arithmetic, no matter how large the transaction's
total fee output is. A larger batched call ends `out_of_resource`, rolls back its work, and keeps the
fee, while the batch continues with later sub-commands. Send a call that needs more than 1,052 gas as
a standalone `EXECUTE`. This native-payment rule covers BTC, LTC, and DOGE. It does not cap the
XCHAIN-balance payment lane.

`EXECUTE_NATIVE_METERED_GAS_ACTIVATION` is live from mainnet block 0 and activates on testnet at
BTC 169381, LTC 5206635, and DOGE 68222171. Regtest is UNPINNED and enters the rule only when
`XC_EXECUTE_NATIVE_METERED_GAS_REGTEST_ACTIVATION` arms it. See [Flag-Day Values](../flag-days.md)
and [Protocol Activation](../protocol-activation.md).

## Per-block contract work

At the January 1 mainnet launch, ordinary contract calls share a deterministic work allowance in
each block: BTC 100,000,000 work units, LTC 25,000,000, and DOGE 10,000,000. A top-level VM run adds
60,000 units plus its settled billed gas plus 40,000 units for every accepted emission attempt.
An emitted VOTE adds 3,000 units for each option or selection. An emitted ORDER adds 60 units for
each candidate or fill read. Its first settled fill is covered by the emission base; each further
settled fill adds 15,000 units. A contract payment adds 6,600 units for every dispenser that could serve it.
User payments have no such limit. Failed and reverted runs count the work they consumed. The meter
resets when the block transaction opens, including on retry, replay, and reorg.

Ordinary admission reserves 5,320,000 units for a top-level run's largest possible synchronous
subtree. An `EXECUTE` method or controller guard is refused with `invalid: BLOCK_LIMIT` before its
contract code starts when that reservation no longer fits. For a `DEPLOY`, the load and manifest VM
probes run before constructor admission; `BLOCK_LIMIT` prevents the constructor run, so no
usable contract is published and only a record of the refused deployment is kept. No contract state changes, no emission is applied, and no XCHAIN fee is charged or debited
for the refused run. A native-coin fee output in an already mined transaction cannot be refunded,
because the chain has already paid that output.

Build and sign a new transaction, obtain a fresh fee quote if using native coin, and retry in a
later block. Do not rebroadcast the same mined transaction. Dry runs and fee quotes do not consume
the block meter and cannot reserve a place in a future block, so a successful preflight does not
guarantee admission if earlier calls fill that block.

An ATTEST expiry callback is admitted after the ordinary allowance is full, but its work still adds
to the meter. Each VM run keeps its existing 50-emission limit. In addition, one transaction can
attempt at most 100 accepted emissions across root calls, BATCH legs, constructors, controller
guards, and nested calls. The rejected 101st attempt is not counted, and savepoint rollback does
not rewind either counter.

## System-Synthesized EXECUTE (attestation callbacks)
When a Bitcoin request's `ATTEST v1` response is applied from the hub response mirror at the first block reaching its signed effective time, the indexer synthesizes a fresh `EXECUTE` invoking the original `xchain.attestation.request(..., callbackMethod, callbackParams, ...)`. An `ATTEST v2` expiry does the same for any admitted request. This is the same EXECUTE action used by users (same handler, same gas accounting, same emission semantics) with two differences. See [response delivery](./attest.md#response-delivery-and-dogecoin-recording).

- **No external `SOURCE`.** The synthesized EXECUTE's `SOURCE` is set to the contract's own derived address. Inside the callback, `xchain.getSourceAddress() === xchain.getContractAddress()`.
- **Pre-built parameter list.** The first four params are always `[request_id, provider_id, status, response_payload]`; the original `callbackParams` from the v0 request follow.
- **No exclusive method namespace.** A user EXECUTE can name the same exported callback method with arbitrary params. The self-source equality above identifies the framework call, and the method must check it before trusting callback params.

Status values (`xchain.getInputParam(2)`): `ok` (response payload valid), `timeout`, `no_quorum`, `provider_error`, or `expired` (deadline reached with no v1).

Callback execution is wrapped in its own savepoint: if the callback method throws, runs out of gas, or otherwise fails, the v1 response row in the `attests` table is still durably recorded (so the validator network isn't asked to redo the work), and the contract's own state changes from the callback roll back. The v0 → v1 → callback chain is atomic for the v1 record but graceful-degrade for the callback's side effects.

See [`attest.md`](./attest.md) for the wire-level lifecycle.

## Contract-Emitted EXECUTE (cross-contract calls and DEPLOY constructors)
A contract may emit an `EXECUTE` targeting another (or the same) deployed contract via `xchain.emit.execute({contractIndex, method, params, gasLimit})`. Like all emissions this never appears on the wire (the only on-chain transaction is the original top-level EXECUTE) but it produces a real action row and a `contract_executions` record, processed through this same handler.

`DEPLOY` constructors route through the same `processEmission` pipeline with identical callee `gasLimit`/refund semantics. The only restriction specific to constructors is that **XCALL emissions are disallowed** from a constructor; any `emit.crossExecute(...)` inside a constructor throws at emit time.

Differences from a user-submitted EXECUTE:

- **Deferred, depth-limited.** The callee runs after the calling method completes, at `call depth = caller depth + 1`. Maximum depth is `VM_MAX_CALL_DEPTH = 4` (a user EXECUTE is depth 0); the VM throws at emit time and the indexer re-validates when processing the emission. Canonical constants: [`protocol/constants.js`](../constants.js).
- **Caller-funded gas.** The emitter is charged `VM_EMISSION + gasLimit` from its own gas budget at emit time; the callee runs with `gasLimit` as its gas ceiling (`VM_MIN_CALL_GAS = 5,000` minimum). Unused gas is refunded into the top-level XCHAIN fee settlement when the whole call tree succeeds. A native-paid call keeps its purchased budget and receives no coin refund. Total work in a tree therefore never exceeds the top-level gas ceiling.
- **Strict atomicity.** A failure anywhere in the call tree (revert, out of gas, unknown contract, failed emission) rolls back the entire tree (caller state, callee state, and every emission) and forfeits all refunds. The applicable top-level fee remains charged or retained.
- **Caller identity.** Inside the callee, `xchain.getSourceAddress()` is the calling contract's derived address (`C:<CHAIN>:<caller index>`), so contracts can authenticate their callers.
- **No return value.** A callee that must respond calls back via its own `emit.execute` (the attestation-callback pattern). `gasLimit` travels in the emission metadata, not as a positional wire param.

```mermaid
sequenceDiagram
    participant Caller as Caller contract
    participant VM
    participant Callee as Callee contract

    Caller->>VM: emit.execute(contractIndex, method, params, gasLimit)
    Note over VM: real action row + contract_executions record,<br>never appears on the wire
    VM->>VM: check depth = caller depth + 1, against VM_MAX_CALL_DEPTH (4)
    alt depth exceeds VM_MAX_CALL_DEPTH
        VM-->>Caller: throw at emit time
    else depth allowed
        VM->>Caller: charge VM_EMISSION + gasLimit from caller's gas budget
        VM->>Callee: run callee, gasLimit as ceiling, VM_MIN_CALL_GAS minimum
        Note over Callee: xchain.getSourceAddress() returns caller's derived address
        opt callee emits its own EXECUTE
            Callee->>VM: emit.execute(...), depth + 1, nested call chain continues
        end
        alt whole call tree succeeds
            Callee-->>VM: callee completes
            VM->>Caller: refund unused gas into top-level fee settlement
        else failure anywhere in tree, revert, out of gas, unknown contract, or failed emission
            VM->>VM: roll back entire tree, caller state, callee state, every emission
            Note over VM,Caller: all refunds forfeited, top-level fee remains charged or retained
        end
    end
```

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
