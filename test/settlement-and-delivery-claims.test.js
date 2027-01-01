/*********************************************************************
 *
 * Copyright © 2025–2026 Dankest, LLC
 * Based on XChain Platform by Dankest, LLC – https://dankest.llc
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * This file is part of XChain Platform. Licensed under the GNU Affero
 * General Public License v3.0 or later; see LICENSE.md.
 *
 **********************************************************************
 *
 * Settlement- and delivery-timing claims in the user guide.
 *
 * WHY. Five guide sentences promised a settlement the handlers do not make.
 * Each one is a promise a reader acts on with their own money:
 *
 *   1. The Mint Supply bullet said "editing the token issues that much again".
 *      Only the v2 mint-params edit carries MINT_SUPPLY; the v1 description
 *      edit has no such field, and issue.js credits supply only when the field
 *      is present in the action.
 *   2. Cancelling an order was described as returning escrow "immediately".
 *      order.js writes status 'cancelling' when the order carries pending
 *      COINPay obligations and releases the escrow only when they resolve;
 *      order_expire.js does the same as 'expiring'. Cancelling a DISPENSER
 *      enters a DISPENSER_CLOSE_DELAY window before the leftover tokens come
 *      back. Dispenser EXPIRY does not, which is why the guide must not carry
 *      a blanket caveat either.
 *   3. Issuer-rights sales were called atomic without qualification. That holds
 *      on one chain; a cross-chain swap settles each leg on its own chain.
 *   4. The gated-archive and DEX-sale bullets said a buyer receives the
 *      decryption key with the token. send.js is the ONLY action that requires
 *      the key-handoff MESSAGE, and transferTokenOwnership emits none.
 *   5. Betting said any LTC/DOGE market create or bet place without a
 *      native-coin fee output is rejected. bet.js resolves the payment mode
 *      only when the computed fee is above zero, and a market inside the
 *      duration-fee free window computes to zero.
 *   6. An open order's escrow was said to reach only two addresses, the
 *      counterparty's or your own. order_match settles each side's released
 *      escrow as the OTHER order's proceeds and applies that order's stored
 *      royalty/fee legs to it, so a buyer of a controller-bound token pays
 *      part of the escrowed price to the legs' addresses.
 *   7. The cross-chain guide dismissed bridges and never named XBRIDGE. Its
 *      bridge section says XCHAIN-only, off on mainnet, and checkpoint-proven;
 *      the scope claims stay tied to the activation gates it cites.
 *   8. The intro page said XBRIDGE had no custodian and that the federation
 *      never gates a balance, and three pages stated XCHAIN-only as a property
 *      of XBRIDGE. The credit needs two quorum checks, and v3 to v5 bridge any
 *      opted-in token once TOKEN_BRIDGE_ACTIVATION arms. The scope page also
 *      denied the federation ever settles a balance.
 *
 * WHAT IT CHECKS. Both halves of every claim: the SOURCE fact the corrected
 * wording rests on, read out of the sibling indexer, and the PROSE, which must
 * no longer carry the old absolute and must state the condition that makes it
 * conditional. The prose half runs unconditionally, so the guard can never come
 * back all-skip; only the source half skips when the sibling checkout is absent.
 *
 * XCHAIN_DOCS_ROOT overrides the docs root. It exists so the negative control is
 * runnable: point it at a checkout of an older commit and every prose assertion
 * below goes red, which is how these were verified to be capable of failing.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { moduleExists, readModuleSource } = require('../lib/indexer-source.js'); // an entry plus every part it was split into
const { sibling } = require('./helpers/sibling_checkout.js');

const DOC_ROOT = process.env.XCHAIN_DOCS_ROOT || path.join(__dirname, '..');
const INDEXER  = path.resolve(path.join(__dirname, '..'), '../xchain-indexer/src');

/* Skips by name on a bare clone. A run that declared the sibling supplied
 * (XCHAIN_REQUIRE_SIBLINGS=1, which bin/ci-all.sh and the venue set, with xchain-indexer
 * in .ci-siblings) throws in the helper instead, so a dropped checkout cannot leave the
 * source half uncompared while the file still reports green. Both spellings of the entry
 * are tried, since the indexer's split convention moves `order.js` to `order/index.js`. */
const skipNoIndexer = sibling('xchain-indexer',
    [[path.join(INDEXER, 'actions', 'order.js'), path.join(INDEXER, 'actions', 'order', 'index.js')]]).skip;

const readSrc = (rel) => readModuleSource(path.join(INDEXER, rel), INDEXER);
const readDoc = (rel) => fs.readFileSync(path.join(DOC_ROOT, rel), 'utf8');

