# Releases

Every XChain Platform release is a **train**: one platform version that names an
exact, reproducible set of software across every component. The canonical notes
for each train live on its GitHub Release in `xchain-node`; this page mirrors
them so the history is readable in one place.

Each train tag is GPG-signed with the platform release key. See
[Release Signing](./release-signing.md) to verify a download, and
[Release Process](./release-process.md) for how a train is cut.

## v0.26.3

Released 2026-10-23. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.26.3)

An indexer-only patch train: the manifest moves `xchain-indexer` to v0.26.3, which re-pins six LTC testnet gate heights.
Every other component stays on its v0.26.2 pin.

## v0.26.2

Released 2026-10-22. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.26.2)

A patch train that ships the testnet arming patch.
The `xchain-node` component carries no code change, no ruleset row is added, and no gate height changed since v0.26.1.

## v0.26.1

Released 2026-10-21. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.26.1)

A patch train with no ruleset row and no gate height change since v0.26.0.

- Added: the audit workflow jobs now run through a new audit gate script.
- Fixed: an explicitly named shared service is removed on uninstall while bulk teardown safeguards stay.
- Fixed: the regtest oracle epoch now has a default, so a bare validator init no longer leaves it unset.
- Fixed: follow-redirects is raised to its patched release for two new advisories.

## v0.26.0

Released 2026-10-20. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.26.0)

A patch train with no ruleset row and no gate height change since v0.25.0.

- Changed: stuck proof waits are refused at the bootstrap gate.
- Changed: the external database host and port checks are tighter.
- Changed: the scheduled attest-mirror run is turned off.
- Fixed: the halt marker reads.

## v0.25.0

Released 2026-10-19. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.25.0)

A patch train: ten code components move to 0.25.0 (`xchain-documentation` is tagged v0.25.0 too),
`xchain-contracts` keeps 0.17.0, and `xchain-e2e-test` and `xchain-regtest-miner` keep 0.21.0. The
manifest keeps the 0.21.0 rule set in force, so this train adds no ruleset row and `trainActivation`
still arms at Bitcoin testnet height 154566. No per-gate testnet activation height moved since
v0.24.0; the Release notes list the heights this train carries.

| Component | Version |
|---|---|
| xchain-node | 0.25.0 |
| xchain-hub | 0.25.0 |
| xchain-indexer | 0.25.0 |
| xchain-sync | 0.25.0 |
| xchain-explorer | 0.25.0 |
| xchain-decoder | 0.25.0 |
| xchain-encoder | 0.25.0 |
| xchain-utxo-tracker | 0.25.0 |
| xchain-sdk | 0.25.0 |
| xchain-vm | 0.25.0 |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.24.0

Released 2026-10-17. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.24.0)

A patch train: ten code components move to 0.24.0 (`xchain-documentation` is tagged v0.24.0 too),
`xchain-contracts` keeps 0.17.0, and `xchain-e2e-test` and `xchain-regtest-miner` keep 0.21.0. The
manifest keeps the 0.21.0 rule set in force, so this train adds no ruleset row and `trainActivation`
still arms at Bitcoin testnet height 154566. Two gates moved since v0.23.0:
`ORDER_MATCH_PRICE_CROSS_ACTIVATION` and `REMOTE_TOKEN_ADMISSION_ACTIVATION` both arm on testnet at
BTC 156908, LTC 4927400 and DOGE 68005165. The Release notes list every per-gate height this train
carries.

| Component | Version |
|---|---|
| xchain-node | 0.24.0 |
| xchain-hub | 0.24.0 |
| xchain-indexer | 0.24.0 |
| xchain-sync | 0.24.0 |
| xchain-explorer | 0.24.0 |
| xchain-decoder | 0.24.0 |
| xchain-encoder | 0.24.0 |
| xchain-utxo-tracker | 0.24.0 |
| xchain-sdk | 0.24.0 |
| xchain-vm | 0.24.0 |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.23.4

Released 2026-10-23. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.23.4)

A dependency-only maintenance release on the `release/v0.23.4` line, which is what mainnet runs; it clears the high-severity npm audit advisories on the v0.23.3 line.
It changes no source, gate or consensus behaviour, and the `trainActivation` block carries no new height.

| Component | Version |
|---|---|
| xchain-decoder | 0.23.4 |
| xchain-encoder | 0.23.4 |
| xchain-utxo-tracker | 0.23.4 |
| xchain-hub | 0.23.4 |
| xchain-indexer | 0.23.4 |
| xchain-node | 0.23.4 |
| xchain-vm, xchain-sync, xchain-explorer, xchain-sdk | 0.23.0 (unchanged) |
| xchain-e2e-test, xchain-regtest-miner | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |

The release is published with `--latest=false`, so `releases/latest` keeps resolving to the newest v0.26.x release.

## v0.23.3

Released 2026-10-23. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.23.3)

A maintenance release on the `release/v0.23.3` line, which is what mainnet runs.
Nothing in it changes derived state, and the `trainActivation` block carries no new height.

| Component | Version | Change |
|---|---|---|
| xchain-decoder | 0.23.3 | runtime Node moves from 25.9.0 to 22.23.4 |
| xchain-encoder | 0.23.3 | Node moves from 22.23.2 to 22.23.4 |
| xchain-utxo-tracker | 0.23.3 | Node moves from 22.23.2 to 22.23.4 |
| xchain-hub | 0.23.3 | Node moves from 22.23.2 to 22.23.4 |
| xchain-indexer | 0.23.3 | refuses `Content-Encoding: br` request bodies with 415 |
| xchain-vm, xchain-sync, xchain-explorer, xchain-sdk | 0.23.0 | unchanged |

The release is published with `--latest=false`, so `releases/latest` keeps resolving to the newest v0.26.x release.

## v0.23.0

Released 2026-10-11. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.23.0)

A patch train: ten code components move to 0.23.0 (`xchain-documentation` is tagged v0.23.0
too), `xchain-contracts` keeps 0.17.0, and `xchain-e2e-test` and `xchain-regtest-miner` keep 0.21.0. The manifest keeps the 0.21.0 rule
set in force, so this train adds no ruleset row and `trainActivation` still arms at Bitcoin
testnet height 154566. The per-gate testnet activation heights this train carries, and which of
them moved since v0.22.4, are listed in the Release notes.

| Component | Version |
|---|---|
| xchain-node | 0.23.0 |
| xchain-hub | 0.23.0 |
| xchain-indexer | 0.23.0 |
| xchain-sync | 0.23.0 |
| xchain-explorer | 0.23.0 |
| xchain-decoder | 0.23.0 |
| xchain-encoder | 0.23.0 |
| xchain-utxo-tracker | 0.23.0 |
| xchain-sdk | 0.23.0 |
| xchain-vm | 0.23.0 |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.22.7

Released 2026-10-06. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.22.7)

A hotfix patch train cut from v0.22.6: only `xchain-hub` moves, to 0.22.7, for the paged, backed-off
peer catch-up fix. Every other component keeps its v0.22.6 pin and `xchain-documentation` is not
tagged with this train. The train activation block is unchanged, so this train arms no new height
and the 0.21.0 rule set stays in force at Bitcoin testnet height 154566.

| Component | Version |
|---|---|
| xchain-node | 0.22.7 |
| xchain-hub | 0.22.7 |
| xchain-indexer | 0.22.4 (unchanged) |
| xchain-sync | 0.22.4 (unchanged) |
| xchain-explorer | 0.22.4 (unchanged) |
| xchain-decoder | 0.21.0 (unchanged) |
| xchain-encoder | 0.21.0 (unchanged) |
| xchain-utxo-tracker | 0.21.0 (unchanged) |
| xchain-sdk | 0.22.4 (unchanged) |
| xchain-vm | 0.21.3 (unchanged) |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.22.6

Released 2026-10-06. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.22.6)

A hotfix patch train cut from v0.22.5: only `xchain-hub` moves, to 0.22.6, for the single-flight,
read-bounded peer catch-up and price round catch-up fixes. Every other component keeps its v0.22.5
pin and `xchain-documentation` is not tagged with this train. The train activation block is
unchanged, so this train arms no new height and the 0.21.0 rule set stays in force at Bitcoin
testnet height 154566.

| Component | Version |
|---|---|
| xchain-node | 0.22.6 |
| xchain-hub | 0.22.6 |
| xchain-indexer | 0.22.4 (unchanged) |
| xchain-sync | 0.22.4 (unchanged) |
| xchain-explorer | 0.22.4 (unchanged) |
| xchain-decoder | 0.21.0 (unchanged) |
| xchain-encoder | 0.21.0 (unchanged) |
| xchain-utxo-tracker | 0.21.0 (unchanged) |
| xchain-sdk | 0.22.4 (unchanged) |
| xchain-vm | 0.21.3 (unchanged) |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.22.5

