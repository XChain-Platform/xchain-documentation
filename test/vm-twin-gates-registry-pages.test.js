/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Copyright © 2025-2026 Dankest, LLC */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { SENTINEL_FLOOR } = require('../bin/generate-flag-days.js');
const { sibling, pinnedCommit } = require('./helpers/sibling_checkout.js');

const ROOT = path.resolve(__dirname, '..');
const ACTIVATION = fs.readFileSync(path.join(ROOT, 'protocol', 'protocol-activation.md'), 'utf8');
const FLAG_DAYS = fs.readFileSync(path.join(ROOT, 'protocol', 'flag-days.md'), 'utf8');
// Full sha of the xchain-vm commit these registry pages were checked against.
const XCHAIN_TWIN_COMMIT = '84c150066cc8c653f7784b19b828c82f3e621fb2';
const vm = sibling('xchain-vm', ['src/index.js', 'src/index']);
const REQUIRED_VM_TWINS = Object.freeze([
    ['GAS_CEILING_SUCCESS_ACTIVATION', 'GAS_CEILING_SUCCESS'],
    ['ITER_SET_METER_ACTIVATION', 'ITER_SET_METER'],
    ['STATE_KEY_STORABLE_ACTIVATION', 'STATE_KEY_STORABLE'],
]);

function vmServiceRow(markdown) {
    const row = markdown.split('\n').find((line) => line.startsWith('| `xchain-vm` |'));
    assert.ok(row, 'protocol-activation.md is missing its xchain-vm service row');
    return row;
}

function assertRequiredVmTwins(markdown) {
    const row = vmServiceRow(markdown);
    for (const [vmGate, registryGate] of REQUIRED_VM_TWINS) {
        assert.ok(row.includes(`\`${vmGate}\``), `xchain-vm row omits ${vmGate}`);
        assert.ok(
            row.includes(`indexer twin is \`${registryGate}\``),
            `xchain-vm row does not pair ${vmGate} with ${registryGate}`,
        );
    }
}

function unarmedRosterMatch(markdown, network) {
    const match = new RegExp(
        `\\*\\*(One gate is|(\\d+) gates are) UNARMED on ${network}\\*\\* \\(([^)]*)\\):`,
    ).exec(markdown);
    assert.ok(match, `flag-days.md is missing its ${network} unarmed roster`);
    return match;
}

function unarmedRoster(markdown, network) {
    const match = unarmedRosterMatch(markdown, network);
    const gates = [...match[3].matchAll(/`([A-Z0-9_]+)`/g)].map((entry) => entry[1]);
    assert.equal(gates.length, match[1] === 'One gate is' ? 1 : Number(match[2]));
    assert.equal(new Set(gates).size, gates.length, `${network} unarmed roster contains a duplicate`);
    return new Set(gates);
}

// The mainnet unarmed roster, or an empty set when the page has none because no registry
// gate parks mainnet on the sentinel. Membership is still checked gate by gate below.
function mainnetUnarmedRoster(markdown) {
    return markdown.includes('UNARMED on mainnet**') ? unarmedRoster(markdown, 'mainnet') : new Set();
}

// Puts `gate` on the mainnet unarmed roster, adding one when the page has none.
function withMainnetRosterEntry(markdown, gate) {
    if (markdown.includes('UNARMED on mainnet**')) {
        const match = unarmedRosterMatch(markdown, 'mainnet');
        const roster = match[0]
            .replace(match[1], `${unarmedRoster(markdown, 'mainnet').size + 1} gates are`)
            .replace(match[3], `${match[3]}, \`${gate}\``);
        return markdown.slice(0, match.index) + roster + markdown.slice(match.index + match[0].length);
    }
    const anchor = '\n\n**Testnet is genesis-active by default**';
    assert.ok(markdown.includes(anchor), 'flag-days.md is missing its testnet paragraph');
    return markdown.replace(anchor, `\n\n**One gate is UNARMED on mainnet** (\`${gate}\`): fixture.${anchor}`);
}

function replaceUnarmedEntry(markdown, network, gate) {
    const match = unarmedRosterMatch(markdown, network);
    return markdown.slice(0, match.index)
        + match[0].replace(`\`${gate}\``, '`REMOVED`')
        + markdown.slice(match.index + match[0].length);
}

