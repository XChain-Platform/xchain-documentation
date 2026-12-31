<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# XChain Node: Configuration

> **Note:** Running your own mainnet node is not open yet. It becomes available in a future release.

## Config File System

xchain-node uses a two-layer configuration system to generate environment variables for each managed service:

1. **Hardcoded defaults**: defined in `config_service.js` for each module type (40+ variables per coin-specific service)
2. **Config file overrides**: read from `config/{coin}-{network}` files in `KEY=VALUE` format

Config files are plain text with one variable per line. Values containing `=` (such as base64 tokens or passwords) are handled correctly; only the first `=` on each line is treated as the separator. Blank lines and lines without `=` are skipped.

Example `config/bitcoin-mainnet`:

```
NODE_EXPOSED_PORT=8333
DUST_AMOUNT=546
ENCODER_API_PORT=3003
```

When a config file is missing, xchain-node falls back to hardcoded defaults with a console warning.

## Environment Variables

### Coin-Specific Services

For each coin-specific service (encoder, decoder, utxo-tracker, indexer), xchain-node generates the following environment variables:

| Variable | Default | Description |
|---|---|---|
| `NETWORK` | `{network}` | Network identifier (`mainnet`, `testnet`, `regtest`) |
| `NODE_URL` | `node` | Coin node Docker hostname |
| `NODE_PORT` | 8332 / 18332 / 18444 | Coin node RPC port (varies by network) |
| `NODE_USER` | `rpc` | Coin node RPC username |
| `NODE_PASSWORD` | `rpc` | Coin node RPC password |
| `UTXO_TRACKER_URL` | `xchain-node-{coin}-{network}-xchain-utxo-tracker` | UTXO tracker Docker hostname |
| `UTXO_TRACKER_API_PORT` | `3001` | UTXO tracker API port |
| `UTXO_TRACKER_PORT` | `3001` | UTXO tracker internal port |
| `DECODER_DB_NAME` | `XChain_{TICKER}_{Network}_Decoder` | Decoder database name |
| `DECODER_DB_HOST` | `mariadb` | MariaDB Docker hostname |
| `DECODER_DB_PORT` | `3306` | MariaDB port |
| `DECODER_DB_USER` | `xchain_decoder_{coin}_{network}` | Decoder DB username |
| `DECODER_DB_PASS` | `xchain-password` | Decoder DB password |
| `DECODER_URL` | `xchain-node-{coin}-{network}-xchain-decoder` | Decoder Docker hostname |
| `DECODER_API_PORT` | `3002` | Decoder API port |
| `ENCODER_URL` | `xchain-node-{coin}-{network}-xchain-encoder` | Encoder Docker hostname |
| `ENCODER_API_PORT` | `3003` | Encoder API port |
| `INDEXER_URL` | `xchain-node-{coin}-{network}-xchain-indexer` | Indexer Docker hostname |
| `INDEXER_API_PORT` | `3004` | Indexer API port |
| `INDEXER_COIN` | `BTC` / `DOGE` / `LTC` | Coin ticker symbol |
| `INDEXER_NETWORK` | `{network}` | Network name |
| `INDEXER_DB_HOST` | `mariadb` | Indexer DB host |
| `INDEXER_DB_PORT` | `3306` | Indexer DB port |
| `INDEXER_DB_NAME` | `XChain_{TICKER}_{Network}_Indexer` | Indexer database name |
| `INDEXER_DB_USER` | `xchain_indexer_{coin}_{network}` | Indexer DB username |
| `INDEXER_DB_PASS` | `xchain-password` | Indexer DB password |
| `HUB_HOST` | `0.0.0.0` | Hub external host |
| `HUB_API_HOST` | `xchain-node-xchain-hub` | Hub Docker hostname |
| `HUB_PORT` | `10000` | Hub API port |

Regtest-only variables (added only when `network === 'regtest'`):

| Variable | Default | Description |
|---|---|---|
| `REGTEST_MINER_URL` | `xchain-node-{coin}-regtest-xchain-regtest-miner` | Regtest miner Docker hostname |
| `REGTEST_MINER_API_PORT` | `3005` | Regtest miner API port |

#### Origin indexer endpoints on a host that runs more than one network

An indexer reads other chains' indexers for bridge escrow proofs and, on a BTC indexer, for the DOGE reads ROLLCALL runs on. The node hands these to the container from the host environment, one network at a time, so a value written for testnet never reaches a mainnet indexer:

| Host variable | Reaches |
|---|---|
| `<NAME>_TESTNET` | testnet indexers, under the name `<NAME>` |
| `<NAME>_MAINNET` | mainnet indexers, under the name `<NAME>` |
| `<NAME>` (no suffix) | testnet and regtest indexers only |

`<NAME>` is one of `BTC_INDEXER_URL`, `LTC_INDEXER_URL`, `DOGE_INDEXER_URL`, `BTC_INDEXER_API_KEY` and `LTC_INDEXER_API_KEY`. The suffixed name for the indexer's own network is read first. A `KEY=value` line in the coin config file (`config/<coin>-<network>`, or its `.local` sidecar) still outranks every host value, and `<COIN>_INDEXER_API_URL` there outranks `<COIN>_INDEXER_URL`.

A mainnet indexer no longer takes the unsuffixed host value, which is a change for a host that set it once for all its stacks. The node logs one warning per name naming the suffixed variable to set, never the value. Where the missing value is the DOGE read, `install`, `update` and `recreate` of a mainnet BTC indexer are refused with the ROLLCALL wiring message until `DOGE_INDEXER_URL_MAINNET`, `DOGE_INDEXER_API_URL` or a config-file line supplies it. A `recreate` does not carry the old container's value for these names forward on a mainnet indexer either. `DOGE_INDEXER_API_URL` and `DOGE_INDEXER_API_KEY` ride the ROLLCALL rail and are passed to every network as before.

### Shared Services

For shared services (hub, explorer, sync), a separate set of variables is generated without coin/network-specific values:

