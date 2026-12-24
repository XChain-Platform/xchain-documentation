<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain Platform SDK: Smart Contract Integration

This document covers the SDK's integration with the XChain VM smart contract system: deploying contracts, executing methods, managing contract token balances, querying contract data, and using the contract authoring utilities.

---

## Overview

The XChain VM allows JavaScript smart contracts to run on the XChain Platform. Contracts execute deterministically inside sandboxed V8 isolates and can interact with the ledger by emitting platform actions (SEND, ISSUE, MINT, etc.) through the `xchain` gateway object.

The SDK provides three layers of contract support:

| Layer | What it provides |
|-------|-----------------|
| **Action primitives** | `sdk.deploy()`, `sdk.execute()`, `sdk.deposit()`, `sdk.withdraw()`: same pattern as all other SDK actions |
| **Contract client** | `sdk.contract(actionIndex)`: bound client for repeated interactions with a specific contract |
| **Authoring utilities** | `sdk.contracts.validate()`, `sdk.contracts.encode()`, etc.: tools for contract authors |

**Important:** The SDK constructs transactions; it does **not** execute contracts. Contract execution happens later, when the indexer processes the confirmed blockchain transaction. A successful `sdk.execute()` call means the transaction was built and encoded, not that the contract logic succeeded.

---

## Actions

### DEPLOY

Deploy a new smart contract. The SDK accepts raw JavaScript source via the `code` parameter and base64-encodes it automatically.

```js
let result = await sdk.deploy({
    code: contractSource,      // raw JS (SDK base64-encodes it)
    gasLimit: 200000,
    constructorParams: ['arg1', 'arg2']
}, { pubkey: 'yourPubkey', encoding: 'P2WSH' });
```

DEPLOY payloads are almost always larger than 76 bytes of user data (the OP_RETURN limit; 80 bytes total per output), so OP_RETURN encoding will be rejected. Use P2SH or P2WSH, or the TAPROOT envelope on chains that have Taproot.

**The source must carry a contract identity manifest.** At/after the `CONTRACT_META_REQUIRED` flag day a contract that exports no conforming `meta.name` and `meta.description` is rejected at consensus, so the SDK pre-flight refuses it client-side, before a transaction is built and before a fee is paid, with the exact string the chain would have written:

```js
module.exports = {
    meta: { name: 'Escrow', description: 'Two-party escrow with an arbiter', version: '1.0.0' },
    // ... your methods
};
```

