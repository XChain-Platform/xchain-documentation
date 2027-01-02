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
 * Cross-repo drift lint for consensus numbers the guides restate in prose.
 *
 * Each of these was found stated wrongly or not at all, and each is a number a
 * user pays or hits:
 *
 *   - OWNERSHIP_ESCROW, the flat premium an ORDER/SWAP/DISPENSER create pays
 *     when it escrows a tick's ownership. The fee pages priced listings as
 *     duration-only, so an ownership listing inside the 90-day free window read
 *     as free when it costs 0.5 XCHAIN.
 *   - TICK_CHARACTERS, which the indexer enforces as an ALLOWLIST. Three pages
 *     restated it as a short denylist, and the SDK page listed a backslash as
 *     legal when neither the indexer nor the SDK regex accepts one.
 *   - MIN/MAX_BET_REFUND_WINDOW and MAX_BETS_PER_FEED, both enforced and both
 *     absent from the betting guide.
 *   - XBRIDGE_BASE, the flat bridge lock/burn fee, absent from the page that
 *     calls itself the complete fee schedule.
 *   - LIST_SHARE and the two LIST_SHARED_EDIT keys, absent from that same page.
 *
 * The values live in sibling repos, not in this one, so they are read as source
 * and parsed with a regex, the same convention protocol-constant-claims.test.js
 * and action-activation-model.test.js already use: the assertion SKIPS when the
 * sibling checkout is absent rather than failing.
 *
 * Prose is compared with whitespace and backticks stripped, because the same set
 * is rendered spaced on one page and unspaced on another. Stripping whitespace
 * does NOT hide a stray character: a backslash inside the allowed set survives
 * normalization and fails the containment check, which is precisely the defect
 * this file was written after.
 *
 ********************************************************************/

const assert = require('node:assert/strict');
const test   = require('node:test');
const fs     = require('node:fs');
const path   = require('node:path');
const { sibling } = require('./helpers/sibling_checkout.js');

const ROOT    = path.resolve(__dirname, '..');
const INDEXER = path.resolve(ROOT, '../xchain-indexer/src');

const CONFIG_JS = path.join(INDEXER, 'config.js');
const COIN_JS   = ['BTC', 'LTC', 'DOGE'].map((c) => [c, path.join(INDEXER, 'coins', `${c}.js`)]);

/* Two skips cover the source half for a bare clone, one per source the claims read. A run
 * that declared the sibling supplied (XCHAIN_REQUIRE_SIBLINGS=1, which bin/ci-all.sh and the
 * venue set, with xchain-indexer in .ci-siblings) throws in the helper instead, naming every
 * path not readable, so a dropped checkout cannot leave a fee or limit claim uncompared while
 * the file still reports green. */
const noConfig = sibling('xchain-indexer', [CONFIG_JS]).skip;
const noCoins  = sibling('xchain-indexer', COIN_JS.map(([, p]) => p)).skip;

