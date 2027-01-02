<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright (c) 2025-2027 Dankest, LLC -->

# XChain Platform White Paper

> **Note:** Mainnet is open to everyone from January 1, 2027, 00:00 UTC. Some functions described here are not open yet. Cross-chain swaps, new transfers to another chain and cross-chain contract calls are coming soon. They open on mainnet once they are rock solid. Returning a bridged token to its home chain stays open. Becoming a validator on mainnet opens after people are running their own nodes. Please do not stake XCHAIN to become a validator until then. Running your own mainnet node is coming soon. For now, only contracts on Bitcoin can ask for web data and AI answers. Reading prices from a contract is coming soon. Polls that call a contract are coming soon. Airdrops, dividends, callbacks and sweeps from a contract are coming soon.

**Tokens, trading and smart contracts on Bitcoin, Litecoin and Dogecoin**

**Authors:** Jeremy Johnson & Javier Varona Zavatti, Co-Founders, Dankest, LLC · **Version 2.0**

**Date:** December 31, 2026

This paper explains what XChain does and which rules it follows. It leaves out most implementation detail. Links lead to the documentation, where every format, limit and rule is written down in full.

---

## Abstract

XChain is a token-and-settlement **metalayer**: a set of rules that sits on top of existing blockchains and uses their ordinary transactions. It adds tokens, trading, betting, polls, messages, files and smart contracts to Bitcoin, Litecoin and Dogecoin. None of these chains had to change for it.

Every XChain operation is a short command inside a normal transaction. The host chain orders and secures that transaction like any other. XChain software reads the commands, applies fixed rules and works out who owns what. Two programs that read the same data with the same rules reach the same result.

Smart contracts are written in JavaScript. They cannot change balances directly. They can only issue the same commands that a user can send, and those commands pass the same checks.

Some tasks need information from outside a single chain. Examples are prices, web data and transfers between chains. A group of validators signs that information. Five official root validators do this today. For most of it, four of five must sign. This is trust in a known group, and this paper says where it applies.

XCHAIN is the main utility token of XChain Platform. Ordinary fees can be paid in the coin of the chain, so nobody has to get XCHAIN first. Its maximum supply is 100,000,000, and that maximum is locked. There was no sale and no ICO. There is no allocation for team, founders or advisors.

---

## 1. Introduction

### 1.1 What XChain is

XChain gives established blockchains functions that they do not have by themselves. Bitcoin records payments in bitcoin very reliably. It has no built-in notion of a token, an order book or a contract that holds funds.

One common answer is to move value to another chain with its own security. XChain takes a different route. Its commands travel inside ordinary transactions on the host chain. The **host chain** is the blockchain that carries the transaction: Bitcoin, Litecoin or Dogecoin.

The host chain stores the data and fixes the order of events. It does not know what the commands mean. XChain software reads them and calculates the results: token balances, open orders and contract data. A token created on Bitcoin therefore exists through Bitcoin transactions. It needs no separate chain.

### 1.2 Design principles

Three principles shape the system.

**Inherited security.** XChain adds no new chain and no new mining. The host chain decides the order of transactions and protects them against reversal. Validators do not order transactions and do not decide ordinary token transfers. They supply prices, outside answers and signed records for transfers between chains.

**Determinism.** The same input always gives the same result. The rules use no random numbers and no local clock. This is what makes results checkable: anyone with the same data and the same rules can repeat the calculation.

**A fixed set of actions.** Every change starts with one of 38 named commands, called **actions**. This also holds for changes started by a contract. XChain gives up some freedom here. In return, there is one known list of ways in which a balance can change.

### 1.3 Scope and limits

XChain is a layer for tokens and settlement. It deliberately leaves some things out.

- **No secrecy.** All balances, orders and contract data are public. Only the content of a message or file can be encrypted.
- **Block speed.** An action counts when a block includes it. XChain is not suited to instant payments at a till or to high-frequency trading.
- **No free-form world computer.** Contracts work through actions and within fixed limits.
- **Bitcoin-like chains only.** XChain runs on chains that track coins as unspent outputs. Ethereum and Solana work differently and are not supported.
- **No stronger than the host.** A token is as well protected as the chain it lives on. A chain with less mining power calls for more confirmations.

The page on [scope and non-goals](./concepts/scope-and-non-goals.md) explains these choices.

### 1.4 What you can build

The parts of XChain can be combined. Typical uses are:

- a currency with a fixed supply, or a token that anyone may mint within set limits
- a collectible or a numbered edition with the file attached
- a market with orders, or a dispenser that sells a token for coin
- a betting market with stakes held by the protocol
- a poll in which token holders vote
- a contract that manages an auction, a deposit or a vault
- a file that only holders of a certain token can open
- a web service that charges per request in tokens

The [use cases](./user-guide/use-cases.md) show examples step by step.

---

## 2. The Metalayer Model

### 2.1 Commands inside transactions

An XChain command is a short line of text inside a normal transaction. A command to send tokens names the action, a format version, the token, the amount and the recipient. The wallet builds the transaction, the user signs it, and the network confirms it.

To the host chain, this is a transaction like any other. The user pays the usual network fee to the miners. XChain software recognises the command after the transaction has entered a block.

A confirmed transaction does not guarantee a valid action. The rules are checked afterwards. If someone tries to send more tokens than they own, the transaction stays in the block, but the action is recorded as invalid. No balance changes.