The refusal is static (see [`getExportedMeta`](#sdkcontractsgetexportedmetasourcecode) below), so it fires only on a shape it can prove wrong; a computed `meta` is advised about, never blocked. See [Contract identity](../../developer-guide/smart-contract-development.md#contract-identity).

#### Chunked DEPLOY for large contracts

A single DEPLOY action on the script-output lanes (`OP_RETURN`, `MULTISIGN`, `P2SH`, `P2WSH`) can carry at most 8,192 bytes of compiled action data. Contracts whose base64-encoded source exceeds that ceiling (roughly 6 KB of raw source) require the chunked deploy workflow. Use `sdk.deployContract(wif, deployParams, deposits?, opts?)` rather than `sdk.deploy()` directly: it calls `chunkHelper.planDeploy()` to decide which path to take.

**Single-shot path (fits in one action):** `sdk.deployContract` falls through to a normal `sdk.deploy()` call. DEPLOY v0 (standard, with or without constructor params) or v1 (stakeable, adding `COOLDOWN_BLOCKS` and `SLASH_DESTINATION`) is emitted inline.

**Chunked path (6 KB to 64 KB raw source):** two phases are submitted on-chain:

1. **Carrier phase (DEPLOY v4):** the base64 source is split into ordered slices of up to 7,800 bytes each (max 16 slices). Each slice is broadcast as a DEPLOY v4 carrier action and waited on individually so all carriers have lower action indexes than the assembling action.
2. **Assemble phase (DEPLOY v2 or v3):** a final DEPLOY v2 (or v3 for staking contracts) carries only the `CODE_HASH` (SHA-256 of the UTF-8 source). The indexer locates the carriers by code hash, concatenates the slices in order, verifies the hash, and runs the normal deploy flow.

`deployContract` submits carriers before the assembler, so a group normally completes at the assembling action. If a reorg lands the pieces out of order, an assembler that arrives before its carriers is not rejected: it goes `pending: CODE_HASH (awaiting chunks)`, and the group deploys at whichever action completes it once the remaining carriers land. Either way the contract's index is not always the assembler's own, so `deployContract` resolves it through the explorer after the assembling leg and returns it as `result.contractActionIndex`; see [WORKFLOWS.md; deployContract / resolveDeployedContract](workflows.md#deploycontract) for the resolution details.

```js
// sdk.deployContract handles the path selection automatically.
// Pass raw 'code' (not a pre-encoded base64 string).
let result = await sdk.deployContract(
    wif,
    { code: contractSource, gasLimit: 200000, constructorParams: ['arg1'] },
    [{ tick: 'MYTOKEN', quantity: '1000' }]   // optional initial deposits
);
// result.chunks              - array of carrier submitResults (empty for single-shot)
// result.deploy              - the assemble (or single-shot) submitResult
// result.deposits            - deposit submitResults
// result.contractActionIndex - the deployed contract's own action_index
```

The 64 KB cap (65,536 bytes of UTF-8 source) and the 16-slice cap are separate checks:
- **Lint pre-flight:** with the default `lint: 'block'`, `deployContract` refuses a source over 64 KB on its `code-size` error before planning, so no transaction is submitted.
- **Planning:** `chunkHelper.planDeploy()` independently enforces the 64 KB UTF-8 source limit in every lint mode (`'block'`, `'warn'`, and `'off'`) and for direct calls to `sdk.planDeploy()`. It also enforces the 16-slice cap. Either limit is checked before any carrier transaction is submitted.

```mermaid
flowchart TD
    START["sdk.deployContract(wif, deployParams, deposits, opts)"]
    LINT{"Lint pre-flight (default lint: 'block')"}
    LINT_BIG["Reject: source exceeds 64 KB, refused by the lint pre-flight before any transaction is submitted"]
    PLAN["chunkHelper.planDeploy()"]
    PLAN_BIG["Reject: source exceeds 64 KB, refused by planning before any carrier transaction is submitted"]
    SIZE{"base64 source size?"}
    TOO_BIG["Reject: needs more than 16 slices, planDeploy throws before any carrier transaction is submitted"]
    SINGLE["Single-shot path: sdk.deploy()"]
    SINGLE_EMIT["Emit DEPLOY v0 (standard, constructor params optional) or v1 (stakeable: COOLDOWN_BLOCKS + SLASH_DESTINATION)"]
    CHUNK_SPLIT["Split base64 source into ordered slices of up to 7,800 bytes each (max 16 slices)"]
    CARRIER["Carrier phase: broadcast each slice as a DEPLOY v4 carrier action, wait for each individually"]
    ASSEMBLE["Assemble phase: broadcast DEPLOY v2, or v3 for staking contracts, carrying CODE_HASH"]
    INDEXER["Indexer locates carriers by code hash, concatenates slices in order, verifies hash, runs normal deploy flow"]
    DONE["Deploy complete"]

    START --> LINT
    LINT -->|"over 64 KB, lint: 'block'"| LINT_BIG
    LINT -->|"passes, or lint: 'warn' or 'off'"| PLAN
    PLAN -->|"over 64 KB in every lint mode"| PLAN_BIG
    PLAN -->|"at or below 64 KB"| SIZE
    SIZE -->|"fits in one action, roughly 6 KB raw source"| SINGLE
    SINGLE --> SINGLE_EMIT
    SINGLE_EMIT --> DONE
    SIZE -->|"6 KB to 64 KB raw source"| CHUNK_SPLIT
    CHUNK_SPLIT --> CARRIER
    CARRIER --> ASSEMBLE
    ASSEMBLE --> INDEXER
    INDEXER --> DONE
    SIZE -->|"more than 16 slices"| TOO_BIG
```

See [ACTIONS.md; DEPLOY](actions.md#deploy) for full parameter reference.

### EXECUTE

Call a method on a deployed contract.

```js
let result = await sdk.execute({
    contractActionIndex: 12345,
    method: 'transfer',
    params: ['bc1q...', '100']
}, { pubkey: 'yourPubkey' });
```

The `params` array is variable-length; each element becomes a separate pipe-delimited field in the action string. Short EXECUTE calls (few params, short method name) can fit in OP_RETURN.

See [ACTIONS.md; EXECUTE](actions.md#execute) for full parameter reference.

### DEPOSIT

Transfer tokens from your address into a contract's custody.

```js
let result = await sdk.deposit({
    contractActionIndex: 12345,
    tick: 'MYTOKEN',
    quantity: '1000'
}, { pubkey: 'yourPubkey' });
```

### WITHDRAW

Withdraw tokens from a contract back to the contract owner.

```js
let result = await sdk.withdraw({
    contractActionIndex: 12345,
    tick: 'MYTOKEN',
    quantity: '500'
}, { pubkey: 'yourPubkey' });
```

Only the address that broadcast the original DEPLOY can withdraw, and (from the
`OWNER_WITHDRAW_OPT_IN` flag day) only when the contract's meta declares
`ownerWithdraw: true`, or it was deployed before that activation.

---

## Contract Client

For repeated interactions with a specific contract, create a bound client:

```js
const amm = sdk.contract(12345);
```

The client exposes:

| Method | Creates action | Description |
|--------|---------------|-------------|
| `amm.call(method, params?, encoder?)` | EXECUTE | Call a contract method |
| `amm.deposit(tick, quantity, encoder?)` | DEPOSIT | Fund the contract |
| `amm.withdraw(tick, quantity, encoder?)` | WITHDRAW | Withdraw from the contract |
| `amm.getInfo()` | None | Query contract metadata from the explorer |
| `amm.getState(key?)` | None | Query contract state (all keys or one key) |
| `amm.getExecutions(opts?)` | None | Query execution history |
| `amm.getBalance(tick?)` | None | Query contract token balances |

```js
// Execute a swap
await amm.call('swap', ['TOKENA', '100'], { pubkey: 'pk' });

// Check the contract's token balances
let balances = await amm.getBalance();

// Read a specific state key
let reserveA = await amm.getState('reserveA');
```

---

## Contract Authoring Utilities

The `sdk.contracts` namespace provides tools for contract authors. These are pure functions; they do not require `isolated-vm` or any native modules.

### `sdk.contracts.encode(sourceCode)`

Base64-encode UTF-8 contract source for DEPLOY payloads.

```js
let b64 = sdk.contracts.encode("module.exports = { meta: { name: 'Noop', description: 'Does nothing.', version: '1.0.0' } }");
// 'bW9kdWxlLmV4cG9ydHMgPSB7IG1ldGE6IHsgbmFtZTogJ05vb3AnLCBkZXNjcmlwdGlvbjogJ0RvZXMgbm90aGluZy4nLCB2ZXJzaW9uOiAnMS4wLjAnIH0gfQ=='
```

### `sdk.contracts.decode(b64String)`

Decode base64 back to UTF-8 source for inspection.

```js
let source = sdk.contracts.decode(b64);
// "module.exports = { meta: { name: 'Noop', description: 'Does nothing.', version: '1.0.0' } }"
```

### `sdk.contracts.validate(sourceCode)`

Pre-flight syntax and rule validation (no V8 or `isolated-vm` required). Delegates to `contract/lint-core.js`, a byte-identical vendored copy of the indexer's lint core, so a passing result here means the contract clears the lint rules of the indexer's syntax gate. The V8-only compile step can only run at deploy time, and what only some chains refuse is a warning, because this call names no chain.

Checks for:
- Code size limit (64 KB)
- JavaScript syntax errors and unsupported syntax (ES2020 maximum, via acorn)
- Reserved identifier usage (`__gas`, the allocator metering helpers, and the call-depth metering helpers `__depth_enter`/`__depth_exit`)
- Banned transcendental Math calls (`Math.sqrt`, `Math.pow`, `Math.log`, etc.), including global-object-qualified spellings such as `globalThis.Math.pow` and `this.Math.pow`
- Banned native-DoS literals (BigInt and RegExp literals)
- Banned async surface (`async`, `await`, `Promise`)
- Float literal warnings (advisory; does not block deployment)
- Sandbox-removal warnings (advisory; do not block deployment): `banned-proto-method` for a call to a prototype method the sandbox removes (`.match()`, `.localeCompare()`, ...) and `banned-stripped-global` for a read of a global it deletes (`Date`, `fetch`, ...); both throw at runtime. See [Deploy-Time Validation](../../developer-guide/smart-contract-development.md#deploy-time-validation) for the full name lists.
- VM rule warnings (advisory here; a chain where the rule is active refuses the contract): `allocation-syntax` for a form the [allocation meter](../../protocol/flag-days.md#vm-allocation-meter-height-gate) does not price, and `metered-size` for a source whose metered text is too long
- Logic-level advisories: `crossCallable` integrity, unbounded loops, unchecked `state.get` dereferences, missing input validation

```js
let result = sdk.contracts.validate(sourceCode);
// { valid: true }
// { valid: true, warnings: ['WARNING: decimal number literal (0.5) detected at line 3...'] }
// { valid: false, error: 'banned API: Math.sqrt at line 5; ...' }
```

The price of the source is not checked here. `sdk.validateContract(code, { allocationMeter: true })`, and `sdk.deploy` where the allocation-meter gate is active in the block it targets, warn with `source-price` of a source of more than 6,144 tokens, which every run then pays steeply for.

**Note:** This covers all acorn-detectable checks but not the V8 compile step (step 1 in the indexer). A passing `validate()` result is a strong pre-flight signal, not a deployment guarantee.

**Requires:** `acorn`, `acorn-walk`, and `astring` packages (hard dependencies; installed with the SDK).

### `sdk.contracts.getExportedMeta(sourceCode)`

Static read of a contract's exported identity manifest, by the same acorn walk that reads exported method names. It never executes the contract and never throws. It returns exactly one of three shapes:

```js
sdk.contracts.getExportedMeta(source);
// { status: 'present', name, description, version, computed: [], nonStringLiteral: [], line }
//     a `meta` object literal was found. Each field is its string literal, or null when the
//     key is absent or its value is not a string literal. `computed` names the keys whose
//     value is an expression rather than a literal.
// { status: 'absent' }
//     a literal export shape was found and it carries no `meta`. This is the one result that
//     PROVES the chain will answer 'meta required'.
// { status: 'undecidable' }
//     no literal export shape was found (a factory, an `exports.foo` surface, a non-literal
//     `meta`, a spread or a computed key), or the source did not parse. The chain evaluates
//     `meta` at deploy; the SDK does not guess.
```

It reads a function export's identity too, so `f.meta = { ... }; module.exports = f;` is `present`, not `absent`.

### `sdk.contracts.checkExportedMeta(sourceCode)`

The pre-flight verdict built on the read above, and what every SDK deploy seam calls:

```js
sdk.contracts.checkExportedMeta(source);
// { error: null | '<the exact consensus string>', advisories: [ '...' ] }
```

`error` is non-null **only** for a shape the static read proves wrong: no `meta` at all, or a string literal that fails the byte grammar. Everything the walk cannot see becomes an advisory instead, so the SDK never refuses a deploy the chain would have accepted. This is why string literals are recommended: a computed `meta.name` is legal on chain but downgrades your pre-flight to a warning.

### `sdk.contracts.checkFloatUsage(sourceCode)`

Detect float literals in contract source. Contracts should use `xchain.math` for all arithmetic, native floating-point breaks determinism.

```js
let warnings = sdk.contracts.checkFloatUsage('var price = 1.5;');
// ['WARNING: decimal number literal (1.5) detected at line 1; use xchain.math for deterministic arithmetic']
```

### `sdk.contracts.checkCodeSize(sourceCode)`

Check if the source is within the 64KB byte limit.

```js
let result = sdk.contracts.checkCodeSize(sourceCode);
// { bytes: 1234, withinLimit: true, limit: 65536 }
```

### `sdk.contracts.suggestGasLimit(sourceCode, opts?)`

Heuristic gas limit suggestion based on code size and complexity (number of functions, loops, emit calls, state operations).

```js
let result = sdk.contracts.suggestGasLimit(sourceCode);
// { suggested: 120000, rationale: '850 bytes, 3 functions, 1 loops, 2 emit calls, 4 state ops' }
```

Pass `{ allocationMeter: true }` for a chain where the [VM allocation-meter gate](../../protocol/flag-days.md#vm-allocation-meter-height-gate) is active: the suggestion then includes what every run pays for the contract's source.

This is a rough estimate, actual gas consumption depends on runtime execution paths.

---

## Explorer Methods

The SDK provides these explorer methods for querying VM data:

| Method | Description |
|--------|-------------|
| `sdk.getContract(actionIndex)` | Contract record in snake_case (`action_index`, deployer `source`, `code_hash`, `status`, deploy `block_index`, and the recorded identity: `meta_name`, `meta_description`, `meta_version`, plus `meta` as the parsed manifest object) |
| `sdk.getContracts(query?, type?, opts?)` | List contracts, optionally filtered; `type: 'name'` searches the recorded name and description |
| `sdk.getContractState(actionIndex, key?)` | Contract state as `{ data, total }`; each row has `state_key` and `state_value` (JSON text) |
| `sdk.getContractBalance(actionIndex, tick?)` | Contract token balances as `{ data, total }`; each row has `tick` and `amount` |
| `sdk.getExecution(actionIndex)` | Single execution, inside `{ data, total }`: read `data[0]` |
| `sdk.getExecutions(contractActionIndex?, opts?)` | Execution history |
| `sdk.getDeposits(query, type, opts?)` | Deposit records |
| `sdk.getWithdrawals(query, type, opts?)` | Withdrawal records |

---

## Transaction vs. Execution

This is the most important conceptual distinction:

1. **Transaction success** = the PSBT was constructed, signed, and confirmed on-chain.
2. **Execution success** = the contract logic ran without errors inside the VM.

These are **independent**. A transaction can confirm successfully but the contract execution can still fail (revert, out of gas, timeout, etc.). Failed executions discard all state changes and emitted actions but still consume the transaction fee.

To check whether a contract execution succeeded:

```js
let res  = await sdk.getExecution(actionIndex);
let exec = res.data[0];
if (!exec) {
    console.log('Not indexed yet');
} else if (exec.status === 'valid') {
    console.log('Gas used:', exec.gas_used);
} else {
    // Possible errors: 'revert: ...', 'out_of_gas: ...', 'timeout: ...', 'out_of_memory: ...',
    // 'out_of_stack: ...', 'out_of_resource: ...', 'error: ...' (see components/vm/operations.md)
    console.log('Failed:', exec.error_message);
}
```

---

## BATCH Integration

EXECUTE, DEPOSIT, and WITHDRAW can be included in BATCH transactions:

```js
await sdk.batch()
    .execute({ contractActionIndex: 123, method: 'doSomething' })
    .deposit({ contractActionIndex: 123, tick: 'TOKEN', quantity: '100' })
    .send({ tick: 'TOKEN', amount: '50', destination: 'addr...' })
    .build({ pubkey: 'yourPubkey' });
```

DEPLOY is **not** allowed in BATCH (payloads are too large).

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
