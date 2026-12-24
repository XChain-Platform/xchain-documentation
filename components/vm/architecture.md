<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain VM: Architecture

## Execution Pipeline

```mermaid
flowchart TD
    SRC["Contract Source Code"]
    ACORN["acorn (parse AST, ES2020)"]
    METER["metering.js (rewrite allocators,<br>inject gas, add depth guards)"]
    ASTR["astring (regenerate source<br>from modified AST)"]
    ISOLATE["isolated-vm (V8 isolate)"]
    SANDBOX["sandbox.js (strip non-deterministic globals)"]
    GATEWAY["gateway.js (inject xchain object<br>via JSON bridge protocol)"]
    GASHOST["gas.js (__gas -> chargeComputation on host side)"]
    RUNSYNC["script.runSync() (execute with wall-clock timeout)"]
    COLLECT["Collect results"]
    STATE["state.js -> stateChanges, stateDeletes"]
    COLLECTOR["collector.js -> emittedActions, logs"]
    GASRESULT["gas.js -> gasUsed"]
    RETURN["Return to indexer (execute/index.js)"]

    SRC --> ACORN --> METER --> ASTR --> ISOLATE
    ISOLATE --> SANDBOX
    ISOLATE --> GATEWAY
    ISOLATE --> GASHOST
    ISOLATE --> RUNSYNC
    SANDBOX --> COLLECT
    GATEWAY --> COLLECT
    GASHOST --> COLLECT
    RUNSYNC --> COLLECT
    COLLECT --> STATE
    COLLECT --> COLLECTOR
    COLLECT --> GASRESULT
    STATE --> RETURN
    COLLECTOR --> RETURN
    GASRESULT --> RETURN
```

## Internal Components