const readDoc  = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const normalize = (s) => s.replace(/[\s`]/g, '');

// Pull `config['NAME'] = <value>` out of the indexer config source.
function configValue(src, name) {
    const m = new RegExp(`config\\[["']${name}["']\\]\\s*=\\s*'?([^;']+)'?\\s*;`).exec(src);
    assert.ok(m, `${name} assignment not found in xchain-indexer/src/config.js; `
        + 'the declaration shape changed, re-point this regex');
    return m[1].trim();
}

// Pull `NAME: <number>,` out of a per-chain gas schedule.
function scheduleValue(src, name, where) {
    const m = new RegExp(`${name}\\s*:\\s*'?([0-9.]+)'?\\s*,`).exec(src);
    assert.ok(m, `${name} not found in ${where}; the schedule shape changed, re-point this regex`);
    return m[1];
}

function networkAddress(src, network, name, where) {
    const start = src.indexOf(`${network}: {`);
    const next = src.indexOf(`${network === 'mainnet' ? 'testnet' : 'regtest'}: {`, start);
    assert.ok(start >= 0 && next > start, `${network} block not found in ${where}`);
    const m = new RegExp(`\\b${name}\\s*:\\s*'([^']+)'`).exec(src.slice(start, next));
    assert.ok(m, `${network} ${name} address not found in ${where}`);
    return m[1];
}

function assertGasRegistryClaims(keyTerms) {
    const gas = keyTerms.split('\n').find((line) => line.startsWith('**GAS address**:')) || '';
    const xchain = keyTerms.split('\n').find((line) => line.startsWith('**XCHAIN**:')) || '';
    assert.doesNotMatch(keyTerms, /configurable per deployment|defined in each indexer's configuration/);
    assert.match(gas, /bundled coin registry/);
    assert.match(gas, /consensus config pin/);
    assert.match(xchain, /GAS_PRICE/);
    assert.match(xchain, /coordinated activation/);
}

test('the glossary identifies gas parameters as bundled consensus values', () => {
    assertGasRegistryClaims(readDoc('getting-started/key-terms.md'));
});

test('the glossary gas guard rejects the old local-configuration claims', () => {
    const doc = readDoc('getting-started/key-terms.md');
    assert.throws(() => assertGasRegistryClaims(doc.replace('pinned in the bundled coin registry',
        "defined in each indexer's configuration")), /defined in each indexer's configuration/);
});

test('the documented BTC GAS address matches the bundled mainnet coin registry',
    { skip: noCoins }, () => {
        const src = fs.readFileSync(COIN_JS[0][1], 'utf8');
        const expected = networkAddress(src, 'mainnet', 'GAS', 'xchain-indexer/src/coins/BTC.js');
        const row = readDoc('components/indexer/configuration.md').split('\n')
            .find((line) => line.includes('`ADDRESS.GAS`')) || '';
        assert.match(row, new RegExp('`' + expected + '`'));
        assert.throws(() => assert.match(row, /`not-the-bundled-address`/));
    });

test('the ownership-escrow premium the fee docs quote matches the gas schedule',
    { skip: noCoins }, () => {
        const escrow = new Map();
        const price  = new Map();
        for (const [coin, file] of COIN_JS) {
            const src = fs.readFileSync(file, 'utf8');
            escrow.set(coin, scheduleValue(src, 'OWNERSHIP_ESCROW', `xchain-indexer/src/coins/${coin}.js`));
            price.set(coin, scheduleValue(src, 'GAS_PRICE', `xchain-indexer/src/coins/${coin}.js`));
        }

        // The docs claim one figure for all three chains; that only holds while
        // the three schedules agree, so assert the premise before the number.
        assert.deepStrictEqual([...new Set(escrow.values())], [escrow.get('BTC')],
            `OWNERSHIP_ESCROW differs per chain (${JSON.stringify([...escrow])}), but concepts/gas.md and `
            + 'user-guide/trading.md both state a single figure for every chain. Split the prose per chain.');
        assert.deepStrictEqual([...new Set(price.values())], [price.get('BTC')],
            `GAS_PRICE differs per chain (${JSON.stringify([...price])}), so a single XCHAIN figure cannot be quoted`);

        const gas   = Number(escrow.get('BTC'));
        const xchain = gas * Number(price.get('BTC'));
        const gasStr = gas.toLocaleString('en-US');            // 50000 -> "50,000"
        const xchStr = String(Number(xchain.toFixed(8)));      // 0.5

        for (const rel of ['concepts/gas.md', 'user-guide/trading.md']) {
            const doc = readDoc(rel);
            assert.ok(/[Oo]wnership-escrow premium/.test(doc),
                `${rel} never names the ownership-escrow premium, but an ownership create pays `
                + `${gasStr} gas on top of the duration fee`);
            assert.ok(doc.includes(gasStr),
                `${rel} states the ownership-escrow premium but not ${gasStr} gas (indexer OWNERSHIP_ESCROW)`);
            assert.ok(doc.includes(xchStr),
                `${rel} does not carry the ${xchStr} XCHAIN figure ${gasStr} gas works out to at `
                + `GAS_PRICE ${price.get('BTC')}`);
        }
    });

// Check the XBRIDGE_BASE row itself (5,000 and 0.05 also sit on the SWEEP and CALLBACK rows).
test('the complete fee schedule prices XBRIDGE_BASE at the gas schedule value',
    { skip: noCoins }, () => {
        const vals = COIN_JS.map(([coin, file]) => {
            const src = fs.readFileSync(file, 'utf8');
            const where = `xchain-indexer/src/coins/${coin}.js`;
            return `${scheduleValue(src, 'XBRIDGE_BASE', where)}@${scheduleValue(src, 'GAS_PRICE', where)}`;
        });
        assert.equal(new Set(vals).size, 1, `XBRIDGE_BASE or GAS_PRICE differs per chain: ${vals}`);
        const [gas, price] = vals[0].split('@').map(Number);
        const row = readDoc('concepts/gas.md').split('\n').find((l) => l.includes('`XBRIDGE_BASE`'));
        assert.ok(row, 'concepts/gas.md Complete Fee Schedule has no XBRIDGE_BASE row');
        const cells = row.split('|').map((c) => c.trim());
        assert.equal(cells[2], gas.toLocaleString('en-US'), `XBRIDGE_BASE row gas: ${row}`);
        assert.equal(cells[3], String(Number((gas * price).toFixed(8))), `XBRIDGE_BASE row XCHAIN: ${row}`);
    });

const LIST_FEE_KEYS = ['LIST_SHARE', 'LIST_SHARED_EDIT_BASE', 'LIST_SHARED_EDIT_PER_ITEM'];

// Read one fee key and GAS_PRICE from every chain's schedule, asserting the chains agree.
function agreedSchedule(key) {
    const vals = COIN_JS.map(([coin, file]) => {
        const src = fs.readFileSync(file, 'utf8');
        const where = `xchain-indexer/src/coins/${coin}.js`;
        return `${scheduleValue(src, key, where)}@${scheduleValue(src, 'GAS_PRICE', where)}`;
    });
    assert.equal(new Set(vals).size, 1, `${key} or GAS_PRICE differs per chain: ${vals}`);
    return vals[0].split('@').map(Number);
}

// Compare a fee row's gas and XCHAIN cells numerically ("1.0" and "1" are the same price).
function assertFeeRow(doc, key, gas, price) {
    const row = doc.split('\n').find((l) => l.includes(`\`${key}\``));
    assert.ok(row, `concepts/gas.md Complete Fee Schedule has no ${key} row`);
    const cells = row.split('|').map((c) => c.trim());
    const num = (cell) => Number(cell.replace(/,/g, '').replace(/\/item$/, ''));
    assert.equal(num(cells[2]), gas, `${key} row gas: ${row}`);
    assert.equal(num(cells[3]), Number((gas * price).toFixed(8)), `${key} row XCHAIN: ${row}`);
}

test('the complete fee schedule prices the LIST share and shared-edit keys at the gas schedule values',
    { skip: noCoins }, () => {
        const doc = readDoc('concepts/gas.md');
        for (const key of LIST_FEE_KEYS) assertFeeRow(doc, key, ...agreedSchedule(key));
    });

test('the LIST fee-row check fails on a missing row or a drifted price', { skip: noCoins }, () => {
    const doc = readDoc('concepts/gas.md');
    const [gas, price] = agreedSchedule('LIST_SHARE');
    assert.throws(() => assertFeeRow(doc.replaceAll('`LIST_SHARE`', 'removed'), 'LIST_SHARE', gas, price),
        /no LIST_SHARE row/);
    assert.throws(() => assertFeeRow(doc, 'LIST_SHARE', gas + 1, price), /LIST_SHARE row gas/);
    assert.throws(() => assertFeeRow(doc, 'LIST_SHARED_EDIT_BASE', 5000, price * 2), /XCHAIN/);
});

// Every page that restates the ticker character set, and must therefore restate
// it exactly. protocol/actions/issue.md and components/indexer/configuration.md
// were already correct and are pinned here so they stay that way.
const TICK_SET_PAGES = [
    'user-guide/creating-tokens.md',
    'getting-started/key-terms.md',
    'components/sdk/actions.md',
    'components/indexer/configuration.md',
    'protocol/actions/issue.md',
];

test('every page restating the ticker character set matches TICK_CHARACTERS',
    { skip: noConfig }, () => {
        const chars = configValue(fs.readFileSync(CONFIG_JS, 'utf8'), 'TICK_CHARACTERS');
        const tail  = chars.slice(chars.indexOf('0123456789') + '0123456789'.length);
        assert.ok(tail.length > 4,
            `could not split the punctuation tail off TICK_CHARACTERS (${chars}); the constant's shape changed`);

        const bad = [];
        for (const rel of TICK_SET_PAGES) {
            if (!normalize(readDoc(rel)).includes(tail)) bad.push(`${rel} does not state the set "${tail}"`);
        }
        assert.deepStrictEqual(bad, [],
            'these pages state a ticker character set that disagrees with the indexer\'s TICK_CHARACTERS '
            + 'allowlist (a stray or missing character, e.g. a backslash, fails here):\n' + bad.join('\n'));
    });

test('the betting guide states the enforced refund-window bounds and per-market bet cap',
    { skip: noConfig }, () => {
        const src = fs.readFileSync(CONFIG_JS, 'utf8');
        const min = Number(configValue(src, 'MIN_BET_REFUND_WINDOW'));
        const max = Number(configValue(src, 'MAX_BET_REFUND_WINDOW'));
        const cap = Number(configValue(src, 'MAX_BETS_PER_FEED'));

        // The guide is written for non-technical readers, so it spells the two
        // bounds in words. Derive the words from the seconds rather than pinning
        // the prose, so a config change to e.g. 7200 fails here instead of
        // leaving "1 hour" silently wrong.
        assert.strictEqual(min, 3600,
            `MIN_BET_REFUND_WINDOW is now ${min}s; user-guide/betting.md says "1 hour". Update the prose.`);
        assert.strictEqual(max, 31536000,
            `MAX_BET_REFUND_WINDOW is now ${max}s; user-guide/betting.md says "1 year". Update the prose.`);

        const guide = readDoc('user-guide/betting.md');
        assert.ok(/from 1 hour to 1 year/.test(guide),
            'user-guide/betting.md does not give the resolve-window bounds, but a market outside '
            + `${min}..${max} seconds is rejected with "invalid: REFUND_WINDOW (range)"`);
        assert.ok(guide.includes(cap.toLocaleString('en-US')),
            `user-guide/betting.md does not state the ${cap.toLocaleString('en-US')} open-bet cap, but a bet on a `
            + 'full market is rejected with "invalid: FEED_ACTION_INDEX (feed full)"');
        assert.ok(readDoc('protocol/actions/bet.md').includes(String(cap)),
            `protocol/actions/bet.md no longer states the ${cap} bet cap it is the reference for`);
    });

test('the unified free-listing window every fee page quotes matches the coin configs',
    { skip: noCoins }, () => {
        const free = new Map();
        for (const [coin, file] of COIN_JS) {
            const src = fs.readFileSync(file, 'utf8');
            free.set(coin, scheduleValue(src, 'UNIFIED_EXPIRATION_FEE_FREE_DAYS',
                                         `xchain-indexer/src/coins/${coin}.js`));
        }

        // Every page states one figure for all three chains, so assert the
        // premise before the number.
        assert.deepStrictEqual([...new Set(free.values())], [free.get('BTC')],
            `UNIFIED_EXPIRATION_FEE_FREE_DAYS differs per chain (${JSON.stringify([...free])}), but the fee `
            + 'pages and the indexer constants table each state a single free window. Split the prose per chain.');

        const days = free.get('BTC');

        // The constants table quotes the value as an example, and a wrong cell
        // there reads as an authoritative override of the prose: it said 365
        // against a 90 the rest of the corpus already had right.
        const row = readDoc('components/indexer/configuration.md').split('\n')
            .find((l) => l.startsWith('|') && l.includes('UNIFIED_EXPIRATION_FEE_FREE_DAYS'));
        assert.ok(row,
            'components/indexer/configuration.md no longer has a UNIFIED_EXPIRATION_FEE_FREE_DAYS table row');
        assert.ok(new RegExp('`' + days + '`').test(row),
            'components/indexer/configuration.md quotes a free window the coin configs do not define '
            + `(they define ${days}): ${row.trim()}`);

        // And the two reader-facing pages that spell the window out in prose.
        for (const rel of ['concepts/gas.md', 'user-guide/trading.md']) {
            assert.ok(new RegExp('first \\*{0,2}' + days + ' days').test(readDoc(rel)),
                `${rel} does not state the ${days}-day free listing window the indexer enforces`);
        }
    });

const NATIVE_FEE = path.join(INDEXER, 'utility/native_fee.js');
const VM = path.resolve(ROOT, '../xchain-vm/src');
const VM_LIMITS = [path.join(VM, 'metering/allocation_costs.js'), path.join(VM, 'consensus-wall-clock.js')];

test('a fee paid in coin has a lower bound and no upper bound',
    { skip: sibling('xchain-indexer', [NATIVE_FEE]).skip }, () => {
        const src = fs.readFileSync(NATIVE_FEE, 'utf8');
        assert.match(src, /bclt\(available, band\.minAcceptable\)/, 'the lower bound is no longer checked');
        assert.doesNotMatch(src, /bc(?:gt|gte|lt|lte)\([^)]*maxAcceptable/,
            'an upper bound is checked now; the pages say an excess is accepted');
    });

test('the fee pages say an excess paid in coin is accepted and not returned', () => {
    const paper = readDoc('whitepaper.md');
    assert.match(paper, /The payment may be up to 5 percent below the calculated amount\. If you pay more, the excess is not returned\./);
    assert.doesNotMatch(paper, /within (?:a 95-110%|the tolerance band)/);
    for (const rel of ['concepts/gas.md']) {
        const text = readDoc(rel);
        assert.match(text, /95% of the expected amount/, rel);
        assert.match(text, /above the expected amount is accepted and not returned/, rel);
        assert.doesNotMatch(text, /within (?:a 95-110%|the tolerance band)/, rel);
    }
    assert.doesNotMatch(readDoc('protocol/taproot-envelope.md'), /outside the tolerance band/);
});

test('the contract limits on the pages are the ones the VM applies where allocations are charged',
    { skip: sibling('xchain-vm', VM_LIMITS).skip }, () => {
        const heap = /ALLOCATION_HEAP_LIMIT_MB = (\d+);/.exec(fs.readFileSync(VM_LIMITS[0], 'utf8'));
        const wall = /HOST_FAULT_WALL_MS = (\d+);/.exec(fs.readFileSync(VM_LIMITS[1], 'utf8'));
        assert.ok(heap && wall, 'the VM limit declarations changed shape, re-point these regexes');
        const seconds = Number(wall[1]) / 1000;
        for (const rel of ['architecture/platform-map.json', 'architecture/platform-map-app.html'])
            assert.ok(readDoc(rel).includes(`${seconds}s wall clock / ${heap[1]}MB memory`), rel);
        assert.ok(readDoc('concepts/smart-contracts.md').includes(`| Memory | ${heap[1]} MB per isolate`));
        assert.ok(readDoc('concepts/smart-contracts.md').includes(`| Wall-clock timeout | ${seconds} seconds`));
        assert.ok(readDoc('concepts/gas.md').includes(`- ${heap[1]}MB memory limit per isolate`));
        assert.ok(readDoc('concepts/gas.md').includes(`- ${seconds}-second wall-clock`));
        assert.ok(readDoc('components/vm/configuration.md').includes(`| Memory | ${heap[1]} MB per isolate`));
        assert.ok(readDoc('components/vm/configuration.md').includes(`| Wall-clock time | ${seconds} seconds`));
    });

function assertPaymentRule(text, rel) {
    assert.match(text, /You pay with the coin you already have; you never have to get XCHAIN for ordinary actions\./, rel);
    assert.match(text, /start block/, rel);
    assert.match(text, /when (?:XCHAIN|that token) exists/, rel);
    assert.match(text, /(?:Otherwise|Before that block)[^.]*native/, rel);
    assert.doesNotMatch(text, /native coin is the only (?:way|option|fee lane)|the ONLY way to pay/, rel);
}

test('the fee pages lead with native payment and explain when XCHAIN is accepted', () => {
    for (const rel of ['concepts/gas.md', 'components/explorer/api.md', 'components/sdk/encoder.md', 'components/sdk/explorer.md',
        'user-guide/creating-tokens.md', 'user-guide/faq.md', 'user-guide/betting.md']) {
        assertPaymentRule(readDoc(rel).replace(/\s+/g, ' '), rel);
    }
});

test('the payment-rule guard rejects the earlier future-only claim', () => {
    const page = readDoc('concepts/gas.md').replace(/\s+/g, ' ');
    assert.throws(() => assertPaymentRule(page.replaceAll('start block', 'future point'), 'fixture'));
    assert.throws(() => assertPaymentRule(page.replace(/when XCHAIN exists/g, 'without XCHAIN'), 'fixture'));
});

test('the fee pages name the XCHAIN balance that a guard needs on Bitcoin', { skip: sibling('xchain-indexer', [path.join(INDEXER, 'coins/BTC.js')]).skip }, () => {
    const src = fs.readFileSync(path.join(INDEXER, 'coins/BTC.js'), 'utf8');
    const read = (key) => Number(scheduleValue(src, key, 'xchain-indexer/src/coins/BTC.js'));
    const need = `needs ${Math.round(read('VM_GUARD_GAS_CEILING') * read('GAS_PRICE') * 1e8) / 1e8} XCHAIN in your balance for the guard's gas`;
    for (const rel of ['whitepaper.md', 'concepts/gas.md', 'components/explorer/api.md', 'components/sdk/encoder.md', 'components/sdk/explorer.md',
        'user-guide/creating-tokens.md', 'user-guide/faq.md', 'user-guide/betting.md'])
        assert.ok(readDoc(rel).includes(need), `${rel} does not say that a guard ${need}`);
});

test('the fee pages explain the contract destroy route and bridged supply', () => {
    assert.match(readDoc('whitepaper.md'), /fee for a contract call paid from an XCHAIN balance always follows the destroy route/);
    assert.match(readDoc('concepts/gas.md'), /gas for `EXECUTE` and `DEPLOY` is the exception: paid from an XCHAIN balance, it follows the destroy route/);
    assert.match(readDoc('protocol/actions/address.md'), /gas for `EXECUTE` and `DEPLOY` does not follow this setting/);
    for (const rel of ['whitepaper.md', 'concepts/gas.md', 'protocol/actions/address.md']) {
        assert.match(readDoc(rel), /burn address[^.]*without lowering shadow supply/);
    }
});
