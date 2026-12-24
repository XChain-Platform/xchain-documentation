<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain VM: Operations

## Prerequisites

- **Node.js** v22 exactly: `src/consensus-runtime.js` pins the Node ABI to 127, so Node 24 fails `checkConsensusRuntime()`. A missing native binding makes the standard VM test gates fail through `test/preflight.test.js`; only focused files or scripts that omit preflight can silently skip isolate-dependent tests.
- **Native build tools** only where `isolated-vm` has no prebuilt binding (it ships them for linux x64/arm64 glibc and musl, darwin-arm64 and win32-x64) and npm falls back to a source build: `build-essential`, `python3`, `libnghttp2-dev`, `libicu-dev`, `libbrotli-dev`, `libc-ares-dev` (Debian/Ubuntu)
- The VM is a library dependency of `xchain-indexer`; it is not run as a standalone process

## Installation

```bash
cd xchain-vm
npm install
```

`npm install` resolves a prebuilt `isolated-vm` binding for the running Node ABI. If it falls back to a source build and that fails, install the native build prerequisites above.

## Running Tests

```bash
npm test                      # unit tests (500+ tests, 30s timeout)
npm run test:all              # all suites (2,028 tests)
npm run test:regression:core  # P0+P1 regression: security + smoke (31 tests, < 200ms)
npm run test:regression:full  # P0-P3 regression: full suite (100+ tests, < 1s)
npm run test:fuzz             # property-based / fuzz tests (53 tests)
npm run test:chaos            # chaos engineering (76 tests)
npm run mutation              # mutation testing (Stryker)
```

The VM maintains **1,250+ total tests** across unit, E2E, security, fuzz, chaos, boundary, regression, and smoke suites. The primary `npm test`, `ci`, and `test:all` scripts run `test/preflight.test.js`, which loads and executes `isolated-vm` without catching a binding failure. The core regression harness also fails loudly. A focused test file or a script that omits preflight, such as `test:performance`, can still skip isolate-dependent tests and report success; run `npm run test:preflight` alongside such selections.

## Integration with the Indexer

The VM is instantiated once in the indexer's `src/actions/index.js` and shared across all action handlers for the lifetime of the indexer process.

