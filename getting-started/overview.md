<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (c) 2025-2026 Dankest, LLC -->

# Overview

**What XChain is, why it matters, and where it's going**

A short, plain-language introduction to the platform. For the full protocol specification, see the [XChain Platform White Paper](../whitepaper.md).

---

## In one paragraph

XChain is a token platform that turns the world's most secure blockchains into programmable, multi-chain token networks: no sidechain and no new chain to trust. It embeds a complete protocol (tokens, a built-in exchange, cross-chain swaps, smart contracts, cross-chain contract calls, a native cross-chain token bridge that runs on testnet and regtest and is armed on mainnet, though closed to new transfers on mainnet and testnet from release 1.0.13 on, and on-chain data) directly inside ordinary blockchain transactions, so every token inherits the host chain's proof-of-work security wholesale. It is chain-agnostic by design and available today on the Bitcoin, Litecoin, and Dogecoin mainnets, testnets and regtest, with mainnet user actions open since the launch instant published in [Flag-Day Values](../protocol/flag-days.md). The product exists, runs, and has settled cross-chain trades end-to-end on test networks. Cross-chain swaps, new transfers to another chain and cross-chain contract calls are coming soon. They open on mainnet once they are rock solid.

## The problem

For a decade, the way to do "more than payments" on a blockchain has been to leave the secure chains behind: moving value onto sidechains and new Layer-1s with their own validators and their own trust assumptions, usually joined by outside bridge services. XChain takes the other route: tokens stay on the chains people already use, and moving between those chains is part of the protocol.

The largest, most liquid, most secure chains (Bitcoin and its relatives) were never extended to do this safely. The opportunity is to add the capabilities the market wants *on top of* those chains, inheriting their security instead of rebuilding it on something weaker.

## What XChain is

XChain is a **metalayer**: a protocol that runs above an unmodified base blockchain, using ordinary transactions to carry its data. Software running the protocol reads those transactions and derives its own state (balances, order books, contract storage) by a fixed, deterministic set of rules anyone can independently replay and verify.

The result is a full digital-token stack expressed as **38 standard ACTIONs**: issue and manage tokens (including non-fungible and limited-edition tokens), transfer and airdrop, trade on a native on-chain exchange, swap tokens trustlessly across chains, run parimutuel betting markets, deploy smart contracts and call them across chains, publish encrypted token-gated content, run staking, store data, and bridge tokens between chains, all secured by the base chain.

Critically, **none of this is Bitcoin-specific.** The metalayer technique works on any suitable chain. Bitcoin, Litecoin, and Dogecoin are the first three; adding another UTXO chain is a configuration change, not a rebuild. XChain is designed to grow into a platform spanning a large number of blockchains over time.

## Why us

XChain is built and stewarded by co-founders **Jeremy Johnson** and **Javier Varona Zavatti** of Dankest, LLC, both former maintainers of Counterparty, the canonical production metalayer protocol on Bitcoin. They kept a metalayer correct and live through real forks, real reorgs, and real user funds, and are now applying that experience to a clean, modern, multi-chain implementation.

## What makes it different

Three things are genuinely hard to replicate:

**Smart contracts on Bitcoin that cannot corrupt the ledger.** Most platforms make the contract engine *be* the protocol, so every contract bug can drain funds or mint tokens from nothing. XChain inverts this: contracts are *orchestration logic*; they cannot touch the ledger directly, only emit the same validated operations a user would, which pass through the same audited handlers. That delivers general-purpose programmability with the blast radius of a small, fixed, battle-tested rule set. Execution is fully deterministic and reorg-safe.

**AI- and web-callable Bitcoin contracts.** For now, only contracts on Bitcoin can ask for web data and AI answers. The responsible validators fetch an HTTPS resource or approved AI model independently, agree on and sign a canonical result, and the hub mirror delivers it to the callback at its signed effective time. Dogecoin records the answer, never Bitcoin, so anyone replaying the chain can reproduce the outcome. At and after the contract-request-refusal height, a request from a Litecoin or Dogecoin contract is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. Accepted requests that later expired are historical behavior below that height. The v3/v4 relay wire format is not in use. This supports AI-judged contests and moderation, parametric insurance, prediction markets settled from real sources, and data-reactive treasuries on Bitcoin.

