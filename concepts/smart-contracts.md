<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# Smart Contracts

> **Note:** Contracts on Bitcoin can ask for web data and AI answers. Contracts on Litecoin and Dogecoin can in a future release. Contracts can read prices in a future release. Polls that call a contract become available in a future release. Contracts can send airdrops, dividends, callbacks and sweeps in a future release.

## Overview

The XChain Platform smart contract layer allows developers to deploy programmable logic on-chain. Unlike traditional smart contract platforms, XChain contracts cannot directly manipulate ledger state. Instead, they orchestrate the platform's existing ACTION commands; a contract can conditionally emit SENDs, MINTs, ORDERs, and many other ACTIONs, but every state change still flows through the same validated, audited action handlers used by regular transactions.

This design provides the expressiveness of a general-purpose programming language with the security guarantees of a fixed, battle-tested action set.

## What Makes This Different

Most blockchain platforms treat their virtual machine as the protocol itself. On Ethereum, for example, the EVM is the execution layer, smart contracts directly read and write storage slots, transfer balances, and create new contracts, all within a single monolithic state machine. The contract code *is* the protocol logic. This means every contract must correctly implement every safety check, and a bug in any contract can drain funds, corrupt state, or create tokens from thin air.

XChain takes a fundamentally different approach by **separating the smart contract layer from the protocol layer**. The protocol; the complete set of ACTION handlers (SEND, MINT, ISSUE, ORDER, DISPENSER, etc.), exists as a fixed, validated rule engine inside the indexer. Smart contracts sit above this layer and can only interact with the ledger by emitting those same platform ACTIONs. A contract cannot credit a balance, move a token, or modify the order book directly. It must ask the protocol to do it, and the protocol applies the same validation rules it applies to any user-broadcast transaction.

In other words, XChain contracts are **orchestration logic**, not **state-mutation logic**.

### Benefits of This Separation

**Security through constraint.** A contract bug cannot bypass protocol rules. If the protocol says you cannot SEND more tokens than you hold, no contract can circumvent that; the emitted SEND will simply fail validation. The attack surface of a contract is limited to the logic within its own code; it cannot exploit the underlying ledger.

**Smaller audit surface.** Every state change on the platform flows through a known, finite set of ACTION handlers regardless of whether it was triggered by a user transaction or a contract. Auditing the protocol means auditing those handlers once. Contracts don't introduce new state-mutation paths; they compose existing ones.

**Protocol evolution without contract breakage.** Because contracts emit high-level ACTIONs rather than low-level state operations, the protocol team can optimize, patch, or extend action handlers without breaking deployed contracts. A performance improvement to the SEND handler benefits every contract that emits SENDs, automatically.

**Simpler contract development.** Contract authors don't need to implement token transfer logic, order matching, or balance accounting. They call `xchain.emit.send()` or `xchain.emit.order()` and the platform handles the rest. This dramatically reduces the surface area for developer error compared to platforms where contracts must manually manage storage slots and balance mappings.

**Deterministic composability.** Because contracts speak the same ACTION language as manual transactions, the output of a contract execution is indistinguishable from a sequence of user-broadcast actions. Explorers, indexers, and downstream tools don't need special handling for "contract-originated" vs. "user-originated" state changes, they're the same thing.

**Atomic rollback without partial state corruption.** If any emitted ACTION fails validation, the entire execution is rolled back, including state changes and all other emitted actions. Because the protocol validates actions as a batch after the VM returns (snapshot semantics), there is no risk of a contract observing partially-applied state mid-execution.

## How It Works

Contracts are written in JavaScript (ES2020) and deployed to the blockchain via the `DEPLOY` action. Once deployed, anyone can invoke a contract with an `EXECUTE` action, passing a method name and parameters. The contract runs inside a sandboxed V8 isolate within the indexer, reads platform state (balances, token info, block height), applies its logic, and emits zero or more platform ACTIONs in response. Those emitted actions are validated and executed through the same handlers as if a user had broadcast them directly.

```mermaid
flowchart TD
    USER["User broadcasts EXECUTE action"]
    LOAD["Indexer loads contract code<br>+ state from DB"]
    VM["VM executes contract in<br>sandboxed V8 isolate"]
    LOGIC["Contract reads state, does math,<br>emits platform ACTIONs"]
    VALIDATE["Each emitted ACTION validated and<br>processed by existing handlers"]
    RESULT["All succeed atomically,<br>or all roll back"]

    USER --> LOAD --> VM --> LOGIC --> VALIDATE --> RESULT
```

Contracts also maintain persistent key-value state across executions, enabling them to track conditions, accumulate data, and implement multi-step workflows.

Two of the gateway namespaces extend this synchronous picture in important ways:

