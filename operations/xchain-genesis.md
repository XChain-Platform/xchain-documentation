<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# XCHAIN Genesis & Reward-Pool Funding

This runbook describes how the XCHAIN gas token comes into existence at the **genesis ledger
bootstrap**, how the operator later opens public minting, and how to seed and maintain the
validator **reward pool**. XCHAIN exists on the **BTC chain only**.

> **This is live.** BTC mainnet genesis activated at block 980,200 with the XCHAIN token
> injected as genesis token #1. The sections below describe the shipped mechanics; the
> operator-facing steps that remain are the launch open-mint and reward-pool management.

## Monetary model (why)

- **Genesis cap, zero-supply bootstrap.** XCHAIN starts with a `MAX_SUPPLY` of 100,000,000 (8
  decimals), and the genesis `ISSUE` carries no `MINT_SUPPLY`, so supply starts at zero. Genesis
  sets none of `LOCK_MAX_SUPPLY`, `LOCK_MINT_SUPPLY`, or `LOCK_MINT`. `LOCK_MAX_SUPPLY` has frozen
  the cap since December 31, 2026 (Bitcoin block 982,482). Until the other two locks are set, owner
  issuance remains open and burns can reopen public-mint headroom.
- **Launch distribution.** Before launch, GAS issues 50,000,000 XCHAIN for the community airdrop,
  1,000,000 for the airdrop to addresses that minted the token named `GAS` on BTNS (the Broadcast
  Token Naming System, unrelated to XChain's GAS address), 15,000,000 to the treasury, and
  5,000,000 to the reward pool. The groups that received the airdrops are listed
  [below](#who-received-the-airdrops). The public mint can add up to 29,000,000 more during a 60-day
  window: 1,000 XCHAIN per mint and per address. It ends when all 29,000,000 are taken, or at
  Bitcoin block 991,131. The genesis airdrop credit path remains disarmed; the airdrop allocations
  are ordinary multi-leg `SEND`s.
  `ISSUE` of XCHAIN stays GAS-only and BTC-only, so only the operator can author the token's caps
  and window, but minting itself is public.
- **Rewards are paid, not minted.** Validator rewards are paid by **debiting a pre-funded reward
  pool address** (`config['ADDRESS']['REWARD']`) and crediting the validator. See
  [COLLECT](../protocol/actions/collect.md) and [GAS](../concepts/gas.md).
- **Manual top-ups.** The pool is a finite balance; the operator refills it with ordinary XCHAIN
  `SEND`s. If it runs dry, `COLLECT` returns `invalid: insufficient reward pool` and validators
  retry after a top-up. No rewards are lost.

## Who received the airdrops

The airdrops have been sent, on Bitcoin and on Dogecoin. The 51,000,000 XCHAIN went to more than 30,000 addresses in seven groups:

| Group | XCHAIN | Who they are |
|---|---|---|
| Holders of XCP and XDP | 34,590,330 | The tokens of Counterparty and Dogeparty |
| Collectors | 7,043,507 | Community list |
| Artists | 6,589,943 | Community list |
| BTNS GAS minters | 1,000,000 | Addresses that minted the token named `GAS` on BTNS |
| Early supporters | 658,155 | Holders of XCHAINPEPE and BLACKBOX |
| Community testers | 630,000 | 63 members of the XChain Telegram channel who helped with the platform |
| BTNS token issuers | 488,065 | People who issued a token on BTNS |

The BTNS GAS minters received the 1,000,000 of their own airdrop. The other six groups received the 50,000,000 of the community airdrop. The [airdrop page](https://xchain.io/airdrop) describes each group.

## How genesis creates the token

The token is **not** created by an operator-broadcast transaction. When an indexer parses the
pinned genesis block, `src/chain/genesis.js` injects a synthetic GAS-signed `ISSUE` as the first
genesis action:

| Parameter | Value | Why |
|---|---|---|
| `TICK` | `XCHAIN` | The reserved gas tick |
| `MAX_SUPPLY` | `100000000` | Current ceiling; not locked at genesis |
| `DECIMALS` | `8` | Editable only while current `SUPPLY` is `0` |
| `MINT_SUPPLY` | empty | The genesis supply starts at 0 |
| owner | GAS address | Only GAS can re-`ISSUE` (tune caps / open the window) |
| `MINT_START_BLOCK` | `999999999` | Far-future sentinel: the token exists but is un-mintable until the operator lowers this |

The same genesis pass replays the Counterparty (BTC) and Dogeparty (DOGE) **asset-name
ownership** snapshots onto the XChain ledger: name reservations only, no balances. Six names are left
out because they are reserved for other chains: BASE, DASH, HBAR, HOOD, HYPE and NEAR. Genesis is
pinned per network in the coin registry (`src/coins/BTC.js` / `DOGE.js`): BTC mainnet block
980,200, DOGE mainnet block 6,498,500, each with a `ledgerHash` (bundled CSV manifest) and
`dumpHash` (bundled state dump) that every indexer verifies. The dumps ship inside the Docker
image. LTC and **all testnets/regtest launch clean** (genesis disabled); regtest can opt in via
the `XCHAIN_GENESIS_BLOCK` / `XCHAIN_GENESIS_LEDGER_HASH` / `XCHAIN_GENESIS_DUMP_HASH` env
overrides.

### Disarmed genesis airdrop path

The genesis pass can credit CP/DP snapshot holders from hash-pinned `address,quantity` CSVs,
but this path stays disabled. The shipped mainnet coin-bundle fields are empty and must remain
empty for launch. The actual 50,000,000 XCHAIN community airdrop is operator-issued before launch,
then sent with wallet CSV multi-send: 40,000,000 on BTC to XCP holders and community lists, and
10,000,000 bridged to the DOGE airdrop source and sent to XDP holders and community lists.
The genesis replay still reserves asset names; it does not allocate these balances.

If this dormant mechanism is ever used on another deployment, arming it is an edit to the coin
bundle, never a per-node environment variable: the bucket set decides how much XCHAIN each
holder mints and which synthetic transaction hash carries the credit, so a node that read it
from its own environment could replay a different ledger than its peers while every other pin
verified clean.

To arm a chain, set all five fields in `src/coins/<COIN>.js` under the network's `genesis`
block, then re-vendor with `xchain-hub/bin/sync-coins.sh` so all ten consumer repos carry the
same bundle:

| Field | Meaning |
|---|---|
| `airdropPaths` | The bucket snapshot files, in any order (the indexer sorts by bucket name before deriving anything) |
| `airdropHashes` | sha256 of each file, index-aligned with `airdropPaths` |
| `airdropAmounts` | XCHAIN funding each bucket, index-aligned with `airdropPaths` |
| `airdropSnapshotBlock` | The height the snapshots were cut at (informational) |
| `airdropSetHash` | sha256 over the canonical `NAME:hash:amount` line per bucket, newline-joined in bucket-name byte-order |

`airdropSetHash` is the one that pins the **set**: the per-file hashes above prove each CSV is
the file you meant, and this proves the buckets, their funding and their derivation order are
the ones the federation agreed on. The indexer verifies it before crediting anyone, halts on a
mismatch, and refuses a mainnet bucket set that carries no such pin. On regtest the same five
values may come from `GENESIS_AIRDROP_PATHS`, `GENESIS_AIRDROP_HASHES`,
`GENESIS_AIRDROP_AMOUNTS`, `GENESIS_AIRDROP_SNAPSHOT_BLOCK` and `GENESIS_AIRDROP_SET_HASH` so
the leg can be rehearsed on a throwaway chain; those variables are ignored on mainnet and
testnet. The set-hash a run computes is printed as `GENESIS: airdrop set-hash <hex>`, which is
how you read the value to pin in the first place.

## Genesis row provenance

Mainnet history starts at the genesis blocks BTC 980200 and DOGE 6498500. At those blocks
150,594 BTC rows and 53,071 DOGE rows carry a `GENESIS-` transaction hash. Those
GENESIS-prefixed rows are synthetic genesis-allocation records, never broadcast on any chain;
they identify indexer-created allocation history rather than on-chain transactions.

Every action the genesis pass injects is synthetic: it has no on-chain transaction, no
`raw_data`, no `source_pubkey` and no outputs, and its source is the GAS address. Each carries a
deterministic `tx_hash` starting `GENESIS-`, so an explorer or an auditor can distinguish a
genesis row from a broadcast transaction by the prefix alone. The digest is sha256 truncated
to 48 hex characters, which keeps the complete synthetic hash inside the transaction index's
64-character unique prefix.

The row constructors and their inputs are:

| Prefix | Constructor | Row provenance | Digest input |
|---|---|---|---|
| `GENESIS-BTC-GAS-` | `injectGasToken()` via `injectProtocolToken()` | The one XCHAIN gas-token `ISSUE`, before the name passes | `BTC\|GAS\|XCHAIN` |
| `GENESIS-<COIN>-P1-` | `runNamePasses()` via `issue(..., 1)` | One `ISSUE` for every name in the pinned Counterparty or Dogeparty manifest; non-GAS leaves transfer to their snapshot owner in this row, while ancestors remain GAS-owned temporarily | `COIN\|1\|TICK` |
| `GENESIS-<COIN>-P2-` | `runNamePasses()` via `issue(..., 2)` | One deferred re-`ISSUE` for every non-GAS-owned ancestor name, in reverse manifest order, with `TRANSFER` set to its snapshot owner | `COIN\|2\|TICK` |
| `GENESIS-<COIN>-A-` | `injectAirdrops()` via `creditIssue()` | One XCHAIN credit per holder and bucket, as an `ISSUE` format 2 carrying `MINT_SUPPLY` and `TRANSFER_SUPPLY`; absent unless the airdrop set is armed | `COIN\|AIRDROP\|BUCKET\|ADDRESS` |

`<COIN>` is `BTC` or `DOGE`. The shipped mainnet airdrop sets are empty, so no `-A-` rows are
included in the current counts. The bundled manifests and genesis-dump metadata give the exact
provenance of the existing synthetic rows:

| Chain | Pass 1: manifest names | Pass 2: ancestor transfers | Gas-token row | `GENESIS-` total |
|---|---:|---:|---:|---:|
| BTC | 147,507 | 3,086 | 1 | 150,594 |
| DOGE | 51,339 | 1,732 | 0 | 53,071 |

Actions of the earlier lineage, which began at BTC 950000 and DOGE 6240000, are not part of
the mainnet history that starts at these genesis blocks. Every later mainnet action is a
non-genesis row on top of these totals.

The authoritative inputs are `data/genesis/BTC-ledger.csv` and
`data/genesis/DOGE-ledger.csv`, pinned by each chain's `ledgerHash`. The independently pinned
`data/genesis/BTC-mainnet-genesis-dump.ndjson.gz` and
`data/genesis/DOGE-mainnet-genesis-dump.ndjson.gz` metadata record 150,594 and 53,071 rows
respectively in each of `actions`, `issues`, `transactions` and `index_transactions`. To audit
a row, select its `GENESIS-` transaction hash, identify its family from the prefix, find the
manifest tick or airdrop holder named by that family, and recompute the digest from the table
above. A reindex must reproduce both the hash and action index; startup rejects a manifest or
dump that differs from its `ledgerHash` or `dumpHash`.

## Gate 5: Prelaunch sequence

Run these stages in order, using only sources pinned for prelaunch admission:

1. GAS issues 50,000,000 XCHAIN into GAS, 15,000,000 to the treasury, and 5,000,000 to
   `config['ADDRESS']['REWARD']`.
2. The treasury sends 25,000 XCHAIN to each of the five validator stake addresses. Each validator
   stakes its 25,000 XCHAIN bond, waits the six-block activation delay, and confirms that federation
   checkpoints and oracle prices flow. Once the first mainnet anchor has landed, add
   `anchor:no-recent-anchor` and `evaluator:rail:latestAnchor` to `XCHAIN_MONITOR_ARM` in the
   mainnet evaluator's unit env and restart that unit, so a stale anchor pages from then
   on.
3. The treasury sends GAS 1 XCHAIN for the bridge fee, then GAS bridges 10,000,000 XCHAIN to
   the DOGE airdrop source.
4. In the last prelaunch day, GAS issues the mint terms: `MAX_MINT=1000`,
   `MINT_ADDRESS_MAX=1000`, `MINT_START_BLOCK` equal to the projected first BTC block at or
   after the launch instant, and `MINT_STOP_BLOCK=MINT_START_BLOCK+8640`. The projection uses
   144 BTC blocks per day, so 8,640 blocks represents 60 days. Any chosen start height must be
   at or above the block carrying this `ISSUE`. The stop height set on mainnet is Bitcoin block
   991,131.
5. GAS multi-sends 40,000,000 XCHAIN to the BTC XCP-holder and community lists. The DOGE
   airdrop source multi-sends 10,000,000 XCHAIN to the DOGE XDP-holder and community lists.
6. GAS issues 1,000,000 XCHAIN more for the BTNS `GAS` minter airdrop, directly to the BTC
   airdrop source. That source bridges the DOGE minters' total to the DOGE airdrop source, and
   each source multi-sends to the minter list of its own chain. The 0.05 XCHAIN bridge fee comes
   out of the 1,000,000. This `ISSUE` leaves the mint terms from step 4 unchanged.
7. Soak the system. Public actions open at the launch activation, and public `MINT`s are then
   bounded by the start and stop heights, `MAX_SUPPLY`, `MAX_MINT`, and `MINT_ADDRESS_MAX`.

After the mint window, GAS sets the two remaining terminal locks: `LOCK_MINT` closes public minting
and `LOCK_MINT_SUPPLY` closes owner issuance. `LOCK_MAX_SUPPLY` is already set. Depending
on public participation, final supply is between 71,000,000 and 100,000,000 XCHAIN. Only after
all three locks are set can fee burns only lower supply.

> **Guard the GAS key like a treasury key.** Until the locks above are set, it authors the mint
> window and caps and can issue `MINT_SUPPLY` to its own address.

## Fees during prelaunch

XCHAIN `ISSUE` edits, `SEND`, and `STAKE` owe no protocol fee when the transaction carries no
`FEE_DESTINATION` output. `XBRIDGE` debits its 0.05 XCHAIN protocol fee from GAS, which is why
the treasury funds GAS before the bridge. Miner fees are still required: BTC for GAS actions
and validator stakes, and DOGE for the airdrop send and anchoring.

## Reward-pool funding

Gate 5 seeds `config['ADDRESS']['REWARD']` with 5,000,000 XCHAIN.

The reward-pool address is keyed (operator-controlled), but its key is **not** needed for normal
operation: `COLLECT` drains it purely through protocol ledger accounting. The key only matters if
you ever need to move funds *out* of the pool manually.

## Step 3: Ongoing top-ups

Refill the pool at any time by sending XCHAIN to the reward-pool address (treasury → pool). No
special action type; a plain `SEND`. The next `COLLECT` immediately sees the higher balance.

```mermaid
stateDiagram-v2
    [*] --> Empty
    Empty --> Funded: Seed, SEND to reward-pool address
    Funded --> Funded: COLLECT drains the pool, validator credited
    Funded --> Depleted: Pool balance reaches zero
    Depleted --> Depleted: COLLECT fails, invalid insufficient reward pool
    Depleted --> Funded: Top-up, SEND replenishes the pool
```

## Verification

1. **Token exists with the right shape**: query the indexer `tokens` table for `tick='XCHAIN'`:
   expect `max_supply = 100000000`, `decimals = 8`, owner = the GAS address, and (pre-launch)
   `supply = 0` with the sentinel `MINT_START_BLOCK`.
2. **Mint gate holds**: before the window opens, a `MINT` of XCHAIN fails
   `invalid: MINT_START_BLOCK`; an `ISSUE` of XCHAIN from any non-GAS address fails.
3. **Genesis pin verified**: indexer startup logs confirm the genesis `ledgerHash`/`dumpHash`
   match the pinned values; a mismatch is a fatal error, not a warning.
4. **Provenance documentation retained**: the row families, derivation counts and source pins
   are the minimum evidence behind the `Genesis row provenance` heading. A repository gate that
   searches only for that heading is a section-presence check and cannot validate the required
   provenance claims. The heading identifies the section, while this bounded content check
   fails if the classification, broadcast status, pinned inputs, row families, counts or
   hash-prefix claims are removed from the section:

   ```bash
   provenance="$(awk '
     /^## Genesis row provenance/ { found = 1 }
     found && seen && /^## / { exit }
     found { print; seen = 1 }
   ' operations/xchain-genesis.md)"
   for required in \
     '## Genesis row provenance' \
     'genesis blocks BTC 980200 and DOGE 6498500' \
     '150,594 BTC rows and 53,071 DOGE rows carry a `GENESIS-` transaction hash' \
     'synthetic genesis-allocation records, never '"broadcast on any chain" \
     'GENESIS-BTC-GAS-' \
     'GENESIS-<COIN>-P1-' \
     'GENESIS-<COIN>-P2-' \
     'GENESIS-<COIN>-A-' \
     '| BTC | 147,507 | 3,086 | 1 | 150,594 |' \
     '| DOGE | 51,339 | 1,732 | 0 | 53,071 |' \
     'data/genesis/BTC-ledger.csv' \
     'data/genesis/DOGE-ledger.csv' \
     'data/genesis/BTC-mainnet-genesis-dump.ndjson.gz' \
     'data/genesis/DOGE-mainnet-genesis-dump.ndjson.gz'
   do
     grep -Fq -- "$required" <<<"$provenance" || {
       printf 'missing genesis provenance evidence: %s\n' "$required" >&2
       exit 1
     }
   done
   ```

5. **Pool funded**: the reward-pool address balance equals the seed allocation.
6. **Reward lifecycle** (regtest e2e): stake → accrue a reward → `COLLECT` (pool drops by the
   reward, validator rises by the same, total supply unchanged) → drain pool → `COLLECT`
   (`invalid: insufficient reward pool`) → top up → `COLLECT` (succeeds).

## Monitoring

The reward pool is finite between top-ups. It drains as validators `COLLECT` the rewards every
indexer derives during block processing (see [COLLECT](../protocol/actions/collect.md#reward-sources)),
not through any hub setting. The net drain is the fixed publish rewards, `ANCHOR_REWARD_AMOUNT`,
`ARCHIVE_REWARD_AMOUNT` and `ROLLCALL_REWARD_AMOUNT` in `protocol/constants.js`; `attest_fee`
rewards are paid out of the ATTEST request fee, which settles into the pool first. Those amounts
are consensus constants that only a flag-day changes, so **watch the reward-pool balance** and top up
before it depletes; otherwise validators see `COLLECT` rejections (they retry later, but rewards
stall). A balance threshold alert/monitor is recommended.

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.
