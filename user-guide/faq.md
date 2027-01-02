<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# Frequently Asked Questions

---

## General

### What is XChain?

XChain is a token protocol that runs on top of existing blockchains. It is chain-agnostic by design and available today on the Bitcoin, Litecoin, and Dogecoin mainnets, testnets and regtest, with more chains to come. Mainnet user actions have been open since the launch instant published in [Flag-Day Values](../protocol/flag-days.md). XChain lets anyone create and manage digital tokens, trade them on a built-in decentralized exchange, and store data permanently on-chain, all using standard blockchain transactions. There is no separate XChain blockchain. Instead, XChain embeds its instructions invisibly inside ordinary transactions on its host chain, and a network of indexer nodes reads and executes those instructions. The result is a full-featured token platform with the security and permanence of the world's most established blockchains underneath it.

### Is XChain its own blockchain?

No. XChain is a protocol layer that sits on top of existing blockchains. It does not have its own miners, its own blocks, or its own consensus mechanism. When you create a token or make a transfer on XChain, you are sending a normal Bitcoin (or Litecoin or Dogecoin) transaction; it just happens to carry XChain instructions inside it. The coin network provides the security; XChain provides the token logic.

### Which blockchains does XChain support?

XChain currently supports Bitcoin, Litecoin, and Dogecoin, including their respective test networks, with more chains coming. User transactions are indexed on mainnet only from the published launch instant. The protocol is designed to work with any Bitcoin-compatible blockchain, so adding a new UTXO chain is a straightforward configuration change rather than a major engineering effort. Account-model ecosystems such as Ethereum and Solana are a longer-term roadmap item (see [Scope and Non-Goals](../concepts/scope-and-non-goals.md)).

### Can I use XChain on mainnet?

