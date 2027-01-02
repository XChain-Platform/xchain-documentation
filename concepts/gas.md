<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# Gas and Fees

XChain uses a unified gas-based fee system. All protocol fees are expressed in **gas units**, converted to XCHAIN via a single GAS_PRICE parameter, and paid in one of two ways. You pay with the coin you already have; you never have to get XCHAIN for ordinary actions. One exception today: on Bitcoin, using a token with a guard needs 2 XCHAIN in your balance for the guard's gas (see [Controller-Bound Tokens](../protocol/controller-bound-tokens.md#gas)).

- **In the native coin.** This works on every chain: BTC, LTC or DOGE, via oracle price conversion.
- **From an XCHAIN balance.** This works on BTC, and on DOGE since its [start block](../protocol/flag-days.md#january-update-start-blocks). LTC has passed its start block too, but on mainnet it has no XCHAIN token yet, so pay there in native coin.

## Checking the fee before signing

Choose a payment mode before signing. Use the [explorer fee API](../components/explorer/api.md#native-coin-fee-explorer-proxy) for `feeschedule`, `preflight` and exact native quotes. Send `feeMode` and, when available, the transaction's `feeOutputs`. On LTC/DOGE, from `feeModeRequiredHeight`, `feeOutputs` overrides `feeMode`.

Shortly before the start block (24 blocks on Litecoin, 60 on Dogecoin), tell preflight how you will pay when XCHAIN exists. Send `feeMode` or the transaction's `feeOutputs`. These block counts do not promise one hour on the clock. A silent request returns `feeModeNeeded: true` and names the fee where known. Ask again with the chosen mode. An explicit `xchain` request is still refused before activation. Native payment stays valid. Quotes judge the tip, so the schedule can report XCHAIN unavailable at H-1 even though a transaction mined at H can use it.

Without XCHAIN, contract fee notices begin one hour of target blocks before the contract-fee start block. They name `contractCoinFeeStartHeight` and require native payment or an exact quote. A missing or stale oracle price prevents a native quote. A batch that only creates tokens is quoted as before.

## Fee Conversion Paths

**Native coin payment (all chains):**
```mermaid
flowchart LR
    GC["gas cost"] --> GP["GAS_PRICE"] --> XA["XCHAIN amount"] --> XU["XCHAIN/USD oracle"] --> USD["USD"] --> UC["USD/coin oracle"] --> NC["native coin"]
```

**XCHAIN balance payment (BTC, and LTC/DOGE from their start blocks when XCHAIN exists):**
```mermaid
flowchart LR
    GC2["gas cost"] --> GP2["GAS_PRICE"] --> XA2["XCHAIN amount"] --> DB["debit from user's<br>XCHAIN balance"]
```

To pay in coin, add an output to the fee address. Without one, Bitcoin takes the fee from your XCHAIN. From `XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION`, LTC and DOGE also debit XCHAIN when the token exists on that chain. Otherwise a fee-bearing action needs the native output. The source must hold enough XCHAIN when that balance pays. If the balance is too low, the action is invalid (`insufficient funds (FEE)`), and the miner fee is still spent. A zero-fee action needs no fee output. See [start blocks](../protocol/flag-days.md#january-update-start-blocks).

On a chain that has no XCHAIN token, deploying or calling a contract also costs a fee, paid in that chain's coin, from the chain's start block (`CONTRACT_COIN_FEE_ACTIVATION`). This covers inline DEPLOY, upload carriers, assembly and EXECUTE. Pay the quoted native fee. Once XCHAIN exists, the ordinary payment-mode rule applies immediately. Calls the protocol makes itself stay free.

Top-level `EXECUTE` has a native-payment exception under
`EXECUTE_NATIVE_METERED_GAS_ACTIVATION`. Before the gate, its native output pays only the
`VM_EXECUTE_BASE` price while the call may run to the protocol ceiling. From the gate, the output
buys the call's gas budget: whole paid gas units, floored at the base and capped at 1,000,000. Work
beyond that budget fails out of gas and the fee output is kept. There is no top-level gas-budget
field on the wire. The XCHAIN-balance lane still settles actual metered gas. See
[EXECUTE](../protocol/actions/execute.md#top-level-gas-budget-and-fees).

The purchased budget is decided by the block where the call is mined, using that block's oracle
price. It is not locked to the block used for an earlier quote. If the price moves, a cached fee
output can buy less gas and an exhausted call still forfeits the native fee. Get a fresh exact quote
with `feequoteexact` near the expected mining height and rebuild the fee output before broadcast.
Inside a native-paid `BATCH`, only the native output for the `EXECUTE` sub-command's 0.01 XCHAIN base fee
is credited to the call, which buys 1,052 gas under the current tolerance arithmetic even when the
transaction carries a larger fee. Send any larger contract call as a standalone `EXECUTE`. The rule
applies to native payment on BTC, LTC, and DOGE from mainnet block 0, and on testnet from BTC 169381,
LTC 5206635, and DOGE 68222171. Calls paid from an XCHAIN balance are not subject to this native-payment cap.

The fee destination address is the per-network `ADDRESS.FEE_DESTINATION` value from the bundled coin registry (pinned per coin and network). On testnet and regtest it can be redirected at runtime with the `XCHAIN_FEE_DESTINATION_<COIN>_<NETWORK>` environment variable (e.g. `XCHAIN_FEE_DESTINATION_DOGE_TESTNET`); on mainnet the override is ignored with a warning, because fee acceptance is consensus-relevant and must not depend on operator environment. If the registry value were the unset placeholder, native-coin fee detection would be disabled and the indexer would fall back to XCHAIN-balance deduction where that lane is open, or reject a fee-bearing action.

## GAS_PRICE

| Parameter | Value | Notes |
|---|---|---|
| **GAS_PRICE** | 0.00001 XCHAIN/gas | Pinned in the bundled coin registry. Single lever to scale all fees. |
| **FEE_PAYMENT_MODE** | `xchain` or `native` (per chain) | Static chain default. It does not say whether XCHAIN payment is open at this height. Read `xchainFeeAccepted` and `feeModes` from `GET /{COIN}/api/feeschedule`. |

**Anchor:** ISSUE = 100,000 gas = 1.0 XCHAIN at initial GAS_PRICE.

## Complete Fee Schedule

### Platform Action Fees

| Action | Gas Cost | XCHAIN (initial) | Notes |
|---|---|---|---|
| **ISSUE** | 100,000 | 1.0 | Same on all chains |
| **Sub-token ISSUE** | 50,000 | 0.5 | Half of ISSUE |
| **ORDER/DISPENSER/SWAP expiration** | 550/day | ~0.0055/day | 90-day free period |
| **Ownership-escrow premium** | 50,000 | 0.5 | ORDER/SWAP/DISPENSER **create** that gives ownership; flat, charged on top of the expiration fee and not covered by the free period |
| **AIRDROP** | 100/recipient | 0.001/recipient | 1,000 recipients = 1 XCHAIN |
| **DIVIDEND** | 100/recipient | 0.001/recipient | Same as AIRDROP |
| **SWEEP base** (`SWEEP_BASE`) | 5,000 | 0.05 | Flat, charged once per SWEEP. Sized so the smallest sweep still buys a native-coin fee output above the chain's dust threshold. Priced this way from the `UNIFIED_FEES_SWEEP_CALLBACK` gate; see [Flag-Day Values](../protocol/flag-days.md) for where that gate stands on each network, and [SWEEP](../protocol/actions/sweep.md) for what the earlier pricing was |
| **SWEEP per item** (`SWEEP_PER_ITEM`) | 100/item | 0.001/item | One item is one swept balance, one closed order/swap/dispenser escrow, or one transferred ownership. Same gate as the base |
| **CALLBACK base** (`CALLBACK_BASE`) | 5,000 | 0.05 | Flat, charged once per CALLBACK, same dust-threshold reasoning and same gate as `SWEEP_BASE` |
| **CALLBACK per recipient** (`CALLBACK_PER_RECIPIENT`) | 100/recipient | 0.001/recipient | AIRDROP/DIVIDEND per-recipient parity. Same gate as the base |
| **XBRIDGE lock/burn** (`XBRIDGE_BASE`) | 5,000 | 0.05 | Flat, charged once per user-broadcast lock (v0, v3) or burn (v1, v4), whatever the amount. Sized at `SWEEP_BASE` so the smallest bridge action on LTC/DOGE still buys a native-coin fee output above the dust threshold. The system-injected settle legs (v2, v5) pay nothing. Applies only from the chain's `XCHAIN_BRIDGE_ACTIVATION` (v0 to v2) or `TOKEN_BRIDGE_ACTIVATION` (v3 to v5) height; see [XBRIDGE](../protocol/actions/xbridge.md). New locks are closed on mainnet and testnet from release 1.0.13 on |
| **LIST share** (`LIST_SHARE`) | 100,000 | 1.0 | Flat, charged once per LIST SHARE (`VERSION 2`); on par with ISSUE. Applies only from the chain's `LIST_SHARE_ACTIVATION` height; see [LIST](../protocol/actions/list.md#rules) |
| **LIST shared-edit base** (`LIST_SHARED_EDIT_BASE`) | 5,000 | 0.05 | Flat, charged once per edit of a shared list: a format 1 add or remove edit, or a format 5 SET META from `LIST_META_ACTIVATION`. Sized at `SWEEP_BASE` so the smallest shared edit still buys a native-coin fee output above the dust threshold on LTC/DOGE. Creating a list, editing a local list and TRANSFER (`VERSION 3`) pay nothing. Same gate as `LIST_SHARE` |
| **LIST shared-edit per item** (`LIST_SHARED_EDIT_PER_ITEM`) | 100/item | 0.001/item | Per item a format 1 edit of a shared list actually adds or removes; format 5 pays no per-item fee. Same gate as `LIST_SHARE` |
| **BET feed creation** (`BET_FEED_PER_DAY`) | 550/day | ~0.0055/day | Duration-metered on the feed's full life, with the same 90-day free period as the expiration fee, but under its own schedule key so the two families can be repriced independently. Genesis-active on every chain and network |
| **BET place** (`BET_PER_CREDIT`) | 100/bet | 0.001/bet | Pre-funds the bet's single terminal credit at place time, which is what makes the system-injected expiry pass free. Resolve and cancel are free by design |

### VM Fees

| Operation | Gas Cost | XCHAIN (initial) | Notes |
|---|---|---|---|
| **EXECUTE base fee** | 1,000 | 0.01 | Minimum to invoke any contract |
| **DEPLOY base fee** | 100,000 | 1.0 | Permanent state: on par with ISSUE |
| **DEPLOY per byte** | 10 | None | Inline deploys bill each decoded source byte. Chunked deploys bill each base64 character in every carrier's `CODE_PART`, about 13.3 gas per source byte. 64KB source max |
| **DEPLOY source price** | 1 for each 16 tokens, 14 more for each past 6,144 | None | Only where the [VM allocation-meter gate](../protocol/flag-days.md#vm-allocation-meter-height-gate) is active, for a contract without a constructor. A constructor's run pays it itself, as every EXECUTE does |
| **State read** | 100 | 0.001 | Single indexed DB lookup |
| **State write** | 200 | 0.002 | 2x read |
| **State delete** | 100 | 0.001 | Same as read |
| **Oracle read** | 100 | 0.001 | Same as state read |
| **Cross-chain read** | 100 | 0.001 | Cross-chain state read (same cost as local state read) |
| **Action emission** | 500 | 0.005 | Anti-spam for emitted actions |
| **Attestation request** | 5,000 | 0.05 | Covers off-chain data request overhead (`attestation.request`) |
| **Cross-chain call request** | 2,000 | 0.02 | Additional fee on top of action emission for `emit.crossExecute()`; the federation relay work. The call also pre-pays its remote `gasLimit` plus the cross-chain callback ceiling, with no refund of unused remote gas |
| **Cross-chain callback ceiling** | 20,000 | 0.2 | Fixed gas ceiling the result/expiry callback runs against on the source chain, pre-paid at `emit.crossExecute()` time |
| **Computation** | 1 per metered unit | None | AST-based metering: the VM parses source with acorn and injects charges for control flow, calls and selected size-dependent operations |
| **Controller-guard ceiling** (`VM_GUARD_GAS_CEILING`) | 200,000 | 2.0 | Fixed ceiling the controller guard runs against on every chain, billed against `SOURCE` from the `CONTROLLER_GUARD` flag day. On BTC the full ceiling fee is reserved up front; on other chains no reservation is taken and the charge is capped at `SOURCE`'s `XCHAIN` balance, so it can be zero (see [Controller-Bound Tokens](../protocol/controller-bound-tokens.md#gas)). Consensus-critical: it is committed into the ledger and contract hashes, so an indexer whose schedule omits or mistypes it throws at the guard-fee site rather than billing a phantom default |

String concatenation, template literals, spread and gated destructuring-rest operations are routed through metered helpers. The helpers charge for result growth or copied elements; legacy growth-based charges apply only after a 256-unit threshold, while activated per-element rules can charge from the first element. See [AST-Based Gas Metering](../components/vm/architecture.md#ast-based-gas-metering) for the transform order and activation links.

> **Indexed `for` loops are charged twice per iteration.** The gas meter injects a control-flow charge at the top of the loop body and a second charge into the update expression, so a `for` loop of N iterations costs `2 × N` computation gas. `while`, `do-while`, `for-in`, and `for-of` loops have no update expression and cost 1 per iteration. Account for the doubled cost when budgeting a gas ceiling for contracts that use indexed `for` loops.

### Hard Caps (Primary Spam Deterrent)

- Max 50 emitted actions per VM run and 100 accepted emission attempts per transaction
- Per-block ordinary contract work: BTC 100,000,000, LTC 25,000,000, DOGE 10,000,000 work units
- Work charged per top-level run: 60,000 + settled billed gas + 40,000 per accepted emission attempt
- Emitted VOTE options and selections add 3,000 units each. An emitted ORDER adds 60 units per
  candidate or fill read. Its first settled fill is covered by the emission base; each additional
  settled fill adds 15,000 units
- A contract payment adds 6,600 units for every dispenser that could serve it. User payments have no such limit
- Max 10,000 state keys per contract
- Max 64KB state value per key
- 120-second wall-clock safety-net timeout per execution (see [Execution Termination](#execution-termination); the gas ceiling is the primary limit and halts normal contracts in well under 1 second). It is a host fault, never a result. Where [allocations are not charged](../protocol/flag-days.md#vm-allocation-meter-height-gate) it is 30 seconds
- 512MB memory limit per isolate, with prices set so that gas runs out first (8MB where [allocations are not charged](../protocol/flag-days.md#vm-allocation-meter-height-gate))
- Max 64KB contract code size

A contract must load within 250,000 gas when it is published. A contract being bound as a token or
address controller must load within the controller ceiling of 200,000 gas.

The block-work limit is separate from per-call gas. Ordinary admission keeps 5,320,000 units free
for a call's largest possible synchronous subtree. An `EXECUTE` method or controller guard is
refused before its contract code starts when that reservation does not fit. For a `DEPLOY`, the
load and manifest VM probes run before constructor admission; `invalid: BLOCK_LIMIT` prevents the
constructor run, so no usable contract is published; only a record of the refused deployment is kept. See
[EXECUTE](../protocol/actions/execute.md#per-block-contract-work) for payment and retry behavior.

When `STATE_KEY_STORABLE_ACTIVATION` is active (testnet at the arm listed in [Flag-Day Values](../protocol/flag-days.md), regtest from genesis, and mainnet from genesis), `state.set()` also refuses keys longer than 256 UTF-16 units or containing a code point above U+FFFF; `state.delete()` is unchanged.

### Execution Termination

Contract execution is bounded by two independent mechanisms operating at different tiers:

1. **Gas exhaustion (primary).** AST-injected charges cover control flow, calls and selected size-dependent operations, and host operations such as state reads/writes, oracle reads and action emissions charge the same VM gas tracker. `isolated-vm` supplies the sandbox, memory limit and wall-clock timeout; it does not meter instructions. When a contract's gas budget is depleted, execution halts immediately. This is the enforced limit that governs the common case: a normally-behaving contract terminates here, typically in well under 1 second of wall-clock time. Gas is the spam and resource-abuse deterrent, see the Hard Caps and fee schedule above.

2. **Wall-clock timeout (secondary safety net).** A wall-clock limit backstops gas metering: 120 seconds where allocations are charged, as on mainnet today, and 30 seconds elsewhere. It only fires when the gas ceiling fails to terminate execution in real time, for example, a contract engineered to maximize wall-clock time per unit of gas (calling host operations that are cheap in gas terms but slow in wall-clock terms). Under normal operation this limit is never reached; it exists solely to guarantee an execution cannot run unbounded if gas accounting is somehow outpaced.

The value is deliberately generous so that legitimate contracts are never killed prematurely on slower hardware (e.g. regtest machines), leaving the gas ceiling to enforce the practical limit.

Where [allocations are charged](../protocol/flag-days.md#vm-allocation-meter-height-gate), native steps are charged for the work they do, so the slowest program known spends the full gas ceiling in under 3 seconds of an ordinary x86-64 core. A run that still reaches the wall clock there, set at 120 seconds, stores no result: the indexer stops at the block and tries it again.

### Expiration Free Period

The free period covers the **duration** fee only. The first 90 days of any ORDER/DISPENSER/SWAP are free; fees only apply to days beyond 90:
- 90-day order (default), giving a balance: **0 gas** (free)
- 180-day order: 49,500 gas (0.495 XCHAIN)
- 365-day order: 151,250 gas (~1.51 XCHAIN)

A create that gives **ownership** still pays the flat 50,000-gas ownership-escrow premium above, so an ownership listing inside the free window costs 0.5 XCHAIN rather than nothing.

### Example Costs (at GAS_PRICE = 0.00001, XCHAIN = $1)

| Scenario | Gas | XCHAIN | USD |
|---|---|---|---|
| ISSUE a token | 100,000 | 1.0 | $1.00 |
| 90-day ORDER (default) | 0 | 0 | $0 |
| 90-day ORDER giving ownership | 50,000 | 0.5 | $0.50 |
| 1-year ORDER | 151,250 | ~1.51 | $1.51 |
| AIRDROP to 1,000 recipients | 100,000 | 1.0 | $1.00 |
| Simple contract call | ~2,600 | 0.026 | $0.026 |
| Deploy 10KB contract inline (10,000 decoded source bytes) | 200,000 | 2.0 | $2.00 |
| Deploy 10KB contract chunked (13,336 base64 carrier characters) | 233,360 | ~2.33 | ~$2.33 |

Inline deployment gas is `VM_DEPLOY_BASE + decoded_source_bytes * VM_DEPLOY_PER_BYTE`. Chunked deployment gas is `VM_DEPLOY_BASE + total_base64_CODE_PART_characters * VM_DEPLOY_PER_BYTE`, plus constructor gas in either case. See the [DEPLOY carrier gas rule](../protocol/actions/deploy.md#chunk-carrier-rules-v4).

## Fee Collection and Distribution

Fees can be paid two ways. **Native-coin fees** (BTC/LTC/DOGE) are collected at the per-chain **fee destination address**. **XCHAIN-balance fees** are routed by the ADDRESS action's `FEE_PREFERENCE` field. The gas for `EXECUTE` and `DEPLOY` is the exception: paid from an XCHAIN balance, it follows the destroy route whatever the preference. For all other fees:

| Bucket | `FEE_PREFERENCE` | Purpose |
|---|---|---|
| Default disposition | `0` | Same effect as omitting the field: treated as protocol development |
| Destroy (burn) | `1` | On BTC, removes XCHAIN from supply. On LTC/DOGE from the XCHAIN fee gate, credits the chain's burn address without lowering shadow supply. |
| Protocol Development | `2` (default) | Funds ongoing platform development |

The accepted set is `{0, 1, 2}`, following the indexer's `validValues` for the field. A community-development bucket (`3`) has been discussed but is not accepted by consensus, so an ADDRESS action carrying a `3` indexes invalid; see [ADDRESS](../protocol/actions/address.md).

Destroyed fees on LTC and DOGE stay in the chain's burn address because their XCHAIN backs coins locked on BTC. Donated fees go to the chain's protocol-development address. Native payments go to the fee destination.

## The XCHAIN Token

XCHAIN is a standard XChain token issued via ISSUE on the **BTC chain only**; it is never natively issued on LTC or DOGE, and the ticker is reserved (case-folded) on all chains to prevent unauthorized issuance. The [token bridge](./token-bridge.md) gives XCHAIN a real, provably-backed **shadow balance** on LTC and DOGE (lock on BTC into a protocol-owned escrow, mint a matching amount on the other chain), so XCHAIN can be held and spent on a chain where that balance exists (on mainnet that is DOGE, not LTC yet), but supply, the mint cap and the price reference all still live on BTC alone; a foreign chain's supply is a shadow of the BTC escrow, never a second, independent mint, and from a chain's start block an XCHAIN balance can pay fees there when that shadow token exists. See [Cross-Chain Bridge](../protocol/xchain-bridge.md) for the full mechanism.

**Genesis cap, zero pre-mint.** XCHAIN starts with `MAX_SUPPLY` set to 100,000,000 (8 decimals), but the genesis `ISSUE` carries no `MINT_SUPPLY`, so supply starts at zero. The cap limits supply outstanding at one time, and `LOCK_MAX_SUPPLY` has frozen it since December 31, 2026 (Bitcoin block 982,482). Genesis sets no supply locks: until the two mint locks are set, burns reopen room that public `MINT`s can refill, and the GAS owner can issue `MINT_SUPPLY`. The public mint ends when all 29,000,000 are taken, or at Bitcoin block 991,131. The launch plan becomes permanent only after `LOCK_MINT_SUPPLY` closes owner issuance and `LOCK_MINT` closes public minting when the public mint ends. Once all three locks are visible on the token record, fee burns can only lower supply. The genesis allocation itself is in the [white paper](../whitepaper.md#133-genesis-and-fair-launch).

**Validator rewards** are paid from a dedicated, pre-funded **reward pool address**. Never by minting. The pool was seeded by the operator before launch (Gate 5 of the [XCHAIN Genesis](../operations/xchain-genesis.md) runbook, since supply is zero at genesis) and is topped up manually over time. When the pool cannot cover a pending reward, the `COLLECT` is rejected and the reward stays claimable until the pool is replenished (see [COLLECT](../protocol/actions/collect.md)).

XCHAIN's value is driven by:
- **Staking demand**: validators must stake XCHAIN to qualify for capabilities, from 500 for `oracle_publish` up to 5,000 for `cross_chain` (see [capability stake floors](../getting-started/running-a-validator.md#capabilities-and-their-stake-floors))
- **Planned locked supply**: the cap is frozen, and the launch plan closes both minting paths with the two mint locks above; rewards are paid from a finite pool, and the burn bucket is deflationary after those locks are set

## Oracle Price Validation

When a user pays a fee in native coin, the indexer validates the payment against the decentralized oracle:

1. Calculate expected native coin amount: `gas × GAS_PRICE → XCHAIN → USD → native coin`
2. Check the transaction output to the fee destination address
3. Check that the paid amount is at least 95% of the expected amount. Less is refused; anything paid above the expected amount is accepted and not returned
4. Record the fee with the oracle round reference

The 5% margin accounts for price movement between transaction creation and confirmation.

> **Operator note (price source):** This validation reads `price_snapshots` / `oracle_prices` from
> the configured hub DB (`HUB_DB_HOST` / `HUB_DB_NAME`), or, when those are unset, from the indexer's
> own database. The local-DB fallback is correct only for a single-host node whose local DB holds the
> synced hub copy. To prevent a distributed node from silently valuing fees against stale or empty
> local price data (a consensus-divergence risk), a **mainnet** indexer fails closed at startup unless
> either the hub DB is configured or `INDEXER_ALLOW_LOCAL_PRICE_SOURCE=true` explicitly acknowledges an
> intentional single-host setup. testnet/regtest only log a warning. See the
> [indexer configuration reference](../components/indexer/configuration.md#hub-db-price-source).

### Native-coin fees are non-refundable

A native-coin fee is a real on-chain output paying the fee destination, settled in the same transaction
as the action. If the action then fails validation (e.g. the ticker is already taken, the parameters are
invalid, or the fee is underpaid), the indexer marks the action invalid but **cannot refund the
native coin**; it is already final on-chain and is forfeited to the fee destination. This differs from
XCHAIN-balance fees, which are only debited when the action succeeds. Clients (wallet/SDK) should
pre-validate an action and confirm the fee amount against the current oracle price **before** broadcasting
with a native-coin fee, so users never pay for an action that will fail.

For a large action that the encoder splits across a P2SH commit + reveal transaction pair, place the
native-coin fee output on the commit (first) transaction. The commit is never mined after the reveal
(the reveal spends it, so the commit sits in an earlier block or earlier in the same block), so the
fee is fully received before the action is processed; the decoder
attributes the commit's fee output to the reveal action.

Do not add a fee-destination output to the reveal. The decoder records it at its on-chain
output index, before attributed commit outputs, so it is selected instead of the commit fee
and can make an otherwise sufficient fee fail.

### Client pre-validation (sizing the fee + refusing doomed transactions)

Because a native-coin fee is forfeited if the action fails, clients should never broadcast one
they can't price. The indexer exposes a read-only pre-flight that computes the fee against current
chain state + current oracle prices **without persisting anything**, surfaced publicly through the
explorer (the indexer itself is not internet-facing):

- **`GET /{COIN}/api/feequote`**: query params `action`, `params` (pipe-delimited wire params,
  without the ACTION name), `source`, and optional `feeOutputSats`. Returns:

  ```json
  {
    "supported": true, "valid": true, "error": null,
    "status": "valid", "validated": true,
    "xchainFee": "1.00000000",
    "requiredFeeNative": "0.00002000", "requiredFeeSats": 2000,
    "minAcceptable": "0.00001900", "maxAcceptable": "0.00002200",
    "feeDestination": "<address>", "oracleRound": 42,
    "toleranceMin": "0.95000000", "toleranceMax": "1.10000000"
  }
  ```

  The quote runs the REAL action handler inside a forced-rollback dry-run, so `valid` is the
  handler's own verdict against current chain state and the fee is the handler's own number.
  `supported: false` means the action is not quotable here: native fees are not enabled on the
  chain, the action is `XEXEC` (which is never wallet-broadcast), the action is `BATCH` on BTC,
  or a `BATCH` on LTC/DOGE contains a sub-command the public quote cannot safely run. For the
  last case, `deniedSubAction` names the offending sub-command.
  `valid: null` is the third answer for `DEPLOY`, which is priced straight from the gas schedule
  without running caller-supplied code. For top-level `EXECUTE` before
  `EXECUTE_NATIVE_METERED_GAS_ACTIVATION`, the native quote is likewise the static base price. From
  that gate, public `feequote` refuses `EXECUTE` without running the VM or returning a fee amount;
  clients configured with an explorer exact-quote URL follow that refusal to the rate-limited
  `GET /{COIN}/api/feequoteexact` route. The exact route uses a rollback-only dry-run gas estimate,
  adds a fixed safety margin, floors the result at `VM_EXECUTE_BASE`, caps it at the 1,000,000
  protocol ceiling, and converts that budget into `requiredFeeSats`. Field names that expose
  estimate details are not a protocol contract; clients size the output from `requiredFeeSats`.
  Because the mined block decides how much gas that output buys, clients should take this exact quote
  near the expected mining height and discard it after a price change.
  For native payment on LTC/DOGE, a `BATCH` is quoted from one in-order
  dry-run of its exact wire. Each sub-command is priced against the state left by earlier ones,
  and `requiredFeeSats` clears the batch's in-order `minAcceptable`. An `EXECUTE` sub-command is
  allowed only from `EXECUTE_NATIVE_METERED_GAS_ACTIVATION`, but at execution it still receives only
  its base-fee share and therefore only 1,052 gas, regardless of the batch's larger total fee. A
  larger call must be a standalone `EXECUTE`. `DEPLOY`, `XEXEC`, nested `BATCH`,
  `ATTEST`, `VOTE`, and `XCALL` sub-commands remain forbidden.
  `valid: false` carries the handler's reason verbatim in `error`/`status`: an oracle price that
  is missing/stale, a supplied `feeOutputSats` below the acceptance floor, or the action itself
  being one the chain would reject (insufficient balance, taken ticker, expired order, ...), which
  would forfeit the native fee if broadcast. A rare `busy: true` + `retryable: true` response
  means the quote queue is momentarily full; retry. A client sizes its `FEE_DESTINATION` output
  to `requiredFeeSats`.

- **`GET /{COIN}/api/feeschedule`**: the gas schedule, GAS_PRICE, tolerance band, fee destination,
  and the latest XCHAIN/USD + COIN/USD oracle prices (with a freshness flag) for display / rough
  estimates.

The `xchain-sdk` wraps this: `sdk.quoteNativeFee(actionData, { source })` returns the quote, and
`sdk.estimateFees(actionData, { payFeeInNativeCoin: true, ... })` calls the quote, sizes the
`FEE_DESTINATION` output via the encoder's `customOutputs`, and **throws** rather than build a
transaction that can't be priced. The `xchain-wallet` enforces the same gate at its broadcast
chokepoint and warns the user that a native-coin fee is forfeited if the transaction is rejected.

> The public preflight covers non-VM actions, with the native-paid `BATCH`
> exception described below. SEND,
> edits, AIRDROP, DIVIDEND and the rest are quoted by the real handler, including failure
> reasons a fee estimator could never see (insufficient balance, taken ticker, ...). `DEPLOY` gets
> a static fee but no verdict; native top-level `EXECUTE` uses the gated pricing described above.
> `XEXEC` gets neither. `BATCH` gets an in-order native quote on LTC/DOGE but remains refused on BTC.
> Native payment remains available on every chain. XCHAIN payment follows the chain's start block
> and token availability. Seeing a fee does not mean the contract call will succeed. An LTC/DOGE `BATCH` may contain `EXECUTE` only from
> `EXECUTE_NATIVE_METERED_GAS_ACTIVATION`; a forbidden sub-command refuses the quote and is named
> in `deniedSubAction`.

## Changing Fees

Fee parameters are consensus-critical: they feed block-hashed state, so the indexer reads them only from the bundled per-chain registry and ignores any hub configuration row that disagrees (the hub logs it as inert). Live governance voting does not move them. A change ships as a coordinated release and activates fleet-wide at a flag-day height.

| Parameter | Effect of a change |
|---|---|
| **GAS_PRICE** | Scales all fees proportionally |
| **Individual gas costs** | Fine-tune specific action costs |
| **Tolerance band** | Adjusts the fee validation window |
| **Free period** | Adjusts expiration fee free days |

---

*See also: [Tokens](./tokens.md) | [Ledger](./ledger.md) | [Smart Contracts](./smart-contracts.md) | [Cross-Chain](./cross-chain.md)*

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
