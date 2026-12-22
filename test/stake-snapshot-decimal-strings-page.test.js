/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Copyright © 2025-2026 Dankest, LLC */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const gen = require('../bin/generate-flag-days.js');
const { sibling } = require('./helpers/sibling_checkout.js');

const ROOT = path.resolve(__dirname, '..');
const PAGE = fs.readFileSync(path.join(ROOT, 'protocol', 'flag-days.md'), 'utf8');
const GATE = 'STAKE_SNAPSHOT_DECIMAL_STRINGS';
const noIndexer = sibling('xchain-indexer', [gen.REGISTRY]).skip;

function unarmedRoster(markdown, network) {
    const match = new RegExp(
        `\\*\\*(?:One gate is|\\d+ gates are) UNARMED on ${network}\\*\\* \\(([^)]*)\\):`,
    ).exec(markdown);
    assert.ok(match, `flag-days.md is missing its ${network} unarmed roster`);
    return match[1];
}

// The mainnet unarmed roster, or '' when the page has none because no registry gate parks
// mainnet on the sentinel.
function mainnetUnarmedRoster(markdown) {
    return markdown.includes('UNARMED on mainnet**') ? unarmedRoster(markdown, 'mainnet') : '';
}

// The mainnet-genesis claim the page can make: the gate sits in no mainnet roster and has no
// mainnet instant row. A fixture that puts the gate back on a mainnet roster must fail.
function withMainnetRoster(markdown, gate) {
    if (markdown.includes('UNARMED on mainnet**'))
        return markdown.replace(/UNARMED on mainnet\*\* \(/, (head) => `${head}\`${gate}\`, `);
    const anchor = '\n\n**Testnet is genesis-active by default**';
    assert.ok(markdown.includes(anchor), 'flag-days.md is missing its testnet paragraph');
    return markdown.replace(anchor, `\n\n**One gate is UNARMED on mainnet** (\`${gate}\`): fixture.${anchor}`);
}

function testnetArmsNote(markdown) {
    const match = /(?:One gate is|\d+ gates are) the exception: ([^\n]*)/.exec(markdown);
    assert.ok(match, 'flag-days.md is missing its testnet exceptions note');
    return match[1];
}

// Mainnet runs the gate from genesis and a release cut armed it on testnet: it is in no
// mainnet roster and has no mainnet instant row, is named among the testnet arms, and is
// gone from the testnet unarmed roster.
function assertGateGenesisOnMainnetArmedOnTestnet(markdown) {
    assert.ok(!mainnetUnarmedRoster(markdown).includes(`\`${GATE}\``),
        `${GATE} is listed in the mainnet unarmed roster`);
    assert.ok(!markdown.includes(`| \`${GATE}\` |`), `${GATE} has a mainnet instant row`);
    assert.ok(testnetArmsNote(markdown).includes(`\`${GATE}\` arms testnet at`),
        `${GATE} is missing from the testnet arms`);
    assert.ok(!unarmedRoster(markdown, 'testnet').includes(`\`${GATE}\``),
        `${GATE} is still in the testnet unarmed roster`);
}

test('the generated flag-day page lists the stake snapshot decimal-string gate as armed at genesis on mainnet and armed on testnet', () => {
    assertGateGenesisOnMainnetArmedOnTestnet(PAGE);
});

test('the generated flag-day page is current with the indexer registry', { skip: noIndexer }, () => {
    assert.ok(gen.collectMainnetGenesis().some(({ gate }) => gate === GATE));
    assert.ok(!gen.collectMainnetUnarmed().some(({ gate }) => gate === GATE));
    assert.ok(!gen.collectTestnetUnarmed().some(({ gate }) => gate === GATE));
    assert.ok(gen.collectTestnetArms().some(({ gate, time }) => gate === GATE && time > 1));
    assert.equal(PAGE, gen.generate());
});

test('the page guard fails when a mainnet unarmed entry returns or the testnet arm is removed', () => {
    assert.throws(
        () => assertGateGenesisOnMainnetArmedOnTestnet(withMainnetRoster(PAGE, GATE)),
        new RegExp(`${GATE} is listed in the mainnet unarmed roster`),
    );
    const note = testnetArmsNote(PAGE);
    assert.throws(
        () => assertGateGenesisOnMainnetArmedOnTestnet(PAGE.replace(note, note.replace(`\`${GATE}\` arms`, '`removed` arms'))),
        new RegExp(`${GATE} is missing from the testnet arms`),
    );
});
