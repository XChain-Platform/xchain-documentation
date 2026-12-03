<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# Build a Stakeable Contract

A stakeable contract is a smart contract that anyone can lock tokens against. The contract's own code decides what locking up tokens unlocks for the staker (access, voting weight, a yield, a seat in some game) and the contract can slash any staker's locked tokens at any time according to rules you (the contract author) defined. The protocol handles bookkeeping, cooldown periods, and routing slashed tokens to a destination you set at deploy time.

Contract staking is a **general-purpose developer primitive**. It is separate from the network's own validator staking; the two systems share no state. Any contract on **Bitcoin, Litecoin, or Dogecoin** can be stakeable.

This tutorial walks through deploying a stakeable contract, locking tokens against it, reading and slashing stakes from inside the contract, and unstaking. It assumes you have already worked through [build-your-first-token.md](build-your-first-token.md) and ideally also [smart-contract-development.md](smart-contract-development.md).

---

## Prerequisites

- SDK connected to a regtest or testnet stack (see [regtest-development.md](regtest-development.md))
- A token you control with enough supply for stakers to lock up: `MYTOKEN` in the examples below. If you don't have one yet, issue one now.
- Two funded addresses: the **contract author** (who will deploy) and at least one **staker** (who will lock tokens against the contract).
- Enough native coin on the deploying chain to cover transaction fees.

---

## Step 1: Decide What Staking Means For Your Contract

Before writing code, pin down four things:

1. **What does staking unlock?** Access to a method? A seat in a game? Eligibility to claim a reward? Voting weight? The protocol doesn't enforce any of this, your contract's code does.
2. **What gets slashed, and by whom?** Slashing is unilateral; only your contract can slash its own stakers. Decide what behaviors trigger a slash and how much.
3. **What is the cooldown period?** When a staker calls `UNSTAKE`, their tokens are not returned immediately. You set the cooldown in **blocks** (any value from 1 to 100,000) at deploy time. This is **permanent**; it cannot be changed later. For a contract that slashes or makes access or voting decisions from stake, use at least the activation delay of every chain where it will run; [Step 6](#step-6-unstake) explains the shorter-cooldown edge case.
4. **Where do slashed tokens go?** Either a specific on-chain address (a treasury, a community pool, a reward sink) or the literal sentinel `BURN`, which routes to the chain's configured burn address. Also **permanent** at deploy time.

Stakers will read both of those settings before they decide to lock anything up. Design them to be defensible.

---

## Step 2: Write the Contract

Stakeable contracts use the same JavaScript runtime as any other XChain smart contract. The extra surface is the `xchain.contract.*` accessor, which lets a contract read and modify its own stakes.

Here is a small example: a contract whose `getSecret` method reports whether a given signing pubkey has staked at least 100 `MYTOKEN`, and that allows an admin address to slash a misbehaving staker.

```js
// Return true when a >= b exactly, by the sign of the exact subtract ('-0' is zero).
// xchain.math.gt/gte/lt/lte/eq/compare treat values within max(1e-12 relative, 1e-15) as
// equal, so custody, cap and payment guards use this; `a <= b` is isAtLeastExact(xchain, b, a).
// A non-finite difference ('Infinity', '-Infinity', 'NaN') returns false, so the guard fails closed.
function isAtLeastExact(xchain, a, b) {
    var diff = String(xchain.math.subtract(a, b));
    var neg = diff.charAt(0) === '-';
    var nonzero = false;
    for (var i = neg ? 1 : 0; i < diff.length; i++) {
        var c = diff.charAt(i);
        if (c >= '1' && c <= '9') nonzero = true;
        else if (c !== '0' && c !== '.') return false;
    }
    return !(neg && nonzero);
}

module.exports = {
    // Contract identity. `name` and `description` are required at/after the
    // CONTRACT_META_REQUIRED flag day, so a deploy without them is rejected at
    // consensus. Keep them string literals; bump `version` on any source edit.
    meta: {
        name:        'Staked Secret',
        description: 'Reveals a secret to callers whose signing pubkey holds at least 100 MYTOKEN staked against this contract, and lets an admin slash a misbehaving staker.',
        version:     '1.0.0'
    },

    // The constructor MUST be named `initialize`, not `init`; the VM's
    // constructor dispatch looks for that exact method name. Like every
    // other method it is invoked as `initialize(xchain)`, so constructor
    // arguments come from xchain.getInputParam(n), not from a function
    // parameter, the same convention as every other method below.
    initialize: function(xchain) {
        xchain.require(xchain.state.get('admin') === null, 'already initialized');
        var adminAddress = xchain.getInputParam(0);
        xchain.require(adminAddress, 'admin address required');
        // Store the admin's base-chain address in state; slashStaker compares
        // getSourceAddress() against it.
        xchain.state.set('admin', adminAddress);
    },

    // Eligibility lookup on a named stake: does this signing pubkey have
    // >= 100 MYTOKEN locked? The pubkey is caller-supplied, so this is NOT
    // proof the caller controls it (the VM exposes no caller pubkey).
    getSecret: function(xchain) {
        var pubkey = xchain.getInputParam(0);  // staker's 64-hex Ed25519 signing pubkey
        var staked = xchain.contract.getStake(pubkey, 'MYTOKEN');
        if (isAtLeastExact(xchain, staked, '100')) {
            return 'the secret handshake';
        }
        return 'not eligible';
    },

    // How many MYTOKEN are locked across all stakers?
    totalLocked: function(xchain) {
        return xchain.contract.getTotalStaked('MYTOKEN');
    },

    // Top 1000 stakers, sorted descending. Useful for leaderboards.
    leaderboard: function(xchain) {
        return xchain.contract.getStakers('MYTOKEN');
    },

    // Only the admin address can call this. Slashes one staker by a specific
    // amount; slashed tokens go to the deploy-time SLASH_DESTINATION.
    slashStaker: function(xchain) {
        var caller   = xchain.getSourceAddress();  // authenticated caller address, NOT caller-supplied data
        var pubkey   = xchain.getInputParam(0);  // who to slash (signing pubkey)
        var amount   = xchain.getInputParam(1);  // how much
        var admin    = xchain.state.get('admin');

        if (caller !== admin) {
            return 'unauthorized';
        }

        // Malformed values throw here; catch the exception if this method should continue.
        xchain.contract.slash(pubkey, 'MYTOKEN', amount);
        return 'slashed';
    }
};
```

A few things to notice:

- **Initialization is guarded.** `initialize` remains callable through `EXECUTE` after deployment, so its first statement refuses a second call before an attacker can replace the admin.
- **Two identity spaces, and they never mix.** Method callers, admins, and `SLASH_DESTINATION` are **base-chain addresses**; `xchain.getSourceAddress()` returns one. Stakers are identified by their **Ed25519 signing pubkey**, which is what `getStake`, `slash`, and `STAKE v3` are keyed on. Passing a caller address to `getStake` returns `'0'` for every real staker. Because a contract can only authenticate a caller by address, admin identity must be stored as an address, never as a pubkey: the VM exposes no caller-pubkey accessor, so caller-bound stake gating is not expressible.
- The contract reads stakes with `xchain.contract.getStake(pubkey, tick)`. The `pubkey` is the Ed25519 signing key the staker used (passed in via `STAKE v3`). Stakers are identified by pubkey, not by address.
- The threshold uses `isAtLeastExact` because [`xchain.math` comparisons are tolerance-based](../concepts/smart-contracts.md#deterministic-math).
- `xchain.contract.slash(pubkey, tick, amount)` is the *only* way tokens leave a staker's balance other than them calling `UNSTAKE`. It can only target stakers of **this** contract, you cannot slash someone else's contract's stakers.
- `getStakers` returns the top 1000 stakers by amount. If you expect more than 1000, don't design rules that require iterating all of them in one call.

For the full `xchain.contract.*` reference, see [smart-contract-development.md](smart-contract-development.md#contract-targeted-staking-xchaincontract).

---

## Step 3: Deploy the Contract as Stakeable

Use the SDK's `deployStakeableContract` workflow. This is `DEPLOY v1` under the hood: `VERSION: '1'`, with `COOLDOWN_BLOCKS` and `SLASH_DESTINATION` set.

```js
const XChainSDK = require('@dankest-llc/xchain-sdk');
const sdk = new XChainSDK({ hubUrl: 'http://localhost:10000' });

// The source must carry the `meta` block from Step 2: the SDK's pre-flight
// refuses a nameless deploy client-side, before it builds a transaction.
const contractSource = `module.exports = { meta: { /* ... */ }, /* ... the code from Step 2 ... */ };`;

const result = await sdk.workflows.deployStakeableContract(
    AUTHOR_WIF,
    {
        code: contractSource,
        gasLimit: 500000,
        constructorParams: [ADMIN_ADDRESS],      // the admin's base-chain address; read via xchain.getInputParam(0)
        COOLDOWN_BLOCKS: 100,                    // 100 blocks before unstaked tokens are returned
        SLASH_DESTINATION: 'BURN'                // slashed tokens go to the burn address
        // SLASH_DESTINATION can also be a regular address:
        // SLASH_DESTINATION: 'mvThcDEbeqog2aJ7JNj1FefUPaNdYYGqHt'
    },
    []   // no initial deposits in this example; pass [{ tick, quantity }, ...] to seed the contract with funds
);

const contractActionIndex = sdk.workflows.actionIndexOf(result.deploy.indexed);
if (contractActionIndex === undefined || contractActionIndex === null) {
    throw new Error('DEPLOY action_index unavailable; submit with waitForIndexer enabled');
}
console.log('contract action_index:', contractActionIndex);
```

After the DEPLOY v1 confirms, the contract is live and stakeable. Contracts are referenced by their DEPLOY `action_index`. The submit result's `indexed` field is a single action on the WebSocket path and a transaction with an `actions` array on the polling path; `actionIndexOf` handles both shapes. Anyone on the same chain (BTC, LTC, or DOGE) can begin staking against it.

**Key constraints set in stone at deploy time:**

| Field | Bounds | Mutable after deploy? |
|---|---|---|
| `COOLDOWN_BLOCKS` | `[1, 100000]` | No |
| `SLASH_DESTINATION` | Valid address on the deploying chain, or `BURN` | No |
| Contract code | n/a: already immutable for all contracts | No |

Although the protocol accepts the full `COOLDOWN_BLOCKS` range, a value below the chain's activation delay can release tokens before the contract's legacy stake view stops counting them. Contracts that slash or make decisions from stake should set it to at least the largest activation delay on their target chains.

If you set `SLASH_DESTINATION` to an address that is later compromised or lost, those slashed tokens still go there. Choose carefully.

---

## Step 4: Stake Against the Contract

A staker uses `STAKE v3`. The SDK exposes this as `stakeToContract`:

```js
const stakerSession = sdk.session(STAKER_WIF);

// Stake 250 MYTOKEN. signingPubkey is the Ed25519 key the staker will use
// to delegate / unstake / be slashed. It is independent of the staker's
// regular wallet address; generate one per stake.
const stakeResult = await stakerSession.stakeToContract({
    amount:              '250',
    signingPubkey:       STAKER_SIGNING_PUBKEY_HEX,   // 64 hex chars (Ed25519)
    targetContractIndex: contractActionIndex,
    tick:                'MYTOKEN'
});
```

This locks 250 MYTOKEN out of the staker's balance and writes a row in the `contract_stakes` table. Once the action is confirmed (and the per-chain activation delay has elapsed: 6 blocks on BTC, 24 on LTC, 60 on DOGE), `xchain.contract.getStake(pubkey, 'MYTOKEN')` inside the contract will return `'250'` for that staker.

**Stake-and-execute pattern:** if the contract grants access on stake, a staker often wants to call a contract method right after staking. Use `BATCH v0` to bundle `STAKE v3 + EXECUTE v0` into one broadcast so both actions land together and in order. The batch saves a second broadcast; it does not shorten the activation delay, so a bundled EXECUTE still runs before the new stake is visible to the contract.

Compose the two commands with the SDK's [batch builder](./batch-operations.md#the-batch-builder), then submit the resulting `BATCH` from the staker's session so it is paid for and signed by the staker's key. The builder has no `stakeToContract` shortcut, so add the STAKE with `.add('STAKE', ...)` and set `version: '3'` yourself; that is the version that targets a contract rather than validator capability staking.

```js
const targetContractIndex = contractActionIndex;

const batch = await sdk.batch()
    .add('STAKE', {
        version:             '3',                          // contract-targeted stake
        amount:              '250',
        signingPubkey:       STAKER_SIGNING_PUBKEY_HEX,
        targetContractIndex,
        tick:                'MYTOKEN'
    })
    .execute({
        contractActionIndex: targetContractIndex,
        method:              'getSecret',
        params:              [STAKER_SIGNING_PUBKEY_HEX]
    })
    .build();

await stakerSession.submit({ action: 'BATCH', params: { command: batch.fields.COMMAND } });
```

(Note: the activation delay still applies; the stake isn't visible inside the contract until after the per-chain delay (6 blocks on BTC, 24 on LTC, 60 on DOGE) following BATCH confirmation. The EXECUTE will see `getStake(...) === '0'` if it runs in the same block as the STAKE.)

---

## Step 5: Slash a Staker

Calling the `slashStaker` method from the admin address deducts tokens from a specific staker and routes them to the deploy-time `SLASH_DESTINATION`. `ADMIN_WIF` must be the key for the same `ADMIN_ADDRESS` passed as `constructorParams[0]` at deploy time; any other key gets `'unauthorized'`:

```js
const adminSession = sdk.session(ADMIN_WIF);   // key for ADMIN_ADDRESS

await adminSession.execute({
    contractActionIndex: targetContractIndex,
    method: 'slashStaker',
    params: [
        MISBEHAVING_STAKER_PUBKEY,  // who to slash
        '50'                         // how much MYTOKEN
    ]
});
```

A few things to know about slashing:

- **Scope and caller authorization are separate.** A contract can slash only its own stakers, but the accessor does not check who invoked the exported method. The method must authorize the caller itself.
- **Slash reaches active stake first, then cooldown-locked stake.** A staker cannot dodge a slash by initiating an unstake; the protocol pulls from the cooldown queue if the active stake isn't enough.
- **Over-slash is silently capped.** If you ask to slash 100 but the staker only has 30 locked, it slashes 30 without an over-slash error. Malformed pubkey, token or amount arguments throw before a SLASH emission is added. Contract code can catch the exception; an uncaught exception fails the EXECUTE. See [Throws and argument validation](../protocol/contract-staking.md#throws-and-argument-validation).
- **Slash amounts use the token's decimal grid.** Where `SLASH_GRID_ACTIVATION` is active, the indexer floors the amount to the token's decimals. An amount smaller than one base unit deducts nothing, writes no `slash_events` row, and still costs gas. See [Amount precision and flooring](../protocol/contract-staking.md#amount-precision-and-flooring).
- **The destination is permanent.** Slashed tokens go to whatever `SLASH_DESTINATION` you set at deploy time: `BURN` (the chain's burn address), or a regular address.

---

## Step 6: Unstake

When a staker wants their tokens back, they call `UNSTAKE v1`. This **begins** the cooldown; the tokens are not returned immediately. The example below unstakes the whole stake; the action also takes an optional trailing `AMOUNT` to unstake only part of it, leaving the residual staked (see [Partial Unstake](../protocol/actions/unstake.md#partial-unstake-optional-amount)).

```js
await stakerSession.unstakeFromContract({
    signingPubkey:       STAKER_SIGNING_PUBKEY_HEX,
    targetContractIndex: targetContractIndex,
    tick:                'MYTOKEN'
});
```

After this confirms:

Both timers start at the UNSTAKE block and run in parallel (they do **not** run sequentially):

1. The stake row reaches its scheduled deactivation after the per-chain activation delay: 6 blocks on BTC, 24 on LTC, or 60 on DOGE.
2. The locked tokens are credited back after **`COOLDOWN_BLOCKS`**. The funds release at `UNSTAKE block + COOLDOWN_BLOCKS` (`cooldown_end_block`), so the cooldown overlaps the activation delay rather than following it.

When `COOLDOWN_BLOCKS` is at least the activation delay, the contract's stake view becomes `0` at scheduled deactivation and the locked balance remains slashable until release. If the cooldown is shorter, the network's `STAKE_SNAPSHOT_SLASH_WINDOW` rule matters. Where the rule is active, `getStake`, `getTotalStaked`, and `getStakers` stop counting the stake when the tokens are released. Where it is inactive, those methods keep reporting the stake until scheduled deactivation even though a slash after release takes nothing. The unusable interval is `activation delay - cooldown - 1` blocks, when positive. See [Protocol Flag Days](../protocol/flag-days.md) for network activation status.

The full stake lifecycle described above:

```mermaid
stateDiagram-v2
    [*] --> Deployed: DEPLOY v1

    Deployed --> Pending: STAKE v3, locks tokens
    Pending --> Active: activation delay elapses, getStake returns balance

    Active --> Active: slashStaker, slashes active stake first
    Active --> Cooldown: UNSTAKE v1, begins cooldown

    Cooldown --> Cooldown: slashStaker, while tokens remain locked
    Cooldown --> Released: COOLDOWN_BLOCKS elapse, tokens credited back

    Released --> [*]
```

---

## Step 7: Rotate or Revoke the Signing Key (DELEGATE)

A staker can rotate their signing pubkey without un-staking, using `DELEGATE v1`:

```js
await stakerSession.delegateForContract({
    newSigningPubkey:    NEW_STAKER_PUBKEY_HEX,
    targetContractIndex: targetContractIndex,
    tick:                'MYTOKEN'
});
```

After the per-chain activation delay (6 blocks on BTC, 24 on LTC, 60 on DOGE), the old pubkey is retired and the new pubkey owns the stake row: the indexer writes the new key onto the stake rows themselves at that height, so `getStakers()` lists the new pubkey, an `UNSTAKE` names it, and a slash against it debits the stake. Useful for key hygiene without exiting the stake. (Rotations reach the stake rows at and after the `CONTRACT_DELEGATION_MATERIALIZE` flag day; see [Flag Days](../protocol/flag-days.md).)

To revoke a delegated key without replacing it, use `DELEGATE v3`:

```js
await stakerSession.delegate({
    version:             3,
    signingPubkey:       OLD_STAKER_PUBKEY_HEX,
    targetContractIndex: targetContractIndex,
    tick:                'MYTOKEN'
});
```

Once the revoke takes effect, the delegated key stops owning the stake: the stake rows return to the pubkey they were staked with (or to an earlier delegated key that is still active), so a revoked key never keeps appearing as a staker. Delegate a fresh key when you want a different one in its place.

---

## Common Patterns

**Reputation-weighted DAO membership.** Deploy a stakeable contract where each method gates on `getStake(pubkey, 'MYTOKEN') >= threshold`, with `pubkey` supplied as an input param. Members lose voting power when slashed for bad-faith votes.

**Security bond for a service operator.** A service deploys the contract and stakes their own bond against it. Users get paid out of the bond if the service misbehaves; the slashStaker method routes slashed tokens to the affected user's address (via a per-incident `SLASH_DESTINATION` baked into a fresh contract deploy per incident, or via a payout contract method that consumes contract-held funds after a slash).

**Prediction market.** Participants stake against a side of a question. When the outcome resolves, the contract slashes everyone who staked the wrong side and pays out winners from the slashed pool plus the contract's own balance.

**Validator-style services on top of XChain.** A contract runs its own internal validator set (for a sidechain bridge, a relay, a federated oracle) gated by stake. The contract itself decides who can sign on its behalf based on stake weight.

For more examples, see [user-guide/use-cases.md#native-multi-chain-staking](../user-guide/use-cases.md#native-multi-chain-staking).

---

## Read-Through Checklist Before Mainnet

- [ ] You have explicitly chosen `COOLDOWN_BLOCKS`, checked it against the activation delay of every target chain, and verified it matches the behavior you want stakers to commit to. Long cooldowns punish exit; short cooldowns can let bad actors un-stake before consequences land.
- [ ] You have explicitly chosen `SLASH_DESTINATION` and the receiving address (if not `BURN`) is one you control or have publicly committed to in writing.
- [ ] `initialize` refuses a second call before changing admin or accounting state.
- [ ] You have tested the contract end-to-end on regtest (DEPLOY v1 → STAKE v3 → EXECUTE → slash → UNSTAKE v1 → cooldown completion).
- [ ] You have considered what happens if you (the deployer) lose access to your admin key. Slashing pathways gated on admin-only access become permanently unreachable in that case.
- [ ] You have documented the staking rules for prospective stakers in a place they will see *before* they lock tokens up.

---

## Next Steps

- [smart-contract-development.md](smart-contract-development.md): full reference for the `xchain.contract.*` accessor and the rest of the VM API.
- [user-guide/use-cases.md#native-multi-chain-staking](../user-guide/use-cases.md#native-multi-chain-staking): more concrete contract-staking applications.
- [protocol/contract-staking.md](../protocol/contract-staking.md); the protocol-level specification.
- [batch-operations.md](batch-operations.md): bundle STAKE v3 with EXECUTE (or other actions) into a single broadcast.

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
