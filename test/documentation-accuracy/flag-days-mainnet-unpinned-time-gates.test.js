/*********************************************************************
 *
 * Copyright © 2026 Dankest, LLC
 * Based on XChain Platform by Dankest, LLC - https://dankest.llc
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * This file is part of XChain Platform. Licensed under the GNU Affero
 * General Public License v3.0 or later; see LICENSE.md.
 *
 **********************************************************************
 *
 * A registry time row whose mainnet slot is `null` or its `UNPINNED` alias is
 * not UNARMED and carries no instant, so neither the table nor the UNARMED list
 * names it. The generated Flag-Day Values page lists such gates in their own
 * sentence, because other pages send readers there for mainnet status.
 *
 * Run: node --test test/documentation-accuracy/flag-days-mainnet-unpinned-time-gates.test.js   (Node 22)
 *
 ********************************************************************/

'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const gen = require('../../bin/generate-flag-days.js');

function fixtureRegistry(body) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flagday-unpinned-'));
    fs.writeFileSync(path.join(dir, 'protocol_changes.js'), body);
    fs.mkdirSync(path.join(dir, 'protocol_changes'));
    fs.writeFileSync(path.join(dir, 'protocol_changes', 'core.js'), 'const UNARMED = 9999999999;\n');
    return dir;
}

const FIXTURE = [
    "addGate('a_activation.NULL_ACTIVATION', 'time', { mainnet: null, testnet: 0, regtest: 0 });",
    "addGate('b_activation.LIVE_ACTIVATION', 'time', { mainnet: 1786060800, testnet: 0, regtest: 0 });",
    "addGate('c_activation.SENTINEL_ACTIVATION', 'time', { mainnet: UNARMED, testnet: 0, regtest: 0 });",
    "addGate('d_height.NULL_HEIGHT', 'height', { mainnet: null, testnet: 0, regtest: 0 });",
    '',
].join('\n');

const PER_COIN = "addGate('e_activation.PER_COIN_ACTIVATION', 'time', { mainnet: null, 'BTC:mainnet': 1786060800 });\n";

const UNPINNED_ALIAS = [
    "addGate('f_activation.UNPINNED_ACTIVATION', 'time', { mainnet: UNPINNED, testnet: 0, regtest: 0 });",
    "addGate('g_height.UNPINNED_HEIGHT', 'height', { mainnet: UNPINNED, testnet: 0, regtest: 0 });",
    '',
].join('\n');

test('only a time row with a bare null mainnet slot is collected as unpinned', () => {
    const found = gen.collectMainnetUnpinned(fixtureRegistry(FIXTURE + PER_COIN)).map((g) => g.gate);
    assert.deepStrictEqual(found, ['NULL_ACTIVATION']);
});

test('the unpinned gate stays out of the UNARMED list and the mainnet table', () => {
    const dir = fixtureRegistry(FIXTURE);
    assert.deepStrictEqual(gen.collectMainnetUnarmed(dir).map((g) => g.gate), ['SENTINEL_ACTIVATION']);
    assert.ok(!gen.collectGates(dir).some((g) => g.gate === 'NULL_ACTIVATION'));
});

test('the UNPINNED alias is collected only for time rows', () => {
    const dir = fixtureRegistry(UNPINNED_ALIAS);
    assert.deepStrictEqual(gen.collectMainnetUnpinned(dir).map((g) => g.gate), ['UNPINNED_ACTIVATION']);
    assert.deepStrictEqual(gen.collectMainnetUnarmed(dir), []);
    assert.deepStrictEqual(gen.collectGates(dir), []);
});

test('render names the unpinned gates in their own sentence', () => {
    const gates = [{ gate: 'LIVE_ACTIVATION', time: 1786060800, source: 'protocol_changes/x.js' }];
    const page = gen.render(gates, [], [], [], [], [{ gate: 'NULL_ACTIVATION' }]);
    assert.match(page, /\*\*One gate has no mainnet instant\*\* \(`NULL_ACTIVATION`\)/);
    assert.doesNotMatch(page, /UNARMED on mainnet[^\n]*`NULL_ACTIVATION`/,
        'the unpinned gate must not appear in the UNARMED roster');
    assert.ok(!/no mainnet instant/.test(gen.render(gates)), 'no sentence when nothing is unpinned');
});

// The mainnet arming wrote a value into every registry time row, so the live registry parks
// no mainnet slot on null and the page carries no unpinned sentence. The render tests above
// keep proving the sentence appears for a fixture that does park one.
test('the live registry parks no time gate\'s mainnet on null and the generated page names none', (t) => {
    if (!fs.existsSync(gen.REGISTRY)) return t.skip('sibling indexer checkout not present');
    assert.deepStrictEqual(gen.collectMainnetUnpinned(), []);
    const page = fs.readFileSync(gen.OUTPUT, 'utf8');
    assert.doesNotMatch(page, /no mainnet instant/);
    assert.strictEqual(page, gen.generate(), 'protocol/flag-days.md is stale: run node bin/generate-flag-days.js');
});