Where the [native-depth gate](../../protocol/flag-days.md#vm-native-depth-height-gate) is active, each VM starts a second worker process at its first contract run and keeps it. That worker holds the 64 MB contract stack. Its start delays the first run by about 0.6 seconds, and it uses about 170 MB of memory. Under this gate `vm.execute()` takes plain data only: options that hold a function, such as an oracle accessor object, are refused with a host fault in both execution modes.

### Lifecycle

1. **Startup:** Indexer creates `new XChainVM({ gasSchedule, gasCeiling, limits })` from its configuration
2. **Per block:** Indexer calls `vm.beginBlock()` before processing transactions, `vm.endBlock()` after
3. **DEPLOY action:** `deploy/lint.js` resolves the block's consensus lint flags (`resolveLintFlags`) and calls `vm.validateSyntax(code, lintFlags)` to validate contract source, then `deploy/constructor_run.js` calls `vm.execute()` to run the constructor
4. **EXECUTE action:** `execute/run_vm.js` calls `vm.execute()` with the contract code, current state, method name, parameters, and block context; `execute/controller_guard.js` also calls `vm.execute()` to run a controller guard
5. **Result processing:** The indexer applies `stateChanges` and `stateDeletes` to the database, processes `emittedActions` through standard action handlers, and records `gasUsed` for fee charging

```mermaid
sequenceDiagram
    participant Indexer
    participant VM

    Note over Indexer: Startup
    Indexer->>VM: new XChainVM({ gasSchedule, gasCeiling, limits })

    Note over Indexer: Per block
    Indexer->>VM: vm.beginBlock()
    Indexer->>VM: vm.endBlock()

    Note over Indexer: DEPLOY action (deploy/lint.js, deploy/constructor_run.js)
    Indexer->>VM: vm.validateSyntax(code, lintFlags)
    Indexer->>VM: vm.execute() (run constructor)

    Note over Indexer: EXECUTE action (execute/run_vm.js)
    Indexer->>VM: vm.execute(code, state, method, params, block context)

    Note over Indexer: Result processing
    Indexer->>Indexer: apply stateChanges/stateDeletes, process emittedActions, record gasUsed
```

### Data Flow

```mermaid
flowchart TD
    INDEXER["Indexer (execute/run_vm.js)"]
    LOAD["Loads contract code + state from DB"]
    BUILD["Builds balances, tokenInfo,<br>oracleData, crossChainData"]
    EXEC["vm.execute({ code, state, method,<br>params, caller, ... })"]
    RETURNS["Returns { success, error, gasUsed, returnValue,<br>stateChanges, stateDeletes, emittedActions, logs }"]
    DECIDE{"execution succeeded?"}
    SUCCESS["On success: apply state changes,<br>process emissions, charge gas"]
    FAILURE["On failure: discard state/emissions,<br>charge gas up to failure point"]

    INDEXER --> LOAD
    INDEXER --> BUILD
    LOAD --> EXEC
    BUILD --> EXEC
    EXEC --> RETURNS
    RETURNS --> DECIDE
    DECIDE -->|success| SUCCESS
    DECIDE -->|failure| FAILURE
```

### Manifest Read (Deploy-Time)

Beside `validateSyntax` and `execute`, the indexer calls `vm.readManifest(code, opts)` once per DEPLOY. It instantiates the module's top level inside a gas-metered isolate (no state, oracle, or balances) and reports what the exported object declares, **without dispatching any method**, so it works for a contract that exports no constructor. It resolves `{ success, manifest, error }`; on a module-level throw, `success` is `false`.

The VM **reports; it never judges**. Every verdict lives host-side in the indexer's `actions/deploy/index.js`, which is why the report is deliberately raw and typed:

| Field | Type | Meaning |
|---|---|---|
| `permissions` | array or null | The declared emission allowlist, or null when it is not an array |
| `permissionsType` | string | The `typeof` the export carried, so the host can tell "absent" from "wrong type" |
| `maxTakeBps` | number or null | The declared royalty cap, or null when it is not a number |
| `maxTakeBpsType` | string | As above |
| `hasInitialize` | boolean | Whether a callable constructor is exported |
| `metaType` | string | What `meta` was: `'undefined'`, `'null'`, `'array'`, `'object'`, `'function'`, `'string'`, `'number'`, `'boolean'`, `'bigint'` or `'symbol'` |
| `metaJson` | string or null | `JSON.stringify(meta)`, computed **inside the isolate**. Non-null only when `metaType` is `'object'`, the serialisation succeeded, the result is at most 4096 UTF-16 code units, and it starts with `{` |
| `metaError` | boolean | The serialisation threw (a circular reference, a `BigInt`, a throwing getter or `toJSON`), returned `undefined`, or produced a value that serialises to a **non-object** |
| `metaOversize` | boolean | The serialisation succeeded and exceeded 4096 code units |

`meta` is the one field also read off a **function** export (`f.meta = { ... }`), so a function-style contract stays deployable; `permissions`, `maxTakeBps` and `hasInitialize` are read only off an object export, exactly as before.

**Why the serialisation and the cap live inside the isolate.** The host only ever sees this report after `JSON.parse`, and the whole report is truncated before parsing, so it cannot recover the isolate's own bytes for `meta`. A programmatically built multi-megabyte `meta` would otherwise turn the report unparseable and skip every check. Bounding it in the wrapper keeps the report parseable whatever the contract does. For the same reason nothing in the meta block may throw: a throw would escape the wrapper and report the whole manifest as unread, silently moving the existing `permissions` and `maxTakeBps` verdicts for any contract whose meta read misbehaves.

The `metaError` cases are worth reading literally: a value that **serialises to a non-object** is rejected even though `typeof` said `'object'`. Note that the usual example, a `Date`, cannot arise inside the isolate at all, because `Date` is one of the stripped globals; the case is reached through a `toJSON` that returns a primitive, or a boxed primitive object.

The seven verdict strings the indexer derives from this report, and the text grammar it applies to the three named fields, are in [DEPLOY](../../protocol/actions/deploy.md#contract-identity-manifest-meta-required-at-the-flag-day).

## Worker Memory

A subprocess worker lives as long as the indexer and keeps metered contract text between calls, so that a contract called again is not metered again.

**Where the [allocation-meter](../../protocol/flag-days.md#vm-allocation-meter-height-gate), [native-depth](../../protocol/flag-days.md#vm-native-depth-height-gate) or [metered-size](../../protocol/flag-days.md#vm-metered-size-height-gate) gate is active**, `limits.maxCacheBytes` (default 96 MB) bounds what it keeps, by size and not by number of contracts. Lint verdicts add at most a sixteenth of that. Measured over 20 blocks that each call 1,000 different contracts whose metered text is just under the limit:

| Host | Worker memory, highest |
|---|---|
| x86-64 Linux | under 900 MB |
| arm64 Linux | under 500 MB |

It levels off within the first blocks and does not grow with later ones. A worker that runs ordinary contracts stays near 300 MB. While a contract runs it can use its own heap on top of this: 8 MB, or up to 512 MB where the [allocation-meter gate](../../protocol/flag-days.md#vm-allocation-meter-height-gate) is active. Where the [native-depth gate](../../protocol/flag-days.md#vm-native-depth-height-gate) is active a second worker runs the contracts, and one that has run blocks from both sides of the gate has two workers with caches of their own. Leave 2 GB of memory free for the workers; a host without it loses the worker and halts at the block.

The cache size is safe to change on one node: it never changes a result, gas or an error. A smaller value saves memory and meters contracts more often. `0` keeps nothing. A block that calls more large contracts than fit meters each one again on every call.

**Where none of these gates is active**, the texts and verdicts are bounded by number only (`maxMeteredCacheSize`, default 1,000 of each). Compiled data is reused within a block, and the engine binding does not free one of the two copies it makes to produce that data, so a worker's memory grows slowly with every distinct contract call it compiles. Restarting the indexer returns it.

## Error Classification

The VM classifies execution failures into seven categories:

| Error Type | Result Prefix | Cause |
|---|---|---|
| Contract revert | `revert: <reason>` | `xchain.revert(reason)` or `xchain.require(false, reason)` |
| Gas exhaustion | `out_of_gas: used X of Y` | Gas ceiling exceeded during execution |
| Wall-clock timeout | `timeout: wall-clock safety net triggered` | Execution exceeded its resolved wall-clock budget: the `CONSENSUS_MAX_WALL_MS` protocol constant (30,000 ms) for a consensus execution, the node's own `maxCpuTimeMs` only when ungated. Safety net only. Never a result while the [allocation-meter gate](../../protocol/flag-days.md#vm-allocation-meter-height-gate) is active: a run past 120 seconds is a host fault there, and the indexer halts and retries. A process limited to less than about 2.6 GB of address space (`ulimit -v`) also halts there on x86-64, because the 512 MB isolate cannot start. See [Resource Limits](configuration.md#resource-limits) |
| Memory exhaustion | `out_of_memory: isolate memory limit exceeded` | V8 isolate heap exceeded `maxMemory`, or the fixed 512 MB limit while the allocation-meter gate is active, where gas is meant to run out first |
| Stack depth exceeded | `out_of_stack: maximum call depth exceeded` | Intra-contract recursion hit the deterministic depth limit, injected by the host as `__DEPTH_LIMIT`: 512 by default, tightened to **256** once the Package 3 VM-sandbox bundle gate is active for that (network, coin). The gate is active unconditionally on testnet and regtest today, and on mainnet at/above the per-coin heights BTC 961000 / LTC 3154250 / DOGE 6319000. The metering-injected `__depth_enter`/`__depth_exit` hooks throw when this limit is reached, producing a deterministic fault instead of relying on V8's architecture-variable native stack limit. `gasUsed` is clamped to the ceiling. |
| Execution host terminated | `out_of_resource: execution host terminated (<kind>)` | Subprocess execution only (the mode the indexer runs). The run is repeated once on a new worker that first checks that the host has the memory a contract may need; this result means the second worker was lost too, after its check passed. That worker hung past the watchdog (`<kind>` is `watchdog timeout`), or the contract crashed it (`<kind>` is `signal <SIG>` for SIGABRT, SIGTRAP, SIGILL, SIGSEGV, SIGBUS or SIGFPE, or `exit <code>` for a non-zero exit). `gasUsed` is the ceiling and `logs` is empty. A worker killed from outside (another signal, or exit 0), or lost before its host check passed, produces no result: the call rejects with a host fault and the indexer halts and retries. Where the [native-depth gate](../../protocol/flag-days.md#vm-native-depth-height-gate) is active, every worker that hangs or dies during a run is a host fault. |
| Runtime error | `error: <message>` | Any other JavaScript error (undefined variable, type error, etc.). Where the allocation-meter gate is active, stored code that uses syntax outside the meter's table ends with `error: banned syntax: unsupported syntax under the allocation meter` and a fixed charge. `error: contract too large to run once metered` is one of these: the metered text of the contract is over the limit of the [metered-size gate](../../protocol/flag-days.md#vm-metered-size-height-gate), checked before anything is compiled |

Errors thrown inside the V8 isolate lose their JavaScript class identity when crossing the isolate boundary. The VM uses a message-encoding scheme (see [architecture.md](architecture.md#json-bridge-protocol)) to preserve error type information.

## Atomicity Guarantees

On any failure (revert, gas exhaustion, timeout, memory, stack, host termination, runtime error):

- **State changes** are discarded: `stateChanges` and `stateDeletes` are empty arrays
- **Emitted actions** are discarded: `emittedActions` is an empty array
- **Logs are preserved**: `logs` contains all `xchain.log()` output up to the failure point, except on the `out_of_resource` host-terminated path, where `logs` is empty because the worker never returned them
- **Gas is charged**: for `revert:` and `error:`, `gasUsed` reflects consumption up to the failure point; for the resource family (`out_of_gas`, `timeout`, `out_of_memory`, `out_of_stack`, `out_of_resource`), `gasUsed` is the gas ceiling

The indexer uses database savepoints to ensure these guarantees extend to the persistent state.

### Recorded execution status

The indexer does not hash the raw error prefix. It records one of three consensus status tokens for a failed execution or constructor, and that token is hashed into `contract_hash`:

| Result prefix | Recorded status |
|---|---|
| `revert:` | `reverted` |
| `out_of_gas:`, `timeout:`, `out_of_memory:`, `out_of_stack:`, `out_of_resource:` | `out_of_resource` |
| anything else | `failed` |

The resource family collapses to one token because which limit fires first depends on the host, so the specific prefix cannot be a consensus input. The raw message is kept, unhashed, in `contract_executions.error_message`. A cross-chain call reports both `out_of_resource` and `out_of_gas` to its callback as `out_of_gas` (see [XCALL](../../protocol/actions/xcall.md#result-statuses)).

## Syntax Validation (Deploy-Time)

Before a contract is deployed, `vm.validateSyntax(code, opts)` runs the following checks in order. The indexer passes the per-block activation flags that `resolveLintFlags` in `deploy/lint.js` resolves for the DEPLOY's block. Any flag omitted from `opts` defaults on, which is the author-facing preflight behavior rather than the replay-safe deploy verdict, so a consensus caller must pass each gate it resolves. The V8 syntax check blocks a deploy via a separate early return and is not itself a `lint-core.CONSENSUS_RULES` member. The nesting-depth pre-check and checks 2-10 below are the 11 deploy-blocking consensus rules (`invalid-type`, `nesting-depth`, `unsupported-syntax`, `reserved-identifier`, `banned-math`, `banned-literal`, `banned-async`, `banned-generator`, `banned-rest`, `banned-wasm`, `banned-with`), and all must pass or the DEPLOY action is rejected.

Before check 1, a **nesting-depth pre-check** (consensus-gated, its own per-coin `VM_LINT_NESTING_DEPTH_ACTIVATION` height gate, `enforceLintNestingDepth`) tokenizes the source and rejects it once its `(`, `[`, `{` and `${` delimiters nest more than 64 deep (`MAX_NESTING_DEPTH`), with `nesting depth exceeds limit (64) at line N`. Delimiters inside comments, strings, regular expressions and template text do not count. The gate is live from genesis on BTC, LTC and DOGE mainnet, armed on testnet at a per-chain local block height (`BTC:testnet` 156230, `LTC:testnet` 4912984, `DOGE:testnet` 67989993), and genesis-active on regtest; the `xchain-lint` CLI and the SDK linter enforce it by default.

After it, a **syntax-depth pre-check** (`enforceLintSyntaxDepth`) rejects source whose syntactic depth exceeds 200 (`MAX_SYNTAX_DEPTH`), with `syntax depth exceeds limit (200) at line N`, reported under the same `nesting-depth` rule, so the deploy-blocking rule count does not change. The depth counts every construct the acorn parsers and the metering pass recurse on, including delimiter-free shapes (unary and binary operator chains, ternary and `else if` chains, chained assignment) that would otherwise drive those passes into a host stack overflow. When `enforceLintSyntaxDepth` is on, the delimiter pre-check above also runs whatever `enforceLintNestingDepth` says. The VM's per-coin gate map for this bound is `LINT_SYNTAX_DEPTH_ACTIVATION` (resolver `isLintSyntaxDepthActive`), which also gates the execute-time lint: it is live from genesis on mainnet, armed on testnet at `BTC:testnet` 156908, `LTC:testnet` 4927400 and `DOGE:testnet` 68005165, and always active on regtest. Like every option here, `enforceLintSyntaxDepth` defaults on when omitted, and the `xchain-lint` CLI and the SDK linter enforce it by default.

1. **V8 syntax check**: compiles the code in a throwaway 8 MB isolate to catch syntax errors (the only step requiring `isolated-vm`)
2. **Acorn metering pass**: runs `meterCode()` to ensure acorn can parse the source (effective ES2020 ceiling)
3. **Reserved identifier check**: rejects code containing `__gas`, the allocator metering helpers (`__concat`, `__setconcat`, `__setconcatL`, `__tmpl`, `__tmpltag`, `__tmpltagm`, `__arrspread`, `__objspread`, `__objspreadmeter`), or the call-depth metering helpers (`__depth_enter`, `__depth_exit`); referencing these could bypass or forge size/depth metering. Under `VM_LINT_HARDENING` this also covers the `CONTRACT_WRAPPER`'s injected control bindings (`__contractCode`, `__methodName`, `__isCrossCall`, `__readManifest`).
4. **Banned transcendental Math check**: rejects calls to `Math.sqrt`, `Math.pow`, `Math.log`, `Math.log2`, and `Math.log10` in dotted (`Math.pow`), computed-string (`Math['pow']`) and global-object-qualified (`globalThis.Math.pow`, `this.Math.pow`; see [Global-object spellings](#global-object-spellings)) forms. These five are IEEE 754 transcendentals whose results differ by up to 1 ULP across CPU architectures, producing divergent state hashes on a heterogeneous validator fleet. Under `VM_LINT_HARDENING` the ban widens to the complement of the deterministic SafeMath whitelist (`floor`, `ceil`, `round`, `abs`, `min`, `max`, `sign`, `trunc`, `PI`, `E`), plus the `**`/`**=` exponentiation operator. Use `xchain.math.*` (mathjs bignumber) instead.
5. **Banned literal check**: rejects BigInt literals (e.g. `10n`) and RegExp literals (e.g. `/foo/`). BigInt arithmetic is unmetered native computation; catastrophic RegExp backtracking is unmetered and can burn heavy CPU for near-zero gas.
6. **Banned async check** (consensus-gated): rejects `async` functions, `await` expressions, and `Promise` references (bare or [global-object-qualified](#global-object-spellings)) after the `VM_BANNED_ASYNC` flag-day. The CONTRACT_WRAPPER invokes exports synchronously; an async export returns a pending Promise whose post-`await` effects depend on isolated-vm's version-dependent microtask-drain timing, which is outside the consensus-runtime pin and can diverge across validators. Under `VM_LINT_HARDENING` this also rejects dynamic `import(...)` (it evaluates to a Promise).
7. **Banned generator check** (consensus-gated, Pkg 3 sandbox): rejects `function*`, generator methods, and any `yield`; active from genesis on testnet/regtest and on mainnet at BTC 961000 / LTC 3154250 / DOGE 6319000.
8. **Banned rest-pattern check** (consensus-gated, its own [`REST_PATTERN_METER`](../../protocol/flag-days.md) gate, not the Pkg 3 one): rejects a rest pattern in the four positions the metering transform cannot charge, because it charges a rest destructure by wrapping the source expression and these have none: a rest parameter in a function parameter list, a nested rest inside a destructuring pattern, a catch-clause rest, and a rest in a `for-of`/`for-in` loop head. Live from genesis on testnet/regtest, and on mainnet at/after that gate's block time; the `xchain-lint` CLI and the SDK linter enforce it today by default.
9. **Banned WebAssembly check** (consensus-gated, Pkg 3 sandbox): rejects any reference to the global `WebAssembly`, bare or [global-object-qualified](#global-object-spellings); active from genesis on testnet/regtest and on mainnet at BTC 961000 / LTC 3154250 / DOGE 6319000.
10. **Banned `with` statement check** (consensus-gated, its own per-coin [`LINT_BANNED_WITH_ACTIVATION`](../../protocol/protocol-activation.md#where-the-values-live) height gate, `enforceBannedWith`, not the Pkg 3 one): rejects any `with` statement. A `with` block resolves free identifiers against an arbitrary object at runtime, which bypasses the identifier-based deploy bans and the metering rewrite; read the properties through the object instead. Live from genesis on BTC, LTC and DOGE mainnet, armed on testnet at a per-chain local block height (`BTC:testnet` 156230, `LTC:testnet` 4912984, `DOGE:testnet` 67989993), and live from genesis on regtest; the `xchain-lint` CLI and the SDK linter enforce it today by default.

```mermaid
flowchart TD
    START["DEPLOY action: code"]
    S0{"Nesting-depth and syntax-depth pre-checks (VM_LINT_NESTING_DEPTH_ACTIVATION, LINT_SYNTAX_DEPTH_ACTIVATION)"}
    S1{"1. V8 syntax check (throwaway isolate)"}
    S2{"2. Acorn metering pass"}
    S3{"3. Reserved identifier check"}
    S4{"4. Banned transcendental Math check"}
    S5{"5. Banned literal check"}
    S6{"6. Banned async check (VM_BANNED_ASYNC flag-day)"}
    S7{"7. Banned generator check (testnet/regtest from genesis; mainnet active)"}
    S8{"8. Banned rest-pattern check (REST_PATTERN_METER gate)"}
    S9{"9. Banned WebAssembly check (testnet/regtest from genesis; mainnet active)"}
    S10{"10. Banned with statement check (LINT_BANNED_WITH_ACTIVATION gate)"}
    ACCEPT["DEPLOY accepted"]
    REJECT["DEPLOY rejected"]

    START --> S0
    S0 -->|"nesting deeper than 64, gate active"| REJECT
    S0 -->|"within the limit, or gate not active"| S1
    S1 -->|"syntax error"| REJECT
    S1 -->|"compiles"| S2
    S2 -->|"parse failure"| REJECT
    S2 -->|"parses"| S3
    S3 -->|"reserved identifier found"| REJECT
    S3 -->|"clean"| S4
    S4 -->|"banned Math call found"| REJECT
    S4 -->|"clean"| S5
    S5 -->|"BigInt or RegExp literal found"| REJECT
    S5 -->|"clean"| S6
    S6 -->|"async, await, or Promise found, flag-day active"| REJECT
    S6 -->|"clean, or flag-day not active"| S7
    S7 -->|"generator or yield found"| REJECT
    S7 -->|"clean"| S8
    S8 -->|"unmeterable rest pattern found, gate active"| REJECT
    S8 -->|"clean, or gate not active"| S9
    S9 -->|"WebAssembly reference found"| REJECT
    S9 -->|"clean"| S10
    S10 -->|"with statement found, gate active"| REJECT
    S10 -->|"clean, or gate not active"| ACCEPT
```

`vm.checkFloatWarnings(code)` additionally scans for non-integer number literals and returns warnings (non-blocking). `lintSource` also returns two advisory warning families that never affect the verdict above: `banned-proto-method` (a call to a prototype method the sandbox neuters, such as `.match()` or `.localeCompare()`, which throws `TypeError` at runtime) and `banned-stripped-global` (a read of a global the sandbox deletes, such as `Date` or `fetch`, which throws `ReferenceError` at runtime); see [Deploy-Time Validation](../../developer-guide/smart-contract-development.md#deploy-time-validation).

### Global-object spellings

Checks 4, 6 and 9 match a banned global read through the global object as well as by its bare name: `globalThis.Math.pow(...)`, `globalThis['Promise']` and `` globalThis[`WebAssembly`] `` are rejected exactly like `Math.pow(...)`, `Promise` and `WebAssembly`. Under the [`LINT_GLOBAL_ALIAS_ACTIVATION`](../../protocol/protocol-activation.md#vm-gates-service-carried) gate (`enforceLintGlobalAlias`), two more spellings count as the global object: sloppy-mode `this` (`this.Math.pow(2, 3)`, `this.Promise`) and the self-reference chain at any depth (`globalThis.globalThis.Math.log(x)`). That gate is armed at genesis on BTC, LTC and DOGE mainnet and on testnet and regtest, so every such spelling is rejected at deploy on every network. The `this` match fails closed: a `this.Promise` inside a method of the contract's own object is rejected too, so give such a property a different name.

Under the [`LINT_OPTIONAL_CHAIN_ACTIVATION`](../../protocol/protocol-activation.md#vm-gates-service-carried) gate (`enforceLintOptionalChain`), checks 4, 6 and 9 also see through a parenthesized optional chain, so `(globalThis?.globalThis).Promise`, `(this?.globalThis)?.WebAssembly` and `(globalThis?.Math).pow(2, 3)` are rejected exactly like their plain spellings. Below the gate, those three spellings lint clean as they always have: on testnet below that chain's height. An unparenthesized `globalThis?.Promise` is already rejected on every network and does not depend on the gate. The gate is live from genesis on BTC, LTC and DOGE mainnet, armed on testnet at each chain's own local block height (`BTC:testnet` 155001, `LTC:testnet` 4906040, `DOGE:testnet` 67962387), and genesis-active on regtest. The contract simulator's deploy gate and the execute-time lint read the same per-coin arming as the indexer's deploy verdict, so they agree with it and never enforce the rule below a chain's height.

Under the [`LINT_DESTRUCTURE_ACTIVATION`](../../protocol/protocol-activation.md#where-the-values-live) gate (`enforceLintDestructure`), checks 4, 6 and 9 also catch a banned global read through an object destructuring pattern, in a declaration or an assignment. `const { pow } = Math`, `const { Math: { pow } } = globalThis`, `const { Promise } = globalThis`, `({ Promise: P } = this)` and `const { WebAssembly } = globalThis` are rejected exactly like `Math.pow`, `Promise` and `WebAssembly`, while a destructured SafeMath member such as `const { floor } = Math` stays legal. The gate is live from genesis on BTC, LTC and DOGE mainnet, armed on testnet at each chain's own local block height (`BTC:testnet` 156230, `LTC:testnet` 4912984, `DOGE:testnet` 67989993), and genesis-active on regtest. Below it, the deploy verdict accepts those spellings, while the `xchain-lint` CLI and the SDK linter reject them by default.

## Troubleshooting

### isolated-vm won't compile

**Symptoms:** `npm install` fails with C++ compilation errors. This happens only where no prebuilt binding matches the platform, so npm falls back to a source build.

**Fix:** Install native build tools:
```bash
# Debian/Ubuntu
sudo apt-get install build-essential python3 libnghttp2-dev libicu-dev libbrotli-dev libc-ares-dev

# macOS
xcode-select --install
```

### Contract hits gas limit unexpectedly

**Symptoms:** Contract returns `out_of_gas` with relatively simple logic.

**Cause:** Gas is charged at every control flow point, function call, and loop iteration. Deeply nested loops or many function calls accumulate gas quickly. Note that indexed `for` loops are charged **twice per iteration** (once for the loop body and once for the update expression (`i++`)) so a `for` loop costs double what an equivalent `while` loop costs. Deeply nested `for` loops are the most common cause of unexpected exhaustion.

**Fix:** Optimize contract logic: reduce loop iterations, minimize function call depth, batch state reads.

### Contract returns "unknown method"

**Symptoms:** `error: unknown method: <name>` in execution result.

**Cause:** The contract exports an object but the method name in the EXECUTE action doesn't match any property on the exported object.

**Fix:** Verify the method name matches a property on `module.exports`. Method names are case-sensitive.

### Contract returns "contract must export a function or object"

**Symptoms:** `error: contract must export a function or object` in execution result.

**Cause:** The contract code doesn't assign a function or object to `module.exports`.

**Fix:** Ensure the contract sets `module.exports = function(xchain) { ... }` or `module.exports = { methodName: function(xchain) { ... } }`.

### Sandbox escape attempt detected

**Symptoms:** Contract tries to access `process`, `require`, `Date`, `Math.random`, or `Function` and gets `undefined` or an error.

**Cause:** The sandbox strips all non-deterministic and dangerous APIs. This is working as intended.

**Note:** Contracts should use `xchain.getBlockTimestamp()` instead of `Date`, `xchain.math.*` instead of native arithmetic operators, and `xchain.log()` instead of `console.log`.

### State value rejected

**Symptoms:** Contract execution fails with "state value cannot be null or undefined", "state value cannot be NaN or Infinity", "state value must be JSON-serializable", or "state value exceeds max size".

**Fix:** Ensure all values passed to `xchain.state.set()` are non-null, finite, JSON-serializable, and under 64 KB when serialized. Use `xchain.state.delete()` to remove keys instead of setting to null.

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