const creating  = readDoc('user-guide/creating-tokens.md');
const trading   = readDoc('user-guide/trading.md');
const faq       = readDoc('user-guide/faq.md');
const useCases  = readDoc('user-guide/use-cases.md');
const crossChain= readDoc('user-guide/cross-chain.md');
const betting   = readDoc('user-guide/betting.md');
const gated     = readDoc('protocol/token-gated-content.md');
const nft       = readDoc('protocol/nft-standard.md');

// Slice a markdown section by its heading, up to the next heading of any depth.
function section(md, heading, label){
    const lines = md.split('\n');
    const start = lines.findIndex((l) => l.trim() === heading);
    assert.notStrictEqual(start, -1, `${label} no longer has the "${heading}" heading`);
    let end = lines.length;
    for(let i = start + 1; i < lines.length; i++){
        if(/^#{1,6}\s/.test(lines[i])){ end = i; break; }
    }
    return lines.slice(start, end).join('\n');
}

/* 1. MINT_SUPPLY is issued at create, and again only when an edit resupplies it. */

test('the mint-supply source facts still hold', { skip: skipNoIndexer }, () => {
    const issue = readSrc('actions/issue.js');
    const v1 = issue.match(/this\.formats\[1\]\s*=\s*'([^']*)'/);
    const v2 = issue.match(/this\.formats\[2\]\s*=\s*'([^']*)'/);
    assert.ok(v1 && v2, 'issue.js no longer declares formats[1] and formats[2] as string literals');
    assert.ok(!v1[1].includes('MINT_SUPPLY'),
        'issue.js format 1 (description edit) now carries a MINT_SUPPLY field, so the guide\'s '
        + '"a description edit mints nothing" wording is no longer accurate');
    assert.ok(v2[1].includes('MINT_SUPPLY'),
        'issue.js format 2 (mint-params edit) no longer carries MINT_SUPPLY, so the guide\'s '
        + '"resupplying Mint Supply issues more" wording is no longer accurate');
    assert.match(issue, /if\(data\['MINT_SUPPLY'\]\)\s*\n\s*credits\.push/,
        'issue.js no longer credits MINT_SUPPLY only when the field is present in the action');
});

test('the Mint Supply bullet does not say that editing a token re-mints', () => {
    const bullet = creating.split('\n').find((l) => l.startsWith('- **Mint Supply**:'));
    assert.ok(bullet, 'creating-tokens.md no longer carries a "- **Mint Supply**:" bullet');
    assert.ok(!/issues that much again/.test(bullet),
        'the Mint Supply bullet still says an edit "issues that much again". A description edit '
        + 'has no MINT_SUPPLY field (issue.js formats[1]) and mints nothing.');
    assert.match(bullet, /mint-settings edit/,
        'the Mint Supply bullet no longer names the mint-settings edit as the thing that issues '
        + 'more supply, which is the condition that makes the claim true');
    assert.match(bullet, /Lock Mint Supply/,
        'the Mint Supply bullet no longer names Lock Mint Supply as the way to close that path');
});

/* 2. Escrow release is deferred by a pending coin payment, and by a dispenser close window. */

test('the deferred-escrow source facts still hold', { skip: skipNoIndexer }, () => {
    const order = readSrc('actions/order.js');
    const orderExpire = readSrc('actions/order_expire.js');
    const dispenser = readSrc('actions/dispenser.js');
    const dispenserExpire = readSrc('actions/dispenser_expire.js');
    const config = readSrc('config.js');

    assert.match(order, /getPendingCoinpayObligationsByOrder/,
        'order.js no longer checks for pending COINPay obligations before cancelling');
    assert.match(order, /createOrderStatus\([^)]*'cancelling'\)/,
        'order.js no longer defers a cancel to the two-phase \'cancelling\' status');
    assert.match(orderExpire, /createOrderStatus\([^)]*'expiring'\)/,
        'order_expire.js no longer defers an expiry to the two-phase \'expiring\' status');
    assert.match(dispenser, /createDispenserStatus\([^)]*'cancelling'/,
        'dispenser.js no longer routes a cancel through the \'cancelling\' close window');
    assert.match(config, /DISPENSER_CLOSE_DELAY'\]\s*=\s*3600/,
        'DISPENSER_CLOSE_DELAY is no longer 3600 seconds, so the guide\'s "one-hour" wording '
        + 'needs to change with it');
    assert.match(dispenserExpire, /createDispenserStatus\([^)]*'expired'\)/,
        'dispenser_expire.js no longer closes an expired dispenser directly. The guide says '
        + 'expiry returns tokens immediately BECAUSE it does not take the close window.');
    assert.doesNotMatch(dispenserExpire, /'cancelling'/,
        'dispenser_expire.js now routes expiry through \'cancelling\'; the guide\'s '
        + '"expiry needs no closing window" sentence would then be wrong');
});

