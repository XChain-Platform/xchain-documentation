<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# What is XChain?

## The Short Version

XChain is a token protocol that runs on top of existing blockchains. It is chain-agnostic by design and available today on the Bitcoin, Litecoin, and Dogecoin mainnets, testnets and regtest, with more chains to come; mainnet user actions have been open since the launch instant published in [Flag-Day Values](../protocol/flag-days.md). Adding another UTXO chain is a configuration change, not a rebuild. XChain lets you create and manage digital assets (tokens), trade them on a built-in exchange, swap them across chains, run smart contracts that can call out to AI models and the web, publish encrypted files only your token holders can read, stake any token against any contract on any chain, store files, send messages, and much more, all without leaving the security of the underlying blockchain. Cross-chain swaps, new transfers to another chain and cross-chain contract calls are coming soon. They open on mainnet once they are rock solid.

If you've heard of other token protocols like Counterparty, Ordinals, or Colored Coins, XChain is in that tradition: it uses an existing blockchain network as its foundation (today Bitcoin, Litecoin, or Dogecoin), and adds a richer layer of functionality on top of it.

---

## The Metalayer Concept

To understand XChain, it helps to think in layers.

The base layer is a blockchain; Bitcoin, for instance. Bitcoin's job is to record transactions in a decentralized, tamper-proof ledger. It does that job extremely well. What it doesn't do natively is support tokens, decentralized exchanges, data storage, or most of the other things people want to build on a blockchain.

XChain is what's called a **metalayer**; a protocol that runs *above* the base blockchain, using it as its foundation without modifying it in any way.

Think of it like a building's electrical wiring. The building's concrete and steel structure (the blockchain) provides the foundation. The wiring (XChain) runs through that structure to provide new capabilities; but the structure itself doesn't change. Anyone can use those new capabilities without altering the building's foundation.

```mermaid
flowchart TD
    A["Blockchain<br>(the building's structure)"] --> B["XChain<br>(the wiring running through it)"]
    B --> C["New capabilities:<br>tokens, trading, contracts, and more"]
```

In practice, XChain works by embedding small pieces of data inside ordinary blockchain transactions. Those data packets are invisible to Bitcoin itself, they're just part of a normal transaction. But XChain's software layer reads those packets, interprets them as commands, and maintains its own database of token balances, orders, and state.