function readVmSources(root) {
    const pinned = pinnedCommit(root, XCHAIN_TWIN_COMMIT);
    const skipDirs = ['src/protocol/', 'src/toolkit/'];
    return pinned.list('src')
        .filter((file) => file.endsWith('.js') && !skipDirs.some((dir) => file.startsWith(dir)))
        .sort()
        .map((file) => pinned.show(file).toString('utf8'));
}

function vmNetworkTables(sources) {
    const text = sources.join('\n');
    const constants = new Map(
        [...text.matchAll(/^const ([A-Z0-9_]+) = (null|\d+);/gm)]
            .map((entry) => [entry[1], entry[2] === 'null' ? null : Number(entry[2])]),
    );
    const declarations = /^const ([A-Z0-9_]+_ACTIVATION) = Object\.(?:freeze|seal)\(\{([\s\S]*?)\}\);/gm;
    return [...text.matchAll(declarations)].map((declaration) => {
        const slots = new Map(
            [...declaration[2].matchAll(/^\s*(mainnet|testnet|regtest):\s*([^,\n]+),/gm)]
                .map((entry) => [entry[1], entry[2].trim()]),
        );
        if (slots.size === 0) return null;
        assert.deepEqual([...slots.keys()], ['mainnet', 'testnet', 'regtest'],
            `${declaration[1]} is not a per-network activation table`);
        const threshold = (network) => {
            const value = slots.get(network);
            if (value === 'null') return null;
            if (/^\d+$/.test(value)) return Number(value);
            assert.ok(constants.has(value), `${declaration[1]}.${network} uses unresolved ${value}`);
            return constants.get(value);
        };
        const mainnetMarker = slots.get('mainnet');
        return {
            vm: declaration[1],
            marker: /^[A-Z0-9_]+_GATE_BLOCK_TIME$/.test(mainnetMarker)
                ? mainnetMarker : declaration[1],
            registry: declaration[1] === 'ACCESSOR_OWN_KEY_ACTIVATION'
                ? 'READONLY_ACCESSOR_OWN_KEY' : declaration[1].replace(/_ACTIVATION$/, ''),
            thresholds: { mainnet: threshold('mainnet'), testnet: threshold('testnet') },
        };
    }).filter(Boolean);
}

// Wording that calls a gate off on testnet, which a table armed on testnet contradicts.
const STALE_TESTNET_NOTE = /(?:unarmed|inert) on mainnet and testnet|only regtest runs it|stays inert until/;

// A testnet-armed table's note, from its name to its twin, must not call testnet off.
function assertTestnetArmedNote(row, gate) {
    const testnet = gate.thresholds.testnet;
    if (testnet === null || testnet >= SENTINEL_FLOOR) return;
    const start = row.indexOf(`\`${gate.marker}\``);
    const end = row.indexOf(`indexer twin is \`${gate.registry}\``, start);
    if (start < 0 || end < 0) return;
    assert.doesNotMatch(row.slice(start, end), STALE_TESTNET_NOTE,
        `xchain-vm row calls ${gate.vm} off on testnet, but its table arms testnet`);
}

// VM tables whose indexer twin has not landed yet. Each must still be named in the xchain-vm
// row and stay at the unarmed sentinel on mainnet and testnet; drop the entry when the twin lands.
const PENDING_INDEXER_TWINS = new Set();

function assertTwinRegistryPages(activation, flagDays, tables) {
    const row = vmServiceRow(activation);
    const rosters = {
        mainnet: mainnetUnarmedRoster(flagDays),
        testnet: unarmedRoster(flagDays, 'testnet'),
    };

    assert.ok(tables.length > 0, 'xchain-vm has no sealed per-network activation tables');
    for (const gate of tables) {
        assert.ok(row.includes(`\`${gate.marker}\``), `xchain-vm row omits ${gate.vm}`);
        if (PENDING_INDEXER_TWINS.has(gate.vm)) {
            for (const network of ['mainnet', 'testnet']) {
                const threshold = gate.thresholds[network];
                assert.ok(threshold === null || threshold >= SENTINEL_FLOOR,
                    `${gate.vm} arms ${network} before its indexer twin has landed`);
            }
            continue;
        }
        assert.ok(
            row.includes(`indexer twin is \`${gate.registry}\``),
            `xchain-vm row does not pair ${gate.vm} with ${gate.registry}`,
        );
        assertTestnetArmedNote(row, gate);
        for (const network of ['mainnet', 'testnet']) {
            const threshold = gate.thresholds[network];
            const unarmed = threshold === null || threshold >= SENTINEL_FLOOR;
            assert.equal(
                rosters[network].has(gate.registry),
                unarmed,
                `${gate.registry} has the wrong ${network} unarmed-roster membership`,
            );
        }
    }
}