Released 2026-10-06. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.22.5)

A hotfix patch train cut from v0.22.4: only `xchain-hub` moves, to 0.22.5, for the signer-set peer
catch-up fix. Every other component keeps its v0.22.4 pin and `xchain-documentation` is not tagged
with this train. The train activation block is unchanged, so this train arms no new height and the
0.21.0 rule set stays in force at Bitcoin testnet height 154566.

| Component | Version |
|---|---|
| xchain-node | 0.22.5 |
| xchain-hub | 0.22.5 |
| xchain-indexer | 0.22.4 (unchanged) |
| xchain-sync | 0.22.4 (unchanged) |
| xchain-explorer | 0.22.4 (unchanged) |
| xchain-decoder | 0.21.0 (unchanged) |
| xchain-encoder | 0.21.0 (unchanged) |
| xchain-utxo-tracker | 0.21.0 (unchanged) |
| xchain-sdk | 0.22.4 (unchanged) |
| xchain-vm | 0.21.3 (unchanged) |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.22.4

Released 2026-10-05. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.22.4)

A hotfix patch train cut from v0.22.3: `xchain-indexer`, `xchain-hub`, `xchain-explorer`,
`xchain-sync` and `xchain-sdk` move to 0.22.4 (`xchain-documentation` is tagged v0.22.4 too), and
every other component keeps its pin. The train activation block is unchanged, so this train arms no
new height and the 0.21.0 rule set stays in force at Bitcoin testnet height 154566. The strict
same-chain landing gate (`PRICE_LANDED_STRICT_ACTIVATION`) ships unarmed on every network.

| Component | Version |
|---|---|
| xchain-node | 0.22.4 |
| xchain-hub | 0.22.4 |
| xchain-indexer | 0.22.4 |
| xchain-sync | 0.22.4 |
| xchain-explorer | 0.22.4 |
| xchain-decoder | 0.21.0 (unchanged) |
| xchain-encoder | 0.21.0 (unchanged) |
| xchain-utxo-tracker | 0.21.0 (unchanged) |
| xchain-sdk | 0.22.4 |
| xchain-vm | 0.21.3 (unchanged) |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.22.3

Released 2026-10-04. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.22.3)

A hotfix patch train cut from v0.22.2 that moves only `xchain-node` itself: a per-coin
`HUB_SEED_URLS` now suppresses the default `HUB_API_URL` in generated indexer config. Every other
component pin and the train activation block are unchanged from v0.22.2, and `xchain-documentation`
is not tagged with this train.

| Component | Version |
|---|---|
| xchain-node | 0.22.3 |
| xchain-hub | 0.22.2 (unchanged) |
| xchain-indexer | 0.22.0 (unchanged) |
| xchain-sync | 0.21.3 (unchanged) |
| xchain-explorer | 0.22.0 (unchanged) |
| xchain-decoder | 0.21.0 (unchanged) |
| xchain-encoder | 0.21.0 (unchanged) |
| xchain-utxo-tracker | 0.21.0 (unchanged) |
| xchain-sdk | 0.22.0 (unchanged) |
| xchain-vm | 0.21.3 (unchanged) |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.22.2

Released 2026-10-04. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.22.2)

A hotfix patch train cut from v0.22.1: only `xchain-hub` moves, to 0.22.2, for the peer catch-up
fallback. Every other component keeps its v0.22.1 pin and `xchain-documentation` is not tagged with
this train. The train activation block is unchanged, so this train arms no new height and the 0.21.0
rule set stays in force at Bitcoin testnet height 154566.

| Component | Version |
|---|---|
| xchain-node | 0.22.2 |
| xchain-hub | 0.22.2 |
| xchain-indexer | 0.22.0 (unchanged) |
| xchain-sync | 0.21.3 (unchanged) |
| xchain-explorer | 0.22.0 (unchanged) |
| xchain-decoder | 0.21.0 (unchanged) |
| xchain-encoder | 0.21.0 (unchanged) |
| xchain-utxo-tracker | 0.21.0 (unchanged) |
| xchain-sdk | 0.22.0 (unchanged) |
| xchain-vm | 0.21.3 (unchanged) |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.22.1

Released 2026-10-04. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.22.1)

A hotfix patch train cut from v0.22.0: only `xchain-hub` moves, to 0.22.1, for the peer catch-up
fix. Every other component keeps its v0.22.0 pin and `xchain-documentation` is not tagged with this
train. The train activation block is unchanged, so this train arms no new height and the 0.21.0 rule
set stays in force at Bitcoin testnet height 154566.

| Component | Version |
|---|---|
| xchain-node | 0.22.1 |
| xchain-hub | 0.22.1 |
| xchain-indexer | 0.22.0 (unchanged) |
| xchain-sync | 0.21.3 (unchanged) |
| xchain-explorer | 0.22.0 (unchanged) |
| xchain-decoder | 0.21.0 (unchanged) |
| xchain-encoder | 0.21.0 (unchanged) |
| xchain-utxo-tracker | 0.21.0 (unchanged) |
| xchain-sdk | 0.22.0 (unchanged) |
| xchain-vm | 0.21.3 (unchanged) |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.22.0

Released 2026-10-04. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.22.0)

A patch train: `xchain-indexer`, `xchain-hub`, `xchain-explorer` and `xchain-sdk` move to 0.22.0
(`xchain-documentation` is tagged v0.22.0 too), and every other component keeps its pin. The
manifest keeps the 0.21.0 rule set in force, so this train adds no ruleset row and `trainActivation`
still arms at Bitcoin testnet height 154566. One gate moved since v0.21.3:
`ORACLE_ROUND_TIME_ACTIVATION` arms on testnet at BTC 155158, LTC 4907593 and DOGE 67966647. The
Release notes list every per-gate height this train carries.

| Component | Version |
|---|---|
| xchain-node | 0.22.0 |
| xchain-hub | 0.22.0 |
| xchain-indexer | 0.22.0 |
| xchain-sync | 0.21.3 (unchanged) |
| xchain-explorer | 0.22.0 |
| xchain-decoder | 0.21.0 (unchanged) |
| xchain-encoder | 0.21.0 (unchanged) |
| xchain-utxo-tracker | 0.21.0 (unchanged) |
| xchain-sdk | 0.22.0 |
| xchain-vm | 0.21.3 (unchanged) |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.21.3

Released 2026-10-03. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.21.3)

A patch train: `xchain-vm`, `xchain-indexer`, `xchain-hub`, `xchain-sync`, `xchain-explorer` and
`xchain-sdk` move to 0.21.3 (`xchain-documentation` is tagged v0.21.3 too), and every other
component keeps its pin. The manifest keeps the 0.21.0 rule set in force, so this train adds no
ruleset row and `trainActivation` still arms at Bitcoin testnet height 154566. Five gates moved
since v0.21.1, all to BTC 155001, LTC 4906040 and DOGE 67962387 on testnet:
`ANCHOR_BUNDLE_ORDER_ACTIVATION`, `STAKE_WEIGHT_COLLATION_ACTIVATION`, `ANCHOR_FOLD_ACTIVATION`,
`ARCHIVE_SECTION_VERDICT_STATE_HASH_ACTIVATION` and `LIST_META_ACTIVATION`. The Release notes list
every per-gate height this train carries.

| Component | Version |
|---|---|
| xchain-node | 0.21.3 |
| xchain-hub | 0.21.3 |
| xchain-indexer | 0.21.3 |
| xchain-sync | 0.21.3 |
| xchain-explorer | 0.21.3 |
| xchain-decoder | 0.21.0 (unchanged) |
| xchain-encoder | 0.21.0 (unchanged) |
| xchain-utxo-tracker | 0.21.0 (unchanged) |
| xchain-sdk | 0.21.3 |
| xchain-vm | 0.21.3 |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.21.2

Released 2026-10-02. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.21.2)

An indexer-only patch train: the manifest moves `xchain-indexer` to 0.21.2, which labels a shared
list with the chain serving the token policy read. Every other component stays on its v0.21.1 pin,
`xchain-documentation` is not tagged with this train, and the train activation block is unchanged.