**Nothing about Bitcoin, Litecoin, or Dogecoin is changed.** XChain tokens exist on the actual blockchain, secured by the same proof-of-work consensus that secures every other Bitcoin transaction. There is no sidechain: your token balances need no separate validators and no new consensus mechanism to trust. (A staked validator federation does provide the optional cross-chain, oracle, and attestation services described later, including XBRIDGE, the protocol action that moves a token between chains. Those services never sit between you and your base-layer token records, with one exception: a balance XBRIDGE credits on another chain rests on the federation's signature, as [described below](#no-sidechains-cross-chain-built-in).)

---

## What Can You Do with XChain?

XChain is built around 38 commands (called **ACTIONs**) that cover the full lifecycle of a digital asset ecosystem.

### Create and Manage Tokens

The most fundamental thing you can do is issue a token. Give it a name (called a **TICK**, like `GOLD` or `MYTOKEN`), set a maximum supply, define how many decimal places it has, and optionally allow or restrict who can mint it. You can even make tokens divisible or indivisible, lock them against further changes, or set them up to be mintable by the public.

Once a token exists, you can mint new supply up to the maximum, destroy tokens permanently (reducing supply), and update various token parameters over time.

### Transfer Value

Send tokens to one or more addresses in a single transaction. You can include optional memos, transfer the entire balance of an address in one sweep, or airdrop tokens to a list of recipients all at once. Dividends let you distribute one token proportionally to all holders of another.

### Trade on the Built-in DEX

XChain has a native decentralized exchange built directly into the protocol. You can place sell orders specifying what you're offering and what you want in return, and buyers can fill those orders. You can cancel or modify outstanding orders. No central exchange, no custodian, trades settle directly on the blockchain.

**Dispensers** are a simpler vending-machine model: set a price in one token, and anyone who sends that amount automatically receives the dispensed token in return. Dispensers are useful for simple token sales, faucets, or automated distribution.

### Swap Across Chains

The SWAP action enables escrowed cross-chain exchanges, trading a token on Bitcoin for a token on Litecoin, for example. Each side stays in protocol escrow on its own chain, with no trusted intermediary. Each chain settles its own leg against a validator-signed match, so the exchange is not atomic in the single-chain sense (see [Residual risk](../user-guide/cross-chain.md#residual-risk)).

### Store Data and Messages

XChain can embed arbitrary data on the blockchain. The MESSAGE action stores a short message permanently on-chain. The BROADCAST action supports richer use cases: oracle data feeds, prediction market outcomes, price broadcasts. The FILE action stores larger data payloads. The LINK action ties two on-chain actions together, for example attaching a stored file to a token, even across chains.

### Publish Cryptographically Secure, Token-Gated Files

The FILE action also supports **token-gated cryptographic publishing**. A creator can publish a single file or a multi-file pack on-chain, encrypted such that only holders of a specific token can decrypt it. When the token is sent directly, the symmetric key is re-encrypted to the new holder in the same transaction. A buyer on the DEX gets no key with the token and needs it in a later direct send. Holders unlock entirely client-side, with no on-chain unlock action and no third-party key server. The encrypted bytes live permanently on the blockchain alongside everything else; the gating is enforced cryptographically, not by trusting a host. See [Token-Gated Content](../protocol/token-gated-content.md).

### Advanced Control

- **SLEEP** temporarily suspends an action (like a dispenser or order) from a certain block height until another.
- **CALLBACK** lets a token issuer reclaim tokens from holders at a defined price after a certain block, useful for structured financial instruments.
- **ADDRESS** lets users configure per-address preferences, like requiring memos on incoming transfers.
- **LIST** creates named lists of addresses or ticks that can be referenced as allow lists or block lists in other actions.
- **BATCH** bundles multiple actions into a single blockchain transaction, saving fees.

### Run Smart Contracts

XChain includes a built-in **virtual machine** that brings smart contract capabilities to every supported chain (Bitcoin, Litecoin, and Dogecoin today), without sidechains or separate networks.

- **DEPLOY** uploads a smart contract to the blockchain. Contracts are written in JavaScript, base64-encoded, and stored permanently on-chain. Once deployed, a contract has its own address-like identity (referenced by its action_index) and can hold token balances.
- **EXECUTE** calls a method on a deployed contract. The contract runs in a sandboxed V8 isolate with gas metering; every computation costs gas, preventing infinite loops and resource abuse. Contract state is stored on-chain and is fully deterministic: every node that processes the same transactions arrives at the same result.
- **DEPOSIT** transfers tokens from a user's balance into a contract's custody. This is how contracts receive funds to work with: escrow, liquidity pools, staking, or any other mechanism the contract implements.
- **WITHDRAW** lets the contract's owner pull tokens directly out of its custody, as a ledger move that runs no contract code. A contract must opt in (`meta.ownerWithdraw: true`) for this to work, unless it was deployed before the `OWNER_WITHDRAW_OPT_IN` activation; contracts holding other people's funds instead return tokens through their own logic, as an emitted `SEND`.

Smart contracts on XChain are deterministic and reorg-safe: if the blockchain reorganizes, contract state rolls back automatically. There are no separate validators or consensus; the same indexer that processes token transfers also executes contract code.

**Bitcoin contracts can also reach the outside world.** For now, only contracts on Bitcoin can ask for web data and AI answers. The responsible validators independently fetch an HTTPS resource or approved AI model result, agree on and sign the canonical answer, and the hub mirror delivers it to the callback at its signed effective time. Dogecoin records the answer, never Bitcoin. At and after the contract-request-refusal height, a request from a Litecoin or Dogecoin contract is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. Accepted requests that later expired are historical behavior below that height. The v3/v4 relay wire format is not in use. See [AI-Powered Smart Contracts](../user-guide/use-cases.md#ai-powered-smart-contracts).

**Contracts can be staked against.** When a contract is deployed, the author can declare it stakeable, anyone can then lock any token on any chain against the contract, and the contract's own code decides what staking unlocks and when to slash. See [Native Multi-Chain Staking](../user-guide/use-cases.md#native-multi-chain-staking).

### Stake and Validate

Becoming a validator on mainnet opens after people are running their own nodes. Please do not stake XCHAIN to become a validator until then.

XChain supports **staking** for hub validation. Validators stake XCHAIN tokens to participate in the oracle and cross-chain coordination layer:

- **STAKE** locks XCHAIN tokens against a signing pubkey. Aggregate active stake per pubkey auto-qualifies it for each of five independent capabilities (`price`, `cross_chain`, `oracle_publish`, `attestation`, `full_node`) per the `min_stake[capability]` fixed in the release. Same action covers new stakes (VERSION 1) and top-ups of an existing pubkey (VERSION 2).
- **UNSTAKE** marks a pubkey's stake for withdrawal after the unbonding period
- **DELEGATE** adds or rotates the signing key that signs for your stake, without moving or changing the staked amount
- **COLLECT** gathers earned staking rewards

(DELEGATE versions 2 and 3 also remove a delegation without replacing it.)

### Run a Betting Market

**BET** runs a parimutuel betting market from creation through payout. Anyone can open a market on any question, name its outcomes, and pick the token wagers are denominated in. Anyone can then bet on it. Every wager is escrowed by the protocol, and when the market's creator publishes the winning outcome, everyone who backed it splits the whole pot in proportion to what they staked. There is no order book and no counterparty to find, so a bet never sits unfilled. The creator acts as the market's oracle and takes a percentage of the pot as a fee; if they never resolve it, the protocol refunds every bet automatically. See the [betting guide](../user-guide/betting.md).

### Validator and System Actions

Five of the 38 ACTIONs are wire-decoded but not accessible through the SDK. ANCHOR, ATTEST, and NODEPROOF are validator-broadcast or system-synthesized, while ROLLCALL and SLASH may be published by anyone holding the required signed material. They appear on-chain and in the explorer, so it is worth knowing what they do.

- **ANCHOR** is written by validators to commit a quorum-signed state checkpoint to the anchor chain (Dogecoin on all networks). It records the per-block ledger, action, and contract hash triple so light clients can verify indexer state against a threshold of validator signatures without trusting any single operator. The checkpoint bundle also carries each chain's SPV light-client roots, and the archive versions of ANCHOR record the signed cross-chain match records on-chain, making the full platform state reconstructible from chain data alone (see [ANCHOR](../protocol/actions/anchor.md) for the versions).
- **ATTEST** carries a Bitcoin contract's request for outside-world data and the validator network's quorum-signed answer. The hub response mirror delivers the signed result and effective time, and the Bitcoin indexer applies it at the first block reaching that time. Dogecoin records the answer in v5/v6 batches, never Bitcoin. A system-synthesized expiry closes an accepted request whose deadline passes first. At and after the contract-request-refusal height, a Litecoin or Dogecoin contract request is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. Accepted requests that later expired are historical behavior below that height. The v3/v4 relay wire format is not in use.
- **NODEPROOF** is written by validators to record a quorum-signed verdict proving which validators correctly answered a periodic block-data possession challenge. It serves as on-chain evidence that those validators operate real coin full nodes rather than relying on mirrored databases.
- **ROLLCALL** is a liveness roll call published on Dogecoin. Validators sign a message bound to a Bitcoin epoch block's ledger hash, which cannot be signed before that block is mined, so a signature proves the validator was actually running at the time. Any number of roll calls may land per epoch from anyone and the present set is their union, so no publisher can leave a rival out. The Bitcoin indexer closes each epoch and evicts a validator that has been absent for two consecutive epochs: its stake is deactivated and refunded after the normal cooldown, never burned, because being offline is not an offense.
- **SLASH** is submitted by anyone who catches a validator signing two conflicting values for the same consensus slot (equivocation). When the proof is valid, the offending validator's entire capability bond is burned automatically. The submitter receives a capped bounty.

XCALL, the platform's cross-chain contract call, works differently: it's emitted by the VM when a smart contract calls `emit.crossExecute(...)` to invoke a contract on a different chain, then mirror-injected into the destination chain's index by the validator federation rather than decoded from a wire transaction, so it is one of the 38 ACTIONs but not one of the 37 wire-decoded ACTIONs. The validator federation relays the call and delivers the result back through a callback on the originating chain; a system-synthesized version is written by the indexer if the deadline passes before a result arrives.

---

## How Is XChain Different?

There are a lot of blockchain protocols out there. Here's what sets XChain apart.

### No Sidechains, Cross-Chain Built In

Many blockchain token systems run on a sidechain or a separate network, and reach other chains through an outside bridge operator with its own contracts and keys. XChain does neither.

XChain moves tokens between its chains in the protocol itself. Your token record literally exists inside a Bitcoin transaction, with no separate chain to trust, and moving a token between supported chains is a protocol action, X-Bridge (the XBRIDGE action): the balance is locked in a protocol escrow address that nobody holds a key for (or, on the way back, burned) on its own chain in an ordinary transaction, and the same amount is credited on the destination as a copy named after its home chain (such as `BTC.PEPECASH`). That credit needs the hub federation's signature and proof against the origin chain's signed checkpoint before it takes effect. A record the checkpoint does not support is refused. This is not trustless because the transfer-record quorum and checkpoint quorum remain trust assumptions. On the public networks XCHAIN, the platform's own fee token, can be bridged on testnet, and bridging other tokens is armed on testnet, switching on chain by chain. The bridge is armed on mainnet, for XCHAIN and for opted-in tokens. New transfers to another chain are closed on mainnet and testnet from release 1.0.13 on. Tokens that are already on another chain can be sent back. See the [bridge trust model](../protocol/xchain-bridge.md#trust-model) and [Token Bridge](../concepts/token-bridge.md).

### No New Consensus

A lot of layer-2 and sidechain systems require you to trust a separate set of validators to hold your balance. XChain does not: no separate validators secure your token balances. The security of your XChain tokens comes directly from Bitcoin's (or Litecoin's or Dogecoin's) proof-of-work consensus; the same mechanism that has secured those chains for over a decade. A staked validator federation exists only to provide the optional cross-chain, oracle, attestation, and anchoring services (see the Validator and System Actions section above); it quorum-signs those service records but never custodies your base-layer token balances. The one place its signature helps decide a balance is XBRIDGE, where it authorizes the destination credit and the release from escrow on the way back, with the origin chain's signed checkpoint as an independent cross-check.

### Multi-Chain by Design

XChain runs natively on every supported chain simultaneously, which today means Bitcoin, Litecoin, and Dogecoin. A token on one chain is distinct from a token on another chain; they have separate ledgers. But the XChain software supports all three chains with the same protocol, the same 38 actions, and the same tooling. A single deployment of the platform can index and serve data for all three chains at once.

### AI-Callable Smart Contracts

Most smart contract platforms can only reason about data already on-chain. For now, only contracts on Bitcoin can ask for web data and AI answers. The responsible validators fetch independently, agree on and sign the canonical result, and the hub mirror delivers it to the Bitcoin callback at the signed effective time. Dogecoin records the answer so it remains auditable and replayable, never Bitcoin. At and after the contract-request-refusal height, a Litecoin or Dogecoin contract request is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. Accepted requests that later expired are historical behavior below that height.

### Open, Permissionless, Deployable

The XChain platform is open source software, built so that anyone can run an XChain node, index their own copy of the blockchain, and operate their own API. Running your own mainnet node is coming soon. Testnet and regtest nodes can be installed today. There's no central company or server that must be online for XChain to function. Institutions and developers can run private deployments on testnet or isolated regtest networks. A deployment with custom gas parameters must ship its own coin bundle and is a separate network; a node on a public XChain network cannot override those consensus-critical values locally.

---

## The 38 ACTIONs: The Building Blocks

Every operation on XChain is expressed as one of 38 ACTION commands. Think of them as the vocabulary of the protocol; a complete set of verbs for working with digital assets.

| Category | ACTIONs |
|---|---|
| Token lifecycle | ISSUE, MINT, DESTROY, CALLBACK, SLEEP |
| Transfers | SEND, SWEEP, AIRDROP, DIVIDEND |
| Cross-chain | XBRIDGE, XCALL |
| Trading | ORDER, COINPAY, DISPENSER, SWAP |
| Smart contracts | DEPLOY, EXECUTE, DEPOSIT, WITHDRAW |
| Outside-world data | PRICE, ATTEST |
| Staking | STAKE, UNSTAKE, DELEGATE, COLLECT |
| Data and communication | BROADCAST, MESSAGE, FILE |
| Configuration | ADDRESS, BATCH, LINK, LIST |
| Governance | VOTE |
| Betting | BET |
| Validator / system | ANCHOR, NODEPROOF, ROLLCALL, SLASH |

Each ACTION has a versioned format. Each action defines which versions it accepts, some versions take effect only after an activation height (see [Protocol Activation](../protocol/protocol-activation.md)), and a version can be retired, after which indexers reject it.

ACTIONs are encoded as compact pipe-delimited strings embedded inside standard blockchain transactions. The encoding is obfuscated (not encrypted; the data is fully readable by anyone running an XChain node) to avoid being accidentally filtered by blockchain infrastructure. A magic prefix (`XCHN`) identifies XChain transactions.

---

## The Gas Token: XCHAIN

Every economy needs a way to pay for operations. XChain uses a token called **XCHAIN** as its gas token; the fee currency for actions that write to the database. Creating tokens, minting supply, placing orders: these actions cost XCHAIN.

XCHAIN is itself just a token on XChain, issued via `ISSUE` by a designated address called the GAS address. On the public network it is issued on the BTC chain only and is never issued natively on LTC or DOGE. Fees can be paid in native coin on every chain, and from an XCHAIN balance on Bitcoin and Dogecoin. Litecoin has no XCHAIN yet. The ticker is reserved on every chain so nobody else can issue it (see [Gas and Fees](../concepts/gas.md)). The GAS address is pinned per chain and network in the bundled coin registry. A private deployment can define a different address only by shipping its own coin bundle as a separate network; a public-network node cannot override the address locally.

---

## Who Is XChain For?

### Developers Building Token Platforms

XChain provides a complete SDK (`xchain-sdk`) with methods for all 32 of the 38 actions that are developer-invocable, 100+ explorer queries, smart contract deployment and execution, a batch builder, live WebSocket event streaming, and PSBT generation. If you want to build a token platform, a DEX, an NFT marketplace, a DeFi protocol with smart contracts, or any application involving digital assets on Bitcoin-family chains, XChain gives you the full stack.

### Organizations Wanting Private Deployments

Because the entire platform is open source and self-hostable, organizations can run their own XChain deployment on testnet or regtest, completely isolated from mainnet. This is useful for enterprise tokenization pilots, private exchanges, and internal settlement networks.

### Researchers and Protocol Enthusiasts

XChain is a serious protocol with a detailed specification. If you're interested in how layer-2 protocols work, how data gets embedded in Bitcoin transactions, how a DEX and a smart contract VM can be built on top of Bitcoin without modifying the base chain, or how cross-chain swaps can happen without bridges; XChain is a working, documented implementation of all of these.

### Anyone Who Wants to Create Digital Assets

If you want to create a token and have it live on Bitcoin: permanently, secured by proof-of-work, without asking permission from anyone; XChain is how you do it. Issue a token, set your parameters, pay the gas fee, broadcast the transaction. Your token exists on Bitcoin from that point on.

---

## Where to Go Next

If you want to understand the protocol more deeply, start with the [Core Concepts](../concepts/) section, which covers the ACTION format, encoding types, the indexer's validation rules, and the platform data pipeline.

If you want to start building, go to the [Developer Quickstart](./quickstart-developer.md), you can create your first token in about 5 minutes.

If you want to run the full platform yourself on testnet or regtest, see the [Node Operator Quickstart](./quickstart-node-operator.md). Running your own mainnet node is coming soon.

If you need to look up specific terms, the [Key Terms](./key-terms.md) glossary covers the full XChain vocabulary.

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
