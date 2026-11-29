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
 ********************************************************************/

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const STORE_DOC = path.join(
    __dirname,
    '..',
    'components',
    'wallet',
    'release',
    'mobile',
    'ios-app-store.md',
);

const markdown = fs.readFileSync(STORE_DOC, 'utf8');
const flatten = (text) => text.replace(/\s+/g, ' ').trim();

function routeB(text) {
    const start = text.indexOf('> ROUTE B:');
    const end = text.indexOf('> The app is open source', start);
    assert.notEqual(start, -1, 'Route B is missing from the iOS review notes');
    assert.notEqual(end, -1, 'Route B has no closing review-note line');
    return text.slice(start, end);
}

function assertCurrentRouteB(text) {
    const route = flatten(routeB(text));
    assert.doesNotMatch(route, /turn on Developer mode/i);
    assert.match(route, /Open Settings, choose Network, and select "Testnet"/);
}

test('Route B selects Testnet without telling the reviewer to turn on Developer mode', () => {
    assertCurrentRouteB(markdown);
});

test('the Testnet Network setting is pinned to the wallet build that ungated it', () => {
    assert.match(
        flatten(markdown),
        /Starting with the next iOS build that contains xchain-wallet 43f824d8d, Testnet is selectable from the Network setting without enabling Developer mode\./,
    );
});

test('demo wallet preparation selects Testnet directly from the Network setting', () => {
    const preparation = markdown.match(/Preparing the wallet is four steps[\s\S]*?### Release control/)?.[0] ?? '';
    assert.match(flatten(preparation), /select "Testnet" from the Network setting/);
    assert.doesNotMatch(preparation, /turn on Developer mode/i);
});

test('the former Route B wording is rejected', () => {
    const former = [
        '> ROUTE B: FUNDED TEST WALLET',
        '> 2. Turn on Developer mode. Open Settings and set Network to "Testnet".',
        '> The app is open source under AGPL-3.0-or-later.',
    ].join('\n');
    assert.throws(() => assertCurrentRouteB(former), /Developer mode/);
});
