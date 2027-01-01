<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# Upgrading

Upgrading an XChain node is one command:

```bash
xchain-node update all
```

Before the first update, run `git config core.fileMode false` once inside the `xchain-node` folder, without `--global`. Otherwise `update all` may stop and say that `src/index.js` has local changes. Set `XCHAIN_NODE_DATA_DIR` as well, because the command stops without it, to the folder that holds your node's data ([which folder that is](../getting-started/quickstart-node-operator.md#common-management-commands)).

On mainnet, set `HUB_SEED_URLS` first too, unless the node is a mainnet validator ([where to set it](../getting-started/quickstart-node-operator.md#step-2-run-the-installer)). Without it the update stops at the first mainnet indexer: that indexer and every service after it are not updated. Mainnet indexers that follow this node's own hub may have been stopped before that. They stay stopped, and `xchain-node start` refuses them too: set `HUB_SEED_URLS`, then run `update all` again, which starts them.

If the `xchain-node` command says "Permission denied" after you went back to v1.0.13 or after an update that failed, run `chmod +x src/index.js` inside the `xchain-node` folder. Linking the command again does not help.

This moves the node to the latest published release: the `xchain-node` CLI itself first, then every XChain service you have installed, across every chain and every network, in the correct order. There is nothing to back up first: services resume from where they left off.

What makes this safe:

- **"Latest" means a release, never a branch tip.** A release names an exact, signed set of component versions (see [Releases](./releases.md)). `update all` resolves the newest one and pins every service to the commit that release recorded. If the release cannot be looked up (offline, rate-limited), the update stops with nothing changed rather than guessing.
- **The CLI updates itself first.** The CLI carries the release manifest, so it moves to the target release before anything else: it fetches the tag, verifies the tag's signature against the release key shipped in the repo, checks it out, installs its dependencies and re-runs the command with the new code. A CLI with local edits to tracked files is refused, with the files named, so nothing of yours is overwritten.
- **The hub is updated first, then everything that depends on it.** `update all` covers the hub, the sync client, the explorer and the per-chain services, in that order. A service whose new version requires a newer hub is refused before anything is torn down, so a partial upgrade cannot leave mismatched versions running. When the hub being replaced cannot get the node's settings agreed with the other hubs, the update goes on with a warning. If the new hub still does not accept them, the update says so at the end and its exit status is 1. Settings that the hub rejects as invalid still stop the update.
- **Only installed services are touched.** `update all` expands to every service, chain and network and skips anything that is not installed on this machine. A coin daemon that already runs the pinned version is left running rather than restarted.
- **Services resume automatically.** The decoder, indexer, and UTXO tracker pick up from the last processed block after a restart. A routine update loses no data.

Every other command prints a one-line notice when a newer release exists than the one your CLI runs, so you learn about a release the next time you touch the node.

---

## Nodes installed with an older CLI

The self-updating `update all` shipped in the CLI at v0.16.0. A CLI older than that does not know how to move itself and does not treat a bare `update all` as "latest release". Bring it forward once by hand, from the directory you cloned it into:

```bash
cd ~/xchain-node
git fetch --tags origin && git checkout v0.16.0 && npm install
xchain-node update all
```

From then on `xchain-node update all` is the whole procedure.

Do the checkout **before** running any `update` from the old CLI, and do not run `update node` from it. An `update` runs the CLI you have, and a CLI older than v0.15.0 replaces a coin node container with a force-remove: the daemon is killed, not stopped, and a killed daemon loses whatever chainstate it had not flushed and re-validates from its last flushed block when it comes back, which on a mainnet node with a large `dbcache` means hours. Since v0.15.0 the node is stopped with a flush budget first (600 seconds by default, `XCHAIN_NODE_STOP_TIMEOUT_SECONDS` to change it), the update prints how long the daemon took to stop, and a stop that ran out of budget is reported as a kill. The checkout move puts that CLI in charge before anything is stopped.

---

## Granular Control

`update` takes the same `service` / `chain` / `network` arguments as every other command (in any order), plus one optional ref, so you can narrow the scope as far as one service on one network, or pin the run to an exact release:

```bash
# Everything you have installed, everywhere, to the latest release
xchain-node update all

# Everything for one chain and network
xchain-node update all bitcoin mainnet

# One service on one chain and network
xchain-node update xchain-indexer bitcoin mainnet

# Everything, to one exact release (also how you move back within a major version)
xchain-node update all v0.15.2

# One service, from a specific branch (developers; unreleased, unpinned)
xchain-node update xchain-indexer bitcoin regtest develop
```

A node installed from a branch (`install develop`) is a tracking node: a bare `update all` takes it to that branch's newest commits and says so. Name a release to move it onto releases.

The environment variable `XCHAIN_NODE_NO_SELF_UPDATE=1` updates the services only and leaves the CLI where it is, for a checkout you manage yourself.

See the [xchain-node CLI Manual](../components/node/operations.md) for the full command reference.

---

## What `update` Does

For each installed service in scope, xchain-node stops the container, checks out the code the release pins for that service (verifying the checked-out commit against the signed release manifest), rebuilds the Docker image, and restarts the service with its existing configuration.

To see which version each service is running, use:

```bash
xchain-node ps
```

---

## Downtime Expectations

| Service | Disruption during update |
|---|---|
| xchain-hub | Brief downtime; explorer retries config sync |
| xchain-explorer | None that matters; it serves reads from the indexer DB and holds no authoritative state (its hub-mirror schema is a copy of hub rows) |
| xchain-encoder | None that matters; stateless |
| xchain-decoder | Brief gap in mempool tracking during restart |
| xchain-indexer | Resumes from last processed block automatically |
| xchain-utxo-tracker | Resumes from last parsed block automatically |

---

## Database Migrations

Schema changes ship inside the service images. The decoder and indexer auto-create any new tables on startup (`IF NOT EXISTS` semantics), so most releases require nothing from you.

In the rare case a release needs a column-level migration, the release notes will say so and include the migration file with instructions. Test those on regtest before applying them to mainnet.

### Time columns move from TIMESTAMP to DATETIME

MariaDB's `TIMESTAMP` type stops working after the year 2038, so v0.21.0 retypes every time column across the pipeline to `DATETIME`. The hub, indexer, decoder and sync connection pools all pin the session time zone to `UTC`, so a stored instant reads the same before and after the retype.

Most of this runs by itself at startup, nothing for you to do:

- The hub's in-place retype of its own time columns.
- Sync's retype of its transparency-log tables, and of the follower-derived `state_tree_roots` table on a replica.
- The indexer's `2026-09-27-datetime-bridge-policy.sql` and `2026-09-27-datetime-hub-mirrors.sql`.
- The migration ledgers' own `applied_at` column, on both the indexer and the decoder.

Three migrations are `mode=manual` because they restate a `NOT NULL` constraint, so they run once, by hand, after you upgrade:

- Indexer: `2026-09-27-datetime-anchor-reward-attestations.sql` and `2026-09-27-datetime-not-null-columns.sql`, with `node src/db/migration/migrate.js`.
- Decoder: `2026-09-27-mempool-first-seen-datetime.sql`, with `npm run migrate -- --file 2026-09-27-mempool-first-seen-datetime.sql` (skipped where the column is already `DATETIME`).

Every one of these migrations, automatic and manual alike, is idempotent, and none of them need to run in any particular order. Rehearse them on regtest first, as [above](#testing-upgrades-on-regtest-first).

---

## Protocol Version Changes

Protocol activations (new ACTION types, new field formats) are compiled into the indexer and tied to activation block heights. Upgrading the indexer image is sufficient: the new rules activate at the right block automatically, and no manual intervention is needed.

---

## Rollback

To return to a previous release, update to it by name. Moving backward is supported within a major version only:

```bash
xchain-node update all v0.15.1
```

Do not take a node back to `xchain-node` v1.0.13 if it has a mainnet hub with no validator set-up. That version of the tool rebuilds the hub without the settings it needs, so the hub does not start. Its key and data are kept, and `xchain-node update xchain-hub v1.0.14` repairs it. The tool may refuse that command and leave the hub as it is. In that case, clear up what the message names, then run the command again.

If a database ends up in a bad state, restore it from a bootstrap snapshot rather than repairing it by hand. Every indexer computes identical data from the chain, so a bootstrap is always a valid restore point:

```bash
xchain-node bootstrap restore xchain-indexer bitcoin mainnet
```

If you want a snapshot of your own node before a major mainnet upgrade, create one first:

```bash
xchain-node bootstrap create xchain-indexer bitcoin mainnet
```

---

## Testing Upgrades on Regtest First

For a major upgrade, rehearse on a regtest install and run the end-to-end suite before touching mainnet:

```bash
xchain-node install all bitcoin regtest
xchain-node e2etest bitcoin
```

If the suite passes, apply the upgrade to testnet, then mainnet.

---

## Multi-Host Fleets

Everything above assumes a single machine managed by one xchain-node install, which handles ordering for you. If you split services across multiple hosts, each with its own xchain-node, apply updates in this order. The ordering is a hard constraint, not a preference: indexers consume config and consensus rules published by the hub, so an indexer built against a newer hub surface must never run against an older hub.

```mermaid
flowchart TD
    A["1. xchain-hub<br>verify /health endpoint and logs"] --> B["2. xchain-sync, then xchain-decoder (if changed)"]
    B --> C["3. xchain-indexer: canary one chain,<br>confirm it keeps pace with the decoder for 10 blocks"]
    C --> D["Roll remaining indexers one at a time"]
    D --> E["4. xchain-explorer and xchain-encoder<br>(no authoritative state)"]
    E --> F["5. xchain-utxo-tracker (if changed)"]
    F --> G{"Post-deploy smoke pass:<br>versions, heights converge, api/ping answers"}
    G -->|"Clean"| H["Upgrade complete"]
    G -->|"Not clean"| I["Upgrade not complete"]
```

1. **xchain-hub** first. Verify its `/health` endpoint and logs before proceeding.
2. **xchain-sync**, then **xchain-decoder** (if changed). A sync server that runs from a git checkout instead of a container (a host-native unit serving a database replica to downstream clients) is pinned to the same release in this step: fetch the tags, check out the release tag, reinstall dependencies from the lockfile, restart the unit, then confirm `/health` reports healthy and the per-schema `ledger_hash` in `/status` matches the origin at equal `block_height`. A follower left on an older release keeps serving, but it cannot publish tables that release does not know, so downstream clients see them as missing until it is rolled.
3. **xchain-indexer**: canary one chain first. Update a single indexer, confirm it resumes and its block height keeps pace with the decoder for at least 10 blocks, then roll the remaining indexers one at a time.
4. **xchain-explorer** and **xchain-encoder** (no authoritative state).
5. **xchain-utxo-tracker** (if changed).

After the last service, run a post-deploy smoke pass: `xchain-node ps` shows the expected versions everywhere, decoder and indexer heights converge, and the explorer answers `api/ping` (see [Verifying the Pipeline](./deployment.md#verifying-the-pipeline)). An upgrade is not complete until the smoke pass is clean.

Breaking changes that affect multiple services at once are flagged in the release notes. On a single node, `update all` handles them; on a fleet, stop the affected services, update them all, and start them in dependency order: database, hub, decoder, indexer, explorer.

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