- **`xchain.attestation.*`**: lets a contract on Bitcoin ask a question of the outside world (HTTPS, AI) and receive the answer back as a separate, validator-signed EXECUTE later. Asynchronous; see [Asking the Outside World](#asking-the-outside-world-the-attestation-framework).
- **`xchain.contract.*`**: lets a contract that declared itself stakeable read its own stakers and slash them. Synchronous; see [Stakeable Contracts](#stakeable-contracts).

## Contract Derived Addresses

Every deployed contract receives a **derived address** in the format `C:<CHAIN>:<action_index>` (e.g., `C:BTC:500`). This address participates in the standard balance system, contracts hold tokens at their derived address just like any other address in the ledger. There is no separate custody table.

- **DEPOSIT** credits the contract's derived address via standard credits/debits
- **WITHDRAW** debits the contract's derived address via standard credits/debits
- **Emitted actions** use the derived address as SOURCE, existing handlers see it as a regular address
- Cannot collide with real blockchain addresses (no valid base58 address starts with `C:`)
- Globally unique across chains: `C:BTC:500` and `C:DOGE:500` are distinct

## Contract Identity

A derived address is precise and unreadable. `C:BTC:500` tells you nothing about what the contract does, which is a poor thing to see in a wallet history right before you deposit into it. So a contract also declares, in its own code, who it is:

```javascript
meta: {
    name:        'Escrow',
    description: 'Two-party escrow with an arbiter',
    version:     '1.0.0'
}
```

The indexer reads that block once, at deploy, and records it. From then on every surface that shows the contract shows the same three things together:

**Escrow v1.0.0 · C:BTC:500**

A wallet history row, an explorer contract page, a list of your deployments: the name and version to read, the address to act on. The explorer also searches on the name and the description, so a contract can be found by what it is rather than only by its index. A contract with no recorded identity, which means anything deployed before the rule took effect, shows as "Unnamed contract" beside its address.

`name` and `description` are **required**: at/after the `CONTRACT_META_REQUIRED` flag day a deploy without them is rejected outright, the same way a malformed permissions manifest is. `version` is optional and is the author's own version string for their contract, which is how a developer tells "Escrow v1.0.0" from "Escrow v2.0.0" in a list of three deploys that would otherwise be three indistinguishable numbers.

**Names are not unique, and never will be.** Nothing reserves a name, nothing stops two people from deploying "Escrow", and nothing stops somebody from naming their contract after yours. There is no registry and no verification: the name is a **label the author chose**, and the derived address is the identity. That is why every surface prints the address alongside the name rather than instead of it, and why a name should never be what an integration matches on. The same caution applies to a description, which is likewise self-declared and unverified.

## Contract Format

**Single-function contract:**
```javascript
function contract(xchain) {
    // All methods share this single entry point
    var amount = xchain.getInputParam(0);
    xchain.emit.send({ destination: xchain.getSourceAddress(), tick: 'TOKEN', quantity: amount });
}
// A function export carries its identity as a property.
contract.meta = { name: 'Payout', description: 'Sends the caller the requested quantity of TOKEN.', version: '1.0.0' };
module.exports = contract;
```

**Multi-method contract (recommended):**
```javascript
module.exports = {
    meta: {
        name:        'Counter',
        description: 'A shared counter anyone can increment and read.',
        version:     '1.0.0'
    },
    initialize: function(xchain) {
        xchain.require(xchain.state.get('owner') === null, 'already initialized');
        xchain.state.set('owner', xchain.getSourceAddress());
        xchain.state.set('counter', '0');
    },
    increment: function(xchain) {
        var count = xchain.state.get('counter') || '0';
        count = xchain.math.add(count, '1');
        xchain.state.set('counter', count);
        return count;
    },
    getCount: function(xchain) {
        return xchain.state.get('counter');
    }
};
```

When `EXECUTE` is called with `method: 'increment'`, the VM loads the contract, finds the named method on the exported object, and calls it with the `xchain` gateway as the sole argument. The same dispatch can name `initialize`, so the example refuses a second initialization before replacing its owner or resetting its counter.

A contract may additionally export a static `abi` object next to its methods, describing them (one-line summaries, named/typed parameters, read-only flags) for wallets and explorers. It is display metadata only, never read by the VM or the indexer; see [Contract ABI](../protocol/contract-abi.md). Do not confuse it with `meta` above: `meta` says what the contract *is* and is required by consensus, while `abi` says what its *methods* look like and is advisory.

## The xchain Gateway

Every contract receives an `xchain` object providing access to platform data and operations:

Every figure in a **Gas** column below is in gas units, charged against the calling EXECUTE's gas
budget. A top-level EXECUTE has no `GAS_LIMIT` wire field; the budget comes from the protocol
ceiling or, for a native-paid call under `EXECUTE_NATIVE_METERED_GAS_ACTIVATION`, from its paid
output. An emitted call carries its own `gasLimit`. A sum such as `500 + 5,000` lists the separate
charges the call makes, in the order it makes them. Token amounts a call escrows or transfers are
never gas and never appear in that column: they come out of the contract's own balance and are
described in words.

### Context (0 gas)
| Method | Returns |
|---|---|
| `xchain.getBlockHeight()` | Current block height (number) |
| `xchain.getBlockTimestamp()` | Block timestamp in seconds (number) |
| `xchain.getBlockHash()` | Deterministic block hash (string) |
| `xchain.getSourceAddress()` | Address that sent the EXECUTE tx (string) |
| `xchain.getContractAddress()` | This contract's derived address (string) |
| `xchain.getInputParams()` | All method parameters (array of strings) |
| `xchain.getInputParam(i)` | Parameter at index i, or null (string) |
| `xchain.getInputParamCount()` | Number of parameters (number) |
| `xchain.getCallDepth()` | Current call-tree depth (number; 0 for a top-level EXECUTE) |
| `xchain.getCrossHops()` | Number of cross-chain hops consumed so far in this call tree (number) |

### Ledger Queries (100 gas each)
| Method | Returns |
|---|---|
| `xchain.getBalance(address, tick)` | Balance of address for token, or null |
| `xchain.getTokenInfo(tick)` | Token metadata, or null. Keys are UPPERCASE (`TICK`, `TICK_ID`, `DECIMALS`, `SUPPLY`, `OWNER`, `MAX_SUPPLY`, the `LOCK_*` flags), and `DECIMALS` and `TICK_ID` are integers rather than strings. A lowercase read such as `info.decimals` is `undefined`, which quantising helpers answer with the integer part instead of an error, so spell the keys exactly |
| `xchain.getPollResult(pollIndex)` | Frozen tally of a resolved [VOTE](../protocol/actions/vote.md) poll (`status` is `finalized` or `failed_quorum`), or null. A poll is readable only from the block after the one it resolved in, so it never reads as decided inside its own finalization block |

### Contract State (metered)
| Method | Gas | Description |
|---|---|---|
| `xchain.state.get(key)` | 100 | Read a value, returns null if missing |
| `xchain.state.has(key)` | 100 | Check if key exists (boolean) |
| `xchain.state.set(key, value)` | 200 | Write a value (must be JSON-serializable) |
| `xchain.state.delete(key)` | 100 | Remove a key, returns true if existed |

### Action Emission (500 gas each)
| Method | Required Params |
|---|---|
| `xchain.emit.send(params)` | `destination`, `tick`, `quantity` |
| `xchain.emit.destroy(params)` | `tick`, `quantity` |
| `xchain.emit.issue(params)` | `tick` |
| `xchain.emit.mint(params)` | `tick`, `quantity` |
| `xchain.emit.order(params)` | `giveAmount`, `getAmount` |
| `xchain.emit.dispenser(params)` | None |
| `xchain.emit.dividend(params)` | `tick`, `dividendTick`, `quantity` |
| `xchain.emit.airdrop(params)` | `tick`, `quantity`, `listActionIndex` |
| `xchain.emit.callback(params)` | `tick` |
| `xchain.emit.file(params)` | None |
| `xchain.emit.list(params)` | None |
| `xchain.emit.coinpay(params)` | `orderMatchActionIndex` |
| `xchain.emit.sweep(params)` | `destination` |
| `xchain.emit.link(params)` | `coin1`, `coin1ActionIndex`, `coin2`, `coin2ActionIndex` |
| `xchain.emit.broadcast(params)` | None |
| `xchain.emit.message(params)` | `destination` |
| `xchain.emit.execute(params)` | `contractIndex`, `method`, `gasLimit` (cross-contract call: deferred, caller-funded gas, max depth 4; see the [developer guide](../developer-guide/smart-contract-development.md#calling-other-contracts-emitexecute)) |
| `xchain.emit.vote(params)` | `version` (0 = create poll, 1 = cast ballot); v0 also requires `tick`, `endBlock`, `options`, v1 also requires `pollRef`, `ballot` (contract acts as its own poll actor and is the poll's `SOURCE`; see [VOTE](../protocol/actions/vote.md#contracts-as-poll-actors)) |

Contracts cannot emit AIRDROP, DIVIDEND, CALLBACK, or SWEEP in this release. A user can still
submit those actions directly.

### Deterministic Math
| Method | Description |
|---|---|
| `xchain.math.add(a, b)` | Addition (string → string) |
| `xchain.math.subtract(a, b)` | Subtraction |
| `xchain.math.multiply(a, b)` | Multiplication |
| `xchain.math.divide(a, b)` | Division (reverts on div by zero) |
| `xchain.math.mod(a, b)` | Modulo |
| `xchain.math.compare(a, b)` | Returns -1, 0, or 1; values within a relative tolerance compare as equal (see below) |
| `xchain.math.gt/gte/lt/lte/eq(a, b)` | Comparison (returns boolean), with the same tolerance as `compare` |
| `xchain.math.min/max(a, b)` | Minimum / maximum |
| `xchain.math.abs(a)` | Absolute value |
| `xchain.math.isZero(a)` | Check if zero (boolean) |
| `xchain.math.sqrt(a)` | Square root |
| `xchain.math.pow(a, b)` | Exponentiation (a raised to b) |
| `xchain.math.log(a)` | Natural logarithm (base e) |
| `xchain.math.log2(a)` | Base-2 logarithm |
| `xchain.math.log10(a)` | Base-10 logarithm |

All math inputs are **strings**, and every arithmetic result comes back as a
string too. This ensures deterministic precision using bignumber arithmetic. The
comparisons are the exception the table above states: `compare` returns a number
(`-1`, `0` or `1`) and `gt`/`gte`/`lt`/`lte`/`eq`/`isZero` return booleans, so
they can be used directly in a condition. Native JavaScript arithmetic operators
(`+`, `-`, `*`, `/`) use floating-point and may produce non-deterministic results
across V8 versions.

The comparisons are deterministic but not exact. `compare`, `gt`, `gte`, `lt`,
`lte`, `eq`, `min` and `max` treat two values as equal when they differ by at most
`max(1e-12 × the larger magnitude, 1e-15)`, so `gte('999999.99999999', '1000000')`
is `true`. The arithmetic methods are exact, and so is `isZero`. That tolerance is
harmless for a positivity check against `'0'`, but a custody, cap or payment guard
must compare exactly, or a contract can accept a deposit a few base units short of
what it later pays out. Use the `isAtLeastExact` helper from the contract pattern
library (`xchain-contracts/patterns/validation.js`), which decides by the sign of
the exact `subtract`: `a >= b` is `isAtLeastExact(xchain, a, b)` and `a <= b` is
`isAtLeastExact(xchain, b, a)`.

### Control Flow (0 gas)
| Method | Description |
|---|---|
| `xchain.revert(reason)` | Abort execution with a reason string |
| `xchain.require(condition, reason)` | Abort if condition is falsy |

### Logging (0 gas, capped at 100 entries)
| Method | Description |
|---|---|
| `xchain.log(...args)` | Append to debug log (visible in execution record) |
| `xchain.isLogFull()` | Check if log cap reached |
| `xchain.getLogCount()` | Current log count |

### Oracle
| Method | Gas | Returns |
|---|---|---|
| `xchain.oracle.getPrice(coinPair)` | 100 | Price data or null |
| `xchain.oracle.getPriceAtRound(coinPair, round)` | 100 | Historical price or null |
| `xchain.oracle.getSnapshotAge()` | 0 | Age of the latest finalized snapshot (number). The unit depends on the snapshot-age seconds flag day (`ORACLE_SNAPSHOT_AGE_SECONDS_ACTIVATION`): consensus seconds at and after it, whole blocks before it. The gate is armed on BTC testnet at height 156230, LTC testnet at height 4912984, DOGE testnet at height 67989993, and from genesis on regtest. Mainnet is armed from genesis, so mainnet values are consensus seconds. `Number.MAX_SAFE_INTEGER` when no snapshot exists |

Contracts can read prices in a future release.

### Cross-Chain (100 gas each)
| Method | Returns |
|---|---|
| `xchain.crossChain.getAttestation(chain, actionIndex)` | Attestation data or null (not yet wired: always null) |
| `xchain.crossChain.isSettled(chain, actionIndex)` | Boolean: true once a cross-chain DEX settlement referencing that order/swap has been applied on **this** chain |
| `xchain.crossChain.getCallResult(callId)` | `{ status, payload }` for a terminal cross-chain call this chain originated, or null while in flight |

`isSettled` answers from this chain's own settlement records: it covers any match where this
chain was one of the two legs (you can pass either leg's `chain` + `actionIndex`). Settlements
between two *other* chains are not visible. A settlement becomes visible to contracts in the
block **after** the one where it was applied; the same one-block visibility rule applies to
`getCallResult`.

### Cross-Chain Contract Calls

New requests to call a contract on another chain are refused wherever the work-limit rule is active.
That includes mainnet and testnet at their release heights and regtest from genesis. Previously
accepted requests still receive a result or expire. Same-chain contract calls remain available.

| Method | Gas | Description |
|---|---|---|
| `xchain.emit.crossExecute({targetChain, contractIndex, method, params?, gasLimit, callbackMethod, callbackParams?, deadlineBlocks?})` | 500 + 2,000 + gasLimit + 20,000 | Asynchronously invoke a `crossCallable` method on a contract on another chain; the outcome arrives via `callbackMethod(callId, targetChain, status, payload, ...callbackParams)`. Returns the deterministic 64-hex `callId`. No refunds; hop budget 2 (`xchain.getCrossHops()`). See [`protocol/cross-chain-calls.md`](../protocol/cross-chain-calls.md). |

### External Attestation: asking the outside world (see [framework section below](#asking-the-outside-world-the-attestation-framework))
| Method | Gas | Description |
|---|---|---|
| `xchain.attestation.request(providerId, payload, callback, params, opts)` | 500 + 5,000 | Emit an ATTEST v0 request. Returns a deterministic 64-hex `requestId`. The response arrives later as a separate EXECUTE invoking `callback`. The optional `feeAmount` is **not** gas: it is a token-denominated escrow taken from the contract's own balance and split among the responding validators (refunded on expiry or error). See the [framework section](#asking-the-outside-world-the-attestation-framework). |
| `xchain.attestation.getResponse(requestId)` | 100 | Read a previously-stored response by request id. Returns `null` until the request is fulfilled. |

### Contract-Targeted Staking: readable + slashable from inside the staked-against contract (see [stakeable contracts section below](#stakeable-contracts))
| Method | Gas | Description |
|---|---|---|
| `xchain.contract.getStake(pubkey, token)` | 100 | Sum of active stake for `(pubkey, token)` targeting this contract. Returns `'0'` if none. |
| `xchain.contract.getTotalStaked(token)` | 100 | Total active stake of `token` across all stakers of this contract. |
| `xchain.contract.getStakers(token)` | 100 | Top stakers of `token` on this contract: `[{pubkey, amount}, ...]`, sorted descending, capped at 1000. |
| `xchain.contract.slash(pubkey, token, amount)` | 500 | Slash `amount` of `token` from one staker on this contract. Routed to the deploy-time `SLASH_DESTINATION`. The accessor is contract-scoped but does not authorize the caller; malformed arguments throw. See [argument validation](../protocol/contract-staking.md#throws-and-argument-validation). |

## Deterministic Execution

The VM guarantees identical results on every indexer node replaying the same block. This is achieved by:

- **Sandboxed V8 isolates**: contracts run in `isolated-vm` with a separate heap. No access to the host process, filesystem, or network.
- **Non-deterministic and unmeterable APIs stripped**: `Date`, `Math.random`, the timers, `process`, `require`, `eval`, `Function`, `fetch`, `WeakRef`, `FinalizationRegistry`, `Proxy`, `Reflect`, `SharedArrayBuffer`, `Atomics`, `queueMicrotask`, `BigInt`, `RegExp`, `Intl`, `Temporal`, `structuredClone`, `performance`, `console`, `WebAssembly` and `Promise` are all removed, as are the BigInt typed arrays (`BigInt64Array`, `BigUint64Array`) and the `DataView` BigInt accessors. `Promise`, `WebAssembly` and the BigInt typed-array and accessor surface are consensus-gated: they are stripped at and after their activations and present on earlier blocks for replay. The complete list is in the [sandbox security reference](../components/vm/architecture.md#sandbox-security). A deterministic `Math` subset (floor, ceil, round, abs, min, max, sign, trunc, plus constants PI and E) is preserved and frozen. The transcendentals (`sqrt`, `pow`, `log`, `log2`, `log10`) are **also stripped** from the native `Math`; IEEE 754 transcendentals can differ by ≤1 ULP across CPU architectures. Contracts access deterministic bignumber equivalents via `xchain.math.sqrt/pow/log/log2/log10` instead; the native `Math.*` forms are rejected at deploy time.
- **AST-based gas metering**: contract source is parsed with acorn, size-dependent allocators are rewritten to metered helpers, gas charges are injected for control flow and calls, deterministic depth guards bound recursion, and the source is regenerated. Gas charges are based on code structure, not wall-clock time. See the [metering architecture](../components/vm/architecture.md#ast-based-gas-metering).
- **Bignumber math**: all token amounts pass through `xchain.math.*`, which wraps `mathjs` bignumber and takes string amounts in and returns string arithmetic results (the comparisons return a number or a boolean instead). No floating-point at the gateway boundary.
- **Synchronous execution**: all isolated-vm APIs are synchronous. No event loop interleaving during contract execution.

### Snapshot Semantics

Emitted actions are queued during execution but NOT processed until after the VM returns. A contract cannot observe the effects of its own emissions: `getBalance()` and `getTokenInfo()` reflect the state at the start of execution. This is permanent for api_version 1.

## Bounded Execution

Every contract execution is bounded by hard limits:

| Resource | Default Limit |
|---|---|
| Gas ceiling | 1,000,000 per execution |
| Memory | 8 MB per isolate (512 MB while the [allocation-meter gate](../protocol/flag-days.md#vm-allocation-meter-height-gate) is active) |
| Wall-clock timeout | 30 seconds (safety net only) |
| Emitted actions | 50 per execution |
| State keys | 10,000 per contract |
| State key size | 1 KB per key |
| State value size | 64 KB per value |
| Code size | 64 KB per contract |
| Log entries | 100 per execution (1 KB each) |

When `STATE_KEY_STORABLE_ACTIVATION` is active (testnet at the arm listed in [Flag-Day Values](../protocol/flag-days.md), regtest from genesis, and mainnet from genesis), `state.set()` also refuses keys longer than 256 UTF-16 units or containing a code point above U+FFFF; `state.delete()` is unchanged.

When `STATE_VALUE_ASTRAL_ESCAPE` is active (testnet at the arm listed in [Flag-Day Values](../protocol/flag-days.md), regtest from genesis, and mainnet from genesis), the indexer stores a state value's JSON text with each character above U+FFFF, such as an emoji, written as its `\uXXXX\uXXXX` escape pair. `JSON.parse` of the stored text returns the same value, and text with no such character is stored unchanged.

Gas is the primary execution bound. The wall-clock timeout exists only as a safety net for gas metering bugs; it should never trigger under normal operation.

Where the [allocation-meter gate](../protocol/flag-days.md#vm-allocation-meter-height-gate) is active, a contract may use only the syntax the meter prices. Writes through `super`, member expressions as destructuring targets or loop heads, and a few other forms are refused at deploy with `invalid: CODE_ENCODING (unsupported syntax under the allocation meter)`; the linked section lists them. The gate arms on mainnet at BTC 982272, LTC 3238988 and DOGE 6520420, on testnet at BTC 169121, LTC 5206175 and DOGE 68219171, and at regtest genesis. From those heights, contract calls cost about 1.5 times more gas at the median.

## Asking the Outside World: The Attestation Framework

Most smart contract platforms can only see data already on-chain. A Bitcoin XChain contract can ask the outside world a question: an HTTPS endpoint, an AI prompt, anything a governance-approved provider knows how to answer; and receive a verified answer through its callback. Contracts on Litecoin and Dogecoin can in a future release. At and after the contract-request-refusal height, a request from a Litecoin or Dogecoin contract is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. Accepted requests that later expired are historical behavior below that height. Bitcoin contract answer records land on Dogecoin, never Bitcoin. The ATTEST v3/v4 relay wire format is retained for reference but is not in use.

This is built on two ideas. First, the contract doesn't talk to the outside world directly, the **validator network** does it on the contract's behalf. Second, no single validator's answer is trusted by itself; multiple validators fetch the answer independently and the network agrees on the result before it's written to the chain. The result is that the answer is reproducible (anyone replaying the chain arrives at the same outcome) even though the underlying fetch isn't.

### The Request → Callback Model

A smart contract can't pause and wait for an answer (the VM is synchronous, gas-bounded, and runs in a single block). So attestation uses an **asynchronous request-and-callback** pattern:

```mermaid
sequenceDiagram
    participant Contract
    participant Validators
    participant Indexer

    Note over Contract: Block N
    Contract->>Indexer: xchain.attestation.request(...)
    Indexer->>Indexer: emits ATTEST v0 (request),<br>contract method returns immediately

    Note over Validators: Block N+1..N+deadline
    Validators->>Validators: validators with the 'attestation' capability<br>each fetch the answer independently via the provider
    Validators->>Validators: gossip proposals and agree<br>on the canonical response

    alt response received before deadline
        Validators->>Validators: finalize signed answer<br>with an effective time
        Validators->>Indexer: hubs mirror the finalized response
        Note over Indexer: first block reaching the signed effective time
        Indexer->>Indexer: applies the mirrored response
        Indexer->>Contract: synthesizes a fresh EXECUTE calling<br>the contract's callback method
        Note over Contract: callback receives: (requestId, providerId,<br>status, response, ...originalParams)
    else no v1 by the deadline
        Indexer->>Indexer: synthesizes ATTEST v2 (expire)
        Indexer->>Contract: callback fires anyway<br>with status='expired'
    end
```

The contract's first method (the one that called `request`) returns synchronously; its work in that block is done. The callback method runs in a separate EXECUTE later, when the answer is available. The callback runs as if the contract were calling itself: `xchain.getSourceAddress()` returns the contract's own derived address.

Once the indexer admits a request, the platform invokes the callback exactly once: on success, on provider error, or on expiry. That guarantee covers the platform's invocation only. The exported callback method remains callable by any user EXECUTE and must verify `xchain.getSourceAddress() === xchain.getContractAddress()` before trusting its params. A contract never has to poll, never has to clean up stale requests, and never gets a "no answer" silently. A request that fails the indexer's validation (an unknown provider, a redundancy or deadline the provider does not allow, a payload over the provider's `max_request_bytes`) is never admitted: the emitting EXECUTE reverts with its state writes and sibling emissions, so no request exists and no callback fires.

### Providers

The set of providers is governance-controlled. Two ship in the initial release:

| Provider | What it does | Payload | Validator consensus |
|---|---|---|---|
| `http_get` | Fetches an HTTPS URL and returns the response body | URL string | Exact byte-equality across validators |
| `llm` | Sends a prompt to an approved language model | JSON envelope: `{prompt, max_tokens?, system?}` | Judge-model decides whether validators' answers mean the same thing |

The contract sends a string payload; the provider tells the validators how to interpret it. From the contract's point of view, the difference between providers is just the payload format and the consensus strategy. New providers can be added by governance without changing the contract API.

### Validator Consensus, in Plain Terms

The `redundancy` option in `xchain.attestation.request(..., { redundancy: N, deadlineBlocks: N, feeTick: 'XCHAIN', feeAmount: '0.5' })` controls how many independent validators must agree before the response is written to chain. `feeTick` and `feeAmount` are optional; setting `feeAmount > 0` escrows the fee from the calling contract and splits it among responsible validators on fulfillment (refunded on expiry or error). Three `redundancy` values are allowed:

- **`redundancy: 1`**: the cheapest path. One validator's answer becomes the final answer. No agreement round, no PBFT, no judge. Right for non-critical queries where speed and cost matter more than independent verification.
- **`redundancy: 3` or `5`**: multiple validators fetch independently. They exchange proposals and agree on a canonical answer. For `http_get`, "agree" means exact byte equality. For `llm`, a separate judge model decides whether the candidates are semantically equivalent. If quorum can't be reached the request expires after its deadline; under an expiry backlog its callback can land a few blocks later because the [ATTEST expiry sweep](../protocol/actions/attest.md#version-2-expire) is capped per block.

Higher redundancy doesn't change the API the contract sees; the callback signature is identical regardless. It just changes the trust model of the answer and the fee the request escrows.

### Worked Example: AI-Judged Yes/No

```javascript
module.exports = {
    meta: {
        name:        'Truth Oracle',
        description: 'Asks a panel of validators to judge whether a statement is true, and records the verdict.',
        version:     '1.0.0'
    },
    askIsTrue: function(xchain) {
        var statement = xchain.getInputParam(0);   // e.g. "the sky is blue"

        xchain.attestation.request(
            'llm',
            JSON.stringify({
                prompt: 'Reply with only "1" if the following statement is true, "0" otherwise. Statement: ' + statement,
                max_tokens: 4
            }),
            'handleVerdict',
            [xchain.getSourceAddress(), statement],   // echoed back to handleVerdict
            { redundancy: 3, deadlineBlocks: 20 }
        );
    },

    handleVerdict: function(xchain) {
        xchain.require(xchain.getSourceAddress() === xchain.getContractAddress(),
            'callback only');
        var requestId      = xchain.getInputParam(0);
        var providerId     = xchain.getInputParam(1);
        var status         = xchain.getInputParam(2);   // 'ok' | 'expired' | 'no_quorum' | 'provider_error' | 'timeout'
        var response       = xchain.getInputParam(3);
        var originalCaller = xchain.getInputParam(4);
        var statement      = xchain.getInputParam(5);

        if (status !== 'ok') {
            xchain.log('verdict unavailable: ' + status);
            return;
        }

        var verdict = response.trim() === '1' ? 'true' : 'false';
        xchain.state.set('verdict_' + originalCaller, verdict);
        xchain.log(statement + ' → ' + verdict);
    }
};
```

The `askIsTrue` method emits ATTEST v0 and returns. A handful of blocks later, the validator network agrees on the model's answer (or fails to agree, in which case the request expires), and the indexer synthesizes a fresh EXECUTE invoking `handleVerdict`. The contract's verdict is then recorded in state.

### Cost Model

Each request may carry two distinct escrows:

**(a) GAS_ESCROW / `per_call_base_fee_xchain`**: the provider's governance-configured base fee (LLM: 0.50 XCHAIN; http_get: 0.01 XCHAIN). Those are the registry defaults, but the fee is not yet charged: the indexer records `GAS_ESCROW` as `'0'` on every request and nothing reads `per_call_base_fee_xchain` at request time, so this escrow is not collected in production (see [ATTEST](../protocol/actions/attest.md)). On `ok` it would be paid out to the responding validators; on expiry the redistribution mechanism is future economic work.

**(b) Optional paid-attestation fee (`feeTick` / `feeAmount`)**: an explicit fee a contract includes in the request (E1 feature, active now). Passing `feeAmount > 0` escrows that amount from the calling contract (`FEE_PAYER`) at request time. On `ok` the fee is split among the responsible validators. On expiry or provider error (service not rendered) the fee is **refunded in full to the caller**.

Provider-level limits the contract should know about:
- **`max_request_bytes`**: payload size cap (LLM: 8192, http_get: 2048). The VM enforces only a platform-wide 8192 ceiling; the indexer enforces the true per-provider cap, so an http_get payload between 2049 and 8192 bytes passes the VM but is rejected by the indexer as `invalid: REQUEST_PAYLOAD (exceeds provider max)`. It does not expire: the invalid request reverts the emitting EXECUTE, rolling back its state writes and sibling emissions, and no callback fires. Check the payload size against the provider's cap before calling `request`.
- **`allowed_redundancy`**: which `[1, 3, 5]` values the provider supports.
- **`deadline_window_blocks`**: how far in the future the deadline can be (per-provider cap; VM accepts [1, 100]).

### Limitations and Notes

- **Asynchronous only.** A contract cannot block on a result; it must continue and react in the callback.
- **One callback per admitted request, eventually.** Either the response, or expiry. Never both, never silent. A request the indexer rejects at creation reverts the calling EXECUTE instead, so it has no callback.
- **Body encoding on response.** `RESPONSE_PAYLOAD` is base64-encoded in the ATTEST v1 wire reference and the hub response mirror. The indexer decodes it to UTF-8 for storage and delivers it to the callback as a UTF-8 string. Binary content round-trips correctly as long as it is valid UTF-8 after decoding; arbitrary binary is not supported. Current Bitcoin contract answers use the mirror and are recorded on Dogecoin, never Bitcoin. See [response delivery](../protocol/actions/attest.md#response-delivery-and-dogecoin-recording).
- **`getResponse(requestId)` is read-only.** It is readable inside the callback and from later methods. It returns only an `ok` response, and returns `null` for non-ok outcomes or requests older than the 100 most recent fulfilled requests for this contract. Persist a result in contract state when it is needed long-term.

For the wire-level lifecycle see [`protocol/actions/attest.md`](../protocol/actions/attest.md); for provider-specific payloads see [`protocol/providers/`](../protocol/providers/).

## Stakeable Contracts

A contract can declare itself **stakeable** at deploy time. Anyone can then lock any token, on any chain, against the contract. The contract's own code decides what staking unlocks (access, voting weight, a share of rewards, qualification for something) and the contract can slash any of its stakers' locked tokens at any time. This is a general-purpose primitive for backing on-chain commitments with value.

This is layered above the existing capability-based validator staking (which is for hub validators only, XCHAIN-only, and uses different action versions). The two systems share no state; a pubkey staked in one does not count toward the other.

### Declaring a Contract Stakeable

Two fields, both optional, both locked permanently at deploy time:

| Field | Notes |
|---|---|
| `COOLDOWN_BLOCKS` | How long a staker waits between calling UNSTAKE and getting their tokens back. Bounded `[1, 100000]`. Omit to make the contract non-stakeable. |
| `SLASH_DESTINATION` | Where slashed tokens go; a specific address, or the keyword `BURN`. Defaults to `BURN` if cooldown is set without a destination. |

Both fields are immutable from deployment forward. Neither the contract author nor anyone else can change them. Stakers can audit both before locking anything up; they know the cooldown, they know the slash destination, they know what the contract's code does.

### Reading Stake State from Inside

```javascript
// What has this specific pubkey staked, in XCHAIN, against THIS contract?
var amount = xchain.contract.getStake(pubkey, 'XCHAIN');

// What is the total stake of XCHAIN across everyone, on THIS contract?
var total = xchain.contract.getTotalStaked('XCHAIN');

// Who are the top stakers of XCHAIN here?
var stakers = xchain.contract.getStakers('XCHAIN');
// → [{ pubkey: '...64hex...', amount: '500' }, ...]
```

`getStakers` is capped at the top 1000 entries; a contract should design its rules so it doesn't need to iterate every staker. Pre-activation stakes (within the per-chain activation window after STAKE: 6 blocks on BTC, 24 on LTC, 60 on DOGE) are not yet visible.

### Slashing

```javascript
xchain.contract.slash(pubkey, 'XCHAIN', '50');
```

- The slash can only target stakers of **this** contract. The accessor is scoped to the executing contract; cross-contract slashing isn't possible.
- The accessor does not authorize the caller. Any exported method that calls it must check `xchain.getSourceAddress()` against a stored owner or admin address first.
- Slashed tokens go to the destination locked at deploy time.
- The slash reaches active stakes first; if there's a remainder, it pulls from any cooldown-queued balance the staker has already begun withdrawing. (Stakers can't escape an imminent slash by unstaking.)
- Over-slash is silently capped at the staker's available balance. Asking for more than the available balance does not throw, but malformed arguments do; see [Throws and argument validation](../protocol/contract-staking.md#throws-and-argument-validation).
- Where `SLASH_GRID_ACTIVATION` is active, the amount is floored to the token's decimals. A request below one base unit deducts nothing and writes no `slash_events` row; see [Amount precision and flooring](../protocol/contract-staking.md#amount-precision-and-flooring).
- Atomic with the calling EXECUTE: if the method reverts after the slash, the slash rolls back too.

### What This Enables

- **Prediction markets**: participants stake tokens to back their claims; the contract slashes wrong ones and pays out correct ones from the slashed pool.
- **Security bonds**: a service operator stakes tokens as a deposit; users get paid from that bond if the service misbehaves.
- **Validator-style services on top of XChain**: a contract can run its own internal validator set (for a sidechain bridge, a relay, a federated oracle) backed by stake on any chain.
- **Reputation games**: communities stake against their own predictions or moderation decisions; reputation is calibrated by what gets slashed.
- **Conditional escrow with teeth**: two parties stake against a deal; an arbitrator (or, on Bitcoin, [an AI judge](#asking-the-outside-world-the-attestation-framework)) decides if the deal was kept and slashes accordingly.
- **DAO membership locks**: members stake to participate; the DAO's contract slashes for spam or rule-breaking.

For the wire format, isolation rules, cooldown sweep behavior, and the on-chain `slash_events` table, see [`protocol/contract-staking.md`](../protocol/contract-staking.md).

## Error Handling

| Error Type | Result | State Changes |
|---|---|---|
| `xchain.revert(reason)` | `revert: <reason>` | Rolled back |
| Gas exhausted | `out_of_gas: used X of Y` | Rolled back |
| Wall-clock timeout | `timeout: wall-clock safety net triggered` | Rolled back |
| Memory exhaustion | `out_of_memory: isolate memory limit exceeded` | Rolled back |
| Stack depth exceeded | `out_of_stack: maximum call depth exceeded` | Rolled back |
| Execution host terminated | `out_of_resource: execution host terminated (<kind>)` | Rolled back |
| Runtime error (e.g., undefined variable) | `error: <message>` | Rolled back |

On any failure, all state changes and emitted actions are discarded. A revert or runtime error charges gas up to the failure point; every resource failure (gas, timeout, memory, stack, host termination) charges the full gas ceiling. Debug logs are preserved for troubleshooting, except when the execution host was terminated (`out_of_resource`), where they are empty. The full table, and the status token the indexer records for each prefix, are in [VM Operations](../components/vm/operations.md#error-classification).

## API Versioning

Each deployed contract is stamped with an `api_version` on its contract record, assigned by the indexer at deploy time (currently frozen at 1); it is not a field a deployer sets in the DEPLOY action itself. Version 1 is the initial gateway as documented here. Future versions may add new methods, change gas costs, or modify behavior. Old contracts continue running against the API version they were deployed with.

## Contract Immutability

Deployed contracts are **immutable** in API version 1. There is no mechanism to update a contract's code after deployment. Developers who need upgradeability can implement a proxy pattern where the contract's logic delegates to a state-stored reference that an admin can update.

## What Contracts Enable

**Programmable token logic:**
- **Conditional logic**: "Execute this SEND only if the caller holds at least 1000 of token X"
- **Token vesting**: Unlock tokens on a schedule based on block height; the beneficiary claims the vested amount with an EXECUTE call
- **Automated market makers**: Continuous-pricing liquidity pools using constant-product formulas
- **Multi-condition escrow**: Release funds when multiple conditions are met
- **Governance (DAOs)**: Token-weighted voting with on-chain proposals. Polls that call a contract become available in a future release.
- **Cross-chain orchestration**: Combined with the hub, contracts can coordinate actions across chains. This becomes available in a future release.

**Reaching the outside world**, for contracts on Bitcoin (via [the Attestation Framework](#asking-the-outside-world-the-attestation-framework)):
- **AI-judged contests, ranking, and moderation**: submit prompts to an approved language model and act on the verdict
- **Real-world data triggers**: insurance, parametric payouts, and prediction-market settlement driven by an HTTPS feed
- **News-sensitive treasuries**: adjust holdings based on AI summaries of headlines or social signals
- **Translation, classification, summarization**: any task that needs a model's judgment at machine speed
- **Dispute resolution**: submit both sides' claims to an AI judge and act on the verdict

**Bonded commitments and stake-backed services** (via [Stakeable Contracts](#stakeable-contracts)):
- **Prediction markets**: participants stake their predictions; wrong ones get slashed and redistributed
- **Security bonds**: service operators stake a deposit that pays users out on misbehavior
- **Validator-style services on top of XChain**: contracts run their own internal validator sets, backed by stake on any chain
- **Reputation games**: communities stake against their own decisions; reputation is calibrated by what gets slashed
- **DAO membership locks**: members stake to participate; bad-faith behavior is slashed by code

## Related

- [Gas and Fees](gas.md): gas economics for VM execution
- [ACTIONs](actions.md); the platform actions that contracts orchestrate
- [Ledger](ledger.md); the double-entry system that contracts interact with
- [DEPLOY Action](../protocol/actions/deploy.md): deploying a contract (including stakeable-contract metadata)
- [EXECUTE Action](../protocol/actions/execute.md): calling a contract method
- [ATTEST Action](../protocol/actions/attest.md); the request/response/expire lifecycle behind `xchain.attestation.*`
- [LLM Provider](../protocol/providers/llm.md): prompt envelope, approved models, judge-model consensus
- [Contract-Targeted Staking](../protocol/contract-staking.md): wire spec for `xchain.contract.*`
- [Contract Development Guide](../developer-guide/smart-contract-development.md): writing and deploying contracts

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