test('the guide does not promise an immediate escrow return on cancellation', () => {
    for(const [label, md] of [['trading.md', trading], ['faq.md', faq]]){
        assert.ok(!/escrowed tokens are immediately returned/.test(md),
            `${label} still promises escrow is "immediately returned" on cancel. order.js defers `
            + 'the release to \'cancelling\' while a COINPay obligation is outstanding.');
    }
});

test('the cancellation sections state the condition that defers the release', () => {
    const cancelling = section(trading, '### Cancelling an Order', 'trading.md');
    assert.match(cancelling, /settles or lapses|settle or lapse/,
        'trading.md "Cancelling an Order" no longer says the escrow is released when an '
        + 'outstanding coin payment settles or lapses');
    assert.match(cancelling, /expiration/,
        'trading.md "Cancelling an Order" no longer says the same timing applies at expiration');
    assert.match(faq, /settles or its deadline passes/,
        'faq.md\'s cancel answer no longer carries the outstanding-coin-payment condition');
});

test('the dispenser section separates a cancel close window from an immediate expiry', () => {
    const dispensers = section(trading, '### Editing or Cancelling a Dispenser', 'trading.md');
    assert.match(dispensers, /one-hour closing window/,
        'trading.md no longer says a dispenser cancel enters a one-hour closing window '
        + '(DISPENSER_CLOSE_DELAY) before the leftover tokens come back');
    assert.match(dispensers, /Expiry needs no closing window/,
        'trading.md no longer distinguishes expiry, which closes the dispenser directly '
        + '(dispenser_expire.js), from a cancel, which does not');
    assert.ok(!/exactly as if you had cancelled it/.test(dispensers),
        'trading.md again equates dispenser expiry with a cancellation. They differ exactly in '
        + 'the close window, which is the point of the correction.');
});

/* 3. and 4. What an ownership sale delivers, and what it does not. */