Yes, since January 1, 2027, 00:00 UTC. Before the mainnet launch instant in [Flag-Day Values](../protocol/flag-days.md), the indexer skipped ordinary user actions and admitted only validator actions and any pinned seed sources. A manually broadcast user transaction still paid its miner fee but created no XChain action or status. The official encoder refused to build one with `MAINNET_PRELAUNCH`. See [The mainnet launch gate](../protocol/protocol-activation.md#the-mainnet-launch-gate) and [Error Codes](../protocol/error-codes.md).

### Is XChain decentralized?

Token operations on XChain are fully decentralized; they are recorded on the underlying blockchain and processed by the rules of the protocol, with no company or individual able to alter the results. The software is open source, and an XChain node independently verifies every token balance and transaction. Running your own mainnet node is coming soon. The XChain Hub is a decentralized validator network operating via PBFT consensus, providing configuration, pricing, and cross-chain coordination without a central point of control.

### Do I need to run my own node to use XChain?

No. You can use public explorer instances to view token balances, transaction history, and market data without running anything yourself. For sending transactions, you can use any compatible wallet or application. A node of your own is for reading and checking: you verify everything yourself and do not rely on any external service. Running your own mainnet node is coming soon. Running your own node gives you first-party data that you can trust completely, independent of any third party.

---

## Tokens

### How much does it cost to create a token?

Creating a token carries a protocol fee that is priced in XCHAIN, the platform's gas token, but paid in the chain's own coin: bitcoin, litecoin or dogecoin. You pay with the coin you already have; you never have to get XCHAIN for ordinary actions. One exception today: on Bitcoin, using a token with a guard needs 2 XCHAIN in your balance for the guard's gas (see [Controller-Bound Tokens](../protocol/controller-bound-tokens.md#gas)). If you hold XCHAIN and prefer that, you can have the fee deducted from your XCHAIN balance: on Bitcoin and Dogecoin today, and on Litecoin when XCHAIN exists there (see the [start blocks](../protocol/flag-days.md#january-update-start-blocks)). Otherwise an action there needs the native-coin fee output. You also need a small amount of the underlying coin for the ordinary miner transaction fee. Check the current fee schedule in the XChain Explorer for your chain of choice.

### Can I change my token's settings after creation?

Most settings remain editable until you lock them, and locking is a permanent, one-way action. Other state-dependent restrictions also apply without a lock flag: decimals cannot be changed while current supply is above zero, and `CALLBACK_BLOCK`, `CALLBACK_TICK`, and `CALLBACK_AMOUNT` cannot be changed while supply is distributed. Supply is distributed when more than one address holds it, or when its only holder is not the owner. Choose decimals and callback terms before issuing or distributing supply.

### What happens if I lock a parameter?

Locking a parameter makes it permanent. No future update (not from you, not from anyone) can change that parameter. This is intentional: locking is how you make provable, unbreakable guarantees about your token. If you lock the max supply, the ceiling can never be raised, so no more than that many tokens can be outstanding at any one time. That alone does not fix the total ever issued: burning tokens frees room under the ceiling, and both minting paths stay open until you also set `LOCK_MINT` (public minting) and `LOCK_MINT_SUPPLY` (your own re-issues). See [Building Trust: Locking Parameters](./creating-tokens.md#building-trust-locking-parameters). If you are unsure whether to lock something, do not lock it yet. You can always lock later, but you cannot unlock.

### Can someone steal my tokens?

Your tokens are controlled by your blockchain address, and your address is controlled by your private key. As long as your private key is secure, no one can transfer your balances out of your address without it. XChain itself has no ability to freeze, seize, or move your tokens: there is no admin key, no backdoor, and no company with override access. The same rules that secure Bitcoin balances secure XChain token balances.

The exceptions belong to the token's issuer rather than to the platform, and there is more than one of them. Each is a per-token property the issuer chooses, and each is readable on-chain before you acquire the token:

- **Callback (force-recall).** If a token was created with a callback configured, and its issuer has not locked that setting off, the issuer can recall that specific token from every holder: each holder's balance goes back to the issuer and each holder is credited the disclosed settlement amount in the settlement token, with no holder signature involved. It does not exist on a token issued without a callback. See [Can a token be permanently destroyed?](#can-a-token-be-permanently-destroyed) below.
- **A controller binding.** The token's owner can bind the token to a contract that gets the final say over sends, trades, mints, burns, staking, or ownership transfers. Its guard runs before your action settles and can deny it, so a binding on transfers (or on the catch-all class) can stop you moving a balance you already hold, and a binding on trades can route part of your sale proceeds to addresses the contract names. Unlike the settings above, a binding is not covered by any lock flag and can be added after the token was issued, so it is worth re-checking rather than checking once. See [Controller-Bound Tokens](../protocol/controller-bound-tokens.md).
- **Allow lists and block lists.** These gate the sending address as well as the receiving one, so taking a holder off the allow list, or adding them to the block list, freezes the balance they already hold until the lists change. See [Access Control](./creating-tokens.md#access-control).

None of these hand an override to XChain, to its validators, or to any company. They are token-level policies that issuers publish on-chain, and a token that uses none of them has none of them. Read a token's settings and its controller bindings before you acquire it.

### Can I publish a file that is too large for one transaction?

Yes. XChain can publish a large file by splitting it into parts, each its own transaction, which the network reassembles byte-for-byte. A multi-part file is one manifest plus its parts. The wallet's Publish file, Attach artwork and Gated publish forms offer it as an upload method: the review screen shows the number of parts and transactions and the total fee, one approval covers the funding and every part transaction, and artwork is linked only after the last part confirms. The explorer serves the reassembled file, identical to the original, at `/{COIN}/api/file/<manifest action index>/raw`. See [Multi-part files](../protocol/actions/file.md#multi-part-files-versions-1-and-2) for the wire format. A file can have up to 65,535 parts, and each part holds up to 389,920 bytes as a Taproot envelope part or 8,114 bytes as a Standard part, so the wallet can publish a file of up to about 25.5 GB with envelope parts or about 531 MB with Standard parts. Within those limits, the practical limit is the cost of the transactions. A gated file is limited to 64 MiB (67,108,864 bytes).

### Can I sell encrypted content as a token?

Yes. You can publish a file (or a whole pack of files) to the blockchain encrypted, in a way that only people who hold a specific token can decrypt it. Then you put the token up for sale on the built-in exchange. There is no separate download server, no key escrow service, and no membership database to maintain. One thing to plan for: the decryption key is handed off automatically only on a direct send, where the protocol requires the key message to ride in the same transaction as the transfer. A buyer who receives the token any other way (a dispenser, an order or swap settlement, an airdrop, a dividend) gets the token without the key and needs it sent to them afterwards in a direct send. This works for music, video, e-books, research papers, brand guidelines, board minutes, anything you can put in a file. See the [Token-Gated Encrypted Content](./use-cases.md#token-gated-encrypted-content-and-packs) use case for examples.

### Can I sell my token's issuer rights?

Yes. A token has two separate things attached to it: the *balances* (who holds how many tokens) and the *ownership* (who can update the token's settings, mint new supply, change the description, etc.). You can sell ownership on its own (keeping or distributing the balances any way you like) using a standard order, swap, or dispenser with the "give ownership" flag set. On a sale that settles on one chain, the transfer is atomic with the trade: the seller receives the payment and the buyer receives the issuer role in a single blockchain transaction, with no off-chain trust between them. A swap across two chains cannot work that way, because no single transaction exists on both chains; each chain hands over its own side once it sees the signed match, so the same residual risk applies as to any cross-chain trade. See the [Cross-Chain guide](./cross-chain.md#residual-risk).

### What are sub-tokens?

Sub-tokens are tokens whose names contain a period, like `BRAND.GOLD` or `PLATFORM.MEMBERSHIP`. The naming link is enforced by the protocol, not left to convention: `BRAND` must already exist and only its current owner can create `BRAND.GOLD`, so nobody else can register a direct child of a name you hold. The check is one level deep: the owner of `BRAND.GOLD` is the one who can create `BRAND.GOLD.COIN`, so names beneath a sub-token follow that sub-token when it is sold. Sub-tokens are cheaper to create than top-level tokens. Once created, each sub-token carries its own ownership record, so a sub-token you have sold or transferred away is no longer yours even though you still own the top-level name. Below the independent child-edit gate, a full-name edit also requires the parent owner, but a compact `^id` edit does not run the parent checks. The gate is live from genesis on mainnet, so mainnet full-name edits require only the sub-token owner; see [NFT Standard collections](../protocol/nft-standard.md#collections).

### Can a token be permanently destroyed?

Yes. The DESTROY action lets a token holder permanently burn a specified amount of their own tokens. Destroyed tokens are removed from circulation and cannot be recovered. The CALLBACK action is different; it is a force-recall initiated by the token issuer that collects tokens from all holders and pays them a specified amount in return.

---

## Trading

### How does the DEX work?

The XChain DEX is an on-chain order book. When you place a buy or sell order, it is recorded on the blockchain. The indexer automatically matches orders by best price. When a match is found, the trade executes without any human involvement: your escrowed tokens go to the buyer, and the payment goes to you. There is no company operating the exchange, no account required, and no possibility of the order book being manipulated after the fact.

### What is a dispenser?

A dispenser is a token vending machine. You set it up with a token, a price, and a maximum number of sales. Anyone who sends the correct payment to the dispenser address automatically receives the tokens. The price is usually an amount of coin (BTC, LTC, or DOGE); it can instead be an amount of another token, a fixed amount in a traditional currency, or a traditional-currency token price supplied by a named oracle. For a fixed traditional-currency price, a coin payment is checked against finalized rates from the previous 24 hours, newest first, and settles at the most recent rate it covers, which may be older than the latest one. An oracle-priced dispenser counts only quotes that took effect within the previous 24 hours, so its oracle must publish at least once a day, and an oracle-priced payment worth less than one whole dispense at the matched quote buys nothing. See [How dispensers are priced](./trading.md#how-dispensers-are-priced). It works 24 hours a day without any action from you, up until the expiration you set for it (90 days by default). When a dispenser expires it closes automatically and any tokens still in it are returned to you, so no dispenser runs indefinitely. Dispensers are useful for token sales, fundraisers, and any situation where you want reliable, hands-off availability without negotiating with buyers.

### Can I trade tokens across different blockchains?

Not yet. Cross-chain swaps, new transfers to another chain and cross-chain contract calls are coming soon. They open on mainnet once they are rock solid.
New offers are closed on testnet too from its release heights. Developers can try them on their own
regtest chain. Same-chain trading remains available.
When the feature opens, the SWAP action will allow a token on
Bitcoin to trade for one on Litecoin, for example. The escrow and residual-risk model is described
in the [Cross-Chain guide](./cross-chain.md).

### Are my tokens safe while a trade is in progress?

Yes. When you place a sell order or set up a swap, your tokens are moved into protocol-level escrow. This is not a company holding your tokens; it is the protocol itself locking them against your order. They are released only by the protocol's settlement rules: to the counterparty when the trade completes, or back to you when the order expires or you cancel it. The one addition is a royalty or fee split: when you buy a token bound to a `trade`-class controller, part of your escrowed payment goes to the addresses its listing's split names, fixed when that listing was created, and the seller gets the rest. Beyond that, no company, operator or other third party can access or misappropriate them. See [Safety During a Trade](./trading.md#safety-during-a-trade).

### Can I cancel an order once it is placed?

Yes. You can cancel any of your open orders at any time before they are filled, and you do not need anyone's permission to cancel your own order. If a buyer of this order still owes a payment, wait until that payment is made or its time is over, then cancel. Cancelling stops further matching straight away, and your escrowed tokens go back to your available balance in the same transaction, unless a buyer who matched you still owes a coin payment on it: that escrow is released when the payment settles or its deadline passes. See [Cancelling an Order](./trading.md#cancelling-an-order).

---

## Smart Contracts and Staking

### What is a smart contract on XChain?

A smart contract is a small program, written in JavaScript, that lives permanently on the blockchain and can be called by anyone. Contracts are open on mainnet at the January 1 launch and run on Bitcoin, Litecoin, or Dogecoin, with no separate "contract chain" to set up. Once deployed, a contract can hold tokens, change its own state, issue and transfer tokens, place same-chain orders on the exchange, and respond to calls from users. Contracts run inside a sandbox that limits how much computation they can do per call, and every operation costs a small amount of XCHAIN as gas. Aggregate contract work is also limited per block; a call refused with `invalid: BLOCK_LIMIT` did not run and should be rebuilt for a later block. New requests to call a contract on another chain are refused wherever the work-limit rule is active. New binding polls are refused wherever the work-limit rule is active. That includes mainnet and testnet at their release heights and regtest from genesis. Previously accepted requests still receive a result or expire. A binding poll that was already open still finalizes, but its contract callback does not run. Advisory polls remain available.

### Can my smart contract call an AI or an external website?

Yes, when the contract runs on Bitcoin. For now, only contracts on Bitcoin can ask for web data and AI answers. The responsible validators fetch independently, agree on and sign the answer, and the hub mirror delivers it to the callback at its signed effective time. Dogecoin records the answer on-chain, never Bitcoin. HTTPS fetches require exact byte agreement, while prompts to an approved AI model use a judge model to decide semantic equivalence. At and after the contract-request-refusal height, a request from a Litecoin or Dogecoin contract is refused immediately with `invalid: ATTEST contract requests are unavailable on this chain`. Accepted requests that later expired are historical behavior below that height. The ATTEST v3/v4 relay wire format is not in use. See the [AI-Powered Smart Contracts](./use-cases.md#ai-powered-smart-contracts) use case for examples.

### What is the difference between contract staking and validator staking?

XChain has two separate staking systems, and they do not share any state. Validator staking is for people who want to help run the network: specifically the XChain Hub, which handles pricing, cross-chain coordination, and outside-world questions like the AI calls described above. Validators stake XCHAIN (the platform's gas token) and earn rewards for participating; the staking rules are set at the protocol level. Becoming a validator on mainnet opens after people are running their own nodes. Please do not stake XCHAIN to become a validator until then. Contract staking is much more general: any smart contract can declare itself stakeable when it is deployed, and anyone can lock up any token on any chain against that contract. The contract's own code decides what staking unlocks (access, voting weight, a share of rewards, whatever the author built) and when stakes should be slashed for misbehavior. Both systems use the same wire-level actions (STAKE, UNSTAKE, DELEGATE) at different version numbers, but the balances and rules never mix.

### Can my contract take tokens away from a staker?

Only if you (the contract author) wrote code that does so, and only following the rules you declared at deploy time. When you publish a stakeable contract, you set two things permanently: how long a staker must wait after they ask to withdraw, and where slashed tokens are sent (a specific address, or the chain's burn address). After deploy, neither of these can be changed, by you, or by anyone. Stakers can therefore audit the rules before they lock anything up, and they know the destination of any slashed funds in advance.

---

## Technical (Simplified)

### How is XChain data stored on the blockchain?

XChain instructions are embedded in standard blockchain transactions using a few different methods: small amounts of data can go directly in a special output called OP_RETURN, while larger payloads use a two-step process involving standard transaction types that any Bitcoin-compatible wallet can create. The underlying coin nodes store these as normal transactions and have no idea they contain XChain instructions. XChain nodes read the raw transaction data and decode the embedded payload.

### What if the blockchain reorganizes?

Blockchain reorganizations ("reorgs") happen occasionally; a chain of blocks gets replaced by a longer competing chain. XChain handles this automatically. The platform's decoder and indexer monitor the chain for reorgs and automatically roll back their state to the point of the fork, then reprocess the correct chain. From a user perspective, a recent transaction might briefly disappear and then reappear (or disappear permanently if it was in the orphaned chain), just as with standard coin transactions.

### Can I verify token balances and history myself?

Yes, and this is one of XChain's core design goals. Because the platform's rules are deterministic, anyone who processes the same blockchain data will arrive at exactly the same state. A full XChain node of your own independently derives every token balance and transaction record from the raw blockchain. Running your own mainnet node is coming soon. You do not have to trust any explorer, any API, or any company. Your node and a node on the other side of the world will agree on every balance and every history, because they both follow the same rules against the same blockchain data.

### What happens to my tokens if XChain services go offline?

Your tokens are recorded in blockchain transactions that exist permanently on Bitcoin, Litecoin, or Dogecoin. If every XChain indexer in the world went offline today, the raw data would still be on the blockchain. When any indexer comes back online and replays the chain from the beginning, it would reconstruct the complete current state of all tokens, balances, and history. There is nothing to lose because there is nothing stored only in XChain infrastructure; the blockchain is the only authoritative record.

---

*See also: [Creating Tokens](./creating-tokens.md) | [Trading](./trading.md) | [Betting](./betting.md) | [Cross-Chain](./cross-chain.md) | [Use Cases](./use-cases.md)*

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