test('required VM twins are named in the xchain-vm service row', () => {
    assertRequiredVmTwins(ACTIVATION);
});

test('the required VM twin guard fails when a gate or twin is removed', () => {
    for (const [vmGate, registryGate] of REQUIRED_VM_TWINS) {
        assert.throws(() => assertRequiredVmTwins(ACTIVATION.replace(`\`${vmGate}\``, '`removed`')),
            new RegExp(`omits ${vmGate}`));
        assert.throws(() => assertRequiredVmTwins(
            ACTIVATION.replace(`indexer twin is \`${registryGate}\``, 'indexer twin is `removed`'),
        ), new RegExp(`does not pair ${vmGate}`));
    }
});

test('VM network tables are named on both registry pages', { skip: vm.skip }, () => {
    assertTwinRegistryPages(ACTIVATION, FLAG_DAYS, vmNetworkTables(readVmSources(vm.root)));
});

test('the registry-page guard fails when a VM gate, twin, or roster entry is removed', { skip: vm.skip }, () => {
    const sources = readVmSources(vm.root);
    const tables = vmNetworkTables(sources);
    for (const gate of tables) {
        if (PENDING_INDEXER_TWINS.has(gate.vm)) continue;
        assert.throws(
            () => assertTwinRegistryPages(
                ACTIVATION.replace(`\`${gate.marker}\``, '`removed`'), FLAG_DAYS, tables,
            ),
            new RegExp(`omits ${gate.vm}|does not pair ${gate.vm}`),
        );
        assert.throws(
            () => assertTwinRegistryPages(
                ACTIVATION.replace(`indexer twin is \`${gate.registry}\``, 'indexer twin is `removed`'),
                FLAG_DAYS,
                tables,
            ),
            new RegExp(`does not pair ${gate.vm}`),
        );
        const mainnetThreshold = gate.thresholds.mainnet;
        if (mainnetThreshold !== null && mainnetThreshold < SENTINEL_FLOOR) {
            assert.throws(
                () => assertTwinRegistryPages(ACTIVATION, withMainnetRosterEntry(FLAG_DAYS, gate.registry), tables),
                new RegExp(`${gate.registry} has the wrong mainnet`),
            );
        }
        for (const network of ['mainnet', 'testnet']) {
            const roster = network === 'mainnet' ? mainnetUnarmedRoster(FLAG_DAYS) : unarmedRoster(FLAG_DAYS, network);
            if (!roster.has(gate.registry)) continue;
            const withoutGate = replaceUnarmedEntry(FLAG_DAYS, network, gate.registry);
            assert.throws(
                () => assertTwinRegistryPages(ACTIVATION, withoutGate, tables),
                new RegExp(`${gate.registry} has the wrong ${network}`),
            );
        }
    }
    const armed = tables.filter((gate) => gate.thresholds.testnet !== null
        && gate.thresholds.testnet > 0 && gate.thresholds.testnet < SENTINEL_FLOOR);
    assert.ok(armed.length > 0, 'no VM table arms testnet at an instant, so the stale-note guard has no subject');
    for (const gate of armed) {
        const start = ACTIVATION.indexOf(`\`${gate.marker}\``);
        const twin = `indexer twin is \`${gate.registry}\``;
        const end = ACTIVATION.indexOf(twin, start);
        assert.ok(start >= 0 && end > start, `${gate.vm} has no note in the xchain-vm row`);
        for (const stale of ['it is unarmed on mainnet and testnet, ', 'only regtest runs it, from genesis, and ',
            'it stays inert until the operator arms it, ']) {
            const page = ACTIVATION.slice(0, end) + stale + ACTIVATION.slice(end);
            assert.throws(() => assertTwinRegistryPages(page, FLAG_DAYS, tables),
                new RegExp(`calls ${gate.vm} off on testnet`));
        }
    }
    const future = sources.concat(
        'const FUTURE_METER_ACTIVATION = Object.seal({\nmainnet: null,\ntestnet: null,\nregtest: 0,\n});',
    );
    assert.throws(
        () => assertTwinRegistryPages(ACTIVATION, FLAG_DAYS, vmNetworkTables(future)),
        /omits FUTURE_METER_ACTIVATION/,
    );
});