### 2.2 The same rules on every chain

Bitcoin, Litecoin and Dogecoin run the same set of actions. Any difference is stated in the rules. Examples are the way fees are paid and which data formats a chain can carry.

Each chain keeps its own separate ledger. A token name on Bitcoin and the same name on Litecoin are two different tokens. They may belong to different people.

Another Bitcoin-like chain can be added through configuration and a software release. The rules for tokens and trading do not need to be rewritten for it.

---

## 3. System Architecture

### 3.1 From transaction to balance

XChain separates reading from judging. One program collects the commands from the chain. A second program applies the rules. This keeps the raw record apart from its interpretation.

```mermaid
flowchart LR
    W["Wallet or app"] --> E["Encoder<br>builds the transaction"]
    E --> S["User signs"]
    S --> C["Host chain<br>orders and confirms"]
    C --> D["Decoder<br>reads commands"]
    D --> I["Indexer<br>checks rules, updates ledger"]
    I --> X["Explorer<br>shows results"]
    H["Validators<br>prices, answers, signed records"] --> I
```

The main parts are:

| Part | Task |
|---|---|
| **Encoder** | Builds an unsigned transaction from a command. It never sees a private key. |
| **Decoder** | Reads new blocks and collects the XChain commands in them. |
| **Indexer** | Checks each command, updates the ledger and runs contracts. |
| **Explorer** | Shows balances, tokens, markets and history as web pages and through an interface for programs. |
| **Hub** | The software of the validators. It handles prices, outside answers and signed records between chains. |
| **Sync** | Copies the data to other machines and checks it on the way. |

A wallet and a developer kit sit in front of these parts. The [component map](./architecture/component-map.md) describes each program, its storage and its connections.

### 3.2 Why reading and judging are separate

The indexer can always start again. Its results can be deleted and calculated anew from the collected commands and the signed validator records. The outcome is the same.

This makes errors easier to find. A balance can be traced to the exact block and action that changed it. Two independent indexers can compare their results block by block. The [data pipeline](./architecture/data-pipeline.md) shows the full path.

---

## 4. Encoding and the Wire Format

### 4.1 How a command looks

A command is a line of text with fields separated by a vertical bar:

```
ACTION|VERSION|FIELD|FIELD|...
```

The first field names the action. The second gives the version of its format. The version tells the software how to read the remaining fields. The formats are not final yet. An existing format can still gain fields until the protocol is frozen. After that, every change needs a new version number.

