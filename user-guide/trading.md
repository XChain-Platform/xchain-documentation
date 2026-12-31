<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2026 Dankest, LLC -->

# Trading on XChain

XChain has a decentralized exchange (DEX) built directly into the protocol. There is no company running it, no sign-up required, and no central server that can go down. All trading happens through blockchain transactions, your tokens never leave your control until a trade completes.

This guide covers the two main ways to trade on XChain: the **order book** and **dispensers**. Both work today on a single chain. Cross-chain swaps, new transfers to another chain and cross-chain contract calls are coming soon. They open on mainnet once they are rock solid.

---

## What Is the XChain DEX?

The XChain DEX is an order-matching system embedded in the blockchain protocol itself. When you place a buy or sell order, that order is recorded on-chain. When a matching order appears, the exchange happens automatically. No human, company, or intermediary involved.

Think of it like a stock exchange that runs itself, where the rulebook is the protocol and the record-keeping is the blockchain. No operator can manipulate the order of trades, cancel your order without your permission, or take what you have escrowed. The rules that can stand between you and a trade are the token's own: a token bound to a controller can have that contract refuse your listing or route part of your sale proceeds elsewhere. That binding is published on-chain, so you can check it before you buy the token. See [Fees](#fees) below and [Controller-Bound Tokens](../protocol/controller-bound-tokens.md).

---

## Order Books

### Placing an Order

To trade on the order book, you place either a **buy order** (you want to acquire a token) or a **sell order** (you want to sell a token you hold).

When you place a sell order, the tokens you are selling are moved into **escrow** immediately. This is not a freeze by a company; it is a protocol-level hold. Your tokens are accounted for on-chain and will be automatically released to the buyer when a match occurs, or returned to you if you cancel or the order expires.

When you place a buy order, you specify what you want to buy, how much, and what you are willing to pay. The protocol matches your order against the best available sell order automatically.

### How Matching Works

The exchange matches orders by **best price first**. A trade uses the price of the offer that was already waiting. If you place a buy order at a price above what a seller is asking, the trade executes at the seller's price, so you get the better deal. A fill never gives away more than the order offered and never receives more than it requested. Any unused escrow from a completed order returns to its owner.

Matching happens as orders are processed by the indexer. You do not need to be online for a match to happen. Once your order is on-chain, it works automatically.

### Order Expiration

Orders do not stay open forever. When you place an order, you set an expiration. After that time (set as a date/time), any unfilled portion of your order is automatically cancelled and your escrowed tokens are returned, on the same timing as a cancellation you make yourself (see below). This prevents stale orders from clogging the exchange.

### Cancelling an Order

You can cancel any of your open orders at any time before they are filled. You do not need anyone's permission to cancel your own order. If a buyer of this order still owes a payment, wait until that payment is made or its time is over, then cancel.

Cancelling stops any further matching straight away. When your order is priced in tokens on both sides, or has matched nothing that still owes you a coin payment, your escrowed tokens go back to your available balance in the same transaction that cancels the order.

Coin payments are the one exception. When a buyer takes your order and pays in bitcoin, litecoin or dogecoin, that payment is not made in the transaction that matched you; the buyer owes it, and the protocol tracks the debt until it is paid or its deadline passes. Cancelling while such a payment is still outstanding closes the order to new matches now, and releases what is left in escrow once that payment settles or lapses. The same is true when the order reaches its expiration instead of being cancelled.

### Safety During a Trade