| Component | Version |
|---|---|
| xchain-node | 0.21.2 |
| xchain-hub | 0.21.1 (unchanged) |
| xchain-indexer | 0.21.2 |
| xchain-sync | 0.21.1 (unchanged) |
| xchain-explorer | 0.21.1 (unchanged) |
| xchain-decoder | 0.21.0 (unchanged) |
| xchain-encoder | 0.21.0 (unchanged) |
| xchain-utxo-tracker | 0.21.0 (unchanged) |
| xchain-sdk | 0.21.1 (unchanged) |
| xchain-vm | 0.21.0 (unchanged) |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.21.1

Released 2026-10-01. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.21.1)

A patch train: `xchain-indexer`, `xchain-hub`, `xchain-sync`, `xchain-explorer` and `xchain-sdk`
move to 0.21.1 (`xchain-documentation` is tagged v0.21.1 too), and every other component keeps its
v0.21.0 pin. The manifest keeps the 0.21.0 rule set in force, so `trainActivation` still arms at
Bitcoin testnet height 154566. The per-gate testnet activation heights this train carries, and which
of them moved since v0.21.0, are listed in the Release notes.

| Component | Version |
|---|---|
| xchain-node | 0.21.1 |
| xchain-hub | 0.21.1 |
| xchain-indexer | 0.21.1 |
| xchain-sync | 0.21.1 |
| xchain-explorer | 0.21.1 |
| xchain-decoder | 0.21.0 (unchanged) |
| xchain-encoder | 0.21.0 (unchanged) |
| xchain-utxo-tracker | 0.21.0 (unchanged) |
| xchain-sdk | 0.21.1 |
| xchain-vm | 0.21.0 (unchanged) |
| xchain-e2e-test | 0.21.0 (unchanged) |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 (unchanged) |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.21.0

Released 2026-09-30. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.21.0)

A thirteen-component train: every code component except `xchain-contracts` moves to 0.21.0,
`xchain-documentation` included. The manifest is classified major and carries a `trainActivation`
block that arms the 0.21.0 rule set on testnet at Bitcoin height 154566; mainnet is live from genesis. Its
Release notes list the per-gate testnet heights it changed since v0.20.1, among them the Litecoin
mirror admission heights that v0.20.1 left null (producer 4903068, consumer 4903291) and the testnet
arming of `TOKEN_BRIDGE_ACTIVATION` and `TOKEN_POLICY_INHERITANCE_ACTIVATION` at BTC 154567, LTC
4903068 and DOGE 67951140.

| Component | Version |
|---|---|
| xchain-node | 0.21.0 |
| xchain-hub | 0.21.0 |
| xchain-indexer | 0.21.0 |
| xchain-sync | 0.21.0 |
| xchain-explorer | 0.21.0 |
| xchain-decoder | 0.21.0 |
| xchain-encoder | 0.21.0 |
| xchain-utxo-tracker | 0.21.0 |
| xchain-sdk | 0.21.0 |
| xchain-vm | 0.21.0 |
| xchain-e2e-test | 0.21.0 |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.21.0 |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.20.1

Released 2026-09-24. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.20.1)

A patch train: every code component except `xchain-contracts` moves to 0.20.1,
`xchain-documentation` included. It corrects canonical boundary semantics across `xchain-indexer`,
`xchain-hub` and `xchain-explorer`. The manifest keeps the 0.20.0 rule set and re-slides its
`trainActivation` boundary.

**v0.20.1 arms the train boundary at Bitcoin testnet height 154074**, re-slid twice (2026-09-19,
then again 2026-09-23 to a 40-hour margin at each coin's measured cadence) after the live testnet
tip outran the boundary v0.20.0 shipped, before the fleet ever rolled to it. The mirror admission
producer arms at BTC 154234 and DOGE 67936053; the consumer arms later at BTC 154291 and DOGE
67936888. LTC:testnet, which v0.20.0 shipped at producer 4891504 / consumer 4891766, ships null
under both re-slides (disabled for v0.20.1, 2026-09-18) and arms on a later train instead. The
anchor-attestation completeness barrier arms at the Bitcoin consumer height, 154291. Mainnet stays
unarmed on every row in both v0.20.0 and v0.20.1, as do token-bridge ISSUE and policy inheritance on
every network.

| Component | Version |
|---|---|
| xchain-node | 0.20.1 |
| xchain-hub | 0.20.1 |
| xchain-indexer | 0.20.1 |
| xchain-sync | 0.20.1 |
| xchain-explorer | 0.20.1 |
| xchain-decoder | 0.20.1 |
| xchain-encoder | 0.20.1 |
| xchain-utxo-tracker | 0.20.1 |
| xchain-sdk | 0.20.1 |
| xchain-vm | 0.20.1 |
| xchain-e2e-test | 0.20.1 |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.20.1 |

Each component's own changelog lists its changes; the `xchain-node` Release carries the
platform notes and the signed artifact set.

## v0.20.0

Released 2026-09-18. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.20.0)

A thirteen-component train: every code component except `xchain-contracts` moves to 0.20.0,
`xchain-documentation` included. It activates the time-keyed mirror barrier family on testnet.
Mirrored consensus rows now carry the block height at which each chain admits them, and that
height replaces wall-clock arrival as the ordering fact above the flag day, so a future-dated
block cannot hold an indexer behind an unbounded time barrier. The hub emits the fields on live
messages and bootstrap pages, the indexer enforces the same rule in live processing and in
replay, and the hub mirror schema moves from 6 to 7. Because the barriers change what a node
derives from a block, the manifest is classified major and carries a `trainActivation` block
that armed the 0.20.0 rule set on testnet at Bitcoin height 153116 at cut. Testnet's live tip
outran that boundary twice before the fleet rolled to it, so the v0.20.1 train re-slid it (see
[v0.20.1](#v0201)); v0.20.0 itself, its manifest and every non-height behavior described here, is
unchanged.

| Component | Version |
|---|---|
| xchain-node | 0.20.0 |
| xchain-hub | 0.20.0 |
| xchain-indexer | 0.20.0 |
| xchain-sync | 0.20.0 |
| xchain-explorer | 0.20.0 |
| xchain-decoder | 0.20.0 |
| xchain-encoder | 0.20.0 |
| xchain-utxo-tracker | 0.20.0 |
| xchain-sdk | 0.20.0 |
| xchain-e2e-test | 0.20.0 |
| xchain-vm | 0.20.0 |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.20.0 |

**At v0.20.0's 2026-09-18 cut, every testnet node had to run it before Bitcoin testnet height
153116**, the train boundary: a node without this rule set halts at that boundary instead of
processing a block under the older rules, and below it the new binary runs the old rules, which
is the rolling-upgrade window. LTC and DOGE followers have no BTC clock in their pre-apply path.
If a signed manifest names a rule set they do not implement, they halt before applying the first
local-chain block they see after learning that manifest; they do not wait for the named Bitcoin
height. A follower that implements the required rule set remains clear with or without that
clock. The barrier family armed per chain on testnet in two stages. The
mirror admission producer (`MIRROR_ADMISSION_ACTIVATION`) armed at BTC 153222, LTC 4891504 and
DOGE 67911796; the consumer (`MIRROR_ADMISSION_CONSUMER_ACTIVATION`) armed later at BTC 153266,
LTC 4891766 and DOGE 67912575, so writers publish admission metadata before readers require it.
The anchor-attestation completeness barrier (`ANCHOR_ATTEST_BARRIER_ACTIVATION`) armed at the
Bitcoin consumer height, 153266, and used the same bounded view of admitted rows. The heights
v0.20.1 re-slid these to are in [its section](#v0201).

Roll the hub first and apply the admission-height migration before rolling mirror readers: seven
mirror tables gain admission-height columns, including the lifecycle and attestation data the
barrier checks read, and hub bootstrap pages carry the same columns as the live stream.
Bootstrap traffic gains its own per-IP rate-limit bucket and boot-marker scans stop at the
catch-up horizon. Activation modules, registry rows, fingerprints and identity pins move to one
consolidated layout across the indexer, hub, sync, explorer, SDK and documentation. The replay
witness rejects empty corpora, runs production block passes through the indexer's database
wrapper, and compares equivalence by natural keys and reachable state-tree roots, so the mirror
barrier can be checked against the state a live indexer actually commits. A BTC-sourced bridge
transfer can no longer be anchored below the block that mined its lock.

## v0.19.1

Released 2026-09-16. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.19.1)

A patch train. `xchain-sync` and `xchain-node` move to 0.19.1; every other
component keeps its v0.19.0 pin (or v0.17.0 for `xchain-contracts`).
`xchain-documentation` is not tagged with this train; this page is updated
directly on master.

| Component | Version |
|---|---|
| xchain-node | 0.19.1 |
| xchain-hub | 0.19.0 |
| xchain-indexer | 0.19.0 |
| xchain-sync | 0.19.1 |
| xchain-explorer | 0.19.0 |
| xchain-decoder | 0.19.0 |
| xchain-encoder | 0.19.0 |
| xchain-utxo-tracker | 0.19.0 |
| xchain-sdk | 0.19.0 |
| xchain-e2e-test | 0.19.0 |
| xchain-vm | 0.19.0 |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.19.0 |

Two boot-time fixes, both state-neutral. `xchain-sync` moved its database class
into `src/db/` in the code-structure pass and left the DDL directory lookup
pointed at the old location, so the service died at boot with ENOENT resolving
`src/sql/`; the lookup is restored. `xchain-node` moved its bootstrap service
into `src/services/bootstrap_service/` in the same pass and left the pinned
bootstrap signing public key path pointed at the old location, so a
signed-bootstrap restore refused as unsigned and fell back to syncing from
genesis instead of verifying; the path is restored, and the release manifest
repins `xchain-sync` to v0.19.1 alongside it. No activation height moves: the
`trainActivation` block still arms rule set 0.19.0 on testnet at Bitcoin height
152787, and mainnet is live from genesis.

## v0.19.0

Released 2026-09-16. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.19.0)

The first major train, across thirteen components: every code component except
`xchain-contracts` moves to 0.19.0, `xchain-documentation` included. It carries the XBRIDGE
cross-chain bridge (the action handler, the federation settle pass and a per-chain flag day),
the platform code-structure passes that landed on every repository since v0.18.0, the barrier
family's canon constants (inert), and the September rollcall and tracker fixes. Because the
bridge changes what a node derives from a block, the manifest is classified major and carries
a `trainActivation` block arming the 0.19.0 rule set on testnet at Bitcoin height 152787.

| Component | Version |
|---|---|
| xchain-node | 0.19.0 |
| xchain-hub | 0.19.0 |
| xchain-indexer | 0.19.0 |
| xchain-sync | 0.19.0 |
| xchain-explorer | 0.19.0 |
| xchain-decoder | 0.19.0 |
| xchain-encoder | 0.19.0 |
| xchain-utxo-tracker | 0.19.0 |
| xchain-sdk | 0.19.0 |
| xchain-e2e-test | 0.19.0 |
| xchain-vm | 0.19.0 |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.19.0 |

**Every testnet node must run v0.19.0 before Bitcoin testnet height 152787**, the train
boundary: a v0.18.0 indexer or sync follower that reaches it halts with a durable marker
instead of applying the block under the old rules, and below it the new binary runs the old
rules, which is the rolling-upgrade window. XBRIDGE arms per chain on testnet at BTC 152929,
LTC 4887898 and DOGE 67902062 (`XCHAIN_BRIDGE_ACTIVATION`), the destinations first and the
Bitcoin origin last so no lock is admitted that no destination will credit. Mainnet uses each
coin's XChain genesis height, token-bridge ISSUE arms one block above it, and policy inheritance arms at BTC 963000,
LTC 3162000 and DOGE 6338000 (`LIST_EDIT_RESOLUTION_ACTIVATION`).
XBRIDGE moves an XChain token between Bitcoin, Litecoin and Dogecoin as one supply: the
origin chain locks the balance in a protocol escrow address, the validator federation signs
the transfer record through the hub, and the destination credits it as an ordinary protocol
action, with a source-chain reorg retracting the transfer instead of minting. The
code-structure passes changed layout, not behaviour: the indexer's consensus identity was
pinned before the pass and measured byte-identical after it, a from-genesis regtest reindex
replayed the pinned state hash, and the full bitcoin end-to-end matrix on the release branch
registered its suites at the last green pre-pass baseline. The hub moves its schema version
to 6 and rolls first; the indexer's `xchainRequiresHub` reads 0.19.0.

## v0.18.0

Released 2026-09-11. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.18.0)

