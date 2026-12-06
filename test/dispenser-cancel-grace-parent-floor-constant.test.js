/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Copyright © 2025–2026 Dankest, LLC */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const CONSTANTS = require('../protocol/constants.js');
const FLAG_DAYS = fs.readFileSync(path.resolve(__dirname, '../protocol/flag-days.md'), 'utf8');

function assertCanonicalMap(map) {
    assert.deepEqual(Object.keys(map).sort(), ['mainnet', 'regtest', 'testnet']);
    assert.equal(map.mainnet, 0);
    assert.equal(map.regtest, 0);
    assert.ok(Number.isInteger(map.testnet) && map.testnet >= 1000000000 && map.testnet < 9999999999);
}

test('the cancellation parent-floor gate is the canonical mainnet-active block-time map', () => {
    assertCanonicalMap(CONSTANTS.DISPENSER_CANCEL_GRACE_PARENT_FLOOR_ACTIVATION);
});

test('the map guard permits only a testnet block-time activation', () => {
    const map = CONSTANTS.DISPENSER_CANCEL_GRACE_PARENT_FLOOR_ACTIVATION;
    assert.throws(() => assertCanonicalMap({ ...map, mainnet: 1 }));
    assert.throws(() => assertCanonicalMap({ ...map, regtest: 1 }));
    assert.throws(() => assertCanonicalMap({ ...map, testnet: 800000 }));
    assert.doesNotThrow(() => assertCanonicalMap({ ...map, testnet: 1700000000 }));
});

test('the canonical activation-map index publishes the cancellation parent-floor gate', () => {
    assert.match(FLAG_DAYS, /^- `DISPENSER_CANCEL_GRACE_PARENT_FLOOR_ACTIVATION`$/m);
});