test('the ownership-sale and key-handoff source facts still hold', { skip: skipNoIndexer }, () => {
    const send = readSrc('actions/send.js');
    const utility = readSrc('utility.js');

    assert.match(send, /gated token transfer requires key handoff message/,
        'send.js no longer enforces the key-handoff MESSAGE, so the guide\'s '
        + '"only a direct send carries the key" wording is no longer accurate');

    const others = ['actions/order_match.js', 'actions/dispense.js', 'actions/cross_settle/index.js'];
    for(const rel of others){
        assert.ok(moduleExists(path.join(INDEXER, rel), INDEXER),
            `${rel} is missing from the sibling indexer checkout. A moved or renamed settlement `
            + 'handler must be repointed here, not silently dropped from the set this test checks.');
        assert.ok(!/requires key handoff message/.test(readSrc(rel)),
            `${rel} now enforces a key handoff. If a settlement path delivers the key, the `
            + 'guide\'s "a buyer on the DEX gets no key" wording must change.');
    }

    const fn = utility.match(/async transferTokenOwnership\([\s\S]*?\n    \}/);
    assert.ok(fn, 'utility.js no longer defines transferTokenOwnership as expected');
    assert.ok(!/MESSAGE/.test(fn[0]),
        'transferTokenOwnership now emits a MESSAGE. If an ownership sale delivers key '
        + 'material, use-cases.md\'s archive bullet must change back.');

    const crossSettle = readSrc('actions/cross_settle/index.js');
    assert.match(crossSettle, /transferTokenOwnership\(/,
        'cross_settle/index.js no longer settles an ownership leg locally, which is the fact behind '
        + 'the "each chain hands over its own side" wording');
});

test('the guide scopes ownership-sale atomicity to a single chain', () => {
    const answer = faq.split('\n').find((l) => l.includes('receives the issuer role'));
    assert.ok(answer, 'faq.md no longer carries the issuer-rights sale answer');
    assert.match(answer, /settles on one chain|single-chain/,
        'faq.md again claims an issuer-rights sale settles in a single blockchain transaction '
        + 'without scoping it to one chain. A cross-chain swap settles each leg separately '
        + '(cross_settle/index.js).');
    assert.match(answer, /cross-chain\.md#residual-risk/,
        'faq.md no longer points at the cross-chain residual-risk section');

    const ownership = section(useCases, '### Token Ownership Trading', 'use-cases.md');
    assert.match(ownership, /single-chain sale/,
        'use-cases.md again calls ownership transfer atomic without scoping it to one chain');
    assert.match(ownership, /cross-chain\.md#residual-risk/,
        'use-cases.md no longer points at the cross-chain residual-risk section');
});

test('the guide does not claim a sale delivers the decryption keys', () => {
    const ownership = section(useCases, '### Token Ownership Trading', 'use-cases.md');
    assert.ok(!/keys, future republish rights, and everything/.test(ownership),
        'use-cases.md again says an ownership sale hands over the archive keys. '
        + 'transferTokenOwnership writes a synthetic ISSUE and no MESSAGE.');
    assert.match(ownership, /direct send/,
        'use-cases.md no longer names the direct send as the separate key-delivery step');

    assert.ok(!/Whoever buys the token automatically receives the decryption key/.test(gated),
        'token-gated-content.md again says any DEX buyer automatically receives the key. '
        + 'send.js is the only handler that requires the handoff MESSAGE.');
    assert.ok(!/Anyone who buys gets the decryption key in the same transaction/.test(gated),
        'token-gated-content.md\'s paid-downloads bullet again says a DISPENSER or ORDER buyer '
        + 'gets the key in the same transaction');
});

/* 5. Cross-chain royalty listings are denied below the flag day, and above it
 *    when a leg cannot be paid on the proceeds chain. */

test('the cross-chain royalty source facts still hold', { skip: skipNoIndexer }, () => {
    const swap = readSrc('actions/swap.js');
    const order = readSrc('actions/order.js');
    const changes = readSrc('protocol_changes.js');

    for(const [label, src] of [['swap.js', swap], ['order.js', order]]){
        assert.match(src, /royalty not enforceable cross-chain/,
            `${label} no longer denies a royalty-bearing cross-chain listing, so the guide's `
            + 'availability caveat is no longer accurate');
        assert.match(src, /isEnabled\('CROSS_CHAIN_ROYALTY'/,
            `${label} no longer gates that denial on CROSS_CHAIN_ROYALTY`);
        assert.match(src, /royalty leg not payable on proceeds chain/,
            `${label} no longer denies a non-portable leg above the flag day, so the verdict `
            + 'the spec names for it is stale');
    }
    assert.match(changes, /\['CROSS_CHAIN_ROYALTY',\s*'[0-9.]+',\s*0,\s*0,\s*ccRoyaltyRegtestTime,\s*961000,\s*0,\s*0\]/,
        'CROSS_CHAIN_ROYALTY no longer opens at mainnet block 961000 with no mainnet time gate and '
        + 'testnet from genesis; cross-chain.md and controller-bound-tokens.md quote that and must move with it');
});

test('the cross-chain guide carries the royalty availability caveat', () => {
    const pairs = section(crossChain, '## Available Pairs', 'cross-chain.md');
    assert.match(pairs, /invalid: royalty not enforceable cross-chain/,
        'cross-chain.md "Available Pairs" no longer names the rejection a royalty-bearing '
        + 'cross-chain listing gets at create');
    assert.match(pairs, /CROSS_CHAIN_ROYALTY/,
        'cross-chain.md "Available Pairs" no longer names the flag day that lifts the restriction');
    // Deliberately NOT the date itself: flag-day-literals.test.js forbids quoting a
    // flag-day value in prose, because a repin would rot it. Assert the link instead.
    assert.match(pairs, /protocol\/flag-days\.md/,
        'cross-chain.md "Available Pairs" no longer links to the flag-day table, which is where '
        + 'the activation date is allowed to live');
});

// Refuse a backtick quote of either royalty denial without the stored `invalid: ` prefix.
function assertPrefixedRoyaltyQuotes(text, name) {
    assert.ok(!/`royalty (?:not enforceable cross-chain|leg not payable on proceeds chain)`/.test(text),
        `${name} quotes a cross-chain royalty denial without the stored \`invalid: \` prefix, `
        + 'so a wallet matching the documented text never matches the stored status');
}

test('the NFT standard does not claim the rails have no special cases', () => {
    assert.ok(!/All existing rails apply to NFT-pattern tokens with no special cases/.test(nft),
        'nft-standard.md again claims the rails apply with no special cases, while a '
        + 'royalty-bearing cross-chain listing is denied at create');
    assert.match(nft, /CROSS_CHAIN_ROYALTY/,
        'nft-standard.md no longer names the cross-chain royalty exception anywhere');
    assert.match(nft, /invalid: royalty leg not payable on proceeds chain/,
        'nft-standard.md no longer quotes the full stored status a non-portable leg gets above the flag day');
    assert.match(nft, /invalid: royalty not enforceable cross-chain/,
        'nft-standard.md no longer quotes the full stored status of the below-flag-day denial');
    assertPrefixedRoyaltyQuotes(nft, 'nft-standard.md');
});

test('the controller spec names both cross-chain royalty denials', () => {
    const sales = section(readDoc('protocol/controller-bound-tokens.md'),
        '### Cross-chain sales (`CROSS_CHAIN_ROYALTY`)', 'controller-bound-tokens.md');
    assert.match(sales, /invalid: royalty not enforceable cross-chain/,
        'the cross-chain sales section no longer quotes the full stored status of the below-flag-day denial');
    assert.match(sales, /invalid: royalty leg not payable on proceeds chain/,
        'the cross-chain sales section no longer quotes the full stored status of the non-portable-leg denial');
    assertPrefixedRoyaltyQuotes(sales, 'controller-bound-tokens.md');
});

test('the royalty quote guard fails on a quote that drops the stored prefix', () => {
    assert.throws(() => assertPrefixedRoyaltyQuotes('(`royalty not enforceable cross-chain`)', 'fixture'), /fixture quotes/);
    assert.throws(() => assertPrefixedRoyaltyQuotes('(`royalty leg not payable on proceeds chain`)', 'fixture'), /fixture quotes/);
    assert.doesNotThrow(() => assertPrefixedRoyaltyQuotes('(`invalid: royalty not enforceable cross-chain`)', 'fixture'));
});

/* 6. A fee output is required only when a fee is actually owed. */

test('the zero-fee source facts still hold', { skip: skipNoIndexer }, () => {
    const bet = readSrc('actions/bet.js');
    const utility = readSrc('utility.js');

    assert.match(bet, /if\(!error && this\.util\.bcgt\(fees\['AMOUNT'\], 0\)\)\{\s*\n\s*let paymentMode/,
        'bet.js no longer resolves the fee payment mode only when the computed fee is above '
        + 'zero, so a free-window market may now need a fee output after all');
    assert.match(bet, /getUnifiedDurationFee\(data\['EXPIRE_AT'\]/,
        'bet.js no longer prices market creation on the duration schedule');
    assert.match(utility, /chargeableDays[\s\S]{0,200}if\(this\.bcgt\(chargeableDays, 0\)\)/,
        'getUnifiedDurationFee no longer charges nothing inside the free-day window');
});

test('the betting guide ties the fee-output requirement to a fee being owed', () => {
    assert.ok(!/a market created, or a bet placed, without a native-coin fee output is rejected/.test(betting),
        'betting.md again says any market create or bet place without a native-coin fee output '
        + 'is rejected. bet.js validates payment only when the fee is above zero, and a market '
        + 'inside the free window owes nothing.');
    assert.match(betting, /an action that owes a fee/,
        'betting.md no longer conditions the native-coin fee-output requirement on a fee '
        + 'actually being owed');
    assert.match(betting, /free window owes nothing/,
        'betting.md no longer says a market inside the free window needs no fee output');
});

/* 7. A released escrow funds the counterparty's royalty/fee legs. */

test('the escrow-destination source facts still hold', { skip: skipNoIndexer }, () => {
    const match = readSrc('actions/order_match.js');

    assert.match(match, /escrows\.push\(\[matchInfo\['GET_TICK'\],[^\n]*give_amount[^\n]*matchInfo\['GET_ADDRESS'\]\]\)/,
        'order_match no longer releases the order\'s give-side escrow to the matching order');
    assert.match(match, /applyProceedsSplit\(matchInfo\['GET_TICK'\],\s*give_amount,\s*matchInfo\['GET_ADDRESS'\],\s*matchInfo\['PAYOUT_LEGS'\]/,
        'order_match no longer applies the matching order\'s PAYOUT_LEGS to the escrow it releases; '
        + 'the guide\'s royalty-split destination wording may no longer be accurate');
    assert.match(match, /applyProceedsSplit\(orderInfo\['GET_TICK'\],\s*get_amount,\s*orderInfo\['GET_ADDRESS'\],\s*orderInfo\['PAYOUT_LEGS'\]/,
        'order_match no longer applies the order\'s PAYOUT_LEGS on the mirror side');
});

test('the guide names the royalty split as an escrow destination', () => {
    const safety = section(trading, '### Safety During a Trade', 'trading.md');
    const answer = section(faq, '### Are my tokens safe while a trade is in progress?', 'faq.md');
    for(const [label, text] of [['trading.md "Safety During a Trade"', safety],
                                ['faq.md "Are my tokens safe"', answer]]){
        assert.ok(!/only two addresses|[Nn]obody else can be paid|only be released in two ways/.test(text),
            `${label} again says an escrow reaches only the counterparty or you. order_match applies `
            + 'the counterparty\'s stored PAYOUT_LEGS to the escrow it releases.');
        assert.match(text, /royalty or fee split/,
            `${label} no longer names the royalty or fee split as a destination of the escrow`);
    }
});

/* 8. The bridge section's availability and trust wording. */

test('the bridge availability source facts still hold', { skip: skipNoIndexer }, () => {
    const changes = readSrc('protocol_changes.js');
    const xchainGate = changes.match(/addGate\('xchain_bridge_activation\.XCHAIN_BRIDGE_ACTIVATION'[\s\S]*?\}\);/);
    const tokenGate  = changes.match(/addGate\('token_bridge_activation\.TOKEN_BRIDGE_ACTIVATION'[\s\S]*?\}\);/);

    assert.ok(xchainGate && tokenGate, 'protocol_changes no longer declares both bridge gates via addGate');
    assert.match(changes, /const UNARMED = 9999999999;/,
        'the indexer no longer defines UNARMED as the 9999999999 sentinel');
    for(const [key, height] of [['BTC:mainnet', 950000], ['LTC:mainnet', 3120000], ['DOGE:mainnet', 6240000]]){
        assert.match(xchainGate[0], new RegExp(`'${key}':\\s*${height},`),
            `XCHAIN_BRIDGE_ACTIVATION ${key} is no longer ${height}. cross-chain.md, scope-and-non-goals.md, `
            + 'overview.md and xchain-bridge.md quote that mainnet height and must change in the same commit.');
    }
    // The four bridge pages say general-token bridging is armed on testnet per chain and
    // armed on mainnet one block after each chain's genesis, so both halves are pinned on
    // the keys the resolver reads (the bare slots are fallbacks).
    const pages = 'cross-chain.md, what-is-xchain.md, concepts/metalayer.md and getting-started/overview.md';
    for(const [key, height] of [['BTC:mainnet', 980201], ['LTC:mainnet', 3120001], ['DOGE:mainnet', 6498501]]){
        assert.match(tokenGate[0], new RegExp(`'${key}':\\s*${height},`),
            `TOKEN_BRIDGE_ACTIVATION ${key} is no longer ${height}. ${pages} say mainnet arms after genesis and must change in the same commit.`);
    }
    for(const key of ['BTC:testnet', 'LTC:testnet', 'DOGE:testnet']){
        const height = tokenGate[0].match(new RegExp(`'${key}':\\s*(\\d+)`));
        assert.ok(height && height[1] !== '9999999999',
            `TOKEN_BRIDGE_ACTIVATION ${key} is no longer armed. ${pages} say general-token bridging is armed on testnet and must change in the same commit.`);
    }
});

test('the cross-chain guide covers the bridge with its scope and trust stated', () => {
    const bridge = section(crossChain, '## Moving a Token to Another Chain (XBRIDGE)', 'cross-chain.md');
    assert.match(bridge, /XCHAIN can be bridged[^.]*armed on mainnet from BTC height 950000, LTC height 3120000 and DOGE height 6240000/,
        'cross-chain.md bridge section no longer quotes the XCHAIN bridge mainnet heights');
    assert.match(bridge, /Bridging other tokens[^.]*armed on mainnet from the block after each chain's XChain genesis block/,
        'cross-chain.md bridge section no longer says general-token bridging is armed on mainnet from the block after genesis');
    assert.doesNotMatch(bridge, /not active on mainnet|remains off on mainnet/,
        'cross-chain.md bridge section again calls the bridge off on mainnet');
    assert.match(bridge, /signed ANCHOR checkpoint/,
        'cross-chain.md bridge section no longer states the checkpoint proof requirement');
    assert.match(bridge, /cannot be undone or redirected/,
        'cross-chain.md bridge section no longer says an applied credit is final');
});

test('the intro pages state the bridge trust model instead of denying it', () => {
    const intro = readDoc('getting-started/what-is-xchain.md');
    const noBridge = section(intro, '### No Sidechains, Cross-Chain Built In', 'what-is-xchain.md');
    const noConsensus = section(intro, '### No New Consensus', 'what-is-xchain.md');
    assert.ok(!/no wrapped asset and no custodian|chains you already trust/.test(noBridge),
        'what-is-xchain.md again says XBRIDGE has no custodian and trusts only the base chains; '
        + 'the destination credit depends on two validator quorums (protocol/xchain-bridge.md#trust-model)');
    assert.match(noBridge, /signed checkpoint/,
        'what-is-xchain.md bridge paragraph no longer names the checkpoint proof');
    assert.match(noBridge, /xchain-bridge\.md#trust-model/,
        'what-is-xchain.md bridge paragraph no longer links the bridge trust model');
    assert.match(noBridge, /The bridge is armed on mainnet, for XCHAIN and for opted-in tokens\./,
        'what-is-xchain.md bridge paragraph no longer says the bridge is armed on mainnet');
    assert.doesNotMatch(noBridge, /not active on mainnet|testnet only/,
        'what-is-xchain.md bridge paragraph again calls the bridge off on mainnet');
    assert.ok(!/never custodies or gates/.test(noConsensus),
        'what-is-xchain.md again says the federation never gates a balance; it authorizes every XBRIDGE credit');
    const overview = readDoc('getting-started/overview.md');
    const bullet = overview.split('\n').find((l) => l.startsWith('**Cross-chain, inside the protocol.**')) || '';
    assert.match(bullet, /signed checkpoint/,
        'overview.md "Cross-chain, inside the protocol" bullet no longer says the XBRIDGE credit is checkpoint-proven');
});

test('the XCHAIN-only bridge limit reads as today\'s state, not a property of XBRIDGE', () => {
    const pages = [
        ['concepts/metalayer.md', /^\*\*Sidechains\*\*/],
        ['getting-started/overview.md', /^\*\*Cross-chain, inside the protocol\.\*\*/],
        ['user-guide/cross-chain.md', /^\*\*What is live today\.\*\*/],
        ['getting-started/what-is-xchain.md', /^XChain moves tokens between its chains in the protocol itself\./],
    ];
    for(const [rel, lead] of pages){
        const para = readDoc(rel).split('\n').find((l) => lead.test(l)) || '';
        assert.notStrictEqual(para, '', `${rel} no longer has the paragraph that describes XBRIDGE's scope`);
        assert.ok(!/moves only the platform's own XCHAIN|The one exception is XCHAIN|moves only its own fee token|moves the platform's own fee token/.test(para),
            `${rel} again states XBRIDGE as XCHAIN-only; XBRIDGE v3 to v5 bridge any opted-in token `
            + 'behind TOKEN_BRIDGE_ACTIVATION (protocol/actions/xbridge.md)');
        assert.ok(!/not yet switched on/.test(para),
            `${rel} again says bridging other tokens is not yet switched on; TOKEN_BRIDGE_ACTIVATION arms it per testnet chain`);
        assert.match(para, /armed on testnet/,
            `${rel} no longer says bridging other tokens is armed on testnet`);
        assert.match(para, /armed on mainnet/,
            `${rel} no longer says the bridge is armed on mainnet`);
        assert.ok(!/not active on mainnet|runs on testnet only/.test(para),
            `${rel} again says the bridge is off on mainnet`);
    }
});

test('the whitepaper states what of XBRIDGE is open today, for any bridged token', () => {
    const part = section(readDoc('whitepaper.md'), '### 9.2 Bridged tokens and the way home', 'whitepaper.md');
    assert.match(part, /The copy carries the home chain in its name, such as `BTC\.EXAMPLE`\. XCHAIN keeps its own name\./,
        'whitepaper.md §9.2 no longer says the bridge carries other tokens beside XCHAIN');
    assert.doesNotMatch(part, /moves only the platform's own XCHAIN|The one exception is XCHAIN|only its own fee token|XCHAIN[- ]only/);
    assert.match(part, /\*\*Returning a bridged token home is open\.\*\*/);
    assert.match(part, /\*\*New transfers to another chain are closed on mainnet and testnet for now\.\*\* An attempt is refused, and the tokens stay with the sender\./);
    assert.doesNotMatch(part, /not active on mainnet|runs on testnet only|bridge is off/);
});

test('the overview states XBRIDGE is armed on mainnet while its mainnet gates are armed', () => {
    const overview = readDoc('getting-started/overview.md');
    const pending = /not active on mainnet|awaits mainnet activation|remains off on mainnet/;
    const intro = section(overview, '## In one paragraph', 'overview.md');
    assert.match(intro, /token bridge that runs on testnet and regtest and is armed on mainnet/,
        'overview.md "In one paragraph" lists the token bridge without its mainnet status');
    assert.doesNotMatch(intro, pending, 'overview.md "In one paragraph" again calls the bridge off on mainnet');
    const bullet = overview.split('\n').find((l) => l.startsWith('**Cross-chain, inside the protocol.**')) || '';
    assert.match(bullet, /XBRIDGE action\), which on the public networks carries XCHAIN[^:]*is armed on mainnet/,
        'overview.md "Cross-chain, inside the protocol" bullet no longer says XBRIDGE is armed on mainnet');
    assert.doesNotMatch(bullet, pending,
        'overview.md "Cross-chain, inside the protocol" bullet again says XBRIDGE is off on mainnet');
    assert.ok(!/not active on mainnet\.\s*Cross-chain settlement already works in production/.test(bullet),
        'overview.md again ends the XBRIDGE sentence with the production claim, which belongs to swap settlement');
    const going = section(overview, '## Where it\'s going', 'overview.md');
    assert.match(going, /XBRIDGE\) runs on testnet and regtest and is armed on mainnet from BTC height 950000, LTC height 3120000 and DOGE height 6240000/,
        'overview.md "Where it\'s going" no longer gives the XBRIDGE mainnet heights '
        + '(a bare "bridge" match is not enough: this section already says "bridge risk")');
    assert.doesNotMatch(going, /XBRIDGE[^.]*(?:awaits mainnet activation|remains off on mainnet)/,
        'overview.md "Where it\'s going" again lists XBRIDGE as awaiting mainnet activation');
});

test('the scope page states the XBRIDGE exception to the hub\'s role', () => {
    const scope = readDoc('concepts/scope-and-non-goals.md');
    assert.doesNotMatch(scope, /Never for ordering or\s+settlement of token state/,
        'scope-and-non-goals.md again says the hub never settles token state; it authorizes every XBRIDGE credit');
    assert.doesNotMatch(scope, /limited to swaps and references/,
        'scope-and-non-goals.md again limits cross-chain functionality to swaps and references, omitting XBRIDGE and XCALL');
    for (const [needle, what] of [
        [/signed checkpoint/, 'name the signed checkpoint proof'],
        [/armed on mainnet from BTC height 950000, LTC height 3120000 and DOGE height 6240000/, 'say the bridge is armed on mainnet'],
        [/xchain-bridge\.md#trust-model/, 'link the bridge trust model'],
    ]) {
        assert.match(scope, needle, `scope-and-non-goals.md no longer does ${what}`);
    }
    assert.doesNotMatch(scope, /not active on mainnet|runs on testnet only/,
        'scope-and-non-goals.md again calls the bridge off on mainnet');
});

test('the bridge page describes credits as quorum-signed and proven against the home chain checkpoint', () => {
    const bridge = section(readDoc('protocol/xchain-bridge.md'), '## Trust model', 'xchain-bridge.md');
    assert.match(bridge, /quorum-signed and proven against the home chain's signed checkpoint/,
        'xchain-bridge.md trust model no longer says credits are quorum-signed and proven against the home chain checkpoint');
    assert.match(bridge, /bridge_checkpoint_check\.js/,
        'xchain-bridge.md trust model no longer names bridge_checkpoint_check.js');
    assert.doesNotMatch(bridge, /Closing that trust boundary is a stated follow-on/,
        'xchain-bridge.md again presents the checkpoint cross-check as a future follow-on');
    assert.doesNotMatch(bridge, /Other guide pages still describe that earlier model/,
        'xchain-bridge.md still claims the guide pages describe the earlier model');

    const stale = /a hub-trusted mint, not a trustless one|hub-trusted lock-and-mint|Milestone 1 is therefore a|arms nowhere before the checkpoint cross-check|until each credit must also agree/i;
    for (const rel of [
        'protocol/actions/xbridge.md',
        'protocol/token-bridge.md',
        'user-guide/cross-chain.md',
        'concepts/scope-and-non-goals.md',
        'getting-started/overview.md',
        'getting-started/what-is-xchain.md',
        'whitepaper.md',
    ]) {
        assert.doesNotMatch(readDoc(rel), stale,
            `${rel} again presents the earlier hub-trusted model or checkpoint check as current`);
    }
});

test('no page says the key to locked content follows every transfer or a sale', () => {
    const paper = readDoc('whitepaper.md');
    assert.doesNotMatch(paper, /follows? the token (?:automatically )?on every transfer|(?:sold|sale|trade)[^.]*key (?:goes|travels|comes) with it/);
    assert.match(paper, /When someone sends such a token directly, the protocol requires that the key goes with it\./);
    assert.match(paper, /unless every pack gating that token sets a `GATE_MIN_AMOUNT` unlock threshold that the recipient stays below/);
    const advanced = readDoc('developer-guide/advanced-token-features.md');
    const intro = readDoc('getting-started/what-is-xchain.md');
    assert.doesNotMatch(advanced, /re-encrypted to each new holder on every transfer/);
    assert.doesNotMatch(intro, /\(or sold on the DEX\), the symmetric key/);
    assert.match(advanced, /through a trade, a dispenser, an airdrop or a dividend gets no key with it/);
    assert.match(intro, /buyer on the DEX gets no key with the token/);
});