A minor train across thirteen components: every code component except `xchain-contracts`
moves to 0.18.0, `xchain-documentation` included. It lands the platform-train consensus
activation carrier on the fleet ahead of the first major train and carries the six
oracle and ledger rules that took their own per-network activation since v0.17.0.

| Component | Version |
|---|---|
| xchain-node | 0.18.0 |
| xchain-hub | 0.18.0 |
| xchain-indexer | 0.18.0 |
| xchain-sync | 0.18.0 |
| xchain-explorer | 0.18.0 |
| xchain-decoder | 0.18.0 |
| xchain-encoder | 0.18.0 |
| xchain-utxo-tracker | 0.18.0 |
| xchain-sdk | 0.18.0 |
| xchain-e2e-test | 0.18.0 |
| xchain-vm | 0.18.0 |
| xchain-contracts | 0.17.0 (unchanged) |
| xchain-regtest-miner | 0.18.0 |

`TRAIN_ACTIVATION` now exists in the canonical constants and is vendored byte-identical
into the indexer and the sync follower; the indexer evaluates it before every block and
halts with a durable marker when its signed manifest requires a rule set the build does
not carry, publishing the verdict on health as `train_activation`. This train adds no row
and no manifest block, so the fleet keeps resolving the 1.0.0 rule set. Six rules take
their own activation: amounts must denote the number the ledger credits
(`AMOUNT_REPRESENTABILITY_ACTIVATION`, live from genesis on mainnet and regtest and armed per testnet chain); an on-chain PRICE is bounded
to the range the hub accepts (`PRICE_ZERO_VALIDITY_ACTIVATION`, testnet from the start
of October 2026 UTC on block time, mainnet live from genesis); native-coin fee pricing gains a landed-batch bound
carried by a new `batch_block_time` on price snapshots (`PRICE_FEE_BATCH_LANDED_ACTIVATION`,
live from genesis on mainnet and regtest and armed per testnet chain, hub half rolls first); a shapeless UTXO-tracker first-seen answer fails
the DISPENSER freshness check closed (`DISPENSER_FRESHNESS_SHAPE_ACTIVATION`, genesis-active
on every network); a retired STAKE v1 key may stake again once every row it held is cooled
(`STAKE_KEY_REUSE_ACTIVATION`, testnet BTC 156000, LTC 4897000, DOGE 67920000, sized
2026-09-11 at the tips plus 21 days; mainnet live from genesis); and a SWEEP writes no zero-amount
leg for a tick it holds at zero (`SWEEP_ZERO_LEG_ACTIVATION`, the same testnet heights,
mainnet live from genesis). Every testnet indexer must run this
release before October 2026 UTC begins and before the earliest stake-key height crosses. The
indexer halts at boot when the live `validator_rewards` key omits `round_qualifier`, and
that manual migration is now a deploy precondition. Markets against the native coin keep
their rows across reorgs in the indexer, the explorer and the sync follower. Every service
image stops baking a `.env` file into the build.

## v0.17.0

Released 2026-09-10. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.17.0)

A minor train, and a full one: every component moves to 0.17.0, `xchain-documentation`
included. It was cut to roll the testnet validator hubs, so the attestation and oracle
work is the substance of it.

| Component | Version |
|---|---|
| xchain-node | 0.17.0 |
| xchain-hub | 0.17.0 |
| xchain-indexer | 0.17.0 |
| xchain-sync | 0.17.0 |
| xchain-explorer | 0.17.0 |
| xchain-decoder | 0.17.0 |
| xchain-encoder | 0.17.0 |
| xchain-utxo-tracker | 0.17.0 |
| xchain-sdk | 0.17.0 |
| xchain-e2e-test | 0.17.0 |
| xchain-vm | 0.17.0 |
| xchain-contracts | 0.17.0 |
| xchain-regtest-miner | 0.17.0 |

A judge_model attestation round could not finalize on the live testnet fleet, for three
reasons that are all fixed here: leader rotation froze on a slot that never proposes and
now steps over one it has proven silent, gated on the request's own block index (testnet
BTC 152400, mainnet unratified, regtest genesis); a leader stamped the round's
`effective_time` at proposal and now stamps it when the winner is established; and the
batch publisher retries a head wire the encoder refused before it was sent. The oracle
clamp reference becomes a function of the round being judged rather than of each hub's own
timer, which changes what a hub clamps to and asks for a single-pass hub roll rather than
a rolling one. Contract identity becomes a consensus-required export: a contract declares
`meta.name` and `meta.description`, the indexer stores and full-text indexes it, and the
explorer shows and searches it. It is required at mainnet genesis and arms on testnet at
2026-09-13 00:00:00Z, so every testnet indexer must run this release before that
instant. The VM size-meters destructuring rest patterns and refuses the four
unmeterable rest positions under a new `banned-rest` rule, moving the VM consensus
epoch to 4, live from genesis on mainnet. Twenty-six mainnet
activation maps and six mainnet time constants are armed at genesis under the 2026-09-09
identity ruling, proven by a from-genesis replay witness that reproduced byte-identical
state on Bitcoin and Dogecoin mainnet. The archive invalid-height key repair arms on
testnet at BTC 155000, LTC 4896000 and DOGE 67915000, and `xchain-sync` must be live
before the indexer half.

