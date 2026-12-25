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
 * A time constant initialised with the house UNARMED sentinel.
 *
 * The registry parks a gate with `const NAME_MAINNET_TIME = UNARMED;`. The
 * generator resolves that one identifier to the value core.js declares and
 * still refuses every other identifier. The synthetic cases run in a
 * standalone clone; the last case reads the real sibling indexer and fails
 * rather than skips under XCHAIN_REQUIRE_SIBLINGS=1.
 *
 * Run: node --test test/flag-days-unarmed-initializer.test.js   (Node 22)
 *
 ********************************************************************/

'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const gen = require('../bin/generate-flag-days.js');
const { sibling } = require('./helpers/sibling_checkout.js');

const noIndexer = sibling('xchain-indexer', [gen.REGISTRY]).skip;
const nativeMeteredGasIndexer = sibling('xchain-indexer', [
    'src/protocol_changes/gates_5.js',
    'src/protocol_changes/shared_rows.js',
]);

// A gate armed at genesis on mainnet: its mainnet slot reads exactly 0, so it is off the
// mainnet unarmed list without being a null placeholder.
function assertGenesisOnMainnet(gate) {
    assert.ok(gen.collectMainnetGenesis().some((g) => g.gate === gate), `${gate} is not armed at genesis on mainnet`);
    assert.ok(!gen.collectMainnetUnarmed().some((g) => g.gate === gate), `${gate} is still listed unarmed on mainnet`);
}

// A gate a release cut armed on testnet and the mainnet arming runs from genesis: gone from
// the testnet unarmed roster, and listed among the testnet arms at a real instant (never
// genesis, never the sentinel), so testnet is off before that instant and on from it.
function assertGenesisOnMainnetArmedOnTestnet(gate) {
    assertGenesisOnMainnet(gate);
    assert.ok(!gen.collectTestnetUnarmed().some((g) => g.gate === gate), `${gate} is still listed unarmed on testnet`);
    const arm = gen.collectTestnetArms().find((g) => g.gate === gate);
    assert.ok(arm, `${gate} has no testnet arm`);
    assert.ok(arm.time > 1 && arm.time < gen.SENTINEL_FLOOR, `${gate} testnet arm ${arm.time}`);
}

function fixtureRegistry(body, core = 'const UNARMED = 9999999999;\n') {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flagday-unarmed-'));
    fs.writeFileSync(path.join(dir, 'protocol_changes.js'), body);
    if (core !== null) {
        fs.mkdirSync(path.join(dir, 'protocol_changes'));
        fs.writeFileSync(path.join(dir, 'protocol_changes', 'core.js'), core);
    }
    return dir;
}

test('a _MAINNET_TIME = UNARMED declaration reads as the sentinel and is listed unarmed', () => {
    const dir = fixtureRegistry('const FOO_MAINNET_TIME = UNARMED;\n');
    assert.deepStrictEqual(gen.collectGates(dir), []);
    assert.deepStrictEqual(gen.collectMainnetUnarmed(dir).map((g) => [g.gate, g.time]), [['FOO', 9999999999]]);
});

test('a _TESTNET_TIME = UNARMED declaration reads as the sentinel on every arm', () => {
    const dir = fixtureRegistry('const FOO_TESTNET_TIME = UNARMED;\n');
    assert.deepStrictEqual(gen.collectTestnetArms(dir), []);
    assert.deepStrictEqual(gen.collectTestnetUnarmed(dir).map((g) => [g.gate, g.time]), [['FOO', 9999999999]]);
});

test('any other identifier initializer is still refused', () => {
    const dir = fixtureRegistry('const FOO_MAINNET_TIME = SOME_OTHER_NAME;\n');
    assert.throws(() => gen.collectGates(dir), /FOO_MAINNET_TIME/);
});

test('UNARMED with no declaration in core.js is refused', () => {
    const dir = fixtureRegistry('const FOO_MAINNET_TIME = UNARMED;\n', null);
    assert.throws(() => gen.collectGates(dir), /FOO_MAINNET_TIME.*UNARMED/s);
});

test('UNARMED declared as a non-literal in core.js is refused', () => {
    const dir = fixtureRegistry('const FOO_MAINNET_TIME = UNARMED;\n', 'const UNARMED = 10 ** 10 - 1;\n');
    assert.throws(() => gen.collectGates(dir), /FOO_MAINNET_TIME.*UNARMED/s);
});