| File | Purpose |
|---|---|
| `index.js` | XChainVM class: main entry point, orchestrates isolate lifecycle, injects gateway, compiles and executes contracts |
| `isolate.js` | V8 isolate creation (`createIsolate`), throwaway isolate for syntax validation (`createThrowawayIsolate`), compilation (`compileScript`), cached data extraction, safe disposal |
| `sandbox.js` | Strips non-deterministic globals (Date, Math.random, setTimeout, etc.), replaces Math with frozen deterministic subset, preserves `Function` reference for contract wrapper |
| `metering.js` | AST-based metering: parses source with acorn, rewrites size-dependent allocators, injects control-flow and call charges, adds deterministic depth guards, and regenerates with astring. Also provides `hasGasIdentifier()` for deploy-time validation |
| `gas.js` | GasTracker class: validates gas schedule (non-negative integers), accumulates gas charges per operation, enforces ceiling, throws GasExhaustedError on overflow |
| `gateway.js` | Builds the `xchain` gateway object: context accessors, state CRUD, ledger queries, oracle, cross-chain, **external attestation (`xchain.attestation.*`)**, **contract-targeted staking (`xchain.contract.*`)**, emit API, math, control flow, logging |
| `gateway-emit.js` | Emit API builder: assembles the 19 action types (SEND through MESSAGE and VOTE, plus `execute` for cross-contract calls and `crossExecute` for cross-chain calls) and charges gas per emit. It keeps `crossExecute`, the id preimage builders and their golden vectors; the same-chain emits (`execute` and SEND through VOTE) live in `gateway_emit/same_chain.js` and the shared parameter checks in `gateway_emit/param_validation.js` |
| `math.js` | Deterministic math wrapping mathjs bignumber: all inputs are strings, arithmetic results are strings, `compare` returns a number (-1/0/1) and `gt`/`gte`/`lt`/`lte`/`eq`/`isZero` return booleans; wrapped in `safeMath` for ContractRevertError on failures |
| `state.js` | StateManager: reads from initial snapshot, tracks writes/deletes in dirty map, enforces key count, key size, and value size limits, provides `getChanges()` for result collection |
| `collector.js` | EmissionCollector: queues emitted actions (with emission cap), collects debug logs (100 entries, 1 KB UTF-8 each, with byte-aware truncation) |
| `validator.js` | ActionValidator: pre-validates emitted actions against the 21 allowed action types (`SEND`, `DESTROY`, `ISSUE`, `MINT`, `ORDER`, `DISPENSER`, `DIVIDEND`, `AIRDROP`, `CALLBACK`, `FILE`, `LIST`, `COINPAY`, `SWEEP`, `LINK`, `BROADCAST`, `MESSAGE`, `ATTEST`, `SLASH`, `EXECUTE`, `XCALL`, `VOTE`) and checks params shape |
| `lint-core.js` | Dependency-light (no isolated-vm) acorn-only consensus validation, exporting `lintSource()`, `analyzeContract()`, and per-rule detectors: `findBannedMathCalls`, `findBannedLiterals`, `findBannedAsync`, `findBannedGenerator` (`function*`/`yield`), `findBannedWasm` (global `WebAssembly` reference), `findBannedRest` (unmeterable rest positions), `findBannedWith` (the `with` statement), `findBannedExponentiation` (`**`/`**=`, hardened-only), `findBannedProtoMethods` (advisory, name-only match, never consensus), `findBannedStrippedGlobals` (advisory, reads of sandbox-deleted globals, never consensus), `findReservedControlBinding` (`CONTRACT_WRAPPER` bindings, hardened-only), and `codeSizeBytes`/`MAX_CODE_SIZE` for the 64KiB deploy cap. Under `VM_LINT_HARDENING`, the Math ban widens from the five named transcendentals to the complement of the `SAFE_MATH_MEMBERS` whitelist. Under `LINT_GLOBAL_ALIAS` (the `globalAlias` option), the banned-math, banned-async and banned-wasm detectors also treat sloppy-mode `this` and the `globalThis.globalThis…` self-reference chain as the global object. Under `LINT_OPTIONAL_CHAIN` (the `optionalChain` option), the same three detectors also look through a parenthesized optional chain, so `(globalThis?.Math).pow(2, 3)` reads as a Math call. Under `LINT_DESTRUCTURE` (the `destructure` option), the same three detectors also catch a banned global read through an object destructuring pattern, such as `const { Promise } = globalThis` or `const { pow } = Math`. Holds `CONSENSUS_RULES` (the 11-member set of deploy-blocking rule names: `invalid-type`, `nesting-depth`, `unsupported-syntax`, `reserved-identifier`, `banned-math`, `banned-literal`, `banned-async`, `banned-generator`, `banned-rest`, `banned-wasm`, `banned-with`) and `lintSource()`. Its detectors and constants live in helper modules under `lint-core/` and are re-exported here. Vendored byte-for-byte into `xchain-sdk/src/contract/lint-core.js`; a CI SHA-256 parity guard fails on drift. |
| `syntax.js` | Deploy-time validation: first the pre-parse nesting-depth check (`nestingDepthFinding`, more than 64 nested delimiters is rejected) and syntax-depth check (`syntaxDepthFinding`, a syntactic depth over 200 is rejected, delimiter-free chains included), then the V8 syntax check (throwaway isolate, the one step requiring isolated-vm; blocks via a separate early return and is not itself a `CONSENSUS_RULES` member), then delegates all acorn-coverable consensus rules to `lint-core.lintSource()`. Re-exports `findBannedMathCalls`, `findBannedLiterals`, `findBannedAsync`, `findBannedGenerator`, `findBannedWasm`, and `findBannedRest` for backward compatibility. `validateSyntax(code, opts)` threads thirteen independent consensus-gate flags, and a caller that leaves one out enforces that rule at every height: `enforceBannedAsync` (the `VM_BANNED_ASYNC` flag-day), `enforceLintHardening` (the `VM_LINT_HARDENING` flag-day, widening the Math ban and adding the exponentiation/reserved-binding/dynamic-import rules), `enforceLintGlobalAlias` (the per-coin [`LINT_GLOBAL_ALIAS_ACTIVATION`](../../protocol/protocol-activation.md#vm-gates-service-carried) height gate, armed at genesis on every network, making banned-math, banned-async and banned-wasm resolve sloppy-mode `this` and the `globalThis` self-reference chain as the global object), `enforceLintOptionalChain` (the per-coin [`LINT_OPTIONAL_CHAIN_ACTIVATION`](../../protocol/protocol-activation.md#vm-gates-service-carried) height gate, live from genesis on mainnet, forwarded to lint-core as `optionalChain` so the banned-math, banned-async and banned-wasm rules look through a parenthesized optional chain such as `(globalThis?.Math).pow(2, 3)`), `enforceBannedGenerator`/`enforceBannedWasm` (two flags on the Package 3 per-coin sandbox height gate, active from genesis on testnet/regtest), `enforceBannedRest` (the separate [`REST_PATTERN_METER`](../../protocol/flag-days.md) gate, likewise active from genesis on testnet/regtest), `enforceBannedWith` (the `banned-with` rule on its own per-coin [`LINT_BANNED_WITH_ACTIVATION`](../../protocol/protocol-activation.md#where-the-values-live) height gate, live from genesis on mainnet, armed on testnet at `BTC:testnet` 156230, `LTC:testnet` 4912984 and `DOGE:testnet` 67989993, and active from genesis on regtest), `enforceLintNestingDepth` (the pre-parse nesting-depth rule on the per-coin `VM_LINT_NESTING_DEPTH_ACTIVATION` height gate, live from genesis on mainnet, armed on testnet at `BTC:testnet` 156230, `LTC:testnet` 4912984 and `DOGE:testnet` 67989993, and active from genesis on regtest), and `enforceLintDestructure` (the per-coin [`LINT_DESTRUCTURE_ACTIVATION`](../../protocol/protocol-activation.md#where-the-values-live) height gate, live from genesis on mainnet, armed on testnet at `BTC:testnet` 156230, `LTC:testnet` 4912984 and `DOGE:testnet` 67989993, and active from genesis on regtest, forwarded to lint-core as `destructure`), `enforceLintSyntaxDepth` (the 200-unit syntax-depth bound on the VM's per-coin `LINT_SYNTAX_DEPTH_ACTIVATION` map, live from genesis on mainnet, armed on testnet at `BTC:testnet` 156908, `LTC:testnet` 4927400 and `DOGE:testnet` 68005165, and always active on regtest; when on, it also forces the delimiter nesting-depth pre-check on), and `enforceLintRegexGroupDepth` (the 64-group regex nesting bound on the VM network-keyed `LINT_REGEX_GROUP_DEPTH_ACTIVATION` map, live from genesis on mainnet, armed on testnet at its own instant and active from genesis on regtest), and `enforceLintTokenizerComplete` (the VM network-keyed `LINT_TOKENIZER_COMPLETE_ACTIVATION` rule that refuses a source when the bounded depth-scan tokenizer cannot read to EOF; live from genesis on mainnet and regtest; testnet runs it from its own instant). Each defaults to `true` for author-facing callers so a from-genesis replay reproduces the historical deploy verdict at every activation. One further flag works the other way round: `enforceAllocationSyntax` is opt-in and refuses only when it is exactly `true`, which the indexer passes where the [allocation-meter gate](../../protocol/flag-days.md#vm-allocation-meter-height-gate) is active; it refuses any form outside the meter's closed syntax table with `unsupported syntax under the allocation meter`, and a caller that leaves it out keeps the verdict it always had. |
| `errors.js` | ContractRevertError (thrown by `revert()`/`require()`) and GasExhaustedError (thrown when gas ceiling exceeded) |

## JSON Bridge Protocol

The V8 isolate boundary in `isolated-vm` only allows primitive values (strings, numbers, booleans, null) to cross via `applySync`. Objects, arrays, and functions cannot be transferred directly. The VM uses a JSON-based bridge protocol to work around this limitation.

### How It Works

Each host-side gateway function is wrapped in a `bridge()` helper and injected into the isolate as an `ivm.Reference`. Inside the isolate, a corresponding `wrap()` helper converts each Reference into a callable function.

**Calling a gateway method (isolate → host):**

1. Contract calls `xchain.state.get('key')`
2. The isolate-side `wrap()` function JSON-serializes the arguments: `'["key"]'`
3. `ref.applySync(undefined, ['["key"]'])` sends the JSON string to the host
4. The host-side `bridge()` function parses the arguments: `JSON.parse('["key"]')` → `['key']`
5. The host calls the actual gateway function: `stateManager.get('key')`
6. The return value is JSON-encoded with a `\x01` prefix: `'\x01{"count":"5"}'` (all non-null/undefined returns use this encoding to prevent user data containing control characters from being misinterpreted as protocol markers)
7. The isolate-side `wrap()` detects the `\x01` prefix and `JSON.parse`s the result

```mermaid
sequenceDiagram
    participant Contract as Contract (isolate)
    participant Wrap as wrap() (isolate)
    participant Bridge as bridge() (host)
    participant Gateway as gateway function (host)

    Contract->>Wrap: xchain.state.get(key)
    Wrap->>Wrap: JSON-serialize the arguments
    Wrap->>Bridge: applySync sends the JSON string
    Bridge->>Bridge: JSON.parse the arguments
    Bridge->>Gateway: call the gateway function
    Gateway-->>Bridge: return value
    Bridge-->>Wrap: JSON-encode, tagged with the 0x01 prefix
    Wrap-->>Contract: JSON.parse the result

    alt gateway method throws a typed error
        Gateway-->>Bridge: throws ContractRevertError or GasExhaustedError
        Bridge-->>Wrap: re-throw tagged with the 0x03 prefix, REVERT or GAS
    end
```

**Return value encoding:**

| Prefix | Meaning | Example |
|---|---|---|
| `\x01` | JSON-encoded return value from gateway method (any type) | `'\x01"hello"'`, `'\x01["a","b"]'`, `'\x0142'` |
| `\x02` | JSON-encoded contract return value (from CONTRACT_WRAPPER) | `'\x02{"count":"5"}'` |
| `\x03` | Typed error encoding | `'\x03REVERT:not enough tokens'` |

**Error encoding:**

When a gateway method throws a typed error, the `bridge()` wrapper catches it and re-throws with a type prefix so `_classifyError` can identify it after the error loses its class crossing the boundary:

| Error Type | Encoded Message |
|---|---|
| `ContractRevertError` | `\x03REVERT:<reason>` |
| `GasExhaustedError` | `\x03GAS:<used>:<ceiling>` |

**Error classification hardening:** To prevent contracts from spoofing error types by throwing `new Error('\x03GAS:...')` directly, `_classifyError` verifies the `\x03` prefix against authoritative state: `\x03GAS` is only trusted when `gasTracker.used > gasTracker.ceiling`, and `\x03REVERT` is only trusted when the gateway's `revert()` or `require()` function was actually called (tracked via an execution context flag). Unverified `\x03`-prefixed errors fall through to generic error classification.

### Why Not ExternalCopy?

`ivm.ExternalCopy` can clone plain data objects across the boundary, but it cannot clone function closures. The math API (`buildMathAPI()`) returns functions wrapped in `safeMath()` closures, making `ExternalCopy` fail with "could not be cloned". The JSON bridge avoids this by injecting each math method as an individual `bridge()` Reference.

## AST-Based Gas Metering

The VM uses deterministic, structure-based gas metering rather than wall-clock timing. Before execution, the contract source is transformed in five phases, with a separate top-level entry charge:

### Phase 0: Allocator Rewriting

The pristine AST is rewritten so operations whose cost grows with their output use metered helpers. This covers string `+` and `+=`, tagged and untagged template literals, array and object spread, and, when their protocol gates are active, call or constructor argument spread and destructuring-rest sources. The helpers charge for string growth or copied elements. Legacy string and spread helpers apply a 256-unit growth threshold; the per-element activation charges object spread and rest from the first copied key. See [Protocol Activation](../../protocol/protocol-activation.md) and [Flag-Day Values](../../protocol/flag-days.md) for the gated variants.

After allocator rewriting, the transform inserts `__gas(1)` after the top-level directive prologue. When native-stack terminal metering is active, it also charges the top-level frame by its deterministic weight.

### Phase 1: Control Flow Injection

The AST is walked with `acorn-walk` and `__gas(1)` calls are injected at:

- **Function entry**: declarations, expressions, and arrow functions (after directive prologue)
- **Loop iterations**: `for`, `while`, `do-while`, `for-in`, `for-of` (top of body). Indexed `for` loops additionally inject a charge into the update expression (`for (…; i++)` → `for (…; (__gas(1), i++))`), so each `for` iteration costs **2 × `VM_COMPUTATION`** (body + update) while `while`/`do-while`/`for-in`/`for-of` cost 1×
- **Branches**: `if`/`else` blocks, `switch` cases (non-empty), ternary operators (wraps test)
- **Exception handling**: `try`, `catch`, `finally` blocks
- Single-statement bodies are wrapped in `BlockStatement` to safely prepend the gas call

### Phase 2: Deep Binary Expression Handling

Binary expression chains deeper than 10 levels (e.g., `a + b + c + d + ...` with 11+ terms) get a gas injection at the depth-10 boundary. This prevents deeply nested expressions from consuming unbounded computation without being metered.

### Phase 3: Call Expression Injection

Every `CallExpression`, except `__gas` and allocator-helper calls that already charge by size, is wrapped as `(__gas(1), originalCall())`. This uses `acorn-walk.ancestor` to find the parent node and replace the call in-place.

### Phase 4: Deterministic Depth Guards

Every contract function body is wrapped with `__depth_enter()` and a `try`/`finally` that always calls `__depth_exit()`. This enforces the fixed [maximum stack depth](./configuration.md#resource-limits) with an [`out_of_stack`](./operations.md) fault. The phase runs last, so the synthetic guard calls are not themselves wrapped by the gas-injection passes. Under native-stack terminal metering, each guard charges a deterministic frame weight and the top-level frame is charged too. Where the [native-depth gate](../../protocol/flag-days.md#vm-native-depth-height-gate) is active, built-in functions running inside each other are counted against the same budget, and the contract runs in a separate worker process on a thread with a 64 MB stack, whichever execution mode the VM was made with.

Where the [metered-size gate](../../protocol/flag-days.md#vm-metered-size-height-gate) is active, the length of the metered text is checked before the contract is compiled, and a text over the limit ends the run with `error: contract too large to run once metered`.

The injected `__gas()` function is an `ivm.Reference` callback that calls `GasTracker.chargeComputation()` on the host side, with typed error encoding for `GasExhaustedError`.

## Sandbox Security

The V8 isolate provides hardware-level isolation (separate heap, no shared objects). The sandbox script runs inside the isolate before any contract code and strips non-deterministic APIs:

**Stripped:**
- Timers: `Date`, `setTimeout`, `setInterval`, `setImmediate`, `clearTimeout`, `clearInterval`, `clearImmediate`
- Async: `queueMicrotask` (stripped on every block, never gated); `Promise` (consensus-gated: stripped at/after the `VM_BANNED_ASYNC` flag-day block time; present on earlier blocks for replay fidelity)
- Memory: `WeakRef`, `FinalizationRegistry`
- Proxies: `Proxy`, `Reflect`
- Network: `fetch`, `XMLHttpRequest`, `WebSocket`
- Concurrency: `SharedArrayBuffer`, `Atomics`
- Big integers: `BigInt` (super-linear native cost, unmeterable by the AST meter; use `xchain.math.*` instead; `BigInt` literals also rejected at deploy time)
- WebAssembly: `WebAssembly` (consensus-gated: stripped at/after the Package 3 per-coin sandbox height gate, active from genesis on testnet/regtest; present on earlier blocks for replay fidelity. A wasm body carries no `__gas` instrumentation, so it would run unmetered native code; the `banned-wasm` deploy-lint rule also rejects references to the global)
- BigInt typed arrays and accessors: `BigInt64Array`, `BigUint64Array`, and the `DataView.prototype` methods `getBigInt64`, `getBigUint64`, `setBigInt64` and `setBigUint64` (set to `undefined`), with `BigInt.prototype.constructor` neutered alongside them (consensus-gated: stripped wherever the Package 3 per-coin sandbox height gate above is active, so from genesis on testnet/regtest and at/after the Package 3 heights on mainnet; the separate `BIGINT_SURFACE_STRIP_ACTIVATION` map also switches the same strip on, and has no mainnet height set. Present on earlier blocks for replay fidelity. These constructors and accessors keep the native BigInt surface after the `BigInt` global is removed, so they would reopen the unmetered-CPU path; use `xchain.math.*` instead)
- Regex: `RegExp` (set to `undefined`; prevents catastrophic backtracking / ReDoS)
- Locale/time: `Intl`, `Temporal`, `structuredClone`, `performance`
- Eval/constructors: `eval`, `Function` (global reference set to `undefined`)
- System: `console`, `process`, `require`, `importScripts`

**Preserved:**
- `Array`, `Object` (with restricted statics, see below), `String`, `Number`, `Boolean`, `JSON`, `Map`, `Set`, `Symbol`, `Error`, `parseInt`, `parseFloat`

**Restricted statics:**
- `Object.defineProperty` and `Object.defineProperties` are set to `undefined`, so calling either throws `TypeError`.
- `Object.create` accepts only its first argument. `Object.create(null)` and `Object.create(proto)` work; any call with a second argument, even `undefined`, throws `Error('Object.create with property descriptors is not allowed')`.
- Reason: a descriptor can install a getter or setter that runs code on plain property access, outside gas metering. The harness keeps a private `defineProperty` reference that contract code cannot reach.
- No deploy rule or lint warning flags these calls, so a contract that uses them deploys and then fails the first time the call runs.

**Replaced:**
- `Math`: replaced with a frozen deterministic subset: `floor`, `ceil`, `round`, `abs`, `min`, `max`, `sign`, `trunc`, plus constants `PI` and `E`. The object is frozen with `Object.freeze()` to prevent mutation.

  The transcendentals `sqrt`, `pow`, `log`, `log2`, and `log10` are **intentionally absent**: IEEE 754 only mandates correctly-rounded results for `sqrt` (not for `pow`, `log`, `log2`, or `log10`) so host `libm` can differ by 1 ULP across CPU architectures, producing divergent state hashes across a heterogeneous validator fleet. These five functions are also **banned at deploy time** (`xchain-vm/src/syntax.js` `findBannedMathCalls`): contracts that attempt to use them are rejected before they can be stored. Contracts that need high-precision transcendentals must use `xchain.math.*` (mathjs bignumber, pure software arithmetic, identical on every platform).

### Function Constructor Preservation

The sandbox strips `Function` from the global scope and kills `Function.prototype.constructor` to prevent escape via `new Function('return process')()`. However, the CONTRACT_WRAPPER needs `Function` to compile contract code. The sandbox saves a private reference as `globalThis.__Function` before stripping. The contract wrapper consumes and deletes this reference immediately, so contract code never has access to it.

## Compilation Cache

The VM maintains a per-block compilation cache to avoid redundant V8 compilation for contracts called multiple times in the same block:

- `vm.beginBlock()`: initializes a new `Map` for the cache
- `vm.endBlock()`: clears the cache

**Cache key:** `contractIndex:sha256(fullSource)`, where `fullSource` is the complete compiled script: the metered contract body inside the wrapper, with the method name and the cross-call and read-manifest flags baked in. `0` stands in when no contract index is supplied. Because the key covers every byte that varies in the compiled source, two executes of the same contract at the same index under different methods are a cache miss, never a hit that reuses the other method's bytecode.

**Cache value:** the V8 cached-data handle (an `ExternalCopy`) that isolated-vm attaches as `script.cachedData` when a script is compiled with `{ produceCachedData: true }`. On a cache hit the handle is passed back to `compileScriptSync()` as `{ cachedData }` to skip the parse. V8 can accept cached data from a different source of the same length, so the full-source hash in the cache key is what makes every hit byte-exact. The pinned isolated-vm 6.x line has no `Script.createCachedData()` method.

**Cache bound:** The cache is limited to `maxBlockCacheSize` entries (default 1,000) per block. When the limit is reached, new unique contracts skip the cache but still execute normally. This prevents memory exhaustion from blocks with thousands of unique contracts.

This eliminates redundant compilation for hot contracts (e.g., a popular AMM called 50 times in one block).

Where the [allocation-meter](../../protocol/flag-days.md#vm-allocation-meter-height-gate), [native-depth](../../protocol/flag-days.md#vm-native-depth-height-gate) or [metered-size](../../protocol/flag-days.md#vm-metered-size-height-gate) gate is active, this cache is not used and a contract is compiled from source on every call. Reusing compiled data would save about 1% of an ordinary call there, but it leaves the isolate a few hundred bytes emptier, and the engine binding never frees one of the two copies it makes to produce that data. The sandbox harness is the exception: its compiled data is made on a worker's first call and reused on every later one, with or without these gates.

## Metered Text Cache

Metering is the slowest step of preparing a contract, so a worker keeps the metered text of the contracts it has run, across blocks:

- **Key:** the SHA-256 of the contract source and one bit for every rule that changes metering, so a hit is the text a fresh pass would make.
- **Bound:** at most `maxMeteredCacheSize` entries (default 1,000). The oldest text is dropped first and metered again if its contract is called again.
- **Lint verdicts:** kept the same way, with the same number of entries.

Executions where the [allocation-meter](../../protocol/flag-days.md#vm-allocation-meter-height-gate), [native-depth](../../protocol/flag-days.md#vm-native-depth-height-gate) or [metered-size](../../protocol/flag-days.md#vm-metered-size-height-gate) gate is active use a second pair of these caches, which is also bounded by size: `maxCacheBytes` (default 96 MB) for text, counting two bytes a character for text the engine stores that way, and a sixteenth of it for verdicts.

Where the allocation-meter gate is active, a source refused because its metered text is too long is kept too, as a small mark, so it is not metered again on the next call.

An entry that is dropped is made again when it is needed. An empty cache only costs time: a run pays the same [price for its source](../../protocol/flag-days.md#vm-allocation-meter-height-gate) whether or not the text is kept.

## Contract Wrapper

The CONTRACT_WRAPPER script runs the contract code inside the isolate and routes method calls:

1. Creates a `module` and `exports` object
2. Uses the preserved `__Function` reference to compile the metered contract code as a function body with `module`, `exports`, and `xchain` parameters
3. Executes the compiled function
4. Routes based on export type:
   - **Function export:** calls the function directly with `xchain` (method param is ignored)  
   - **Object export:** looks up the named method on the object, throws `'unknown method'` if not found  
   - **Other:** throws `'contract must export a function or object'`
5. JSON-serializes the return value with a `\x02` prefix before crossing the isolate boundary

```mermaid
flowchart TD
    A["Create module and exports object"]
    B["Compile metered contract code as a function body<br>(module, exports, xchain params)"]
    C["Execute the compiled function"]
    D{"Export type?"}
    E["Function export: call the function directly with xchain<br>(method param ignored)"]
    F["Object export: look up the named method on the object<br>(throws unknown method if not found)"]
    G["Other: throws contract must export a function or object"]
    H["JSON-serialize return value with \x02 prefix, cross isolate boundary"]

    A --> B --> C --> D
    D -->|"function"| E --> H
    D -->|"object"| F --> H
    D -->|"other"| G
```

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