## v0.16.3

Released 2026-09-09. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.16.3)

A patch train. `xchain-node` and `xchain-hub` move to 0.16.3. `xchain-indexer`
keeps the 0.16.1 it shipped under in v0.16.1, and everything else keeps the tag
it shipped under in v0.16.0 (or v0.15.0 for `xchain-vm`, `xchain-contracts` and
`xchain-regtest-miner`). `xchain-documentation` is tagged v0.16.3 with the train.

| Component | Version |
|---|---|
| xchain-node | 0.16.3 |
| xchain-hub | 0.16.3 |
| xchain-indexer | 0.16.1 |
| xchain-sync | 0.16.0 |
| xchain-explorer | 0.16.0 |
| xchain-decoder | 0.16.0 |
| xchain-encoder | 0.16.0 |
| xchain-utxo-tracker | 0.16.0 |
| xchain-sdk | 0.16.0 |
| xchain-e2e-test | 0.16.0 |
| xchain-vm | 0.15.0 |
| xchain-contracts | 0.15.0 |
| xchain-regtest-miner | 0.15.0 |

Two state-neutral hub fixes to the oracle, and one log-level change. Every
silent oracle round exit (a scheduler round-number gap across a clock step, a
restart between submission and finalization, a bare seat return past the
gates) now leaves a structured `round_lost` record and a skipped row, so a
round with no snapshot row is explained instead of vanishing. A PRICE catch-up
sweep wire may spend the change of a wire the same publish pass already
broadcast, bounded by the new
[`ORACLE_PUBLISH_SELF_CHAIN_MAX_DEPTH`](../components/hub/configuration.md)
setting (default 4), the encoder UTXO cap and readable confirmation depth, so a
publisher with a buffered backlog no longer fails on dust once its confirmed
outputs are spent. The pushed-tip line past `MAX_TIP_AGE_S` logs at info and
names the Bitcoin block gap. No activation height moves and no derived state
changes.

## v0.16.2

Released 2026-09-09. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.16.2)

A patch train. `xchain-node` and `xchain-hub` move to 0.16.2. `xchain-indexer`
keeps the 0.16.1 it shipped under in the previous train, and everything else
keeps the tag it shipped under in v0.16.0 (or v0.15.0 for `xchain-vm`,
`xchain-contracts` and `xchain-regtest-miner`). `xchain-documentation` is tagged
v0.16.2 with the train.

| Component | Version |
|---|---|
| xchain-node | 0.16.2 |
| xchain-hub | 0.16.2 |
| xchain-indexer | 0.16.1 |
| xchain-sync | 0.16.0 |
| xchain-explorer | 0.16.0 |
| xchain-decoder | 0.16.0 |
| xchain-encoder | 0.16.0 |
| xchain-utxo-tracker | 0.16.0 |
| xchain-sdk | 0.16.0 |
| xchain-e2e-test | 0.16.0 |
| xchain-vm | 0.15.0 |
| xchain-contracts | 0.15.0 |
| xchain-regtest-miner | 0.15.0 |

State-neutral hub fix: the hub image installs the llm attestation provider's
CLI. A validator configured for the spawn transport, which is what a hub with a
provider config directory resolves to, could not run the binary at all on
v0.16.0, so every llm attestation request it was drawn for answered
`provider_error` and the round expired with no response. An operator running llm
attestations needs this release on every validator that serves them; nothing
else changes, no activation height moves, and a validator that serves no llm
provider is unaffected.

## v0.16.1

Released 2026-09-09. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.16.1)

A patch train. `xchain-node` and `xchain-indexer` move to 0.16.1; every other
component keeps the tag it shipped under in v0.16.0 (or v0.15.0 for `xchain-vm`,
`xchain-contracts` and `xchain-regtest-miner`). `xchain-documentation` is tagged
v0.16.1 with the train.

| Component | Version |
|---|---|
| xchain-node | 0.16.1 |
| xchain-hub | 0.16.0 |
| xchain-indexer | 0.16.1 |
| xchain-sync | 0.16.0 |
| xchain-explorer | 0.16.0 |
| xchain-decoder | 0.16.0 |
| xchain-encoder | 0.16.0 |
| xchain-utxo-tracker | 0.16.0 |
| xchain-sdk | 0.16.0 |
| xchain-e2e-test | 0.16.0 |
| xchain-vm | 0.15.0 |
| xchain-contracts | 0.15.0 |
| xchain-regtest-miner | 0.15.0 |

State-neutral indexer fix: the anchor row writer now binds every value to fit
its column, so a rejected ANCHOR wire (a pre-activation legacy version or a
malformed head) is recorded instead of failing its INSERT forever. On v0.16.0 a
node syncing DOGE testnet from genesis stopped at the first legacy anchor
(height 67856088); on v0.16.1 the same replay reaches the tip with a block hash
chain identical to the long-running nodes. No activation height moves and no
derived state changes, so the update needs no coordination window.

## v0.16.0

Released 2026-09-08. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.16.0)

A minor train. `xchain-node`, `xchain-hub`, `xchain-indexer`, `xchain-sync`,
`xchain-explorer`, `xchain-decoder`, `xchain-encoder`, `xchain-utxo-tracker`,
`xchain-sdk` and `xchain-e2e-test` move to 0.16.0; `xchain-vm`, `xchain-contracts`
and `xchain-regtest-miner` keep the tags they shipped under in v0.15.0.
`xchain-documentation` is tagged v0.16.0 with the train.

| Component | Version |
|---|---|
| xchain-node | 0.16.0 |
| xchain-hub | 0.16.0 |
| xchain-indexer | 0.16.0 |
| xchain-sync | 0.16.0 |
| xchain-explorer | 0.16.0 |
| xchain-decoder | 0.16.0 |
| xchain-encoder | 0.16.0 |
| xchain-utxo-tracker | 0.16.0 |
| xchain-sdk | 0.16.0 |
| xchain-e2e-test | 0.16.0 |
| xchain-vm | 0.15.0 |
| xchain-contracts | 0.15.0 |
| xchain-regtest-miner | 0.15.0 |

Two consensus rails arm on Bitcoin testnet by height, both ahead of the chain
at cut time: zero-confirmation ATTEST service from block 151800 (a hub serves a
request in the block it is mined in, with a headroom slot in the responsible
set, applier fall-through and a signer-based fee split) and ROLLCALL v1
consensus gates from block 152208 (a roll call carries the gates its build
knows, and attestation work is routed only to validators on current rules).
Mainnet is unratified and unchanged. Every testnet indexer must run this
release before 151800 and every hub before the first epoch close at or above
152208; indexers roll before hubs, inside one epoch.

The node CLI moves itself and every installed service to the latest release
with one command (`xchain-node update`), the decoder and utxo-tracker wait on
a coin node still in initial block download instead of reading it as a reorg,
bootstrap archives carry their end height, rate limiters log what they refuse,
and the SDK honours `Retry-After` on a 429. The sync follower's schema version
is 9.

## v0.15.5

Released 2026-09-08. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.15.5)

A patch train. `xchain-node` and `xchain-indexer` move to 0.15.5; `xchain-encoder`
stays at 0.15.4, `xchain-sync`, `xchain-sdk` and `xchain-explorer` at 0.15.3,
`xchain-hub` at 0.15.2, and the other six components keep the tags they shipped
under in v0.15.0.

| Component | Version |
|---|---|
| xchain-node | 0.15.5 |
| xchain-indexer | 0.15.5 |
| xchain-encoder | 0.15.4 |
| xchain-sync | 0.15.3 |
| xchain-sdk | 0.15.3 |
| xchain-explorer | 0.15.3 |
| xchain-hub | 0.15.2 |
| xchain-decoder | 0.15.0 |
| xchain-utxo-tracker | 0.15.0 |
| xchain-vm | 0.15.0 |
| xchain-contracts | 0.15.0 |
| xchain-e2e-test | 0.15.0 |
| xchain-regtest-miner | 0.15.0 |

