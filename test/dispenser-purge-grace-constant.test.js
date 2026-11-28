/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Copyright © 2025–2026 Dankest, LLC */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const CONSTANTS = require('../protocol/constants.js');
const { assertMainnetUnarmedTestnetArmable } = require('./helpers/block_time_gate_map.js');
const FLAG_DAYS = fs.readFileSync(path.resolve(__dirname, '../protocol/flag-days.md'), 'utf8');

function assertCanonicalMap(map) {
    assertMainnetUnarmedTestnetArmable(map);
}

test('the purge grace gate is the canonical testnet-armable block-time map', () => {
    assertCanonicalMap(CONSTANTS.DISPENSER_PURGE_GRACE_ACTIVATION);
});

test('the map guard permits only a testnet block-time activation', () => {
    const map = CONSTANTS.DISPENSER_PURGE_GRACE_ACTIVATION;
    assert.throws(() => assertCanonicalMap({ ...map, mainnet: 1700000000 }));
    assert.throws(() => assertCanonicalMap({ ...map, regtest: 1 }));
    assert.throws(() => assertCanonicalMap({ ...map, testnet: 800000 }));
    assert.doesNotThrow(() => assertCanonicalMap({ ...map, testnet: 1700000000 }));
});

test('the canonical activation-map index publishes the purge grace gate', () => {
    assert.match(FLAG_DAYS, /^- `DISPENSER_PURGE_GRACE_ACTIVATION`$/m);
});

test('the decoder expiration gates are canonical block-time maps', () => {
    assert.deepEqual(CONSTANTS.EXACT_INTEGER_EXPIRATION_ACTIVATION, {
        mainnet: null,
        testnet: 1792605600,
        regtest: 0,
    });
    assert.deepEqual(CONSTANTS.DISPENSER_WIDE_EXPIRATION_ACTIVATION, {
        mainnet: 9999999999,
        testnet: 1792605600,
        regtest: 0,
    });
});

test('the P2WSH walkback gate is the canonical per-chain height map', () => {
    assert.deepEqual(CONSTANTS.P2WSH_WALKBACK_SEGWIT_GATE_ACTIVATION, {
        BTC:  { mainnet: 0, testnet: 0, regtest: 0 },
        LTC:  { mainnet: 0, testnet: 0, regtest: 0 },
        DOGE: { mainnet: null, testnet: null, regtest: 0 },
    });
});

test('the canonical activation-map index publishes every decoder registry addition', () => {
    for (const name of [
        'EXACT_INTEGER_EXPIRATION_ACTIVATION',
        'DISPENSER_WIDE_EXPIRATION_ACTIVATION',
        'P2WSH_WALKBACK_SEGWIT_GATE_ACTIVATION',
    ]) assert.match(FLAG_DAYS, new RegExp('^- `' + name + '`$', 'm'));
});