| Variable | Default | Description |
|---|---|---|
| `HUB_HOST` | `0.0.0.0` | Hub external host |
| `HUB_API_HOST` | `xchain-node-xchain-hub` | Hub Docker hostname |
| `HUB_PORT` | `10000` | Hub API port |
| `EXPLORER_HOST` | `127.0.0.1` | Explorer external host |
| `EXPLORER_API_HOST` | `xchain-node-xchain-explorer` | Explorer Docker hostname |
| `EXPLORER_PORT_HTTP` | `18080` | Explorer HTTP port (external) |
| `EXPLORER_API_PORT_HTTP` | `8080` | Explorer API HTTP port (internal) |
| `EXPLORER_PORT_HTTPS` | `18081` | Explorer HTTPS port (external) |
| `EXPLORER_API_PORT_HTTPS` | `8081` | Explorer API HTTPS port (internal) |
| `SYNC_MODE` | `server` | Indexer-sync mode |
| `SYNC_API_PORT` | `3006` | Indexer-sync API port |

Two generated defaults worth knowing about:

- `EXPLORER_PORT_HTTP` / `EXPLORER_PORT_HTTPS` (and legacy `EXPLORER_PORT`) are honored from the host environment, so an operator can move the explorer's published ports without editing generated config.
- On **regtest**, fresh indexer installs default `INDEXER_ALLOW_UNAUTHENTICATED=true` when no `INDEXER_API_KEY` is configured: the indexer otherwise fails closed and every gated method 401s, which no local single-operator regtest stack can pass. A config-file value or host `INDEXER_API_KEY` still wins; mainnet and testnet stay fail-closed.
- `EXPLORER_INDEXER_API_KEY` is the key the explorer sends to the indexers it reads. Set it to use a separate key. When it is unset, the explorer reuses this node's `INDEXER_API_KEY`, but only while every indexer URL points at this node's own containers; with any remote `INDEXER_API_URL_*` override, the local key is never sent and the explorer gets no key unless you set one.

## Naming Conventions

| Entity | Pattern | Example |
|---|---|---|
| Docker image | `xchain-node-{coin}-{network}-{service}` | `xchain-node-bitcoin-mainnet-xchain-encoder` |
| Docker network | `xchain-node-{coin}-{network}` | `xchain-node-bitcoin-mainnet` |
| Database name | `XChain_{TICKER}_{Network}_{Service}` | `XChain_BTC_Mainnet_Decoder` |
| Database user | `xchain_{service}_{coin}_{network}` | `xchain_decoder_bitcoin_mainnet` |
| Module state key | `(module, coin, network)` in MariaDB | `(xchain-encoder, bitcoin, mainnet)` |
| Shared image | `xchain-node-{service}` | `xchain-node-database` |
| Base network | `xchain-node` | `xchain-node` |

## Operator / Runtime Environment Variables

These variables are read by xchain-node itself at startup. They control runtime behaviour such as module source overrides, telemetry, bootstrap integrity, and the Docker naming prefix. Set them in the invoking shell or a systemd unit before running any xchain-node command.

