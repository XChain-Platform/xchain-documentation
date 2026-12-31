<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# Supported Blockchains

The XChain Platform is designed to run on any number of blockchains. Adding support for a new blockchain requires only a coin-specific configuration file defining fee schedules, special addresses, and network parameters; the protocol specification, indexer logic, action handlers, and all tooling remain unchanged. The architecture scales horizontally: the decoder, indexer, encoder, and UTXO tracker run once per chain/network, while the hub, explorer, and sync each run as a single shared instance across all chains. The explorer routes each request to its coin's databases by the `/{COIN}/` URL prefix.

## Currently Supported

| Chain | Networks | Coin Node | Native Ticker | Status |
|---|---|---|---|---|
| **Bitcoin** | mainnet, testnet, regtest | `bitcoind` | `BTC` | Testnet/regtest active; mainnet pre-launch |
| **Litecoin** | mainnet, testnet, regtest | `litecoind` | `LTC` | Testnet/regtest active; mainnet pre-launch |
| **Dogecoin** | mainnet, testnet, regtest | `dogecoind` | `DOGE` | Testnet/regtest active; mainnet pre-launch |

Each chain supports three network types:

| Network | Purpose |
|---|---|
| **Mainnet** | Production network: real value and permanent transactions; user actions begin at the [launch instant](../protocol/flag-days.md) |
| **Testnet** | Public test network: free test coins, mirrors mainnet behavior |
| **Regtest** | Local regression testing network: instant block generation, fully controlled environment |

## Chain-Specific Differences

The same protocol specification applies across all chains. Chain-specific differences are limited to:

- **Fee amounts**: Issuance fees and DEX listing fees are configured independently per chain
- **Special addresses**: Each chain and network carries its own set of protocol role addresses (burn, gas, donation, and bridge escrow). Gas and donation addresses are distinct for every chain and network. The keyless burn and bridge-escrow literals can repeat where two networks share an address version byte (BTC and LTC testnet and regtest all use the same burn address), so an address alone does not tell you which network you are on; the ledgers stay separate because every chain and network runs its own services
- **Block timing**: Each chain has different block intervals and confirmation characteristics
- **Address formats**: Each chain uses its own address encoding (e.g., `1...` / `bc1...` for Bitcoin, `L...` / `ltc1...` for Litecoin, `D...` for Dogecoin)
- **Transaction parsing**: Litecoin requires stripping the HogEx flag; Dogecoin requires stripping AuxPoW headers before parsing with bitcoinjs-lib

Each chain and network combination runs its own independent set of services with its own databases. Tokens on Bitcoin are separate from tokens on Litecoin; they share the same protocol rules but maintain independent state. Cross-chain interaction is possible through four mechanisms: the ORDER action (which supports cross-chain limit orders settled by the validator federation), the SWAP action (token-for-token cross-chain exchange, also coordinated by the hub), XCALL (cross-chain contract calls that let a contract on one chain invoke a contract on another and receive the result as a callback), and the XBRIDGE action (which moves a token you already hold to another chain as the same asset, with no counterparty and no trade). Cross-chain swaps, new transfers to another chain and cross-chain contract calls are coming soon. They open on mainnet once they are rock solid. See [Cross-Chain Trading on XChain](../user-guide/cross-chain.md#moving-a-token-to-another-chain-xbridge) and [XBRIDGE](../protocol/actions/xbridge.md) for details.

## Adding New Blockchains

Any Bitcoin-compatible blockchain can be added to the XChain Platform. The requirements are:

1. The blockchain must support a Bitcoin-compatible JSON-RPC interface (standard `getblock`, `getrawtransaction`, etc.)
2. Transactions must be parseable by bitcoinjs-lib (with optional pre-processing for chain-specific quirks)
3. A single canonical coin file must be created defining the network parameters, special addresses, fee schedules, gas costs, and staking parameters per network

All coin-specific facts live in **one file per coin** in the canonical registry (`xchain-hub/src/coins/`), which is vendored byte-identically into every service. Adding a chain is "copy a file, change the values, add a consensus pin"; the protocol specification, indexer logic, action handlers, and tooling do not change. The full step-by-step procedure is in the developer guide: [Adding a Blockchain](../developer-guide/adding-a-blockchain.md).

If you represent a blockchain project and would like to add support for your chain to the XChain Platform, please get in contact at [https://dankest.llc](https://dankest.llc).

## Regtest and Private Blockchains

The **regtest** (regression test) network type is a locally-controlled blockchain environment where blocks are generated on demand rather than through proof-of-work mining. Regtest is essential for development and testing, but its capabilities extend far beyond that.

### Development and Testing

In regtest mode, the xchain-regtest-miner service monitors the mempool and mines blocks automatically, typically waiting a few seconds to batch transactions before generating a block. This enables:

- **Instant confirmation**: No waiting for miners; transactions are confirmed in seconds
- **Free transactions**: Regtest coins have no real value, so developers can test freely
- **Reproducible environments**: Start from block 0 with a known state every time
- **Automated testing**: The xchain-e2e-test suite runs entirely on regtest, creating wallets, broadcasting actions, and verifying state programmatically

### Custom Networks for Private Deployments

Regtest networks are fully isolated; they have no connection to any public blockchain. This makes them ideal for creating **custom private blockchain deployments** where an organization controls the entire network:

- **Private token platforms**: Companies can run XChain on a private regtest network to issue and manage tokens in a controlled environment with no public blockchain exposure
- **Internal asset tracking**: Track ownership, transfers, and audit trails for internal assets using the full XChain token lifecycle (ISSUE, SEND, MINT, DESTROY, SWEEP)
- **Controlled trading**: Use the built-in DEX (ORDER, DISPENSER) for internal markets with configurable fee structures
- **Data notarization**: Use BROADCAST and FILE actions to create tamper-proof records on a private chain
- **Custom governance**: Allow/block lists, minting windows, and lockable parameters provide fine-grained control over token behavior

A private deployment runs the same software stack as a public deployment; the only difference is that the coin node runs in regtest mode and the network is not connected to any public peers.

> **Note on licensing:** The XChain Platform is **open source** under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later), free to use, including commercially. Because the AGPL is copyleft, if you modify XChain and operate it as a network service, you must make your modified source available to its users. Organizations that want to run a **private, modified deployment without** the AGPL's source-disclosure obligations can obtain a **commercial license**; contact [legal@dankest.llc](mailto:legal@dankest.llc) or see the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