**Cross-chain, inside the protocol.** XChain never hands a token to an outside chain or bridge operator. Cross-chain swaps are coordinated (never custodied) by a stake-weighted Byzantine-fault-tolerant validator network; tokens stay on their home chains and only ownership changes, and the same rail carries cross-chain contract calls. Cross-chain swap settlement has run end-to-end on testnet and regtest. Cross-chain swaps, new transfers to another chain and cross-chain contract calls are coming soon. They open on mainnet once they are rock solid. To move a token itself, the protocol has X-Bridge (the XBRIDGE action), which on the public networks carries XCHAIN, the platform's own fee token, on testnet and is armed on mainnet (bridging other tokens is armed on testnet, switching on chain by chain, and armed on mainnet from the block after each chain's first indexed block): it moves the token between supported chains by locking on its own chain and crediting the destination, with no outside contract ever holding the balance. New transfers to another chain are closed on mainnet and testnet from release 1.0.13 on. Tokens that are already on another chain can be sent back. Each credit needs the hub federation's signature and proof against the origin chain's [signed checkpoint](../protocol/xchain-bridge.md#trust-model). It is not trustless.

Reinforcing these: token-gated encrypted content that unlocks client-side with no key server, a staking primitive that lets any token back any contract on any chain, a fully transparent ledger anyone can replay from genesis, and a light-client path that lets an app verify a balance against quorum-signed checkpoints without trusting any single server.

## Token and economics

The gas token, **XCHAIN**, is conservative by design:

- **Zero-supply genesis**: the initial `MAX_SUPPLY` is 100,000,000 (8 decimals), but the genesis `ISSUE` carries no `MINT_SUPPLY`, so supply starts at zero. The cap limits how much can exist at one time, and `LOCK_MAX_SUPPLY` has frozen it since December 31, 2026. Genesis sets no supply locks, so burns reopen mint headroom, and the GAS owner can still issue `MINT_SUPPLY`. The launch plan becomes permanent only after `LOCK_MINT_SUPPLY` closes owner issuance and `LOCK_MINT` closes the public mint when it ends. Once all three locks are set, fee burns can only lower supply.
- **Rewards are paid, not minted**: validator rewards come from a pre-funded pool.
- **Demand** comes from fee payment and staking lockup.

The launch distribution honors the communities that pioneered Bitcoin-native tokens: genesis reserves tick-name ownership for prior holders (except six names reserved for other chains), while GAS issues 71,000,000 XCHAIN before launch. Of that supply, 51,000,000 was airdropped to seven groups on BTC and DOGE: 34,590,330 to holders of XCP and XDP, 7,043,507 to collectors, 6,589,943 to artists, 1,000,000 to people who minted the token named `GAS` on BTNS (the Broadcast Token Naming System, unrelated to XChain's GAS address), 658,155 to early supporters, 630,000 to community testers, and 488,065 to people who issued a token on BTNS. The [XCHAIN genesis page](../operations/xchain-genesis.md#who-received-the-airdrops) describes the groups. 15,000,000 went to the treasury, which runs and supports XChain Platform, and 5,000,000 went to the validator reward pool. Up to 29,000,000 more can be added through a 60-day public mint, with **0 to the team**. It ends when all 29,000,000 are taken, or at Bitcoin block 991,131. There is no ICO or team, founder, or advisor allocation; each address can mint 1,000 XCHAIN during the window. Final supply depends on mint participation and lands between 71,000,000 and the 100,000,000 cap. Full figures and the snapshot pins are in the [white paper](../whitepaper.md#133-genesis-and-fair-launch).

XChain is open source (AGPL-3.0) with a commercial license available for proprietary use.

## Status: built, not promised

- **Live on mainnet, testnet and regtest** for Bitcoin, Litecoin, and Dogecoin, with public explorer, encoder, and hub services behind TLS.
- **Mainnet has been open since January 1, 2027, 00:00 UTC.** Before the launch instant, the indexer admitted only validator actions and any pinned seed sources; ordinary user actions were skipped. See [Flag-Day Values](../protocol/flag-days.md) and [The mainnet launch gate](../protocol/protocol-activation.md#the-mainnet-launch-gate).
- **Cross-chain settlement proven end-to-end** between test networks.
- **Coming soon.** Cross-chain swaps, new transfers to another chain and cross-chain contract calls are coming soon. They open on mainnet once they are rock solid. Running your own mainnet node is coming soon.
- **Opening later.** Becoming a validator on mainnet opens after people are running their own nodes. Please do not stake XCHAIN to become a validator until then.
- **14 components** spanning the full stack: node manager, encoder, decoder, indexer, explorer, hub, UTXO tracker, VM, replication, SDK, multi-platform wallet, contract template library, regtest tooling, and end-to-end tests, plus a complete protocol specification.
- **A full developer SDK** (the full operation set, contract deploy/execute, cross-chain calls, light-client proof verification, live streaming, transaction building) with the wallet as a reference client.
- **AGPL-3.0 licensed**, with a commercial license available for proprietary use; the source repositories are public.

## Where it's going

Near term: protocol freeze, cross-chain swaps, new transfers to another chain and cross-chain contract calls on mainnet, running your own mainnet node, and after that becoming a validator on mainnet. The XCHAIN bridge (XBRIDGE) runs on testnet and regtest and is armed on mainnet from BTC height 950000, LTC height 3120000 and DOGE height 6240000; every credit has to agree with the origin chain's validator-signed checkpoint. New transfers to another chain are closed on mainnet and testnet from release 1.0.13 on. Tokens that are already on another chain can be sent back. Beyond: breadth across the UTXO family (each new chain is additive), deeper economic phases for the attestation framework, and (longer term) research toward account-model chains without reintroducing bridge risk.

---

*For the complete technical specification, read the [XChain Platform White Paper](../whitepaper.md).*

---

**Copyright (c) 2025-2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC, https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later) with a commercial license available for proprietary use.
