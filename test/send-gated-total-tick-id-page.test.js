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
const FLAG_DAYS = fs.readFileSync(path.join(ROOT, 'protocol', 'flag-days.md'), 'utf8');
const CONTENT = fs.readFileSync(path.join(ROOT, 'protocol', 'token-gated-content.md'), 'utf8');
const SEND = fs.readFileSync(path.join(ROOT, 'protocol', 'actions', 'send.md'), 'utf8');
const GATE = 'SEND_GATED_TOTAL_TICK_ID_ACTIVATION';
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

function thresholdSection(markdown) {
    const match = /### Unlock thresholds \(`GATE_MIN_AMOUNT`\)\n([\s\S]*?)(?=\n### )/.exec(markdown);
    assert.ok(match, 'token-gated-content.md is missing its unlock-threshold section');
    return match[1];
}

function assertTickIdTotalClaims(markdown) {
    const section = thresholdSection(markdown);
    assert.match(section, /\[`SEND_GATED_TOTAL_TICK_ID_ACTIVATION`\]\(\.\/flag-days\.md\)/);
    assert.match(section, /Before[\s\S]*summed per `DESTINATION` and literal `TICK` as written/);
    assert.match(section, /Once the gate is active[\s\S]*summed per `DESTINATION` and resolved `TICK_ID`/);
    assert.match(section, /different letter case or the `\^<tickid>` form[\s\S]*count together toward the threshold/);
    assert.match(section, /changes only whether the handoff is owed; it never changes which legs settle/);
}

test('the generated flag-day page lists the gated total gate as armed at genesis on mainnet and armed on testnet', () => {
    assert.ok(!mainnetUnarmedRoster(FLAG_DAYS).includes(`\`${GATE}\``),
        `${GATE} is listed in the mainnet unarmed roster`);
    assert.ok(!FLAG_DAYS.includes(`| \`${GATE}\` |`), `${GATE} has a mainnet instant row`);
    assert.ok(!unarmedRoster(FLAG_DAYS, 'testnet').includes(`\`${GATE}\``),
        `${GATE} is still in the testnet unarmed roster`);
});

test('the generated flag-day page is current with the indexer registry', { skip: noIndexer }, () => {
    assert.ok(gen.collectMainnetGenesis().some(({ gate }) => gate === GATE));
    assert.ok(!gen.collectMainnetUnarmed().some(({ gate }) => gate === GATE));
    assert.ok(!gen.collectTestnetUnarmed().some(({ gate }) => gate === GATE));
    // The registry row arms testnet at a real instant: off before it, on from it.
    const indexer = sibling('xchain-indexer', ['src/protocol_changes.js']);
    const row = require(path.join(indexer.root, 'src/protocol_changes.js'))
        .get(`send_gated_total_tick_id_activation.${GATE}`);
    assert.equal(row.mainnet, 0, `${GATE} mainnet slot ${row.mainnet}`);
    assert.ok(Number.isSafeInteger(row.testnet) && row.testnet > 1 && row.testnet < gen.SENTINEL_FLOOR,
        `${GATE} testnet slot ${row.testnet}`);
    assert.equal(FLAG_DAYS, gen.generate());
});

test('the token-gated content page defines the pre-gate and per-TICK_ID totals', () => {
    assertTickIdTotalClaims(CONTENT);
});

test('the page guard fails when a required total claim is removed', () => {
    for (const marker of [
        'SEND_GATED_TOTAL_TICK_ID_ACTIVATION',
        'literal `TICK` as written',
        'resolved `TICK_ID`',
        'different letter case or the `^<tickid>` form',
        'it never changes which legs settle',
    ]) {
        assert.throws(() => assertTickIdTotalClaims(CONTENT.replace(marker, 'removed')));
    }
});

// Check that the SEND spec's threshold rule names the gate and both ways of summing the total.
function assertSendPageTotalClaims(markdown) {
    const start = markdown.indexOf('The requirement is CONDITIONAL');
    assert.ok(start >= 0, 'send.md is missing its conditional handoff paragraph');
    const end = markdown.indexOf('```mermaid', start);
    assert.ok(end > start, 'send.md is missing the flowchart after its handoff rule');
    const rule = markdown.slice(start, end);
    assert.match(rule, /\[`SEND_GATED_TOTAL_TICK_ID_ACTIVATION`\]\(\.\.\/flag-days\.md\)/);
    assert.match(rule, /Before the gate is active[\s\S]*summed per `DESTINATION` and literal `TICK` as written/);
    assert.match(rule, /Once the gate is active[\s\S]*summed per `DESTINATION` and resolved `TICK_ID`/);
    assert.match(rule, /different letter case or the `\^<tickid>` form[\s\S]*count together toward the threshold/);
    assert.match(rule, /changes only whether the handoff is owed; it never changes which legs settle/);
}

test('the SEND spec qualifies its gated total by the gate, like the token-gated content page', () => {
    assertSendPageTotalClaims(SEND);
});

test('the SEND spec guard fails when a required total claim is removed', () => {
    for (const marker of [
        'SEND_GATED_TOTAL_TICK_ID_ACTIVATION',
        'literal `TICK` as written',
        'resolved `TICK_ID`',
        'different letter case or the `^<tickid>` form',
        'it never changes which legs settle',
    ]) {
        assert.throws(() => assertSendPageTotalClaims(SEND.replace(marker, 'removed')));
    }
});
