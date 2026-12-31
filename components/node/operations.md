<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain Node: CLI Manual

> **Note:** Running your own mainnet node is not open yet. It becomes available in a future release.

The complete reference for the `xchain-node` command line: every command, its arguments, and its options. This is the same information as `xchain-node --help` and `xchain-node <command> --help`, expanded with context.

If you are setting up a node for the first time, start with the [Node Operator Quickstart](../../getting-started/quickstart-node-operator.md). For keeping a node current, see [Upgrading](../../operations/upgrading.md): the short version is `xchain-node update all`.

## Prerequisites

- **Node.js** 22 (22.x LTS), the runtime every component repo pins in its `.nvmrc`. Node 24 is outside the consensus runtime the `xchain-vm` inside the modules this CLI installs (indexer, explorer) pins (Node ABI 127, which `checkConsensusRuntime()` enforces); Node 18 and earlier fail on the ESM-only `mariadb` driver.
- **Docker** installed and running (`docker --version` and `docker ps` must both succeed)
- **npm** for dependency installation

## Running xchain-node

xchain-node is a CLI tool, not a long-running service. Install it globally via `npm link` and invoke commands as needed:

```bash
npm link
xchain-node <command> [service] [chain] [network] [options]
```

Arguments are order-independent: `xchain-node start bitcoin mainnet xchain-encoder` and `xchain-node start xchain-encoder mainnet bitcoin` are equivalent.

## Commands

### Service Management

| Command | Syntax | Description |
|---|---|---|
| `install` | `install [ref] [service] [chain] [network]` | Clone service repo, build Docker image, create and start container. No ref: the latest release, every component pinned; `vX.Y.Z`: that release; a branch name: an unreleased tracking install |
| `uninstall` | `uninstall <service> [chain] [network]` | Stop, kill, and remove container; delete module state entry and module directory |
| `update` | `update [service] [chain] [network] [ref]` | Move to a release: the CLI itself first (signed tag verified, then re-run on the new code), then the hub, sync, explorer and the per-chain services, each stopped, re-cloned at the pinned commit, rebuilt and restarted with the same configuration. No ref: the latest release on a release node, newer commits on a branch node; `vX.Y.Z`: that release; a branch name: that branch. `update` alone means `update all` |
| `start` | `start <service> [chain] [network]` | Start stopped container(s) by looking up container IDs from the module state table |
| `stop` | `stop <service> [chain] [network]` | Stop running container(s) |
| `restart` | `restart <service> [chain] [network]` | Restart container(s) |
| `autoheal` | `autoheal [--dry-run] [--resume-stopped]` | Restart containers stuck in the Docker "unhealthy" state (opt-in per service); one-shot, safe to run from cron or a systemd timer |
| `reset` | `reset <service> <chain> <network> [--yes] [--with-indexer]` | Stop containers, clear data (volumes or databases), restart; `--yes` skips the confirmation prompt for scripted resets, `--with-indexer` resets `xchain-indexer` alongside `xchain-decoder` (see below) |
| `ps` | `ps` | Display status table of all installed services with versions and ports |
| `sync` | `sync` | Scan Docker for xchain-node containers and register any missing in the module state table |

The default timer form, `*/5 * * * * xchain_node autoheal`, escalates a container that an interrupted autoheal restart left stopped and does not start it. Sites that choose unattended recovery can use `*/5 * * * * XCHAIN_NODE_AUTOHEAL_STOPPED_POLICY=resume xchain_node autoheal`; failed start attempts use exponential backoff and stop after three tries. `--resume-stopped` requests one immediate attempt regardless of that policy or backoff.

#### Resetting the decoder and indexer

The decoder and the indexer are a coupled pair. The indexer tracks reorgs by a decoder event id, and the decoder never deletes those rows, so wiping the decoder alone restarts the ids underneath a cursor that now points past them: the indexer aborts with a reorg-cursor error (`RE-1`) and stops committing blocks until both are rebuilt together.

`reset xchain-decoder` therefore refuses while an indexer is installed for that chain, before anything is touched, and names the joint form:

```
xchain-node reset xchain-decoder <chain> <network> --with-indexer
```

The coupling is one-directional, so `reset xchain-indexer` on its own stays available: it re-derives the indexer from an intact decoder, which is an ordinary reindex. `reset all` already moves both.

On regtest, resetting the coin node also stops and restarts an installed regtest miner after the node. The node reset removes its wallet state, so the miner must run wallet preparation again before it can fund tests.

### Logging & Monitoring

| Command | Syntax | Description |
|---|---|---|
| `tail` | `tail [service] [chain] [network]` | Follow log output (like `docker logs -f`) with 10-line buffer |
| `logs` | `logs [service] [chain] [network]` | Display full log history |
| `monitor` | `monitor [service] [chain] [network]` | Split-screen Blessed TUI showing logs from up to 6 containers |
| `tailmonitor` | `tailmonitor [service] [chain] [network]` | Monitor with follow mode |

### Container Operations

| Command | Syntax | Description |
|---|---|---|
| `exec` | `exec <service> <chain> <network> <command>` | Execute a command inside a running container |
| `shell` | `shell <service> <chain> <network>` | Open an interactive shell in a container |
| `clear-reorg-halt` | `clear-reorg-halt <chain> <network> [--reason <text>] [--force] [--dry-run]` | Clear the decoder's durable REORG_HALT marker after it verifies its database is intact; the reason is recorded in the decoder's `events` table. `--reason` is required unless `--dry-run`, which only reports the verdict. See the decoder [Troubleshooting](../decoder/operations.md#decoder-halted-after-a-deep-reorg-reorg_halt) page for the checks |

### Advanced Operations

| Command | Syntax | Description |
|---|---|---|
| `bootstrap` | `bootstrap <create\|restore> <service> <chain> <network> [--latest] [--file <name>]` | Create or restore gzipped bootstrap snapshots with SHA-256 verification; `--latest` or `--file` make restore non-interactive |
| `e2etest` | `e2etest <chain> [testName] [--grep <pattern>] [--script <npmScript>]` | Run the xchain-e2e-test suite on a regtest network; filter with `--grep`, or run an alternate suite with `--script` |
| `rollback` | `rollback <block_index> <service> <chain> <network>` | Rollback to a specific block (placeholder. Not yet implemented) |
| `validator init` | `validator init [options]` | Generate a validator signing key + config so the hub runs in validator mode |
| `validator stake` | `validator stake [--broadcast] [--amount <xchain>] [--no-wait] [--fee-per-kb <coin>] [--timeout <minutes>]` | Put the signing key on chain from the stake wallet, minting XCHAIN on testnet as needed |
| `validator unstake` | `validator unstake [--broadcast] [--no-wait] [--fee-per-kb <coin>] [--timeout <minutes>]` | Withdraw this validator's stake and leave the active set |
| `validator status` | `validator status` | Show this node's validator configuration (pubkey, peers, capabilities) |

## Global Options

| Option | Description |
|---|---|
| `-v, --verbose` | Print pre-check progress and additional debug output |
| `-i, --interactive` | Enable interactive TUI mode |
| `--no-bootstrap` | Skip bootstrap file downloads during installation |
| `--no-explorer` | Skip explorer installation |
| `--no-telemetry` | Disable anonymous usage telemetry (see [Telemetry](#telemetry)) |
| `-V, --version` | Display xchain-node version |

## Parameters

| Parameter | Valid Values |
|---|---|
| `service` | `node`, `xchain-encoder`, `xchain-decoder`, `xchain-utxo-tracker`, `xchain-indexer`, `xchain-hub`, `xchain-explorer`, `database`, `all` |
| `chain` | `bitcoin`, `litecoin`, `dogecoin`, `all` |
| `network` | `mainnet`, `testnet`, `regtest`, `all` |

When `all` is used, the command expands to every valid combination. Regtest-only services (`xchain-regtest-miner`, `xchain-e2e-test`) are automatically excluded from mainnet and testnet expansions.

## Exit status

`xchain-node` reports the outcome of a command in its exit status, so a wrapper script or a cron entry can act on it without parsing output.

| Exit status | Meaning |
|---|---|
| `0` | The command completed. For `update`, every requested service is on the requested release. |
| `1` | The command failed. `update` prints `update failed: <reason>` on stderr first, including the case where no requested service matched an installed container. |

**Read the status without a pipe.** `$?` is the status of the LAST command in a pipeline, so `xchain-node update all | grep -v WARN; echo $?` prints grep's status, not xchain-node's, and a failed update reads as `0`. Two lines show it:

```bash
( echo out; false ) | grep -v zzz >/dev/null; echo $?   # prints 0: grep's status
( echo out; false ); echo $?                             # prints 1: the command's own
```

Either read the status with no pipe in the way, or run `set -o pipefail` first, which makes a pipeline's status the last non-zero status of any command in it.

## Installation Workflow

When `xchain-node install master all bitcoin regtest` is executed:

1. **Pre-flight checks**: Docker verification, directory creation, MariaDB connection open, version fetch
2. **Docker network creation**: creates `xchain-node-bitcoin-regtest` network
3. **Database provisioning**: pulls MariaDB image, creates shared database container
4. **Module installation** (for each service in dependency order):
   - Clone the service repository from GitHub at the specified branch
   - Build a Docker image tagged with the naming convention
   - Create and start a container with generated environment variables
   - Store the container ID in the module state table
5. **Database setup**: create databases and users for decoder and indexer
6. **Hub/Explorer configuration**: update hub and explorer with service endpoint information

```mermaid
flowchart TD
    S1["1. Pre-flight checks:<br>Docker verification, directory creation,<br>MariaDB connection open, version fetch"]
    S2["2. Docker network creation"]
    S3["3. Database provisioning:<br>pull MariaDB image, create shared database container"]
    S5["5. Database setup:<br>create databases and users for decoder and indexer"]
    S6["6. Hub/Explorer configuration:<br>update hub and explorer with service endpoint information"]

    subgraph S4["4. Module installation, for each service in dependency order"]
        direction TD
        C1["Clone the service repository from GitHub at the specified branch"]
        C2["Build a Docker image tagged with the naming convention"]
        C3["Create and start a container with generated environment variables"]
        C4["Store the container ID in the module state table"]
        C1 --> C2 --> C3 --> C4
    end

    S1 --> S2 --> S3 --> S4
    S4 --> S5 --> S6
```

## Docker

xchain-node manages Docker directly via `execFile` calls; it does not use Docker Compose. All Docker commands use array-based arguments (no shell interpolation).

Key Docker operations:

- **Network creation**: `docker network create xchain-node-{coin}-{network}`
- **Image building**: `docker build -t {image-name} {module-dir}`
- **Container creation**: `docker run -d --hostname {image-name} --network {network} -e KEY=VALUE ... {image-name}`
- **Container lifecycle**: `docker start/stop/restart/kill/rm {container-id}`
- **Command execution**: `docker exec -i {container-id} {command...}`
- **Log streaming**: `docker logs -f --tail 10 {container-id}` via `spawn`

## Stopping

Use `xchain-node stop` to stop containers. Module state entries are preserved, and containers can be restarted later with `xchain-node start`.

```bash
xchain-node stop node dogecoin mainnet            # the coin daemon
xchain-node stop xchain-decoder dogecoin mainnet  # one service
xchain-node stop all dogecoin mainnet             # everything on that chain
```

Every stop is a SIGTERM followed by a budget in which the process may finish what it is doing, and docker kills it only when the budget runs out. The coin daemon gets `XCHAIN_NODE_STOP_TIMEOUT_SECONDS` (default 600) because it flushes its chainstate only on a clean exit; the decoder and utxo-tracker get 120 seconds, because each breaks its loop at a block boundary; every other service gets 30. `update`, `recreate` and `uninstall` stop a container the same way before replacing or removing it, and the command prints how long the process took, or a warning when it was killed or exited non-zero inside the budget. A service that exits non-zero on its own ran out of its own drain timer or its drain failed: the decoder, utxo-tracker, indexer, sync and explorer each bound their drain with their own `SHUTDOWN_TIMEOUT_MS`, which must stay below this budget. The node derives it from the budget when it creates the container (the budget less 20 seconds, so 100000 for the default 120), for the decoder and utxo-tracker always and for any other service whose budget is overridden, unless the module config sets it; raising the budget therefore gives that drain more time once the container is recreated. `stop` warns when a running container was created under a different budget, or before the node passed the timer, and so still carries an old one. The budget is also stamped on the container as `--stop-timeout`, so a plain `docker stop` or `docker restart` on the container honours it without `-t`. A container created by a CLI that predates its budget (v0.15.0 for the daemon; the services gained theirs after v0.16.3) carries no stamp and is killed by docker after ten seconds under a plain `docker stop`; `update` or `recreate` replaces it with a stamped one.

Do not stop a coin daemon from inside its container (`bitcoin-cli stop`, `dogecoin-cli stop`). The daemon exits cleanly, and about two seconds later docker's `unless-stopped` restart policy starts it again, so `docker ps` shows a healthy container and the stop looks as if it failed. The policy exists so a crashed daemon comes back, and it cannot tell a clean exit from a crash; only `docker stop` (which `xchain-node stop` issues) marks the container as deliberately stopped.

Use `xchain-node uninstall` to fully remove containers, images, and module state entries.

## Multi-Pane Monitoring

The `monitor` command opens a full-terminal Blessed TUI:

- Displays live log output from up to 6 containers simultaneously
- Each container gets its own scrollable pane
- Press **Q**, **Esc**, or **Ctrl+C** to exit

## Bootstrap Operations

### Creating a Bootstrap

```bash
xchain-node bootstrap create xchain-utxo-tracker bitcoin mainnet
```

Creates a gzipped tar archive of the service's data volume plus a SHA-256 hash file.

### Restoring a Bootstrap

```bash
xchain-node bootstrap restore xchain-utxo-tracker bitcoin mainnet
```

Verifies the SHA-256 hash before extraction. Aborts cleanly on hash mismatch.

## Validator Setup

The `validator` command onboards a node into the XChain federation. Becoming a validator on mainnet is not open yet. It becomes available in a future release. Please do not stake XCHAIN to become a validator until then. `init` and `status` are offline operations: they write only to the local config directory and never contact Docker or MariaDB, so they can be run before any stack is installed (the Docker precheck is intentionally skipped for them). `stake` talks to the public explorer and encoder for the network. The end-to-end walkthrough is [Run a Validator](../../operations/run-a-validator.md).

### `validator init`

```bash
xchain-node validator init --network testnet --p2p-addr <host>:10002 [options]
```

Generates three keys and writes the validator configuration into the git-ignored `validator/` directory inside the node config directory:

| File | Contents | Mode |
|---|---|---|
| `signing.key` | Ed25519 signing seed; its public key is what XCHAIN is staked to | 0600 |
| `validator.json` | Network, P2P address and port, seed nodes, oracle epoch, enabled capabilities, pubkey | 0644 |
| `wallets.env` | The stake wallet (a BTC key on the chosen network: pays fees, mints and holds the STAKE) and the DOGE publisher wallet (pays for price rounds and anchors); addresses, public keys and WIFs | 0600 |
| `signer/signer.js`, `signer/.env` | The `HUB_SIGNER_MODULE` the hub loads to sign DOGE publishes, and its config (network, address, encoder URL, WIF). Mounted read-only into the hub container | 0644 / 0600 |
| `hub-caps/capabilities.json` | `MIN_STAKE` floors and per-capability self-test blocks, with `oracle_publish` already pointed at the DOGE wallet | 0644 |

It prints the pubkey and the two addresses to fund. The values are injected into the hub container the next time it is installed or started, so the hub runs in full validator mode (P2P + PBFT + oracle) with the signer mounted.

Options:

| Option | Description |
|---|---|
| `--network <name>` | Federation to join: `testnet` or `mainnet`. Picks the P2P port, the seed nodes, the wallets' coin networks and (testnet) the oracle epoch |
| `--p2p-addr <addr>` | This validator's public address in `host:port` form |
| `--p2p-port <port>` | P2P listen port: 10002 testnet, 10001 mainnet (default 10001). Implies `--network` when that is not given |
| `--seed-nodes <list>` | Comma-separated peer addresses; default is the five `validator01-05.xchain.io` seeds on the chosen port |
| `--oracle-epoch-start <ms>` | Shared oracle epoch start (unix ms); defaults to the known federation value on testnet, required on mainnet |
| `--capabilities <list>` | Comma-separated capability names to advertise (default all four) |
| `--import-stake-key` | Use your own BTC stake key: prompts for the WIF with echo off. `XCHAIN_NODE_STAKE_WIF` in the environment is the non-interactive form |
| `--import-doge-key` | Use your own DOGE publisher key: prompts for the WIF with echo off. `XCHAIN_NODE_DOGE_WIF` is the non-interactive form |
| `--no-wallets` | Skip wallet generation; you run your own signer via `XCHAIN_NODE_HUB_SIGNER_DIR` and fill `oracle_publish` by hand |
| `--force` | Overwrite an existing validator config (generates a NEW signing key). Existing wallets are kept |
| `--force-wallets` | Also replace existing wallets; the old addresses and any coin at them are abandoned |

Running `validator init` again on an initialized validator **repairs rather than replaces**: it prints the existing pubkey and wallet addresses, and fills in anything a validator from an older version is missing (the hub API key, the coin wallets and signer, the recorded network) without touching the signing key. That matters because rotating the signing key means re-staking and waiting out the activation delay again, which no working validator should have to do to pick up a new file. `--force` is the explicit way to rotate the key; wallets survive even that, and only `--force-wallets` replaces them.

A WIF is never accepted on the command line. An imported key must belong to the chosen network (a mainnet WIF on `--network testnet` is refused).

### `validator stake`

```bash
xchain-node validator stake [--broadcast] [--amount <xchain>] [--no-wait] [--serialize] [--fee-per-kb <coin>] [--timeout <minutes>]
```

Puts the signing key on chain from the stake wallet. Reads the address's coin and XCHAIN balances and the XCHAIN token's mint caps from the public explorer, then:

1. On testnet, mints whatever XCHAIN the address is short, in cap-sized transactions (the caps are read live, not assumed). Mainnet never mints.
2. Broadcasts `STAKE v1` for `--amount` (default 25000, which clears every capability floor) naming this validator's pubkey.

Without `--broadcast` it prints the plan and sends nothing, which doubles as the funding check.

The plan also states the exit cost before any money moves. The staked XCHAIN stays escrowed for as long as the validator stays staked, and standing down later frees it only after a cooldown of 1000 blocks (`STAKING.COOLDOWN_BLOCKS`, roughly 7 days on Bitcoin), counted from the block the UNSTAKE lands in. The 6 blocks it takes to leave the active set start at that same block and run inside the cooldown, not before it. Do not stake XCHAIN you may need before then.

Every action is sent **back to back into one block**. The indexer resolves a STAKE's balance from every ledger entry with a lower action index, so the mints only have to sit earlier in the *same* block, not in an earlier one. Ordering inside the block is guaranteed by construction: each action is funded from the previous action's own outputs, and consensus forbids a child transaction from preceding its parent. If that chain cannot be formed (no spendable output appears from the previous action), the command says so and waits for the mints to be indexed before staking, rather than broadcasting a STAKE a miner could place ahead of its own funding. `--serialize` restores one action per block.

Only the final action waits for the indexer (default `--timeout` 120 minutes, accepting fractional values); `--no-wait` returns as soon as the STAKE is broadcast. It refuses when the address has no coin for fees, when the pubkey already carries a valid stake, and when the WIF does not control the address recorded in `wallets.env`.

### `validator unstake`

```bash
xchain-node validator unstake [--broadcast] [--no-wait] [--fee-per-kb <coin>] [--timeout <minutes>]
```

Withdraws this validator's stake and leaves the active set. Reads the active stake for this pubkey from the chain, reports it, and broadcasts `UNSTAKE v0`. Without `--broadcast` it prints the plan and sends nothing. It does nothing when the pubkey carries no valid stake, and refuses outright when the validator set cannot be read, rather than treating an unreadable set as "nothing staked".

Two clocks start at the block the unstake lands in, and they are far apart:

- **Active set.** The stake keeps counting toward every capability for 6 more blocks (`STAKING.ACTIVATION_DELAY_BLOCKS`, the same reorg protection that gates joining), then drops out of the active set.
- **Cooldown.** The XCHAIN stays locked for 1000 blocks (`STAKING.COOLDOWN_BLOCKS`, roughly 7 days on Bitcoin) and is not spendable until the cooldown sweep credits it back at the end of that window.

The command prints both clocks; plan around the cooldown, not the hour it takes to leave the set. Unstaking a validator you have stopped running matters operationally: membership is chain-derived, so a staked validator that is not running still raises the quorum every other validator must meet.

### `validator status`

```bash
xchain-node validator status
```

Reads the persisted validator configuration and prints the public key, network, P2P address, seed nodes, oracle epoch, capabilities, the live capability-config path, and both wallet addresses with the signer directory in use. It never prints a key. If no validator has been initialized it prints a hint to run `validator init`.

## Telemetry

xchain-node collects anonymous usage telemetry by default to help track adoption and surface issues. Only the following are collected: an anonymous install ID, version numbers, which services are running, and basic OS/Docker info. The IP address is never stored: the hub derives at most a coarse region from the connection and discards it.

### Opt-out options (highest precedence first)

1. Pass `--no-telemetry` on any command invocation.
2. Set `XCHAIN_NODE_NO_TELEMETRY=1` in the environment before invoking xchain-node.
3. Once opted out via either of the above, the preference is persisted to `~/.xchain-node/telemetry.json` so subsequent runs also stay opted out without requiring the flag or env var.

To self-host the collector, override `XCHAIN_NODE_TELEMETRY_URL` with your collector's endpoint.

## Troubleshooting

### Docker not found

```
Error: docker --version failed
```

Install Docker and ensure it is running. Verify with `docker --version` and `docker ps`.

### Port already in use

A container fails to start because the host port is already bound. Check for conflicting containers or processes:

```bash
docker ps -a | grep {port}
lsof -i :{port}
```

Update the port in the config file (`config/{coin}-{network}`) and reinstall the affected service.

### MariaDB connection failure

```
Error: Couldn't open the xchain_node MariaDB database
```

The shared MariaDB container is not running or the per-user credentials are stale. Start the database container and retry:

```bash
xchain-node start database
```

If the container is running but the credentials are wrong, remove `~/.xchain-node/credentials.json` to trigger a re-provisioning on the next command.

### Container not found in module state

```
Error: container not found
```

The service was never installed, or its row in the `xchain_node.modules` table was removed. Use `xchain-node sync` to reconcile the table against running Docker containers, or re-install the service:

```bash
xchain-node sync
xchain-node install master xchain-encoder bitcoin mainnet
```

### Branch not found

```
Error: Invalid branch name: ...
```

Branch names are validated against `/^[a-zA-Z0-9._\-\/]+$/`. Shell metacharacters, spaces, and special characters are rejected. Use a valid branch name.

### Git clone failure

If `git clone` fails (network error, branch not found), xchain-node falls back to the `master` branch. If `master` also fails, the installation aborts with an error.

### Database container not running

If the MariaDB container is not running when installing a service that needs a database, xchain-node will fail during the database setup step. Start the database first:

```bash
xchain-node start database
```

### Hub unreachable after installation

The hub configuration update retries up to 10 times with 3-second delays. If the hub container is slow to start, this is normal. If it persists, check the hub container logs:

```bash
xchain-node logs xchain-hub
```

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
