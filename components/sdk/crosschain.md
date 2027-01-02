<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025–2027 Dankest, LLC -->

# XChain Platform SDK: Cross-Chain Helpers

> **Note:** Cross-chain swaps, new transfers to another chain and cross-chain contract calls are coming soon. They open on mainnet once they are rock solid.

The `CrossChainHelper` class coordinates actions across multiple SDK instances connected to different blockchains (Bitcoin, Litecoin, and Dogecoin today).

**January 1 mainnet status:** Cross-chain orders and swaps are not open on mainnet yet. Use
`createSwap` only on your own regtest chain: testnet closes new cross-chain offers at its release
heights too, until a later activation reopens them. Read-only
helpers, LINK, and independent `parallel` calls are not cross-chain DEX offers and are unaffected.

---

## Setup

Create one SDK instance per chain, then pass them to the helper:

```js
const { XChainSDK, CrossChainHelper } = require('@dankest-llc/xchain-sdk');

const btcSdk = new XChainSDK({
    network: 'bitcoin-mainnet',
    explorerUrl: 'btc-explorer.example.com',
    encoderUrl: 'btc-encoder.example.com'
});

const ltcSdk = new XChainSDK({
    network: 'litecoin-mainnet',
    explorerUrl: 'ltc-explorer.example.com',
    encoderUrl: 'ltc-encoder.example.com'
});

const bridge = new CrossChainHelper({ BTC: btcSdk, LTC: ltcSdk });
```

Keys can be coin symbols (`BTC`, `LTC`, `DOGE`) or full network strings (`bitcoin-mainnet`).

---

## createSwap

Create a cross-chain swap offer on the "give" chain:

```js
const result = await bridge.createSwap({
    giveCoin:   'BTC',
    giveTick:   'TOKEN_A',
    giveAmount: '100',
    getCoin:    'LTC',
    getTick:    'TOKEN_B',
    getAmount:  '200',
    wif:        btcWIF,
    expiration: 1893456000,           // Unix seconds (2030-01-01); must be in the future
    getAddress: 'ltc1qrecipient...',  // optional: specific receive address on the get chain
    allowList:  ['bc1q...'],          // optional: restrict who can fill this swap
    blockList:  ['bc1q...'],          // optional: exclude specific addresses from filling
    memo:       'optional note'       // optional: free-text memo
}, submitOpts);

console.log(result.swap.txid);
```

All parameters beyond `giveCoin`/`giveTick`/`giveAmount`/`getCoin`/`getTick`/`getAmount` and `wif` are optional. `expiration` is a Unix timestamp (seconds) after which the offer expires; the indexer compares it against the block's own time, not against a block height. The optional `submitOpts` object is forwarded to the underlying session (encoder options, wait timeout, etc.).

```mermaid
sequenceDiagram
    participant Caller
    participant Bridge as CrossChainHelper
    participant GiveSDK as Give-chain SDK

    Caller->>Bridge: createSwap(giveCoin, giveTick, giveAmount, getCoin, getTick, getAmount, wif, expiration, ...)
    Note over Bridge: routes to the SDK instance for giveCoin
    Bridge->>GiveSDK: submit SWAP action on the give chain
    GiveSDK-->>Bridge: swap txid
    Bridge-->>Caller: result with swap.txid
```

---

## link

Create a LINK between actions on two different chains:

```js
const result = await bridge.link({
    coin1:            'BTC',
    coin1ActionIndex: 12345,
    coin2:            'LTC',
    coin2ActionIndex: 67890,
    wif:              btcWIF,
    submitOn:         'BTC'   // which chain submits the LINK (defaults to coin1)
});

console.log(result.txid);
```

---

## parallel

Execute actions on multiple chains simultaneously:

```js
const results = await bridge.parallel([
    {
        chain: 'BTC',
        wif: btcWIF,
        actionData: { action: 'SEND', params: { tick: 'TOKENA', amount: '50', destination: btcAddr } }
    },
    {
        chain: 'LTC',
        wif: ltcWIF,
        actionData: { action: 'SEND', params: { tick: 'TOKENB', amount: '100', destination: ltcAddr } }
    }
]);

console.log(results[0].txid); // BTC transaction
console.log(results[1].txid); // LTC transaction
```

All actions are submitted concurrently via `Promise.all`.

---

## waitForAll

Wait for transactions on multiple chains to be indexed:

```js
const actions = await bridge.waitForAll([
    { chain: 'BTC', txid: 'abc123...' },
    { chain: 'LTC', txid: 'def456...' }
], { timeout: 60000 });

console.log(actions[0]); // BTC action data
console.log(actions[1]); // LTC action data
```

---

## getAllBalances

Get token balances across all configured chains:

```js
const balances = await bridge.getAllBalances('bc1qmyaddress...');

console.log(balances.BTC);  // BTC chain balances
console.log(balances.LTC);  // LTC chain balances (or { error: '...' } if query failed)
```

Note: the address must be valid on each chain's network.

---

## Error Handling

- `SDKConfigError('CHAIN_NOT_CONFIGURED')`: thrown when referencing a chain not in the `sdkMap`
- `SDKConfigError('INVALID_SDK_MAP')`: thrown if fewer than 2 SDK instances are provided
- Individual action errors from each chain propagate through `parallel()` and other methods

---

## Related Documentation

- [Transaction Lifecycle](lifecycle.md): `submitAction` used by each chain's session
- [Wallet Sessions](sessions.md): sessions created internally for each action
- [Workflows](workflows.md): single-chain multi-step recipes
- [Actions](actions.md): SWAP and LINK action parameters

---

**Copyright &copy; 2025–2027 Dankest, LLC**

**Based on XChain Platform by Dankest, LLC &ndash; https://dankest.llc**

Licensed under the **GNU Affero General Public License v3.0** (AGPL-3.0-or-later)
with a commercial license available for proprietary use.

You may use, modify, and distribute this material under the terms of the License.
See [LICENSE](../../LICENSE.md) and [NOTICE](../../NOTICE.md) for full terms.
See the [licensing overview](https://docs.xchain.io/legal/LICENSING.html).