The testnet activation of order-independent chunked DEPLOY assembly, shipped
in v0.15.3 for 2026-09-10T00:00:00Z, moves earlier to 2026-09-08T12:00:00Z.
Every testnet indexer was already running v0.15.3, and a fresh indexer parsing
the Bitcoin testnet chain from its genesis under that release reproduced the
running network block for block, so the two-day buffer the original date left
for operators to update was not needed. Testnet indexer operators must run
v0.15.5 before that instant; a node still on v0.15.3 would activate the rule
at the old instant and diverge from the network in between. Mainnet and
regtest are unchanged. No other component moves.

## v0.15.4

Released 2026-09-08. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.15.4)

A patch train. `xchain-node` and `xchain-encoder` move to 0.15.4; `xchain-indexer`,
`xchain-sync`, `xchain-sdk` and `xchain-explorer` stay at 0.15.3, `xchain-hub` at
0.15.2, and the other six components keep the tags they shipped under in v0.15.0.

| Component | Version |
|---|---|
| xchain-node | 0.15.4 |
| xchain-encoder | 0.15.4 |
| xchain-indexer | 0.15.3 |
| xchain-sync | 0.15.3 |
| xchain-sdk | 0.15.3 |
| xchain-explorer | 0.15.3 |
| xchain-hub | 0.15.2 |
| xchain-decoder | 0.15.0 |
| xchain-utxo-tracker | 0.15.0 |
| xchain-vm | 0.15.0 |
| xchain-contracts | 0.15.0 |
| xchain-e2e-test | 0.15.0 |
| xchain-regtest-miner | 0.15.0 |

Dogecoin relays an output below its 0.01 DOGE soft dust limit only when the
whole limit is added to the transaction fee, once per such output. The encoder
sized the funding legs of a two-transaction P2SH action off the 0.001 DOGE hard
limit, so at a low fee estimate every leg fell into that band: the funding
transaction owed far more relay fee than it paid, peers refused to relay it, and
the reveal that spends the legs, including every PRICE and ATTEST wire a
validator publishes on Dogecoin, waited unconfirmed behind it. Every output the
encoder authors on Dogecoin now floors at the soft limit, the fee floor and the
fee caps keep the consensus dust threshold, a caller may raise the floor but not
lower it, and the documented `DUST_AMOUNT` setting is honoured as an operator
floor. Dogecoin operators should update their encoder; other chains are
unaffected.

## v0.15.3

Released 2026-09-08. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.15.3)

A patch train. `xchain-node`, `xchain-indexer`, `xchain-sync`, `xchain-sdk` and
`xchain-explorer` move to 0.15.3; `xchain-hub` stays at 0.15.2 and the other seven
components keep the tags they shipped under in v0.15.0.

| Component | Version |
|---|---|
| xchain-node | 0.15.3 |
| xchain-indexer | 0.15.3 |
| xchain-sync | 0.15.3 |
| xchain-sdk | 0.15.3 |
| xchain-explorer | 0.15.3 |
| xchain-hub | 0.15.2 |
| xchain-decoder | 0.15.0 |
| xchain-encoder | 0.15.0 |
| xchain-utxo-tracker | 0.15.0 |
| xchain-vm | 0.15.0 |
| xchain-contracts | 0.15.0 |
| xchain-e2e-test | 0.15.0 |
| xchain-regtest-miner | 0.15.0 |

A contract whose source does not fit one transaction is deployed as chunk
carriers plus an assembling DEPLOY, and the indexer assembled it only at the
assembler's position from carriers already confirmed below it, so a group whose
pieces confirmed out of order, including a correctly sequenced one that a reorg
re-packed, failed permanently and burned its fee. A chunk group now deploys
exactly once, in the block where its last piece confirms, whatever order the
pieces arrived in: an assembling DEPLOY that lands early is held pending with
its base fee paid, and the contract takes the index and address of the piece
that completed it. The explorer's DEPLOY detail reports which action deployed
the contract and whether the assembly is still pending, the SDK's deploy
workflow resolves the contract through that field, and the sync follower's
schema version moves with the two new execution columns. The rule is active from
genesis on mainnet and regtest, and on testnet from 2026-09-10 00:00 UTC; every
testnet indexer must run this release before that instant.

A hub deciding whether it still owed the chain a price batch could only guess,
so windows the chain already carried were re-proposed every hour. The indexer
now answers which oracle rounds in a range already ride a valid PRICE batch, so
a hub can skip re-publishing them.

## v0.15.2

Released 2026-09-07. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.15.2)

A patch train. `xchain-node`, `xchain-hub`, `xchain-explorer` and `xchain-sync` move to
0.15.2; `xchain-sdk` stays at 0.15.1 and the other eight components keep the tags
they shipped under in v0.15.0.

| Component | Version |
|---|---|
| xchain-node | 0.15.2 |
| xchain-hub | 0.15.2 |
| xchain-explorer | 0.15.2 |
| xchain-sync | 0.15.2 |
| xchain-sdk | 0.15.1 |
| xchain-indexer | 0.15.0 |
| xchain-decoder | 0.15.0 |
| xchain-encoder | 0.15.0 |
| xchain-utxo-tracker | 0.15.0 |
| xchain-vm | 0.15.0 |
| xchain-contracts | 0.15.0 |
| xchain-e2e-test | 0.15.0 |
| xchain-regtest-miner | 0.15.0 |

The hub that publishes each hour of finalized attestation responses as one
signed batch on Dogecoin sized its signer set at a BTC height it read only from
the chain-tip row a Bitcoin indexer pushes to it, so a validator with no indexer
pushing to it deferred every window and refused every co-signature, and a
federation sharing one Bitcoin indexer could never reach the batch quorum. The
batch publisher now anchors on the pushed chain tip where one exists and on the
tip the attestation round already observes on every request poll otherwise; a
follower bounds a proposed anchor against whichever it holds, and the hub
reports which source its last anchor came from.

The explorer custom-content frame on a token page reported a height that could
never be below its own viewport and the page applied it plus a margin, so the
two echoed each other for as long as the page stayed open. The report is now
applied exactly, an echo is ignored, the frame has a ceiling and a per-load
resize cap, and `media-src` is declared so external video and audio load.

A sync replica asked the origin only for lookup rows above the highest id it
already held, so a row missing below that mark was never fetched again, and the
completeness sweep raw-counted an append-only log whose ids both sides assign
independently. A lookup table the sweep finds short is now re-paged from zero,
and the log is left out of the comparison while every index table stays strict.

## v0.15.1

Released 2026-09-07. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.15.1)

A patch train. `xchain-node`, `xchain-explorer` and `xchain-sdk` move to 0.15.1;
the other ten components keep the tags they shipped under in v0.15.0.

| Component | Version |
|---|---|
| xchain-node | 0.15.1 |
| xchain-explorer | 0.15.1 |
| xchain-sdk | 0.15.1 |
| xchain-hub | 0.15.0 |
| xchain-indexer | 0.15.0 |
| xchain-decoder | 0.15.0 |
| xchain-encoder | 0.15.0 |
| xchain-sync | 0.15.0 |
| xchain-utxo-tracker | 0.15.0 |
| xchain-vm | 0.15.0 |
| xchain-contracts | 0.15.0 |
| xchain-e2e-test | 0.15.0 |
| xchain-regtest-miner | 0.15.0 |

An explorer whose indexed tip had aged past its freshness threshold refused
every data route for that chain, dropped the chain from the status endpoint's
available set, and answered an error frame on the WebSocket replay and snapshot
paths. An indexer running behind a healthy chain therefore made the whole
network look down: pages went blank and wallets lost the chain, while the
history sat readable in a database that was working.

A chain that is behind is now served and said to be behind. Every data response
carries freshness headers, and a stale one carries a freshness object in its
body; the status endpoint keeps the chain listed and reports the verdict beside
the last indexed block, its age and why indexing trails; the WebSocket frames
carry a stale marker; and the pages render their tables under a banner naming
the last confirmed block, how old it is, and whether indexing is catching up,
waiting on a block dated ahead of the server's clock, or paused for repair.
`EXPLORER_STALE_FAIL_CLOSED=1` restores the previous refusal for an operator who
prefers it.

The SDK reads the same marker: `sdk.freshness()` reports it, `sdk.assertFresh()`
raises on a stale tip, and `submitAction({ strictFreshness: true })` refuses
before anything is signed. Reads never refuse, so a wallet keeps working through
an indexer stall and shows the delay instead of an outage.

## v0.15.0

Released 2026-09-07. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.15.0)

A full train: every one of the thirteen components moves to 0.15.0, the first
time since v0.12.0 that the whole set has moved together. The train carries two
new consensus mechanisms, both armed on Bitcoin testnet: ATTEST
responses delivered over the hub mirror, and ROLLCALL, a validator liveness
action published on Dogecoin. Both are armed on Bitcoin testnet at heights the
chain has already passed, so both are live there as soon as a node updates, and
both remain unratified on mainnet.