test('against the real indexer BROADCAST_FEE_LENGTH is armed at genesis on mainnet', { skip: noIndexer }, () => {
    assertGenesisOnMainnet('BROADCAST_FEE_LENGTH');
});

test('against the real indexer ITER_SET_METER is armed at genesis on mainnet and armed on testnet', { skip: noIndexer }, () => {
    assertGenesisOnMainnetArmedOnTestnet('ITER_SET_METER');
});

test('against the real indexer STATE_KEY_STORABLE is armed at genesis on mainnet and armed on testnet',
    { skip: noIndexer }, () => {
        assertGenesisOnMainnetArmedOnTestnet('STATE_KEY_STORABLE');
    });

test('against the real indexer ORDER_GET_ADDRESS_COIN is armed at genesis on mainnet and armed on testnet',
    { skip: noIndexer }, () => {
        assertGenesisOnMainnetArmedOnTestnet('ORDER_GET_ADDRESS_COIN');
    });

test('against the real indexer EXECUTE_NATIVE_METERED_GAS_ACTIVATION is armed on public networks and env-armed on regtest',
    { skip: nativeMeteredGasIndexer.skip }, (t) => {
        const gates = fs.readFileSync(path.join(nativeMeteredGasIndexer.root, 'src/protocol_changes/gates_5.js'), 'utf8');
        const key = 'execute_native_metered_gas_activation.EXECUTE_NATIVE_METERED_GAS_ACTIVATION';
        if (!gates.includes(key)) return t.skip('indexer gate is not present in the sibling checkout');
        const row = gates.match(new RegExp("addGate\\('" + key.replace('.', '\\.')
            + "', 'height', \\{([\\s\\S]*?)\\}\\);"));
        assert.ok(row, 'EXECUTE_NATIVE_METERED_GAS_ACTIVATION height row is missing');
        for (const marker of [
            'mainnet: 0,',
            "'BTC:testnet': 168980",
            "'LTC:testnet': 5176000",
            "'DOGE:testnet': 68218100",
            'testnet: UNARMED',
            'regtest: UNPINNED',
        ]) assert.ok(row[1].includes(marker), `EXECUTE_NATIVE_METERED_GAS_ACTIVATION is missing ${marker}`);
        const sharedRows = fs.readFileSync(
            path.join(nativeMeteredGasIndexer.root, 'src/protocol_changes/shared_rows.js'), 'utf8');
        assert.match(sharedRows,
            /execute_native_metered_gas_activation\.EXECUTE_NATIVE_METERED_GAS_ACTIVATION[\s\S]*?XC_EXECUTE_NATIVE_METERED_GAS_REGTEST_ACTIVATION/);
    });

test('against the real indexer STATE_VALUE_ASTRAL_ESCAPE is armed at genesis on mainnet and armed on testnet',
    { skip: noIndexer }, () => {
        assertGenesisOnMainnetArmedOnTestnet('STATE_VALUE_ASTRAL_ESCAPE');
    });

test('against the real indexer LINT_REGEX_GROUP_DEPTH is armed at genesis on mainnet and armed on testnet',
    { skip: noIndexer }, () => {
        assertGenesisOnMainnetArmedOnTestnet('LINT_REGEX_GROUP_DEPTH');
    });

test('against the real indexer STAKE_SNAPSHOT_DECIMAL_STRINGS is armed at genesis on mainnet and armed on testnet',
    { skip: noIndexer }, () => {
        assertGenesisOnMainnetArmedOnTestnet('STAKE_SNAPSHOT_DECIMAL_STRINGS');
    });

test('against the real indexer STAKE_DELEGATED_SIGNING_KEY is armed at genesis on mainnet and armed on testnet',
    { skip: noIndexer }, () => {
        assertGenesisOnMainnetArmedOnTestnet('STAKE_DELEGATED_SIGNING_KEY');
    });