Your tokens are never at risk during an open order. They sit in protocol-level escrow. Not on a company's server, not in a wallet someone else controls. The protocol releases that escrow only by its own settlement rules: to the counterparty whose order matches yours, or back to you on cancellation or expiration. One case adds destinations. If the token you are buying is bound to a `trade`-class controller, the seller's listing carries a royalty or fee split, fixed when that listing was created, and part of what you escrowed as payment is credited to the addresses that split names while the seller receives the rest. You still pay only the quoted price, and nobody can add to or redirect that split once the listing exists; see [Fees](#fees) and [Proceeds split](../protocol/controller-bound-tokens.md#proceeds-split-royalty-fee-payout_legs). The timing of a return can also vary: if a buyer still owes you a coin payment, the release waits for that payment to settle or lapse, as described above.

---

## Dispensers: Token Vending Machines

A dispenser is a different kind of trading mechanism. Instead of matching orders, a dispenser works like a **vending machine**: you set a price, and anyone who sends the right payment to your dispenser address automatically receives tokens in return. The common setup is priced in coin (BTC, LTC, or DOGE), and a dispenser can also charge in another token or be priced in a traditional currency such as USD (see [How dispensers are priced](#how-dispensers-are-priced) below).

### How Dispensers Work

You set up a dispenser by specifying:

- Which token you are selling
- How many tokens are dispensed per purchase
- The price the buyer must pay, and what it is denominated in (see below)
- How many times the dispenser can sell (up to 1,000 dispenses per fill; a refill buys another 1,000, see below)

Once the dispenser is active, anyone anywhere can buy from it simply by sending the right payment to the dispenser address. The tokens are sent back automatically. No interaction with you is required, you do not need to be online, you do not need to approve anything.

A dispenser can also hand over a token's **ownership** instead of a balance. That kind of dispenser sells once and then closes: the first buyer to pay the asking price becomes the token's new issuer.

### How Dispensers Are Priced

A dispenser is priced in one of four ways, chosen when you create it:

- **Priced in coin.** The buyer sends a set amount of BTC, LTC, or DOGE. This is the setup most dispensers use.
- **Priced in a token.** The buyer pays a set amount of some other XChain token instead of coin.
- **Fixed price in a traditional currency.** You set `FIAT_AMOUNT`, the price of one whole dispense in USD, JPY, GBP, or another supported currency. That amount stays fixed, while the buyer pays the coin equivalent.
- **Oracle-priced in a traditional currency.** You set `ORACLE_ADDRESS` instead of a fixed fiat amount. The named oracle publishes a per-token price, so the fiat price changes as new quotes become effective without editing the dispenser. A quote takes effect 24 hours after publication, and whoever runs the oracle controls the price over time.

For a fixed fiat price, a payment confirming in a block is checked against finalized exchange rates from the previous 24 hours, newest first. It settles at the most recent rate at which the payment covers at least one whole dispense, which may be older than the latest rate. If no rate in the window covers a whole dispense, the purchase fails. Sellers should therefore expect a payment to settle at a recent earlier rate, not necessarily the latest one.

For an oracle price, only quotes that took effect within the previous 24 hours count. A quote takes effect 24 hours after the oracle publishes it, so the oracle must publish at least once a day: if its newest quote took effect more than 24 hours before the payment's block, there is no usable quote and the purchase fails, even though that quote is still the latest one. The counted quotes are walked newest first, and each is paired with the newest finalized exchange rate from the 24 hours before that quote took effect; a quote with no such rate is skipped. The walk stops at the most recent quote at which the payment covers at least one token, which may be older than the latest quote. The payment then buys as many whole dispenses as that quote allows. If that is less than one whole dispense, the purchase fails and the coin is kept, even if an older quote would have covered a whole dispense, so a buyer should send at least the price of one whole dispense at the current quote.

The dispenser's pricing mode and price settings are fixed at creation. Coin, token, and fixed-fiat prices do not move on their own; an oracle-priced dispenser follows its named oracle. For the encoding, supported currencies, matching rules, and the whole-fill edge case, see the [DISPENSER action reference](../protocol/actions/dispenser.md) and [Mode 2: User Oracle](../protocol/actions/dispenser.md#mode-2-user-oracle-oracle_address-set).

### Benefits of Dispensers

Dispensers are ideal when you want a reliable, always-on way to sell tokens:

- **No counterparty needed.** The transaction is automatic, buyer pays, protocol sends tokens.
- **Always available.** Your dispenser works 24 hours a day, 7 days a week, without any action from you, up until the expiration you set for it.
- **Price clarity.** Coin-priced and token-priced dispensers name an exact payment, and fixed-fiat dispensers name an exact `FIAT_AMOUNT`. Oracle-priced dispensers instead follow the named oracle's effective per-token quote, so buyers should check that quote before paying. Fixed-fiat payments settle at the most recent rate from the previous 24 hours that the payment covers. Oracle-priced payments use only quotes that took effect within the previous 24 hours, and an oracle-priced payment worth less than one whole dispense at the matched quote buys nothing.
- **Self-limiting.** A dispenser closes on its own in two ways: when it hits 1,000 dispenses on its current fill (that last sale still goes through, then any tokens left in it are returned to you, or, if it had already been cancelled from its dispenser address or swept, to that address or the sweep destination), and when it reaches its expiration. You can also cancel it manually at any time.

Think of a dispenser like a coin-operated machine at a store. You set it up once, fill it with tokens, set the price, and let it run. Each customer inserts their coins and gets what they paid for: automatically, reliably, without needing a clerk.

### Editing or Cancelling a Dispenser

You can edit an active dispenser to add more tokens to it (a refill), change its expiration, or update its allow and block lists. A new expiration takes effect immediately, but new allow and block lists take effect only about an hour after your edit is confirmed, the same wait as the cancel closing window described below. Until then the previous lists still decide who can buy, so a buyer you have just blocked can still purchase during that hour. A refill resets the dispense count to zero, so the dispenser can serve another 1,000 dispenses; you get 5 refills (the 6th is rejected), for a lifetime ceiling of 6 fills, or 6,000 dispenses. Its **pricing mode, price settings, and amount dispensed per purchase cannot be edited**. For coin, token, or fixed-fiat pricing, a different price requires cancelling and creating a new dispenser. An oracle-priced dispenser's effective price still moves as its named oracle publishes quotes; each quote becomes effective 24 hours after publication and counts for settlement only during the 24 hours after that.

You can cancel a dispenser at any time, and any tokens still in it are returned to your balance. Cancelling does not close the dispenser on the spot: it enters a one-hour closing window first, so that a buyer whose payment was already on its way is still served rather than left paying into a machine that has gone. Your leftover tokens come back when that window ends.

**Every dispenser expires.** You set an expiration when you create it; if you do not choose one, a default of 90 days is applied. When that deadline passes, the dispenser closes automatically and any tokens still in it are returned to your balance. Expiry needs no closing window, so unlike a cancellation the return is immediate. A dispenser is never open indefinitely, so extend the expiration by editing the dispenser if you want it to keep selling. An extension that takes the dispenser past 90 days has its own pricing; see [Fees](#fees) below.

---

## Seeing the Market

All trading activity: order books, dispenser listings, transaction history, prices, and volume, is visible through the XChain Explorer. You do not need an account to view market data. Anyone can see:

- Current open orders for any token pair
- Recent trade history
- Dispenser listings and remaining capacity
- Price charts over time

This transparency is a core property of the protocol. All market data is derived directly from the blockchain; it cannot be altered, hidden, or selectively presented.

---

## Fees

DEX listings are priced by **how long the listing lives**, not by how early you create one. **The first 90 days are free**, so an ordinary listing that expires within 90 days carries no duration fee. Past that, every day beyond the 90th is charged at a per-day rate. The free window is identical on every supported chain (Bitcoin, Litecoin, and Dogecoin today); it is not a Bitcoin-only or time-limited promotion.

That listing fee is what creating a listing costs: placing an order and creating a dispenser are charged on the duration schedule above, priced in XCHAIN. **Cancelling is free.** Taking an order or a dispenser off the book carries no protocol fee at all, so you are never charged for withdrawing a listing. You still pay the ordinary miner transaction fee on the underlying chain for any action you broadcast.

**Extending a listing is priced differently.** An edit that moves a listing's expiration later measures the new lifetime from when the listing was created. If that lifetime is still 90 days or less, the edit carries no duration fee. Once it passes 90 days, every day the edit adds is charged at the per-day rate, including added days that fall inside the first 90. An edit that keeps or shortens the expiration carries no duration fee. An extension that passes 90 days can therefore cost more than, the same as, or less than a fresh listing of the new length, depending on the lifetime the listing had before the edit (figures at the current gas price):

- **From under 90 days, it costs more.** Extending a 30-day listing to 100 days charges all 70 added days (38,500 gas, 0.385 XCHAIN), while a listing created with a 100-day life pays for only 10 days (5,500 gas, 0.055 XCHAIN).
- **From exactly 90 days, such as the 90-day default, it costs the same.** Going from 90 to 180 days charges 90 days (49,500 gas, 0.495 XCHAIN), what a fresh 180-day listing pays.
- **From over 90 days, it costs less.** Going from 120 to 180 days charges only the 60 added days (33,000 gas, 0.33 XCHAIN), against 90 days (49,500 gas, 0.495 XCHAIN) for a fresh 180-day listing.

**Listings that hand over ownership cost extra.** A listing that escrows a token's **ownership** instead of a balance (the ownership dispenser described above, and the equivalent order or swap) also pays a flat **ownership-escrow premium of 50,000 gas, 0.5 XCHAIN at the current gas price**. It is charged on top of any duration fee, and it applies inside the 90-day window too, so an ownership listing is never free. The premium is charged when the listing is created; editing an existing ownership listing does not pay it again, and cancelling is still free. It is the same amount on Bitcoin, Litecoin, and Dogecoin.

**Controller-bound tokens can take a share of the seller's proceeds.** If a token binds a `trade`-class controller, that contract's guard runs when the listing is created and may attach a split that routes part of the **seller's** proceeds to addresses it names. This is how enforced royalties, marketplace fees and revenue share work on XChain. It covers orders and swaps paid in tokens; dispensers and sales for coin pay no share, but the guard can refuse them. The split is fixed when the listing is created, is capped by a protocol limit that the token's own contract can tighten further, and comes out of what the seller receives; the buyer still pays the quoted price. The same guard can also refuse the listing outright, so a listing on a controller-bound token is not guaranteed to be accepted. As a seller, the balance you put up is unaffected: the split applies to the proceeds you are paid. As a buyer of a controller-bound token, it works the other way round: the split is carved out of the payment you escrowed, so part of it reaches the token's royalty or fee addresses instead of the seller, while your total outlay stays the quoted price. See [Proceeds split](../protocol/controller-bound-tokens.md#proceeds-split-royalty-fee-payout_legs).

Check the current fee schedule through the XChain Explorer or your wallet software for the latest amounts.

---

## Native Coin Pairs

In addition to trading tokens against other tokens, the XChain DEX supports trading tokens directly for native blockchain coins; BTC, LTC, or DOGE. This means you can sell your tokens for actual Bitcoin (or Litecoin or Dogecoin), or offer native coin to buy tokens.

### How It Works

Native coin trades use a **two-phase settlement model** because the indexer can control tokens (ledger entries) but cannot move native coins (that requires a separate transaction):

1. **Order creation**: The seller places an order offering tokens for native coin (e.g., "Sell 1000 PEPECOIN for 0.05 BTC"). The tokens are escrowed. The buyer places a matching order offering native coin.
2. **Match**: When orders match, the indexer creates a **COINPay obligation** instead of settling instantly. The seller's tokens stay escrowed. The buyer has 2 hours to pay.
3. **Payment**: The buyer sends a **COINPAY** transaction; a single blockchain transaction that includes both the COINPAY action data and a native coin output paying the seller.
4. **Settlement**: The indexer validates the payment and releases the escrowed tokens to the buyer.

```mermaid
sequenceDiagram
    participant Seller
    participant Indexer
    participant Buyer

    Seller->>Indexer: Place order (tokens escrowed)
    Buyer->>Indexer: Place matching order (native coin)
    Indexer->>Indexer: Match orders, create COINPay obligation
    Note over Buyer,Indexer: Buyer has 2 hours to pay

    alt Buyer pays on time, confirms before expiry
        Buyer->>Indexer: Send COINPAY transaction (native coin to Seller)
        Indexer->>Buyer: Validate payment, release escrowed tokens
    else Buyer never pays within 2-hour window
        Note over Indexer: Obligation expires automatically
        Indexer->>Seller: Return tokens to Seller's address
        Note over Seller,Buyer: Both orders read open: when no other payment is owed, cancel and place again
    else COINPAY broadcast but confirms after expiry
        Buyer->>Seller: Native coin reaches Seller
        Note over Indexer: No tokens released, Buyer loses their coin
    end
```

### What If the Buyer Doesn't Pay?

If the buyer doesn't send a COINPAY within the 2-hour window, the obligation expires automatically. The seller's tokens from that match go back to the seller's address, not to the order.

Both orders still read open, but the amount that was matched is used up on both sides and is not offered again.

**After a missed payment, do this in order:**

1. Wait until no other payment on the same order is still owed. Other buyers may still be paying; wait until their time is over.
2. Cancel the order.
3. Place a new order for what is left.

The same goes for a buyer who still wants to buy: first pay what you still owe on the order, or let its time run out.

**Why the seller should not leave the order as it is:** the rest of the order can be stuck. When a buyer offers more per token than the seller asked, that buyer's small part can use up the whole amount the seller asked for. For example:

1. A seller offers 100 tokens for 0.01 BTC.
2. The order matches a buyer who offers 0.01 BTC for only 40 tokens, at the buyer's price. The buyer never pays.
3. The 40 tokens go back to the seller's address. The other 60 stay locked in the order. The order reads open, but it has no coin left to ask for, so nobody can match it.
4. No other buyer is still paying, so the seller cancels the order. The 60 tokens come back in the block that confirms the cancel, and the seller can place a new order for all 100.

Each buyer has 2 hours from the match. After that, the payment is either made or missed.

From the start heights of release 1.0.13 on, a cancel finishes only when every other match on the same order is paid or has expired. The remaining tokens come back then.

### Important: Late Payment Risk

A COINPAY that confirms after the deadline does not count, even if it is late by seconds. The buyer gets no tokens, and the coin stays with the seller. The protocol cannot send it back.

What counts is the timestamp of the block that confirms the payment, not the moment you send it. To be safe:

- **Pay early.** Send the COINPAY as soon as the orders match, not near the end of the 2 hours.
- **Pay enough miner fee.** Choose a fee that confirms well before the deadline, above all when the network is busy.
- **Do not send it late.** If the time left may not be enough for a confirmation, let the match expire. When no other payment on the order is owed, cancel it and place it again.

### Which Trades Are Not Affected

The deadline, the late payment risk and the stuck rest apply only to orders with BTC, LTC or DOGE on one side.

- **Token-for-token orders on one chain** settle in the same block as the match. Nobody has to pay afterwards.
- **Dispensers** have no match and no 2-hour payment window. The payment itself triggers the delivery.

### How It Differs from Dispensers

| | Native Coin Orders | Dispensers |
|---|---|---|
| Settlement | Two-phase (match → COINPay → settlement) | Automatic (send coin → receive tokens) |
| Time limit | 2-hour COINPay window after match | Closes at its expiration (90 days by default) |
| Price discovery | Order book matching | Fixed coin, token, or fiat setting, or a named oracle whose quotes take effect after 24 hours |
| Flexibility | Partial fills, limit orders | Fixed rate, fixed quantity |

---

## Summary: Order Book vs. Dispenser

| | Order Book | Dispenser |
|---|---|---|
| Best for | Trading between two parties | Selling to anyone at a rate you set, in coin, fiat or another token |
| How it works | Orders matched automatically | Buyer sends the configured payment, tokens sent back |
| Requires counterparty? | Yes (someone must match your order) | No, works automatically |
| Always active? | Until filled, cancelled, or expired | Until depleted, cancelled, or expired |
| Price | Best available at time of match | Fixed setting, or a named oracle; fixed-fiat settlement uses the most recent affordable rate in the previous 24 hours |

---

*See also: [Betting](./betting.md) | [Cross-Chain Trading](./cross-chain.md) | [Creating Tokens](./creating-tokens.md) | [FAQ](./faq.md)*

---

**Copyright &copy; 2025–2026 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../LICENSE.md) and [NOTICE](../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