| Component | Version |
|---|---|
| xchain-node | 0.15.0 |
| xchain-hub | 0.15.0 |
| xchain-indexer | 0.15.0 |
| xchain-explorer | 0.15.0 |
| xchain-decoder | 0.15.0 |
| xchain-encoder | 0.15.0 |
| xchain-sync | 0.15.0 |
| xchain-utxo-tracker | 0.15.0 |
| xchain-vm | 0.15.0 |
| xchain-sdk | 0.15.0 |
| xchain-contracts | 0.15.0 |
| xchain-e2e-test | 0.15.0 |
| xchain-regtest-miner | 0.15.0 |

An ATTEST response used to be a Bitcoin transaction each responding validator
paid for. On this train a response is written to a hub mirror table, gossiped to
every hub, verified before it is stored, and applied by the indexer at the block
its signed effective time predicts, with a per-block cap. Each hour the
finalized responses are published as one signed ATTEST batch on Dogecoin, and
the indexer reassembles chunked batches per author. The response body is capped
before anyone signs it, the effective time is inside the signed canonical, and
`getattestationresponsibleset` answers which validators a request drew. A
federated hub sizes quorum from the federation rather than from its own
validator set.

ROLLCALL lets the network measure validator liveness on chain: validators
answer a per-epoch roll call on Dogecoin, and a validator absent from enough
consecutive rolled epochs is deactivated, with no governance action and no
penalty: its stake refunds after the ordinary cooldown and it may re-enter. The
wire format, canonical bytes and consensus constants are documented on this
site.

Elsewhere on the train: a reorg no longer aborts on the roll-call tables; a
mirror hold that outlasts its ceiling forces a resync and is reported on the
indexer health endpoint; a hub rate-limit reply holds the push queue instead of
burning attempts; a price window that closed while the hub was down is
published on restart; SWEEP and CALLBACK are priced on the unified fee
schedule; the SDK completes the XCALL surface and hardens its MuSig2 session
guards, and its MCP tool surface ships as a second package on the same version;
the explorer sizes its serving limits to the measured wallet profile; the
rollback path in the sync layer restores contract stake correctly and scopes an
orphaned archive chunk to its own publisher; the VM moves to a prebuilt
isolated-vm so an install no longer needs a compiler; and the node CLI stops a
chain daemon gracefully on update, forces a bootstrap republish after a
reindex, and no longer mints a fresh hub API key on a repeated
`validator init`.

**This train changes state derived from existing bytes on testnet.** The response mirror
and ROLLCALL are armed on Bitcoin testnet, at blocks 151324 and 151200, both of
which the chain has already passed, so each is live as soon as a node updates.
Mainnet is unratified for both, and its behaviour is byte for byte unchanged.
On testnet, a node on this train and one still on v0.14.0 will judge a mirrored
response differently once one lands, so update every hub and the indexers that
follow it together rather than one at a time.

## v0.14.0

Released 2026-09-02. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.14.0)

A consensus train. `xchain-node`, `xchain-hub` and `xchain-indexer` move to
0.14.0; the other ten components keep the tags they already carry. There is no
v0.13.0: that number was skipped deliberately, and nothing in the platform
resolves a train by counting upward, so a gap in the sequence is not a missing
release.

| Component | Version |
|---|---|
| xchain-node | 0.14.0 |
| xchain-hub | 0.14.0 |
| xchain-indexer | 0.14.0 |
| xchain-explorer | 0.12.0 |
| xchain-decoder | 0.12.0 |
| xchain-encoder | 0.12.0 |
| xchain-sync | 0.12.0 |
| xchain-utxo-tracker | 0.12.0 |
| xchain-vm | 0.12.0 |
| xchain-sdk | 0.12.0 |
| xchain-contracts | 0.12.0 |
| xchain-e2e-test | 0.12.0 |
| xchain-regtest-miner | 0.12.0 |

An attestation request drew its responsible set from on-chain stake alone, with
nothing in the calculation about whether a validator was answering. A validator
that was staked and served nothing kept its slot forever, and a set holding one
such member could never gather the signatures finalization needs. Every
attestation request on Bitcoin testnet was expiring with zero responses. A
stalled request now widens its responsible set as its own window elapses, the
hub signs from the widened set and the indexer accepts from it, and the fee
split for a fulfilled request follows the same set. The widening ladder is fixed
by consensus rather than configured per hub, because it decides who is allowed
to sign.

Alongside it: validators gossip a digest of the consensus rules they are
applying on the heartbeat and warn when a peer, or the node itself, is on
different flag-day heights, and the indexer publishes the same digest on its
health endpoint so it can be compared against the federation it follows.
`install <ref> xchain-hub` no longer fails with HTTP 401 on a host the runbook
provisioned, because the CLI now sends the hub API key that `validator init`
generated. The checkpoint config block ships `hub_url` beside `self_sync`, so a
fresh install resolves its checkpoint peer and every installed coin gets a
checkpoint block. `xchain-node rollback` prints the recovery path and exits
instead of hanging in its precheck.

**This train changes state derived from existing bytes.** Responsible-set
widening activates on Bitcoin testnet at block 150780, and from genesis on
regtest. The rule is live from genesis on mainnet. Below the
height on another network, behaviour is byte for byte unchanged, but
once a widened response lands, an indexer or hub on the old rules judges it
differently: update every indexer and hub.

## v0.12.3

Released 2026-09-01. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.12.3)

A patch train for the validator onboarding path. `xchain-node` goes to 0.12.3
and `xchain-hub` to 0.12.3; every other component keeps the tag it already
carries.

| Component | Version |
|---|---|
| xchain-node | 0.12.3 |
| xchain-hub | 0.12.3 |
| xchain-indexer | 0.12.1 |
| xchain-explorer | 0.12.0 |
| xchain-decoder | 0.12.0 |
| xchain-encoder | 0.12.0 |
| xchain-sync | 0.12.0 |
| xchain-utxo-tracker | 0.12.0 |
| xchain-vm | 0.12.0 |
| xchain-sdk | 0.12.0 |
| xchain-contracts | 0.12.0 |
| xchain-e2e-test | 0.12.0 |
| xchain-regtest-miner | 0.12.0 |

Both fixes address the same window: the time between broadcasting a STAKE and
that stake activating, which is when a new validator is most likely to conclude
something is broken.

A hub rejected a peer that was not in the effective signer set by reporting an
invalid signature, because the membership check shared its return path with the
signature check. An operator whose stake had not activated yet was told their
signature was bad, which sends them hunting a key problem that does not exist. A
membership miss now says so, and a hub running in validator mode reports whether
its own key is in the set rather than leaving the only evidence in the logs of
the peers dropping it.

`validator unstake` said the escrowed XCHAIN became spendable when the stake
left the active set. Leaving the set takes 6 blocks on Bitcoin; the coins are
released by the staking cooldown, 1000 blocks, about a week later. Both clocks
are now printed, by `stake` as well as `unstake`, and both are read per chain
from the coin registry rather than assumed to be Bitcoin.

## v0.12.2

Released 2026-09-01. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.12.2)

A patch train that moves the carrier alone. `xchain-node` goes to 0.12.2; every
other component keeps the tag it already carries.

| Component | Version |
|---|---|
| xchain-node | 0.12.2 |
| xchain-hub | 0.12.0 |
| xchain-indexer | 0.12.1 |
| xchain-explorer | 0.12.0 |
| xchain-decoder | 0.12.0 |
| xchain-encoder | 0.12.0 |
| xchain-sync | 0.12.0 |
| xchain-utxo-tracker | 0.12.0 |
| xchain-vm | 0.12.0 |
| xchain-sdk | 0.12.0 |
| xchain-contracts | 0.12.0 |
| xchain-e2e-test | 0.12.0 |
| xchain-regtest-miner | 0.12.0 |

It exists because v0.12.1 shipped without the validator commands this
documentation describes. Someone following the validator quickstart installed the
release, ran `validator stake`, and was told there was no such command. The
documentation was accurate; the release was missing the feature.

`validator init`, `stake` and `unstake` now generate the identity and both
funding wallets, then mint, stake and withdraw against the public network, so an
operator can join before installing any stack. Alongside them: an unrecognised
service name is refused with the list of valid ones rather than silently
expanding to every service on every coin and network; a coin image builds from a
context that holds its Dockerfile and no longer writes live credentials into the
tracked config template; and a mutating command waits out a busy lock instead of
losing the run.