Every action format is listed in the [action reference](./protocol/actions/README.md). A token name can have 1 to 250 characters. A new top-level name needs at least four. The names of supported chains and of several other chains are reserved. The [token name rules](./protocol/actions/issue.md#token-name-rules) give the details.

### 4.2 How the data is carried

XChain can place a command in a transaction in five ways. The choice depends on the size of the data and on the chain.

| Method | Use |
|---|---|
| **OP_RETURN** | Short commands, up to 80 bytes with the XChain mark. This is the usual case. |
| **Bare multisig** | Medium-sized data in one transaction. |
| **P2SH** and **P2WSH** | Larger data in two linked transactions. |
| **Taproot envelope** | Large data on Bitcoin and Litecoin, up to 390,000 bytes. |

The first four methods together have a limit of 8,192 bytes per command. Dogecoin has no Taproot, so the envelope is not available there. Files can be compressed before they are stored.

Before most commands are written, the software scrambles them lightly. The key for this comes from public transaction data. This is **not encryption**. It only prevents other programs from mistaking the data for something else. Anyone can read the command.

The pages on [encoding](./concepts/encoding.md) and the [Taproot envelope](./protocol/taproot-envelope.md) describe the exact formats.

### 4.3 Every action has one place

Each processed action receives a serial number. Later actions refer to earlier ones by this number. An order can be cancelled this way, or a file linked to a token.

An action can refer only to something that already exists. It also belongs to exactly one transaction. The same action therefore cannot count twice.

---

## 5. The Ledger and State Model

### 5.1 Double-entry bookkeeping

XChain keeps its books like an accountant. Every movement appears as an entry, and existing entries are not rewritten to change a balance. There are three kinds:

- a **credit** adds tokens to an address
- a **debit** removes tokens from an address
- an **escrow** locks tokens until an open matter is settled

What an address can spend is the sum of its credits minus the sum of its debits. Locking tokens takes them off that amount and counts them as escrow instead. The rules check the spendable amount before any transfer or trade.

### 5.2 Escrow

Escrow keeps promises enforceable. If you offer 100 tokens for sale, those 100 tokens are locked. You still own them, but you cannot spend them a second time. When the trade settles, they go to the buyer. If you cancel or the offer expires, they are free again.

Coins such as BTC cannot be locked this way, because they live on the host chain outside XChain's ledger. Trades for coin therefore follow a separate rule, described in section 6.3.

### 5.3 The token model

Anyone can create a token on any supported chain. The creator chooses a free name and sets the rules. The most important settings are:

| Setting | Meaning |
|---|---|
| Maximum supply | The most tokens that can exist at one time, up to 10^21 |
| Decimals | 0 to 18 places; fixed as soon as tokens exist |
| Mint rules | Amount per mint, amount per address, first and last block |
| Allow and block lists | Which addresses may or may not send and receive the token |
| Recall terms | From which block the owner may call the token back, and for what payment |
| Locks | Permanent decisions that certain settings can never change again |

The owner can change open settings later. A lock ends that power for good. Not every setting can be locked: address lists, a guard contract (section 7.4) and the transfer of ownership have no lock. Before you rely on a token, look at its locks. A maximum supply without a lock can still be changed by the owner. If tokens are destroyed, the space under the maximum becomes free again. New tokens can fill it until minting is closed as well.

Collectibles use the same settings. A token with zero decimals and a locked maximum of one is unique. A locked maximum of 50 makes an edition of 50. Names such as `ARTIST.WORK1` form a collection, because only the owner of `ARTIST` could create the name below it. The [NFT standard](./protocol/nft-standard.md) describes this pattern.

Pictures and descriptions can be stored on chain as files. They can also sit elsewhere, with a link and a checksum in the token. The [token information standard](./protocol/token-information-standard.md) defines the format.

### 5.4 Checks after every block

Each block is applied completely or not at all. After each block, the indexer checks every token that the block touched. Its supply must equal all credits minus all debits, plus everything in escrow. If that is not the case, the indexer stops and saves nothing.

The indexer also calculates checksums for the block. A **hash** is a short fingerprint of data. If one entry changes, the fingerprint changes. Three such fingerprints cover the ledger, the actions and the contracts. Each one includes the fingerprint of the block before it. A difference in the past therefore shows in every later block. A fourth fingerprint covers entries whose status can change later, such as a stake that ends.

Two operators can compare these values. If they match, their results match. The page on [block hashes](./concepts/block-hashes.md) defines what goes into each one.

### 5.5 When the host chain reorganises

Sometimes a host chain replaces its newest blocks with others. This is called a **reorganisation**. The software notices that a block has changed and returns to the last common point. It removes the effects of the replaced blocks and applies the new ones.

A very recent action can therefore disappear, just like a very recent bitcoin payment. More confirmations make this less likely. The page on [reorganisation handling](./operations/reorg-handling.md) covers the process.

---

## 6. The ACTION Set

XChain has 38 named actions. Users can send 32 of them. The other six are ANCHOR, ATTEST, NODEPROOF, ROLLCALL, SLASH and XCALL. They come from validators, from contracts or, in the case of SLASH, from anyone who can prove a certain fault.

The lists below give the purpose of each action. The [action reference](./protocol/actions/README.md) gives the formats and all rules.

### 6.1 Token lifecycle

- **ISSUE** creates a token, or changes the settings of a token you own.
- **MINT** creates new units within the token's mint rules.
- **DESTROY** burns units from your own balance for good.
- **CALLBACK** lets the owner recall all units after a block set in advance. Holders receive the payment fixed in the recall terms. The owner can lock this power away.
- **SLEEP** pauses an address or a token until a chosen block.

### 6.2 Transfers

- **SEND** transfers balances. One command can reach many recipients and move several tokens. If a token unlocks files, the file key must travel with the transfer (section 15). This applies unless every pack gating that token sets a `GATE_MIN_AMOUNT` unlock threshold that the recipient stays below.
- **SWEEP** moves all balances, and if wanted all token ownerships, from one address to another.
- **AIRDROP** sends a token to every address on a list, or to the holders of listed tokens.
- **DIVIDEND** pays a token to all holders of another token, in proportion to what they hold.
- **XBRIDGE** moves a token between chains. Returning a bridged token to its home chain is open. New transfers to another chain are coming soon (section 9).

### 6.3 Trading

Trading takes place inside the protocol. Offers are public, and the tokens offered are locked until the trade settles.

- **ORDER** places a limit order: give this much of one token, get that much of another. Matching orders on the same chain are settled automatically. Either side may be the host chain's own coin.
- **COINPAY** pays the coin side of a matched order. After a match the buyer has two hours to pay the seller directly. Then the locked tokens go to the buyer. A payment that arrives too late does not bring the tokens, and the protocol cannot return the coin.
- **DISPENSER** works like a vending machine. You load it with tokens and set a price. Anyone who pays the price receives the tokens automatically. The price can also be set in a currency such as US dollars.
- **SWAP** offers one token for another as a direct exchange. Swaps on the same chain are open. Cross-chain swaps are coming soon.

Orders, swaps and dispensers can also hand over the ownership of a token. This means the right to manage it, not a balance. While an ownership is on offer, the owner cannot change the token.

An offer can stay open for 90 days without a protocol fee. Longer periods cost a small fee per day. Offering an ownership costs a flat fee in addition. The [trading guide](./user-guide/trading.md) explains each kind of offer.

### 6.4 Smart contracts

- **DEPLOY** publishes a contract. Its code cannot be changed afterwards.
- **EXECUTE** calls a function of a contract.
- **DEPOSIT / WITHDRAW** move tokens into a contract, or out of it to the contract's owner. The owner can withdraw only if the contract declares this openly.
- **XCALL** calls a contract on another chain. New requests to call a contract on another chain are refused for now. This function is coming soon.

### 6.5 Outside data

- **PRICE** records prices on chain. The validators publish coin prices. Anyone can also publish prices for a token. Such a price takes effect 24 hours after its block.
- **ATTEST** carries a contract's question to the validators and records the answer (section 8).
- **ANCHOR** writes signed checkpoints of the ledgers to Dogecoin. It can also carry an archive of trades between chains.

### 6.6 Staking and validator records

- **STAKE** locks tokens. Contract staking is open. Staking to become a validator opens later (section 11).
- **UNSTAKE** ends a stake in full or in part. The tokens return after a waiting period.
- **DELEGATE** changes or withdraws the signing key of a stake.
- **COLLECT** claims validator rewards.
- **SLASH** proves that a validator signed two conflicting statements. The stake is then lost.
- **NODEPROOF** records which validators passed a test that they run a full coin node.
- **ROLLCALL** records on Dogecoin which validators were present in a period.

### 6.7 Data and communication

- **BROADCAST** publishes text or a data series.
- **MESSAGE** sends a message to an address, in plain text or encrypted.
- **FILE** stores a file on chain. It can be encrypted and tied to a token (section 15).

### 6.8 Settings and tools

- **ADDRESS** sets preferences for your address. You can require a memo on incoming transfers, choose where your fees go, or place a contract as a guard (section 7.4).
- **BATCH** runs up to 250 commands in one transaction. Heavier commands count for more. The commands are judged one by one. If one fails, the others still count.
- **LINK** connects two actions, such as a picture and a token.
- **LIST** stores a list of addresses or tokens for use by other actions.

### 6.9 Betting

- **BET** opens a betting market, places a bet, or publishes the result. All bets go into one pot. The winners share the pot in proportion to their stakes, after the fee of the market's creator. That fee is at most 10 percent.

The person who opens a market also publishes the result. This person is the market's **oracle**. The protocol holds the stakes and calculates the payouts, but it cannot check whether the reported result is true. Choose a market only if you trust its creator to report honestly.

Bets are final. Their odds change with every new bet until the deadline. If the creator cancels or never reports, everyone gets their full stake back. The same happens if nobody backed the winning outcome. The [betting guide](./user-guide/betting.md) covers both sides.

### 6.10 Polls

- **VOTE** opens a poll, casts a vote, or passes your voting weight to someone else. Holders of a chosen token vote.

A poll sets its own rules. Weight can follow the balance, count each address once, use the square root of the balance, or include the holding time. The creator can ask for a minimum turnout. Weights are read from the ledger when the poll closes, so nobody has to count by hand.

The result is a public record. It does not trigger anything by itself. Polls that call a contract are coming soon.

---

## 7. Smart Contracts

### 7.1 Contracts give instructions

A contract cannot write to the ledger. It can only issue actions, and each one is checked like a user's action. If a contract tries to send tokens it does not have, the transfer fails.

This limits the damage that a mistake can do. A faulty contract can still mishandle the tokens entrusted to it. It cannot create balances from nothing or break the rules of a token it does not control.

Contracts are written in JavaScript. A contract has its own address, can hold tokens and stores its own data. Its code stays as published. An author who wants to replace code later must plan for this openly in the contract.

Calls between contracts on the same chain are open. A chain of such calls can be up to four levels deep.

### 7.2 The same result everywhere

A contract runs in a closed environment. It has no access to files, to the network or to the computer it runs on. Functions with varying results are removed, such as the clock and random numbers. Calculations with token amounts use exact decimal arithmetic.

If any part of a call fails, the whole call is undone. No half-finished result remains. The caller still pays for the work done up to that point.

A contract issues its actions at the end of a run. During the run it sees the ledger as it was at the start. An author has to take this into account.

### 7.3 Cost and limits

Work inside a contract is measured in **gas**. Each step costs a fixed amount, whatever machine runs it. When the gas is used up, the run ends.

The main limits are:

| Limit | Value |
|---|---|
| Gas per call | 1,000,000 |
| Actions per run | 50 |
| Actions per transaction, with all nested calls | 100 |
| Stored entries per contract | 10,000 |
| Size of a stored value | 64 KB |
| Size of the code | 64 KB |

There is also a limit on the contract work in each block. A call that no longer fits is refused before it starts. The page on [gas](./concepts/gas.md) explains how this is measured.

If you pay for a call in coin, your payment buys a gas budget. If the call needs more, it stops, and the fee is not returned. A wallet can request a quote first.

Some functions are not open to contracts yet. Contracts cannot read prices, and they cannot start airdrops, dividends, callbacks or sweeps. These functions are coming soon. Users can already send all four actions themselves.

### 7.4 Guards: rules a token brings along

A token owner can place a contract in front of the token. This contract is called a **guard**. The protocol asks the guard before a transfer, trade, mint, burn, stake or change of ownership takes effect. The guard either allows it or refuses. If the guard fails for any reason, the answer is no.

There is no second marketplace with other rules, because every trade on XChain settles in the same ledger. Examples of such rules are:

- a share for the artist when the token is sold for another token
- a token that can be sent only to approved addresses
- a daily spending limit on your own address

For a sale, the guard is asked when the offer is created, not again when somebody buys. For an order or a swap paid in tokens, it can set fixed shares of the price. They are stored with the offer and paid when the trade settles. Dispensers and sales for coin pay no shares, but a guard can refuse them.

A guard has narrow powers. It can stop an action, but it cannot move a user's tokens on its own. A token owner or address owner can remove a guard. A waiting period may apply, and it is set when the guard is placed. A guard costs gas, up to 200,000 per run.

Before you buy a token, check whether it has a guard and what the guard does. The page on [controller-bound tokens](./protocol/controller-bound-tokens.md) gives the full rules. The guide to [contract development](./developer-guide/smart-contract-development.md) helps you get started.

---

## 8. Web Data and AI Answers

### 8.1 How a contract asks a question

A contract cannot open a web page. It can ask the validators to do so. This process is called **attestation**: validators fetch an answer, agree on it and sign it. For now, only contracts on Bitcoin can ask for web data and AI answers. A request from a contract on Litecoin or Dogecoin is refused at once.

The steps are:

1. The Bitcoin contract sends a request and names the function that should receive the answer.
2. The chosen validators each fetch the answer.
3. If enough of them agree, they sign the result.
4. The signed answer reaches every indexer through the validators' shared data, called the hub mirror.
5. The indexer checks the signatures and calls the named function.

If no answer arrives before the deadline, the contract is told so. It receives one final reply per request, never two. The signed answers are later recorded on Dogecoin, never on Bitcoin.

### 8.2 Two kinds of question

**Web data.** The validators fetch the same address with an encrypted web connection. The answers must be identical, byte for byte. This suits fixed data such as a published result.

**AI answers.** The validators put a question to an approved language model. Answers from such models rarely match word for word. A second model therefore judges whether they mean the same thing.

An AI answer can be wrong even when the validators agree. Their agreement shows that the answers match in meaning. It does not prove that the answer is true.

### 8.3 How many validators answer

The contract chooses one, three or five validators. With one, that single validator's answer counts. With three or five, that many must sign the same answer, which costs more and offers more protection. The page on [ATTEST](./protocol/actions/attest.md) lists sizes, deadlines and fees.

### 8.4 Payments by software agents

A web service can charge per request in XChain tokens. The service answers a request with a price. The client pays on chain and repeats the request with a proof of payment. The service checks the payment and delivers.

This method is called **x402**, after the web's status code for "payment required". It uses ordinary token transfers and needs no action of its own. The developer kit contains both sides. It also offers AI programs a standard interface for reading balances, markets and tokens. More is in the pages on [x402 payments](./protocol/x402-payments.md) and [AI agents](./ai-agents/README.md).

---

## 9. Between Chains

### 9.1 Separate ledgers

Each chain has its own ledger, with its own tokens, orders and history. A link between two chains therefore always needs someone who confirms what happened on the other side. In XChain, the validators do this with their signatures.

This is the point where trust in the validators matters most. The bridge between chains is **not trustless**. Its rules make sure that a transfer needs enough valid signatures and a matching checkpoint of the home chain. They cannot protect against a sufficient majority of validators that signs something false.

### 9.2 Bridged tokens and the way home

A bridged token is a copy with full backing. The original is locked on its home chain in an address for which no key is known. A copy of the same amount exists on the other chain. The copy carries the home chain in its name, such as `BTC.EXAMPLE`. XCHAIN keeps its own name.

XCHAIN is issued only on Bitcoin. Part of it is on Dogecoin, for example from the airdrop. The amount on Dogecoin is matched by the same amount locked on Bitcoin.

**Returning a bridged token home is open.** The holder burns the copy. The validators confirm the burn with their signatures, and the original is released on the home chain. The [token bridge](./concepts/token-bridge.md) page explains the way back.

**New transfers to another chain are closed on mainnet and testnet for now.** An attempt is refused, and the tokens stay with the sender. This function is coming soon. Tokens that are already on another chain can be sent back.

A credit on the receiving chain is final once it has been applied. The validators therefore wait for confirmations before they sign. The default is 6 blocks on Bitcoin, 12 on Litecoin and 60 on Dogecoin.

### 9.3 Swaps between chains

Cross-chain swaps are coming soon. New offers of this kind are refused on mainnet today.

The design is as follows. Each side locks its token on its own chain. The validators find two matching offers and sign one record of the match. Each chain then releases its locked side to the other party. No token leaves its home chain, and the validators never hold the tokens.

Each chain settles at most 25 matches per block, in a fixed order. The match archive is written to Dogecoin with the ANCHOR action, so the history can be rebuilt from the chains. The page on the [cross-chain exchange](./protocol/cross-chain-dex.md) describes the full design.

### 9.4 Contract calls between chains

Calls from a contract on one chain to a contract on another are coming soon. New requests are refused today. The design follows the same pattern: the validators sign the call, the other chain runs it, and the result comes back. The page on [cross-chain calls](./protocol/cross-chain-calls.md) has the details.

---

## 10. The Validator Network

### 10.1 What validators do

Validators confirm facts that a single chain cannot know. They do not run the ledger, and they do not decide who owns a token. Their tasks are:

- publishing prices
- answering contracts' questions about web data and AI
- signing the return of bridged tokens
- signing checkpoints of the ledgers
- voting on certain operating settings

Five official root validators run the network today. Each has 25,000 XCHAIN at stake, which makes 125,000 in total. Becoming a validator on mainnet opens after people are running their own nodes.

### 10.2 How they agree

A decision needs signatures that stand for more than two thirds of the total stake. With five equal stakes, this means **four of five must sign**. Three signatures represent 75,000 XCHAIN, which is 60 percent and not enough. Four represent 100,000, or 80 percent. Answers to contracts are the exception: there, only the one, three or five validators that the contract chose must sign (section 8.3).

One validator proposes a result. The others check it and vote in two rounds. If the proposer does not respond, the next one takes over. This method is known as Byzantine fault tolerance: it works even if a minority fails or lies.

If fewer than four can be reached, work that needs four signatures waits. An action that pays its fee in coin is refused while no current price is available. Balances do not change because of this.

Each indexer checks the signatures itself. A copy with false signatures is rejected.

### 10.3 Prices

The validators publish prices for Bitcoin, Litecoin and Dogecoin in twelve currencies, and for XCHAIN in US dollars. A price round runs about every ten minutes. The rounds of an hour are then recorded together on Dogecoin.

Each validator collects prices from several sources. The network takes the **median**, which is the middle value. A single wrong report therefore has little effect. A published coin price can move by at most 25 percent per round.

These prices serve two purposes. They convert protocol fees into coin, and dispensers use them for prices in dollars or other currencies. The XCHAIN value among them is used only for calculating fees. It starts at a fixed value in bitcoin. Once enough XCHAIN has been traded on XChain itself, it follows those trades, with limits on how fast it can move.

Anyone can also publish a price for a token without being a validator. Such a price takes effect after 24 hours. Users of that price trust the person who publishes it.

### 10.4 Checkpoints on Dogecoin

A **checkpoint** is a signed summary of the ledgers at a certain block. The validators create one every six Bitcoin blocks and regularly record one on Dogecoin. The record carries the fingerprints of all three chains and at least the required signatures.

Once recorded, a checkpoint cannot be quietly replaced. It gives others a fixed point for checking data later. Section 14 explains how.

### 10.5 Changing settings

Validators can vote on settings of the web and AI services, and on suspending a validator. A vote runs for seven days. At least half of the validators must take part, and two thirds of all validators must agree. A rejected proposal cannot return for 14 days.

The core rules are not open to such votes. This includes fees, token rules and the maximum supply of XCHAIN. A change to the core rules needs a new software release. It takes effect at a block height that is set in advance. The [upgrade notice policy](./protocol/upgrade-notice-policy.md) describes how changes are announced.

The page on [decentralization](./components/hub/decentralization.md) goes deeper into the validator software.

---

## 11. Staking

### 11.1 Validator stakes

A stake is a deposit that a validator can lose. It is always in XCHAIN and always on Bitcoin. The size of the stake decides which tasks a validator may perform. The minimum ranges from 500 XCHAIN for publishing records to 5,000 for work between chains.

A new stake counts after about six Bitcoin blocks. After it ends, the tokens stay locked for another 1,000 blocks. A validator therefore cannot misbehave and leave at once.

Please do not stake XCHAIN to become a validator yet. A mainnet stake does not give anyone else validator rights today. Anyone who runs a validator later will get and stake their own XCHAIN.

### 11.2 Penalties and absence

A validator loses its stake if it signs two conflicting statements in the same round. Anyone can submit the proof. The indexers check it, and no vote is needed. The person who submits the proof receives a part as a bounty. The rest is burned.

Absence is handled more gently. About once a week, the validators sign a roll call on Dogecoin. It covers 1,008 Bitcoin blocks. A validator that misses two in a row is removed. Its stake is returned after the waiting period.

### 11.3 Contract staking

Contract staking is a separate function and is open. A contract can invite people to lock tokens with it. This works on every chain and with any token. The contract decides what the stake is for and when a part of it is lost.

The waiting period and the destination of lost stakes are fixed when the contract is published. Read both before you stake. The page on [contract staking](./protocol/contract-staking.md) lists the rules.

---

## 12. Security and Trust

XChain combines rules that anyone can check with tasks that rest on trust. This section separates the two.

| Property | What it rests on |
|---|---|
| Order and permanence of transactions | The host chain and its miners |
| Correct balances | Fixed rules, repeated by every indexer |
| No spending of locked tokens | Escrow entries in the ledger |
| Limits on contracts | The closed environment, gas and the fixed set of actions |
| Prices, web data and AI answers | The validators |
| Bridged tokens and checkpoints | The validators and the host chains |
| The result of a betting market | The person who opened it |
| Settings of a token | Its owner, unless the setting is locked |

**Trust in the validators.** The validators form a known group. If four of the five acted together against the rules, they could confirm false prices or transfers between chains. For an answer to a contract, the validators that the contract chose are enough. Validators could not spend tokens from a user's address, because every such action needs the user's own signature. A validator that signs conflicting statements loses its stake, and all signatures are public. This does not remove the need for trust.

**Trust in the software.** The [source code](https://github.com/XChain-Platform) is public. Its rules can be read, tested and compared with the results. All participants must run compatible versions. Otherwise their results would differ, and the fingerprints in section 5.4 would show it.

**What remains with the user.** A transaction confirmed on the host chain cannot be recalled. A lost private key cannot be replaced. The coin fee of a failed action is not returned. A token's owner may have rights that matter to you, such as recall, pause or address lists. Look at them before you buy.

**Public data.** Everything on chain stays there. This also applies to encrypted content. Never place a secret in plain text in a command, a memo or a file.

The [security model](./concepts/security-model.md) treats these points in detail.

---

## 13. Economics

### 13.1 Fees

XChain charges a fee for actions that store data for a long time or cause much work. Creating a token is one example. Sending tokens and minting carry no protocol fee. The normal network fee to the miners always comes on top.

Fees are measured in gas and converted into XCHAIN. One XCHAIN equals 100,000 gas. Creating a token costs 1 XCHAIN. Appendix A lists the most important fees.

You pay with the coin you already have. You never have to get XCHAIN for ordinary actions. One exception today: on Bitcoin, using a token with a guard (section 7.4) needs 2 XCHAIN in your balance for the guard's gas. There are two ways to pay:

- **In coin.** This works on every chain: bitcoin on Bitcoin, litecoin on Litecoin, dogecoin on Dogecoin. The amount is converted with the validators' prices. The payment may be up to 5 percent below the calculated amount. If you pay more, the excess is not returned. The payment goes to the protocol address.
- **From an XCHAIN balance.** Bitcoin accepts this payment, and so does Dogecoin since its [start block](./protocol/flag-days.md#january-update-start-blocks). Litecoin has no XCHAIN yet, so fees there are paid in litecoin. Once XCHAIN exists on Litecoin, it can pay there too. The fee is taken from the XCHAIN balance the sender holds on that chain.

A fee paid in coin is not returned if the action fails. Wallets therefore ask for a quote before they send.

Fees paid in XCHAIN follow the payer's own preference. The payer can have them burned or give them to protocol development. Without a choice, they go to protocol development. The fee for a contract call paid from an XCHAIN balance always follows the destroy route. On Bitcoin this lowers supply. On Litecoin and Dogecoin from the XCHAIN fee start block, it credits the chain's burn address without lowering shadow supply. Validators claim their rewards from a separate, prefilled address.

The fee schedule is not final and may still change. It is part of the core rules, so a change needs a software release that takes effect at a set block. The page on [gas and fees](./concepts/gas.md) shows the full schedule.

### 13.2 The XCHAIN monetary model

XCHAIN is the main utility token of XChain Platform. It can pay fees, and validators deposit it as their stake. Its maximum supply is **100,000,000** (8 decimals). It is issued only on Bitcoin.

The maximum is locked. The lock called `LOCK_MAX_SUPPLY` was set on December 31, 2026, in Bitcoin block 982,482. Nobody can raise the maximum, not even the owner of the token.

Two more locks complete the model. `LOCK_MINT` ends public minting. `LOCK_MINT_SUPPLY` ends issuance by the owner. Both are planned for the time after the public mint, because minting must stay possible until then. Until both are set, burned units make room under the maximum. That room could be filled again, up to the maximum and never beyond it.

Once all three locks are set, the supply can only fall. It falls whenever XCHAIN is burned.

XCHAIN is a tool for using the platform. This paper makes no statement about its future price.

### 13.3 Genesis and fair launch

There was no sale and no ICO. There is no allocation for team, founders or advisors. The **100,000,000** XCHAIN are divided as follows:

| Share | XCHAIN | Percent | Purpose |
|---|---|---|---|
| Airdrop | 51,000,000 | 51% | Sent to seven groups, listed below |
| Public mint | 29,000,000 | 29% | Free for everyone, 1,000 per mint and per address |
| Treasury | 15,000,000 | 15% | Runs and supports XChain Platform |
| Validator rewards | 5,000,000 | 5% | Kept at a separate address |
| Team, founders, advisors | 0 | 0% | No allocation |

**The airdrop.** The airdrop has been sent, on Bitcoin and on Dogecoin. It went to more than 30,000 addresses in seven groups:

| Group | XCHAIN |
|---|---|
| Holders of XCP and XDP | 34,590,330 |
| Collectors | 7,043,507 |
| Artists | 6,589,943 |
| BTNS GAS minters | 1,000,000 |
| Early supporters | 658,155 |
| Community testers | 630,000 |
| BTNS token issuers | 488,065 |

XCP and XDP are the tokens of Counterparty and Dogeparty. These two older systems brought tokens to Bitcoin and Dogecoin. BTNS is the Broadcast Token Naming System, another earlier project. The [airdrop page](https://xchain.io/airdrop) describes each group.

**The public mint.** Anyone can mint XCHAIN on Bitcoin. A mint brings up to 1,000 XCHAIN, and each address can mint 1,000 in total. It costs only the Bitcoin network fee. The mint ends when all 29,000,000 are taken, or at Bitcoin block 991,131. The final supply will therefore lie between 71,000,000 and 100,000,000, less anything burned.

**The treasury.** The treasury runs and supports XChain Platform. At launch, 125,000 XCHAIN from it were staked for the five official root validators. Anyone who runs a validator later gets and stakes their own XCHAIN.

**The validator rewards.** The 5,000,000 XCHAIN for rewards are kept apart from the treasury. They are planned to last for more than five years.

**Names from earlier systems.** Token names from Counterparty and Dogeparty were carried over at the start. Their owners kept the names, except six that are reserved for other chains. No balances were copied. The records were taken at Bitcoin block 980,200 and Dogecoin block 6,498,500. Every indexer checks these files against fixed fingerprints. If they do not match, it stops.

The page on the [XCHAIN genesis](./operations/xchain-genesis.md) documents the start.

---

## 14. Checking for Yourself

You do not have to take a balance on faith. There are several ways to check, and each needs a different amount of effort.

**Look it up.** The [explorer](https://explorer.xchain.io/) shows every balance, action and token. This is the easiest way. You trust the operator of the site to show correct data.

**Check a proof.** A program can check a single balance without loading the whole ledger. The explorer supplies a short proof with the balance. The program compares it with a checkpoint that the validators signed. A changed balance would not fit the checkpoint. This is called a **light client**.

A light client must know which validators to trust. It can receive this list from its user, or start from a checkpoint recorded on Dogecoin. It then follows later changes on its own. The method reduces trust in the explorer. It still relies on the validators. Proofs work for balances, single actions, locked amounts and contract data. The [light client guide](./components/sdk/light-client.md) shows the use.

**Run a node.** A node repeats every calculation from the chain data. This is the strongest check. Running your own mainnet node is coming soon. The software for this already exists. The sync program copies the ledger to another machine. It recalculates the fingerprints of each block and can compare them with a second source. If something does not match, it stops. The [sync](./components/sync/architecture.md) page explains how it works.

---

## 15. Messages, Files and Gated Content

XChain can store content and control who can read it. The content itself is public on the chain. Encryption decides who can open it.

**Messages.** You can send a message in plain text or encrypted. Encryption protects the text. It does not hide who wrote to whom, or when.

**Files.** A file on chain keeps its content as long as the chain exists. Pictures for a token are a common use. A stored file cannot be deleted.

**Gated files.** A creator can encrypt a file and tie it to a token. Only holders of the token receive the key. A minimum amount can also be required. Several files with the same key form a pack.

The key travels in an encrypted message to the holder. When someone sends such a token directly, the protocol requires that the key goes with it. No central server holds the keys.

This protection has a natural limit. Anyone who has opened a file can copy it. Someone who sells the token still knows the content. The page on [token-gated content](./protocol/token-gated-content.md) describes the process.

---

## 16. What Comes Next

Several functions are designed and built but not open on mainnet. They open when they are rock solid. This paper gives no dates for them.

- **Between chains:** new transfers to another chain, cross-chain swaps and contract calls to other chains
- **For contracts:** reading prices, bulk sends, and polls that call a contract
- **For operators:** running your own mainnet node, and after that becoming a validator

The **protocol freeze** is also still ahead. It will fix the command formats and the fee schedule.

More Bitcoin-like chains can follow, because the rules do not depend on one particular chain. Chains such as Ethereum work differently. Supporting them is a research topic and not a planned function.

Every opened function is listed in the documentation. Rule changes appear in the [activation overview](./protocol/protocol-activation.md) with their block heights.

---

## 17. Conclusion

XChain adds tokens, trading, polls, betting and contracts to Bitcoin, Litecoin and Dogecoin without changing these chains. Each action is part of an ordinary transaction. A fixed set of rules determines its effect, and these rules can be checked.

Some tasks cannot be solved by one chain alone. For them, XChain relies on a known group of validators with stakes and public signatures. For most tasks, four of five must agree. This paper names that trust openly, so that users can judge it for themselves.

---

## Appendix A: Fee Schedule

These are the current values. They are not final (section 13.1). One XCHAIN equals 100,000 gas. The network fee to the miners is not included. The [full schedule](./concepts/gas.md) also covers the smaller steps inside a contract.

| Action | Gas | XCHAIN |
|---|---|---|
| SEND, MINT | 0 | 0 |
| Create a token | 100,000 | 1 |
| Create a token below a name you own | 50,000 | 0.5 |
| ORDER, SWAP, DISPENSER, up to 90 days | 0 | 0 |
| The same, for each further day | 550 | 0.0055 |
| Offer the ownership of a token, in addition | 50,000 | 0.5 |
| AIRDROP or DIVIDEND, per recipient | 100 | 0.001 |
| SWEEP, base fee, plus 100 gas per item | 5,000 | 0.05 |
| CALLBACK, base fee, plus 100 gas per recipient | 5,000 | 0.05 |
| Return a bridged token | 5,000 | 0.05 |
| Open a betting market, up to 90 days | 0 | 0 |
| The same, for each further day | 550 | 0.0055 |
| Place a bet | 100 | 0.001 |
| Publish a contract, plus 10 gas per byte | 100,000 | 1 |
| Call a contract, base fee | 1,000 | 0.01 |
| Contract asks for web data or an AI answer | 5,000 | 0.05 |

## Appendix B: Key Values

| Item | Value |
|---|---|
| Supported chains | Bitcoin, Litecoin, Dogecoin |
| Named actions | 38, of which users can send 32 |
| Token name | 1 to 250 characters; new top-level names from 4 |
| Decimals | 0 to 18 |
| Data per command | 8,192 bytes; 390,000 bytes in a Taproot envelope |
| Commands in one BATCH | Up to 250 |
| Time to pay a matched order in coin | 2 hours |
| Confirmations before validators sign between chains | Bitcoin 6, Litecoin 12, Dogecoin 60 |
| Validators today | 5 official root validators, 25,000 XCHAIN each |
| Signatures needed | More than two thirds of the stake; today 4 of 5 |
| Checkpoint interval | 6 Bitcoin blocks |
| Waiting period after a validator stake ends | 1,000 Bitcoin blocks |
| Maximum supply of XCHAIN | 100,000,000, locked |
| Supply at launch | 71,000,000 |
| Public mint | 29,000,000; 1,000 per mint and per address |
| End of the public mint | All minted, or Bitcoin block 991,131 |

---

**Copyright (c) 2025-2027 Dankest, LLC.** Licensed under the GNU Affero General Public License v3.0 (AGPL-3.0-or-later); a commercial license is available for proprietary use.
