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
 * The controller summary may not promise more than the routing table: an owner's own ISSUE
 * runs no token controller, and the summary names the lock that does stop new supply.
 *
 ********************************************************************/
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { readControllerBoundTokensPage } = require('./helpers/controller_invocation_table.js');
const { sibling } = require('./helpers/sibling_checkout.js');

const GUARD_FILE = 'src/utility/controller_guard.js';
const SUPPLY_FILE = 'src/actions/issue/supply_rules.js';
const indexer = sibling('xchain-indexer', [GUARD_FILE, SUPPLY_FILE]);

function summary() {
    const page = readControllerBoundTokensPage();
    const start = page.indexOf('## At a glance');
    assert.notEqual(start, -1, 'the page has an At a glance section');
    return page.slice(start, page.indexOf('\n---', start)).replace(/\s+/g, ' ');
}

test('the summary says which action each supply and ownership controller covers', () => {
    assert.match(summary(), /`mint` controller covers `MINT` and the `ownership` controller covers `SWEEP`/);
});

test('the summary says an owner re-issue asks no token controller', () => {
    const text = summary();
    assert.match(text, /owner's own `ISSUE` does not ask the token's controller/);
    assert.match(text, /`MINT_SUPPLY`.*`TRANSFER`.*should not rely on the token's controller/);
    assert.doesNotMatch(text, /burns, mints,|ownership deed-overs/);
});

test('the summary names the lock that stops owner supply', () => {
    assert.match(summary(), /`LOCK_MINT_SUPPLY` does stop the owner adding supply through `ISSUE`/);
});

test('the indexer still routes no ISSUE to a token controller and still enforces the lock',
    { skip: indexer.skip }, () => {
        const guard = fs.readFileSync(path.join(indexer.root, GUARD_FILE), 'utf8');
        const routes = guard.slice(guard.indexOf('controllerActionClass(actionType)'), guard.indexOf('default:'));
        assert.match(routes, /case 'MINT':\s+return 'mint';/);
        assert.doesNotMatch(routes, /case 'ISSUE/);
        assert.match(fs.readFileSync(path.join(indexer.root, SUPPLY_FILE), 'utf8'), /invalid: MINT_SUPPLY \(locked\)/);
    });