Everything in this train is state-neutral. Nothing changes what state is derived
from existing bytes, so it ships without an activation point.

## v0.12.1

Released 2026-08-31. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.12.1)

The platform's first patch train, cut the same day as v0.12.0. It moves one
component, `xchain-indexer`; the other eleven stay at the v0.12.0 tags they
already carry. A component's version is the platform version at which it last
changed, so a gap in the table below means that component did not change in this
release, not that it was skipped.

| Component | Version |
|---|---|
| xchain-node | 0.12.1 |
| xchain-hub | 0.12.0 |
| xchain-indexer | 0.12.1 |
| xchain-explorer | 0.12.0 |
| xchain-decoder | 0.12.0 |
| xchain-encoder | 0.12.0 |
| xchain-sync | 0.12.0 |
| xchain-utxo-tracker | 0.12.0 |
| xchain-vm | 0.12.0 |
| xchain-sdk | 0.12.0 |
| xchain-contracts | 0.12.0 |
| xchain-e2e-test | 0.12.0 |
| xchain-regtest-miner | 0.12.0 |

A reward whose anchor was attested before a version restart is now judged on the
anchor bytes as written. Proof admission had dropped the legacy wire versions, so
such a reward could never be proven: it read as an eternal unknown and the chain
halted, correctly refusing to commit on absent evidence but with no way forward,
because nothing re-admits those bytes once the fleet is uniform. Admission now
carries the legacy versions and binds each to the reward family it was renumbered
from.

**This is also the replay fix.** The v0.12.0 build cannot replay a chain carrying
such a reward from genesis, because it halts at the first one before reaching the
tip.

Forgeries on legacy bytes stay excluded: at or above the anchor activation height
a legacy byte parses deterministically invalid, and every node drops it as
evidence identically. The change ships ungated, because the previous build does
not derive different state here, it derives none. The halt rolls back the whole
block transaction, so a node on the older code cannot commit a conflicting
verdict, only stop.

## v0.12.0

Released 2026-08-31. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.12.0)

Fourth release train. Every component changed in this train, and every component
carries `0.12.0` in its own `package.json` at its tag.

| Component | Version |
|---|---|
| xchain-node | 0.12.0 |
| xchain-hub | 0.12.0 |
| xchain-indexer | 0.12.0 |
| xchain-explorer | 0.12.0 |
| xchain-decoder | 0.12.0 |
| xchain-encoder | 0.12.0 |
| xchain-sync | 0.12.0 |
| xchain-utxo-tracker | 0.12.0 |
| xchain-vm | 0.12.0 |
| xchain-sdk | 0.12.0 |
| xchain-contracts | 0.12.0 |
| xchain-e2e-test | 0.12.0 |
| xchain-regtest-miner | 0.12.0 |

Notable in this train: hubs sign each ROLLCALL epoch, gossip the signatures, and
an elected publisher lands the roll call on chain, with a source that is absent
across consecutive rolled epochs deactivated by a synthetic unstake and a rolled
back close restoring what it changed; anchors publish one bundle per network per
cycle instead of one anchor per chain, and a bundle the attestation round could
not attest is deferred rather than published unattested; refused cross-chain
calls and refused anchors are recorded as events rather than dropped silently,
and a stalled checkpoint cadence is recorded rather than passing as one tick in
sixty; the database connector moves to 3.5.3, closing three high-severity
advisories against the pinned 3.5.2, including one that reached a service through
a stale bundled copy while the top-level dependency already read clean; and token
balances with decimal places display at their true scale in the wallet.

**ROLLCALL is inert on regtest.** Arming a network commits every Bitcoin indexer
on it to a wired Dogecoin peer, because an epoch close cannot decide a non-empty
responsible set without one and correctly halts rather than read silence as
absence. A single-coin regtest venue has no such peer and can never have one.

## v0.11.0

Released 2026-08-26. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.11.0)

Third release train. Every component changed in this train, and every component
carries `0.11.0` in its own `package.json` at its tag, so this train needs none
of the legacy-stream caveat that applies to v0.10.0 below.

| Component | Version |
|---|---|
| xchain-node | 0.11.0 |
| xchain-hub | 0.11.0 |
| xchain-indexer | 0.11.0 |
| xchain-explorer | 0.11.0 |
| xchain-decoder | 0.11.0 |
| xchain-encoder | 0.11.0 |
| xchain-sync | 0.11.0 |
| xchain-utxo-tracker | 0.11.0 |
| xchain-vm | 0.11.0 |
| xchain-sdk | 0.11.0 |
| xchain-contracts | 0.11.0 |
| xchain-e2e-test | 0.11.0 |
| xchain-regtest-miner | 0.11.0 |

Notable in this train: protocol time on testnet is read from median-time-past
rather than the raw block timestamp, which removes an admission stall where a
confirmed transaction could take up to about two hours to appear; the explorer
status endpoint reports why the indexer trails and when the wait clears, so a
deliberate pause for a block stamped in the future is distinguishable from a
stuck indexer; mempool data is read live from each coin's decoder API, so
explorers serving from synced replicas can show pending transactions; the
bundled consensus pin is verified at API boot, so a host carrying a drifted coin
registry halts instead of serving from it; and installs verify downloaded
artifacts, recover from a failed mirror, and end with a bootstrap restore
summary.

**The median-time-past change is armed for testnet only.** Mainnet and regtest
continue to read the raw block timestamp. Because the change alters how protocol
time is derived, a testnet indexer must be rebuilt from chain after the v0.11.0
build reaches it; a reindex under the previous build re-derives the old state and
only looks like the step was taken.

**Deploy the hubs together.** The oracle clamp convergence in this train leaves a
straddle window of up to one re-seed interval, and a mixed-version hub set can
disagree on the clamp reference and on whether a deviation accusation is raised.

## v0.10.0

Released 2026-08-22. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.10.0)

Second release train. Every component changed in this train.

| Component | Version |
|---|---|
| xchain-node | 0.10.0 |
| xchain-hub | 0.10.0 |
| xchain-indexer | 0.10.0 |
| xchain-explorer | 0.10.0 |
| xchain-decoder | 0.10.0 |
| xchain-encoder | 0.10.0 |
| xchain-sync | 0.10.0 |
| xchain-utxo-tracker | 0.10.0 |
| xchain-vm | 0.10.0 |
| xchain-sdk | 0.10.0 |
| xchain-contracts | 0.10.0 |
| xchain-e2e-test | 0.10.0 |
| xchain-regtest-miner | 0.10.0 |

`xchain-contracts`, `xchain-e2e-test` and `xchain-regtest-miner` were tagged for
this train while still on their own legacy version streams, and adopted the
platform stream immediately afterwards. Their `v0.10.0` tag therefore points at a
commit whose `package.json` still reads the legacy number (`0.1.0`, `0.3.9` and
`0.1.21` respectively); the version above is what the component carries from this
train onward. The tag and the manifest pin by commit, and the commit is what a
pinned install resolves, so nothing about reproducibility changes either way.

Notable in this train: the ledger amount precision flag day is pinned on mainnet
above each chain's tip; the contract state sub-root is armed from genesis on
every testnet; free-form user-text columns accept any legal UTF-8, closing a
defect where one legal broadcast could halt every indexer at the same block; the
hub reserves spend budget around awaited sends; and the explorer gains detail
pages for validators, XCALLs, attestations, polls and anchors.

**Manifest coverage changed.** v0.10.0 pins all twelve modules the installer
clones. The v0.9.0 manifest listed eight, so a pinned install of that train still
resolved `xchain-sdk`, `xchain-e2e-test`, `xchain-contracts` and
`xchain-regtest-miner` at their default branch. Anyone reproducing v0.9.0 should
know that; every train from v0.10.0 pins the full set.

## v0.9.0

Released 2026-08-14. [Release notes and artifacts](https://github.com/XChain-Platform/xchain-node/releases/tag/v0.9.0)

First release train, and the adoption jump: every component moved from its own
legacy version onto the shared platform stream. **The numbers went down while the
release got newer** (the hub, for instance, moved from `2.2.18` to `0.9.0`),
because the platform stream starts at 0.9.0 for the testnet series and 1.0.0 is
reserved for mainnet. Legacy versions are preserved in each component's
changelog below a marker line and are not comparable to platform versions.

## Installing a specific train

```
xchain-node install v0.14.0
```

A pinned install resolves every component to the exact commit recorded in that
train's manifest and verifies the artifacts after clone. `install develop` and
`install master` are tracking installs with no pins, intended for development.

---

**Copyright &copy; 2025&ndash;2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