| Variable | Description |
|---|---|
| `NODE_PREFIX` | Override the Docker container/network name prefix (default: `xchain-node`). Must match `/^[a-z0-9][a-z0-9._-]*$/`; validated at load time. |
| `XCHAIN_NODE_MODULES_URLS_OVERRIDE` | JSON map of service names to local paths or alternative git URLs, e.g. `'{"xchain-indexer":"/path/to/local"}'`. Allows installing from a local clone instead of GitHub. Unknown keys are silently ignored; parse errors fall back to defaults with a warning. |
| `XCHAIN_NODE_EXTERNAL_DB` | Set to `1` to skip provisioning the bundled MariaDB container and instead use a host-native MariaDB. When set, all managed services have their DB connection env vars pointed at the external host. Supply `XCHAIN_NODE_EXTERNAL_DB_HOST`, `XCHAIN_NODE_EXTERNAL_DB_PORT`, and `XCHAIN_NODE_EXTERNAL_DB_ROOT_USER` alongside it. |
| `XCHAIN_NODE_EXTERNAL_DB_HOST` | Hostname or IP of the external MariaDB when `XCHAIN_NODE_EXTERNAL_DB=1` (first-run prompt suggests `172.17.0.1`, the default Docker bridge gateway). The services connect from inside containers on bridge networks, so use an address of the Docker host that MariaDB listens on, such as the bridge gateway IP. A loopback host (`127.0.0.1`, `localhost`, `::1`) is refused: the prompt asks again, a saved one is re-asked, and module config generation stops with an error naming this variable. |
| `XCHAIN_NODE_EXTERNAL_DB_PORT` | Port of the external MariaDB when `XCHAIN_NODE_EXTERNAL_DB=1` (default: `3306`). |
| `XCHAIN_NODE_EXTERNAL_DB_ROOT_USER` | Root username for the external MariaDB when `XCHAIN_NODE_EXTERNAL_DB=1` (default: `root`). Used during database and user provisioning. |
| `XCHAIN_NODE_EXTERNAL_DB_ROOT_PASSWORD` | MariaDB root password for the host-native (non-Docker) database, used alongside `XCHAIN_NODE_EXTERNAL_DB=1`. Avoids an interactive password prompt in headless installs. Supply alongside `XCHAIN_NODE_EXTERNAL_DB_HOST`, `XCHAIN_NODE_EXTERNAL_DB_PORT`, and `XCHAIN_NODE_EXTERNAL_DB_ROOT_USER`. |
| `XCHAIN_NODE_MODULE_MEMORY_MB_<SERVICE>` | Explicit container memory limit in MB for one service, e.g. `XCHAIN_NODE_MODULE_MEMORY_MB_XCHAIN_UTXO_TRACKER=4096` or `XCHAIN_NODE_MODULE_MEMORY_MB_XCHAIN_DECODER=1536` (the service name upper-cased with `-` as `_`). Applied as `--memory` and an equal `--memory-swap` at the next `install`, `update` or `recreate`. `0` disables the derived tracker limit. Without it, only the utxo-tracker is limited, to half the host RAM divided by the number of installed trackers (floor 1024 MB, ceiling 16384 MB); other services run unlimited because they do not size themselves to a cgroup limit. A host whose kernel has no memory cgroup controller accepts the flag and discards it, so confirm the limit landed after the create; [Memory on a multi-chain host](../../operations/deployment.md#memory-on-a-multi-chain-host) has the check and the Raspberry Pi OS fix. |
| `XCHAIN_NODE_STOP_TIMEOUT_SECONDS` | Seconds a coin node daemon is given to exit cleanly before docker kills it, on `update` and `recreate` and as the container's own `--stop-timeout` (default: `600`). A daemon flushes its chainstate only on a clean exit; a killed one re-validates from its last flushed block when it returns. Raise it on a host where a large `dbcache` flushes slowly (a Pi writing to a USB SSD). The update prints how long the daemon took and warns when the budget ran out. Applied at the next `update` or `recreate`. |
| `XCHAIN_NODE_MODULE_STOP_TIMEOUT_SECONDS_<SERVICE>` | Seconds one service container is given to exit cleanly before docker kills it, e.g. `XCHAIN_NODE_MODULE_STOP_TIMEOUT_SECONDS_XCHAIN_DECODER=300` (the service name upper-cased with `-` as `_`). Used by `stop`, `update`, `recreate` and `uninstall` and stamped on the container as `--stop-timeout`. Defaults: 120 for `xchain-decoder` and `xchain-utxo-tracker`, which break their loops at a block boundary, 30 for every other service. The coin daemon keeps `XCHAIN_NODE_STOP_TIMEOUT_SECONDS`. The node also derives the service's own drain timer from it, passing `SHUTDOWN_TIMEOUT_MS` as the budget less 20 seconds (half the budget below 40 seconds) so the service always gives up before docker's kill: the default 120 gives the decoder's and tracker's own `100000`. It does this for the decoder and utxo-tracker always and for any other service whose budget is overridden, and never when the module config sets `SHUTDOWN_TIMEOUT_MS` itself. Applied at the next `update` or `recreate`; until then `stop` warns that the running container still carries the timer it was created with. See [Stopping](operations.md#stopping). |
| `XCHAIN_NODE_NO_TELEMETRY` | Set to `1` to disable anonymous usage telemetry. Opt-out is also available via the `--no-telemetry` CLI flag or a persisted preference in `~/.xchain-node/telemetry.json`. |
| `XCHAIN_NODE_TELEMETRY_URL` | Override the telemetry collector endpoint (default: `https://hub.xchain.io/telemetry`). Useful for self-hosted collectors or test environments. |
| `HUB_API_KEY` | Write-tier API key xchain-node sends as `x-api-key` when calling the hub, and forwards into generated service `.env` files. Managed-hub peer catch-up never sends this key to another hub. Required whenever the hub runs keyed. When it is unset, a mainnet hub with no validator set-up gets a generated key in `config/hub.local`. Treat as a credential. |
| `HUB_CAPABILITY_CONFIG` | Host path of your own capability file for a mainnet hub with no validator set-up. It is copied to `config/hub-capabilities/operator-capabilities.json` and mounted at each deploy of the hub. When it is unset, xchain-node writes `config/hub-capabilities/capabilities.json` with every duty off. |
| `HUB_API_KEY_PREVIOUS` | The previous `HUB_API_KEY`, forwarded to the hub through its passthrough when set on the host, so the hub accepts it beside the new key while a rotation rolls out (see `components/hub/configuration.md`). `recreate` never carries a retired value forward from the old container, and logged commands mask it. Default: unset, which forwards nothing. Treat as a credential. |
| `FEE_DESTINATION` | Native-coin fee destination forwarded into the generated service `.env` files. **Honoured on testnet and regtest only**, and only when the more specific `XCHAIN_FEE_DESTINATION_<COIN>_<NETWORK>` is unset; on mainnet the bundled coin registry always wins, because fee acceptance is consensus and must not depend on an operator's environment. |
| `HUB_SYNC_PRICE_GRACE_S` | Seconds of grace the indexer allows on the hub mirror's `price_snapshots` watermark before its barrier holds a block. Forwarded into the indexer's generated `.env`. On regtest xchain-node defaults it to `0`, because a single-operator venue has no second writer to wait for; a value set in the host environment always wins. |
| `HUB_SYNC_ORACLE_GRACE_S` | The same grace for the `oracle_prices` stream. Same regtest default of `0` and the same precedence. |
| `HUB_SYNC_ATTEST_RESPONSE_GRACE_S` | The same grace for the `attestation_responses` stream, which gates the attestation response mirror's barrier. Same regtest default of `0` and the same precedence. |
| `LEVELDB_CACHE_BYTES` | Forwarded into the utxo-tracker container's generated `.env` when set and non-empty on the host at `install` or `update`; unset leaves the tracker's own default in place. The tracker reads it as its LevelDB block-cache size (see `components/utxo-tracker/configuration.md`). No default of its own here: xchain-node only passes the value through. |
| `LEVELDB_WRITE_BUFFER_BYTES` | Forwarded into the utxo-tracker container's generated `.env` on the same terms as `LEVELDB_CACHE_BYTES`; the tracker reads it as its LevelDB write-buffer size. No default of its own here. |
| `INDEXER_HEALTH_STALL_GRACE_MS` | Written into the indexer container's generated `.env` at `install` or `update`: how long, in milliseconds, the indexer waits before its health check reports a stall. When set and non-empty on the host it wins on any network; unset, testnet indexers get 600000 (10 minutes, since hub barrier waits there run about 8 minutes) and other networks keep the indexer's own default. Operational only, never consensus. |

### Telemetry collector

These configure a hub acting as the telemetry **collector**, and are forwarded into its generated `.env`. They are distinct from `XCHAIN_NODE_NO_TELEMETRY`, which controls whether *this* node reports.

| Variable | Description |
|---|---|
| `TELEMETRY_ENABLED` | Whether the collector accepts telemetry. Default `true`. |
| `TELEMETRY_RETENTION_DAYS` | Days of telemetry retained before pruning. Default `90`. |
| `TELEMETRY_IP_SALT` | Salt used to hash reporter IPs so they are aggregated without being stored. Empty by default; set it to a long random value on a real collector. Treat as a credential: changing it re-buckets historical data, and leaking it makes the hashes reversible by brute force. |
| `TELEMETRY_ADMIN_KEY` | Key gating the collector's admin endpoints. Empty by default. Treat as a credential. |
| `XCHAIN_NODE_BOOTSTRAP_SIGNING_KEY` | Path to an Ed25519 private key PEM file used to sign bootstrap archives when running `bootstrap create`. If unset the archive is created unsigned and consumers cannot verify provenance. |
| `XCHAIN_NODE_BOOTSTRAP_PUBKEY` | Path to the Ed25519 public key PEM file used to verify bootstrap archive signatures on restore (default: `src/config/bootstrap_signing_pubkey.pem` within the repo). Override when using a custom signing key. |
| `XCHAIN_NODE_REQUIRE_SIGNED_BOOTSTRAP` | Set to `0`, `false`, or `no` to allow restoring bootstrap archives that have no accompanying signature (e.g. for a self-hosted bootstrap source). Default behaviour is fail-closed: unsigned or unverifiable archives are refused. |
| `XCHAIN_NODE_REQUIRE_SIGNED_RELEASE` | Set to `0`, `false`, or `no` to install a pinned release without verifying its `SHA256SUMS.asc` against the release signing key shipped at `tools/release/release-signing-key.asc` (airgapped and development use). Default behaviour is fail-closed: a missing, tampered or wrongly-keyed signature refuses the install. The override announces itself on every run, and what it gives up is provenance: the install is still pinned to exact commits, but nothing proves who published those pins. |
| `XCHAIN_NODE_GPG_BIN` | Path to the `gpg` binary used for release signature verification (default: `gpg` on `PATH`). Set it where gnupg is installed outside the default path; an absent gpg refuses the install rather than skipping the check. |
| `XCHAIN_NODE_NO_SELF_UPDATE` | Set to `1`, `true`, or `yes` to make `update` leave the CLI checkout where it is and update only the services (default: unset, so an `update` that targets a release first moves the CLI to that release, verifies the release tag's signature, reinstalls its dependencies and re-runs the command on the new code). For a checkout you manage yourself. |
| `XCHAIN_NODE_UPDATE_TARGET` | Set by the CLI on the command it re-executes after moving itself to a release (the value is that release tag, e.g. `v0.16.0`); the re-run reads it as the resolved target and as the guard against moving again. Not meant to be set by hand; default unset. |
| `XCHAIN_NODE_HUB_SIGNER_DIR` | Host directory holding an operator signer module for the hub's on-chain DOGE publishers (ANCHOR / oracle / attestation). Mounted read-only at `/XChainHub/operator-signer` and wired to the hub via `HUB_SIGNER_MODULE` (`<dir>/signer.js`; see `xchain-hub` `examples/doge-signer.example.js` for the module contract). |
| `XCHAIN_NODE_DB_BUFFER_POOL_SIZE` | Passes `--innodb-buffer-pool-size` to the shared MariaDB container (e.g. `16G`). Leave unset on laptops / single-chain nodes. |
| `XCHAIN_NODE_DB_MAX_CONNECTIONS` | Passes `--max-connections` to the shared MariaDB container. Unlike the other tuning flags, this one has an xchain-node default of `1000` when unset: the image default of 151 saturates on a shared multi-chain container and surfaces as misleading "Can't connect to MariaDB" errors. |
| `XCHAIN_NODE_DB_FLUSH_LOG_AT_TRX_COMMIT` | Passes `--innodb-flush-log-at-trx-commit` to the shared MariaDB container (e.g. `2` for faster, less durable flushing). |
| `ALLOW_NO_COLOCATED_HUB_DB` | Forwarded into the explorer's env: set to `1` to let a regtest/dev explorer start without a hub-mirror (checkpoint) schema configured for every serving coin. |
| `CORS_ORIGIN` | Forwarded into every managed service's generated `.env` as its CORS origin. Defaults to `*`, which is right for a local or regtest stack and too permissive for a public deployment; set it to your own origin there. |
| `XCHAIN_NODE_DB_ROOT_PASSWORD` | MariaDB root password for the **bundled** container (the external-DB equivalent is `XCHAIN_NODE_EXTERNAL_DB_ROOT_PASSWORD`). On a fresh install this becomes the password the container is created with; against an existing container it is verified before use. Same credential-handling caveat as the external-DB password below. |
| `XCHAIN_NODE_DB_CONTAINER_ROOT_PASSWORD` | Root password for the MariaDB container named by `reset --db-container`, used only when that container's own environment carries none. When neither logs in, the reset falls back to each service's own database login. Treat as a credential. |
| `XCHAIN_NODE_DB_DATA_DIR` | Pin the bundled MariaDB datadir to a host path (e.g. `/var/lib/mysql` on a fast NVMe mount) instead of the image's anonymous volume, which lands under Docker's data-root and is often a bulk HDD. Unset leaves behaviour unchanged. |
| `XCHAIN_NODE_CONTAINERD_ROOT` | Override the containerd root used for disk accounting (default `/var/lib/containerd`, the Debian/Ubuntu location). Set it for non-standard installs, or to silence a false positive when containerd was already relocated to a path xchain-node cannot infer. |
| `XCHAIN_NODE_LOCK_DIR` | Directory holding `command.lock`. Defaults to the same per-user directory as `credentials.json`. Test and ops override. |
| `XCHAIN_NODE_LOCK_WAIT_MS` | How long a non-mutating command waits for a lock-holding mutator before giving up. Bounded on purpose: a read-only command pauses and then errors clearly rather than provisioning concurrently and corrupting the stack. Default `15000`. |
| `XCHAIN_NODE_MUTATING_LOCK_WAIT_MS` | How long a **mutating** command waits for a lock holder before refusing. Default `0`, which keeps the interactive contract: run a deploy while another one holds the lock and you are told immediately, rather than left watching a silent prompt. Set it on an unattended caller so a scheduled run waits out a deploy instead of losing its work. A publish cron is the case this exists for: `bootstrap create` is a mutating command, so at `0` it fails the instant any `update` is running, and the whole run is reported as a create failure even though the machinery was fine and was correctly deferring. |
| `XCHAIN_DATABASE_MAINTENANCE_LOCK_WAIT_SECONDS` | How long database backup and `db-pool-resize` wait for their shared maintenance lock before failing. It must be an integer from 1 through 99999. Default `900` (15 minutes). |
| `HUB_NETWORK` | Which network the hub judges on (`mainnet`, `testnet`, `regtest`). A validator-mode hub REFUSES TO BOOT without it, so `validator init` writes the network you initialised with into the generated config. On a standalone (non-validator) install it is derived instead: the network every coin stack of this deployment runs on, or the network the running `install` names on a first install. A deployment spanning two networks cannot be derived from, so the hub is left without one and says so; set this variable to settle it. Host env always wins. |
| `EXPLORER_URL` | Base URL `validator stake` reads balances, UTXOs, stake state and mint policy from. Defaults to the public explorer, so staking works before you run any stack of your own. Point it at your own explorer to stake against a private deployment. |
| `DOGE_ADDRESS` | The Dogecoin address the validator publishes price rounds and anchors from. Written by `validator init` from the wallet it generates; host env wins, so an operator running their own publisher is not overridden. Public value. |
| `DOGE_PUBKEY_HEX` | Public key for that same publisher address, wired into the hub alongside it. Written by `validator init`; host env wins. Public value. |
| `DOGE_ENCODER_URL` | Encoder the publisher submits its DOGE transactions through. Defaults to the public encoder for the network you initialised. Public value. |
| `BTC_ENCODER_URL` | Encoder the dedicated BTC publisher signer builds and relays its transactions through. `validator init` writes it into the signer's 0600 `btc.env`, defaulting to the public encoder for the network you initialised; a host value wins and is also forwarded to the hub. Public value. |
| `BTC_ENCODER_API_KEY` | API key for the BTC encoder when it runs keyed. Forwarded to the hub through its passthrough, and the validator signer writes it as a `BTC_ENCODER_API_KEY=` line into its 0600 env. Default: unset, which writes no line and forwards nothing. The value is never printed. Treat as a credential. |
| `LTC_ENCODER_API_KEY` | API key for the LTC encoder, on the same terms as `BTC_ENCODER_API_KEY`. Default: unset. Treat as a credential. |
| `DOGE_ENCODER_API_KEY` | API key for the DOGE encoder, on the same terms as `BTC_ENCODER_API_KEY`; the validator signer also presents it to the SDK. Default: unset. Treat as a credential. |
| `XCHAIN_SPEND_HALT` | Any non-empty value halts validator spending: stake and unstake refuse before reading the key and again before each broadcast, quoting the value (first 500 characters) as the reason. Unset it to resume. Default: unset. |
| `XCHAIN_SPEND_HALT_FILE` | Path of an extra halt marker file checked beside the node config directory's `SPEND-HALT` marker. While either file exists, stake and unstake refuse to spend; delete the marker to resume. Default: unset, so only `SPEND-HALT` in the config directory is checked. |
| `XCHAIN_NODE_STAKE_WIF` | **Credential.** Private key for the stake/fee wallet, read by `validator init --import-stake-key` so an existing funded key can be adopted instead of generating a new one. Without it that flag falls back to a hidden prompt. Supplying it non-interactively is the point: a scripted install should not need a TTY. |
| `XCHAIN_NODE_DOGE_WIF` | **Credential.** Private key for the DOGE publisher wallet, read by `validator init --import-doge-key`, with the same prompt fallback and the same reason. |
| `XCHAIN_NODE_AUTOHEAL_STATE_DIR` | Directory holding autoheal state. Defaults to the same per-user directory as `credentials.json`. Test and ops override. |
| `XCHAIN_NODE_AUTOHEAL_STOPPED_POLICY` | What a later autoheal pass does when an interrupted restart left a container stopped. Default `escalate` preserves current behavior and requires an operator. Set `resume` to opt into automatic start retries with exponential backoff and a limit of three attempts. |
| `XCHAIN_NODE_AUTOHEAL_GRACE_MS` | How long a container must stay continuously unhealthy before `autoheal` considers restarting it. Default `120000`. |
| `XCHAIN_NODE_AUTOHEAL_COOLDOWN_MS` | Base wait before `autoheal` restarts the same container again. Each further restart of a container that has not recovered doubles the wait, up to the ceiling below, and the doubling resets once it recovers. Default `600000`. |
| `XCHAIN_NODE_AUTOHEAL_COOLDOWN_CEILING_MS` | Upper bound on the doubled cooldown, so a container that never recovers settles at one restart per ceiling. There is no attempt cap. Default `21600000` (6 hours). |
| `XCHAIN_NODE_AUTOHEAL_PROBATION_MS` | How long after an autoheal restart a passing health probe counts as that restart's own artifact rather than recovery, so it does not reset the backoff. Widen it to match when you widen a service's start period with `XCHAIN_NODE_HEALTH_START_PERIOD_<SERVICE>`. Default `150000`. |
| `GITHUB_TOKEN` / `GH_TOKEN` | Personal access token for GitHub downloads. Raises the anonymous API rate limit and is required to reach private module repositories. `GITHUB_TOKEN` is checked first. Treat as a credential: supply it from the environment, never a checked-in file. |
| `BTC_INDEXER_API_URL` | BTC indexer JSON-RPC URL. It anchors the validator-mode price oracle (`hub.getlatestblock`) and, on every hub, the capability-snapshot reads that decide whether an on-chain PRICE batch carries enough signer stake. Read from the host environment so a hub that is **not** co-located with a BTC indexer can point at a reachable one. Left unset, the install composes the co-located bitcoin indexer for the hub's own network when this deployment runs one; with none to compose the install warns and the hub falls back to its local resolution. |

The five below are read by the **DOGE signer** the hub mounts read-only, not by
`xchain-node` itself. They live in that signer directory's own `.env`, which is
why `DOGE_WIF` is the one credential here: it stays in the mounted directory and
is never written into the service config. The signer fails at load time rather
than starting unable to sign, because the hub treats a configured-but-broken
signer as fatal.

| Variable | Purpose |
|---|---|
| `DOGE_NETWORK` | Network the signer signs for. Must match the hub's. |
| `DOGE_WIF` | **Credential.** Private key for the publisher address. Lives only in the mounted signer directory, mode 0600. Never put it in a service config or a base config file. |
| `DOGE_FEE_PER_KB` | Fee rate in DOGE per kB for published transactions. Unset means the encoder's estimate. |
| `DOGE_MAX_PUBLISH_FEE_SATS` | The most a single Dogecoin publish transaction may pay in fees, in satoshis (default `100000000`). |
| `DOGE_MAX_PHASE_FUNDING_SATS` | The most one publish phase may fund, in satoshis (default `100000000`). |

### Validating on-chain PRICE on a node that is not a validator

Every `xchain-node` install points its coin indexers at the hub container on the
same host (`HUB_API_URL`), and that hub is what judges the PRICE batches the
indexer reads off the chain. It needs two things before it can judge one:

- **its network**, because the batch rules (signature wrapping, the quorum mode,
  the accepted pair names) are keyed on it. Derived as described above, or set
  `HUB_NETWORK` yourself;
- **a reachable BTC indexer**, because the signer stake behind a batch is read
  from capability snapshots anchored on Bitcoin. A node that runs a
  `bitcoin` stack on the same network already has one; any other node points
  `BTC_INDEXER_API_URL` at a BTC indexer it can reach.

With either missing the hub cannot obtain a signer set, so the indexer records
every on-chain PRICE batch as invalid for insufficient signer stake, logs it once
per block and writes nothing. Nothing else breaks and nothing retries, so the
symptom is a price mirror that never fills. The install prints a warning for each
condition; both are worth fixing before the node is expected to price fees.

### Bootstrap

| Variable | Description |
|---|---|
| `XCHAIN_NODE_BOOTSTRAP_BASE_URL` | Base URL for published bootstrap archives (default `https://sync.xchain.io/bootstraps`). Layout is `<base>/<module>/<coin>/<network>/latest.tgz`. Auto-restore is on by default on a fresh install. |
| `XCHAIN_NODE_BOOTSTRAP_DIR` | Where bootstrap archives are written and read (default: the data directory). Bootstrap archives are the one artifact whose size is unbounded by the install (a mainnet tracker archive runs to tens of GB, and LTC mainnet alone is 45G of source data), so this exists to land them on a big volume **without** relocating live module data. |
| `XCHAIN_NODE_NO_BOOTSTRAP` | Set to `1` to skip the auto-download/restore and sync from scratch. Equivalent to the global `--no-bootstrap` flag, which sets this variable. |
| `XCHAIN_NODE_FORCE_BOOTSTRAP` | Set to `1` to restore a published bootstrap even when the service's data directory is already populated. Normally a populated service is left alone, because the restore wipes that directory. Use this when a restore failed on the install that would have taken it: the service then starts syncing from scratch, which makes it look populated to every later run, so the one chance at a bootstrap is otherwise spent on the attempt that failed. The end-of-install summary names this flag whenever a restore did not happen. |
| `XCHAIN_NODE_BOOTSTRAP_MAX_LAG_BLOCKS` | Maximum blocks a bootstrap source may trail the chain tip and still be accepted (default `100`). |
| `XCHAIN_NODE_BOOTSTRAP_SKIP_HEALTH_GATE` | Set to `1`/`true`/`yes` to skip the bootstrap source health gate entirely. The gate exists to stop a stale or unhealthy source becoming a published archive; skip it only deliberately. |
| `XCHAIN_NODE_SKIP_NODE_TIP_GUARD` | Set to `1`/`true`/`yes` to skip the restore-time comparison between a bootstrap archive's end height and the coin node's tip. Default unset: a node below the archive is reported as `WAITING FOR NODE` when the service waits it out (the node is in initial block download), and the restore is refused when the service would read the lower tip as a reorg (an image without the wait, or a node out of initial block download). Logs a loud warning when skipped. |
| `XCHAIN_NODE_ENCODER_MAINTENANCE_FILE` | Path, inside the coin's encoder container, that `BootstrapService` writes a JSON sentinel into (via `docker exec`, no bind mount or container recreate needed) around the UTXO tracker stop/restart a bootstrap publish performs, and removes again once the publish ends. Default `/tmp/xchain-encoder-maintenance.json`. Declares the resulting encoder outage as planned maintenance rather than a fault, so the public status board shows "Maintenance" instead of "Degraded" for the run. Must be set to the same value as the encoder's own `ENCODER_MAINTENANCE_FILE`, since that is the path the encoder reads back. |
| `XCHAIN_NODE_REINDEX_LEDGER_DIR` | Test/ops override for the directory holding the bootstrap-reindex ledger (`bootstrap-reindex.json`). Default matches `CredentialsService`'s per-user directory, `~/.xchain-node`. `reset` records, per `(module, coin, network)` combo, when it last wiped and rebuilt that combo's data; `bootstrap create`'s scheduler compares that timestamp against the combo's last successful publish and pulls the combo into its plan as due whenever the reindex is newer, even when the normal schedule or tracker opt-in would otherwise have skipped it. Kept outside `XCHAIN_NODE_DATA_DIR` on purpose: a marker stored under the data dir would be erased by the very reset it exists to record, and would not be on the path a publisher staging bootstraps to a different data dir would read. |

### Go-live gate

`xchain-node` runs a pre-flight check before deploying a **mainnet** write surface (and before the hub and sync shared services, which deploy with no coin/network). It refuses the deploy if the configuration is not launch-ready.

On mainnet, the installer grants a mainnet indexer account only its own HubMirror database, preventing one indexer from accessing another indexer's mirror.

| Variable | Description |
|---|---|
| `XCHAIN_NODE_GO_LIVE` | Arm the go-live pre-flight. Until this is truthy, mainnet write surfaces are not treated as live. |
| `XCHAIN_NODE_SKIP_GO_LIVE_GATE` | Set truthy to skip the pre-flight checks entirely. Logs a loud warning; intended for controlled test venues, not production. |
| `XCHAIN_NODE_SKIP_MIGRATION_PRECONDITION` | Set to `1`/`true`/`yes` to install a module whose source asserts a database migration that has not been applied. The precondition exists because such an update starts a service against a schema it expects to have changed; skip it only when you are applying the migration yourself. |
| `EXPLORER_CHECKPOINT_SELF_SYNC` | _(unset)_ | Opt in to a self-synced checkpoint mirror for the explorer. When set, the generated explorer config gains a `checkpoint` database descriptor whose host, port, user and password are taken from the indexer's own, plus a `<INDEXER_DB_NAME>_HubMirror` schema the explorer provisions and keeps current from the hub. Leave unset where `database.checkpoint` is pointed at a real hub schema by hand |
| `HUB_API_URL` | derived from the hub container name and port | Base REST URL the explorer's mirror writer uses to pull hub-mirrored tables. Distinct from `HUB_API_HOST`/`HUB_PORT`, which feed the ordinary config poll rather than the mirror. Emitted only when `EXPLORER_CHECKPOINT_SELF_SYNC` is set |
| `HUB_SEED_URLS` | _(unset)_ | Comma-separated hub feed URLs forwarded to every indexer and to a self-syncing explorer. `default` expands to the selected network's built-in seeds; use explicit URLs on regtest. When set, xchain-node omits the pinned feed `HUB_API_URL` while retaining `HUB_CONFIG_URL`. On mainnet an indexer is not installed, updated or started without it, unless the node is a mainnet validator or `HUB_API_URL` names another hub, because the hub of a plain node does not hold the records that only validators sign. An address of the node itself does not count, as far as xchain-node can recognise it, and neither does a value that is not a plain `http://` or `https://` address. xchain-node does not ask a hub whether its records are complete. After `validator init` this check no longer applies, even before the validator has a stake. It covers only starts made with xchain-node, not a `docker start` by hand. A refusal does not stop an indexer that is already running; do not trust its results, and stop it with the command the message gives. The built-in seeds serve only callers that hold their feed key. |
| `HUB_FEED_API_KEY` | _(unset)_ | Read-only credential forwarded to every indexer, a self-syncing explorer, and the managed hub for subscriptions, snapshots, discovery and peer catch-up. A managed hub never falls back to `HUB_API_KEY` for outbound catch-up; unset sends no credential and keeps admission frozen if every peer refuses. Treat as a credential. |
| `HUB_PUBLIC_API_URL` | _(unset)_ | Externally reachable API URL forwarded to a managed hub so it can advertise itself to peers and through `gethubs`. There is no derived default. |
| `EXPLORER_VM_QUERY_ENABLED` | _(unset)_ | Passed through verbatim to the explorer to enable contract read-method simulation. The reader tests for the exact string `true`, so the value is not coerced |
| `EXPLORER_RATE_LIMIT_RPM` | _(unset; explorer defaults to `180`)_ | Passed through to the explorer: requests per minute per IP across its whole API. A private venue reached through one tunnel or proxy is a SINGLE IP to this limiter, so every browser and every automated run on that host shares one budget; a browser-driven test suite alone sustains several hundred a minute. Left unset, the explorer's public-facing default applies. |
| `EXPLORER_FEE_QUOTE_RATE_LIMIT_RPM` | _(unset; explorer defaults to `120`)_ | Passed through to the explorer: the tighter limit on `/{COIN}/api/feequote`, `/oraclefeequote` and `/feeschedule`. Raise it alongside the one above on a venue whose only client is a test suite composing fee-bearing actions back to back. |
| `EXPLORER_PREFLIGHT_POST_RATE_LIMIT_RPM` | _(unset; explorer defaults to `60`)_ | Passed through to the explorer: the limit on `POST /{COIN}/api/preflight`, the one unauthenticated route that accepts a large body. |
| `EXPLORER_TIP_MAX_AGE_S` | _(unset; explorer defaults to `21600`)_ | Passed through to the explorer: the age in seconds past which a coin's newest indexed block counts as stale, after which the explorer marks that coin's responses stale (and, only with the explorer's `EXPLORER_STALE_FAIL_CLOSED=1`, refuses its reads with `503 COIN_DATA_STALE` and drops it from `/{COIN}/api/status`'s `available` map). `0` disables the gate. **The regtest miner's default heartbeat advances an empty chain every 60 seconds.** Set this to `0` on a regtest-only venue that deliberately disables the heartbeat with `IDLE_MINE_INTERVAL_MS=0`; otherwise a stale regtest coin means the miner is paused, down, or not producing blocks. The explorer's own per-coin `EXPLORER_TIP_MAX_AGE_S_<COIN>` form is not carried through here - set it on the explorer directly if you need to exempt one chain rather than all of them. |
| `ENCODER_TRUST_PROXY` | _(unset; encoder defaults to `loopback, uniquelocal`)_ | Passed through to the encoder: the fronting proxy's address as the encoder sees it, e.g. the services host's egress address, so it recovers the real client IP from `X-Forwarded-For` instead of keying its per-IP limiter on the proxy's own address for every visitor. Accepts the Express `trust proxy` forms: `false`, a hop count, or an address/CIDR list. |
| `ENCODER_RATE_LIMIT_RPM` | _(unset; encoder defaults to `60`)_ | Passed through to the encoder: requests per minute per IP. A host value wins over the regtest-only `99999` this project sets by default, so an operator override still survives an `update`/`recreate` on a regtest venue. |
| `EXPLORER_CHECKPOINT_LIST_RATE_LIMIT_RPM` | _(unset; explorer defaults to `120`)_ | Passed through to the explorer: the limit on the checkpoint-list route. |
| `EXPLORER_CHECKPOINT_VERIFY_RATE_LIMIT_RPM` | _(unset; explorer defaults to `60`)_ | Passed through to the explorer: the limit on the checkpoint-verify route. |
| `EXPLORER_ACTION_PROOF_RATE_LIMIT_RPM` | _(unset; explorer defaults to `90`)_ | Passed through to the explorer: the limit on the action-proof route. |
| `EXPLORER_VALIDATOR_SET_PROOF_RATE_LIMIT_RPM` | _(unset; explorer defaults to `30`)_ | Passed through to the explorer: the limit on the validator-set-proof route. |
| `EXPLORER_VM_QUERY_RATE_LIMIT_RPM` | _(unset; explorer defaults to `20`)_ | Passed through to the explorer: the limit on the VM-query route (`contract.html` read simulation). |
| `EXPLORER_BATCH_RATE_LIMIT_RPM` | _(unset; explorer defaults to `72`)_ | Passed through to the explorer: the shared limit on the two batch routes, `POST /{COIN}/api/balances` and `POST /{COIN}/api/coinpay_obligations`. |

> **Note on `XCHAIN_NODE_EXTERNAL_DB_ROOT_PASSWORD`:** this is a credential value. Pass it via your deployment environment or secrets manager; do not store it in config files checked into version control.

## Host Environment Variables (path overrides)

These env vars override where xchain-node stores its filesystem state on the host. Set them in the shell, systemd unit, or host-provisioning playbook **before** invoking `xchain-node install` or any other command. All five fall back to their in-repo defaults if unset, so existing installs are unaffected.

| Variable | Default | What goes here |
|---|---|---|
| `XCHAIN_NODE_DATA_DIR` | `<repo>/data` | Per-coin/network/module persistent state. Includes bootstrap output `.tar.gz` archives for utxo-tracker / decoder / indexer. **Hundreds of GB to several TB on mainnet**: point at a large volume (see [Disk Space](../../operations/deployment.md#disk-space)). |
| `XCHAIN_NODE_TMP_DIR` | `<repo>/tmp` | Bootstrap inner work archives (`data.tar.gz`, `data.sha256`) and module-update clones. **Tens to hundreds of GB during bootstrap operations**: point at the same large volume as `XCHAIN_NODE_DATA_DIR`. |
| `XCHAIN_NODE_MODULES_DIR` | `<repo>/modules` | Git clones of every sibling xchain-* repo. 1–3 GB total. |
| `XCHAIN_NODE_CRYPTO_NODES_DIR` | `<repo>/crypto_nodes` | Downloaded Bitcoin/Doge/Litecoin tarballs + extracted binaries. 100–500 MB per coin. |
| `XCHAIN_NODE_CONFIG_DIR` | `<repo>/config` | Generated per-service `.env` files. Small. |
| `XCHAIN_NODE_BLOCKS_DIR` | (unset → inside data volume) | Optional host path for the coin node's `blocks/` directory. If set, mounted as `/blocks` into the docker container so chain data can live on a separate disk from the rest of the node state. |
| `XCHAIN_NODE_ALLOW_DEGRADED_EXPLORER` | (unset → install fails) | Accepted values `1`, `true`, `yes`, case-insensitive. An `install` that creates a coin stack waits for the explorer to start serving coin data and fails when it never does; an install that adds no coin stack does not wait. Set this to continue anyway, accepting a stack whose explorer answers but serves no coins. Intended for callers that knowingly want the rest of the stack without a converged explorer; leave it unset on any node meant to serve reads. |
| `XCHAIN_NODE_ALLOW_NO_DOGE_READ` | (unset → deploy refused) | Any value other than empty, `0`, `false` or `no` enables it. `install`, `update` and `recreate` refuse a bitcoin `xchain-indexer`, or a validator-mode `xchain-hub`, on a network whose roll call is armed when neither `DOGE_INDEXER_API_URL` nor `DOGE_INDEXER_URL` is set, because that indexer defers every block from the first epoch close and that hub publishes no roll call. Set this to deploy anyway with a warning, for a single-coin regtest venue that runs no roll call; never on a validator. |

> **⚠️ Testnet / regtest write to a network-prefixed subdirectory.** Dogecoind and litecoind place block data under a per-network subdirectory of the datadir on every network except mainnet:
>
> | Coin / network | Blocks land in |
> |---|---|
> | DOGE / LTC mainnet | `blocks/` |
> | DOGE testnet | `testnet3/blocks/` |
> | LTC testnet | `testnet4/blocks/` |
> | DOGE / LTC regtest | `regtest/blocks/` |
>
> The `testnet4/` path above is Litecoin's testnet directory. BTC testnet4 is a separate network.
>
> This matters if you ever try to free up disk by hand-mounting *only* the bare `blocks/` path, e.g. `-v /misc/dogecoin/testnet/blocks:/root/.dogecoin/blocks`. On testnet/regtest the daemon writes to `testnet3/blocks/` (etc.), which that bind does **not** cover, so the mount silently catches nothing and blocks keep accumulating on the default disk. No error is raised.
>
> `XCHAIN_NODE_BLOCKS_DIR` avoids this trap entirely: xchain-node starts the daemon with `-blocksdir=/blocks`, which the daemon honours on every network, so all per-network subdirectories land inside the mounted path (`/blocks/testnet3/blocks/`, `/blocks/regtest/blocks/`, …). A single host bind therefore covers mainnet, testnet, and regtest uniformly. See [Disk Management](../../operations/disk-management.md) for the full disk-offload guide.

### Recommended setup for a chain-node host with a small root volume

On a host with a small `/` partition and a large secondary volume (mounted at `/misc` in this example), set these before installing:

```bash
export XCHAIN_NODE_DATA_DIR=/misc/xchain-node-data
export XCHAIN_NODE_TMP_DIR=/misc/xchain-node-tmp
export XCHAIN_NODE_MODULES_DIR=/misc/xchain-node-modules
export XCHAIN_NODE_CRYPTO_NODES_DIR=/misc/xchain-node-crypto_nodes
```

Without these overrides the small `/` partition fills the moment a bootstrap is created (inner work archive + outer archive together can reach hundreds of GB for BTC mainnet, estimated as of December 2026, and grow with the chain).

## Internal Constants

| Constant | Value | Location | Description |
|---|---|---|---|
| `NODE_PREFIX` | `xchain-node` | src/config/index.js | Prefix for all Docker container and network names |
| `SEP` | `-` | src/config/index.js | Separator for Docker naming (`xchain-node-bitcoin-mainnet`) |
| `DB_SEP` | `_` | src/config/index.js | Separator for database naming (`xchain_decoder_bitcoin_mainnet`) |
| `DB_NAME` | `xchain_node` | credentials_service.js | MariaDB database name used to store module state |

### NODE_PREFIX Validation

The `NODE_PREFIX` can be overridden via the `NODE_PREFIX` environment variable. It is validated against `/^[a-z0-9][a-z0-9._-]*$/` on load: shell metacharacters, spaces, uppercase letters, and dollar signs are rejected with a clear error.

### Port Validation

All port values are validated via `validatePort()` before reaching Docker command construction:

- Accepts integers 1–65535
- Accepts digit-only strings ("8332") that parse to valid integers
- Rejects floats, NaN, Infinity, negative numbers, zero, strings with non-digit characters

### Branch Name Validation

Branch names are validated against `/^[a-zA-Z0-9._\-\/]+$/` in `resolveArgs()`:

- Accepts: `master`, `develop`, `feature/my-branch_v1.0`
- Rejects: `master;rm -rf /`, `` master`whoami` ``, `$(whoami)`

### Container ID Validation

Container IDs returned by `docker run` are validated against `/^[a-f0-9]{64}$/`:

- Must be exactly 64 lowercase hex characters
- Rejects IDs with injection payloads, wrong lengths, or non-hex characters

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