test('a part-file row with bare UNARMED slots is listed unarmed on both networks', () => {
    const dir = fixtureRegistry("const ROWS = [['FOO', '1.0.0', UNARMED, UNARMED, 0, 0, 0, 0]];\n");
    assert.deepStrictEqual(gen.collectGates(dir), []);
    assert.deepStrictEqual(gen.collectMainnetUnarmed(dir).map((g) => [g.gate, g.time]), [['FOO', 9999999999]]);
    assert.deepStrictEqual(gen.collectTestnetUnarmed(dir).map((g) => [g.gate, g.time]), [['FOO', 9999999999]]);
    assert.deepStrictEqual(gen.collectTestnetArms(dir), []);
});

test('an addChange call with a bare UNARMED mainnet slot is listed unarmed on mainnet only', () => {
    const dir = fixtureRegistry("this.addChange('FOO', '1.0.0', UNARMED, 0, 0, 0, 0, 0);\n");
    assert.deepStrictEqual(gen.collectMainnetUnarmed(dir).map((g) => g.gate), ['FOO']);
    assert.deepStrictEqual(gen.collectTestnetUnarmed(dir), []);
    assert.deepStrictEqual(gen.collectTestnetArms(dir), []);
});

test('an addGate time row parked on UNARMED is listed unarmed on both networks', () => {
    const dir = fixtureRegistry(
        "addGate('foo_activation.FOO_ACTIVATION', 'time', { mainnet: UNARMED, testnet: UNARMED, "
        + "'BTC:testnet': UNARMED, 'LTC:testnet': UNARMED, 'DOGE:testnet': UNARMED, regtest: 0 });\n",
    );
    assert.deepStrictEqual(gen.collectGates(dir), []);
    assert.deepStrictEqual(gen.collectMainnetUnarmed(dir).map((g) => g.gate), ['FOO_ACTIVATION']);
    assert.deepStrictEqual(gen.collectTestnetUnarmed(dir).map((g) => g.gate), ['FOO_ACTIVATION']);
});

test('an addGate time row with a genesis testnet slot or a height unit is listed unarmed on mainnet only', () => {
    const dir = fixtureRegistry(
        "addGate('foo_activation.FOO_ACTIVATION', 'time', { mainnet: UNARMED, testnet: 0, regtest: 0 });\n"
        + "addGate('bar_activation.BAR_ACTIVATION', 'height', { mainnet: UNARMED, testnet: UNARMED, regtest: 0 });\n",
    );
    assert.deepStrictEqual(gen.collectGates(dir), []);
    assert.deepStrictEqual(gen.collectMainnetUnarmed(dir).map((g) => g.gate), ['FOO_ACTIVATION']);
    assert.deepStrictEqual(gen.collectTestnetUnarmed(dir), []);
});

test('only a mainnet slot of exactly 0 is listed as armed at genesis', () => {
    const dir = fixtureRegistry(
        "const ROWS = [['ZERO', '1.0.0', 0, 0, 0, 0, 0, 0], ['PARKED', '1.0.0', UNARMED, 0, 0, 0, 0, 0],"
        + " ['DATED', '1.0.0', 1786060800, 0, 0, 0, 0, 0]];\n"
        + "addGate('foo_activation.FOO_ACTIVATION', 'time', { mainnet: 0, testnet: UNARMED, regtest: 0 });\n"
        + "addGate('bar_activation.BAR_ACTIVATION', 'time', { mainnet: null, testnet: 0, regtest: 0 });\n",
    );
    assert.deepStrictEqual(gen.collectMainnetGenesis(dir).map((g) => g.gate), ['FOO_ACTIVATION', 'ZERO']);
});

test('a bare UNARMED slot with no declaration in core.js is refused', () => {
    const dir = fixtureRegistry("this.addChange('FOO', '1.0.0', UNARMED, 0, 0, 0, 0, 0);\n", null);
    assert.throws(() => gen.collectMainnetUnarmed(dir), /FOO.*UNARMED/s);
});

test('against the real indexer every formerly bare-UNARMED registry row is armed at genesis on mainnet and armed on testnet',
    { skip: noIndexer }, () => {
        for (const gate of ['SLASH_XANCPUB_PUBLISHER_PAIR', 'STAKE_SNAPSHOT_SLASH_WINDOW', 'SLASH_ATTEST_MULTIROUND_EXEMPT']) {
            assertGenesisOnMainnetArmedOnTestnet(gate);
        }
    });
