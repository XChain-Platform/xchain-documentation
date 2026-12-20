/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Copyright © 2025–2026 Dankest, LLC */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const constants = require('../protocol/constants.js');
const gateRegistry = require('../protocol/reference-impl/consensus/gate_registry.js');

function page(relativePath) {
    return fs.readFileSync(path.resolve(__dirname, '..', relativePath), 'utf8');
}

function section(markdown, heading, nextLevel = '##') {
    const start = markdown.indexOf(heading);
    assert.notEqual(start, -1, `missing heading: ${heading}`);
    const next = markdown.indexOf(`\n${nextLevel} `, start + heading.length);
    return markdown.slice(start, next === -1 ? markdown.length : next);
}

function rowRootHeights(markdown) {
    const gate = section(markdown, '## ANCHOR row-root height gate');
    const rows = new Map();
    for (const line of gate.split('\n')) {
        const match = line.match(/^\| `([^`]+)` \| `([0-9]+)` \|$/);
        if (match) rows.set(match[1], Number(match[2]));
    }
    return rows;
}

test('ANCHOR v3 documents the gated archive form-2 wire exactly', () => {
    const anchor = page('protocol/actions/anchor.md');
    const formats = section(anchor, '## Formats');
    assert.match(
        formats,
        /ARCHIVE_COUNT\n      \|WRAPPER_SECTION_INDEX\|MATCH_BATCH_SEQ\|MATCH_COUNT\|BATCH_CRC32\|TOTAL_CHUNKS\|ARCHIVE_B64[^\n]+ARCHIVE_COUNT is 1\)\n      \|WRAPPER_SECTION_INDEX\|MATCH_BATCH_SEQ\|ROW_COUNT\|MATCH_COUNT\|ROW_ROOT[^\n]+ARCHIVE_COUNT is 2\)/,
    );
    assert.match(anchor, /Form 2 carries `ROW_COUNT`, `MATCH_COUNT` and `ROW_ROOT`, but no `BATCH_CRC32`,\n  `TOTAL_CHUNKS`, `BODY_SHA256` or `ARCHIVE_B64`/);
    assert.match(anchor, /XCAROOT1\|MATCH_BATCH_SEQ\|ROW_COUNT\|MATCH_COUNT\|ROW_ROOT/);
});

test('Purpose 2 makes off-chain rows independently provable and states availability limits', () => {
    const purpose = section(page('protocol/actions/anchor.md'), '## Purpose');
    assert.match(purpose, /\*\*Provable off-chain rows\.\*\*/);
    assert.match(purpose, /hub, indexer mirror, explorer or user proves itself against the chain commitment/);
    assert.match(purpose, /recovery trusts no row source/);
    assert.match(purpose, /cannot recreate bytes that every off-chain holder lost/);

    const weakened = purpose.replace('proves itself against the chain commitment', 'is trusted');
    assert.doesNotMatch(weakened, /proves itself against the chain commitment/);
});

const PUBLIC_ROW_ROOT_KEYS = [
    'BTC:mainnet', 'LTC:mainnet', 'DOGE:mainnet',
    'BTC:testnet', 'LTC:testnet', 'DOGE:testnet',
];

// The gate heights are provisional and re-sized at the cut, so no page or test pins a literal:
// protocol/constants.js is the one place a height is written and the rest is read from it.
test('the row-root gate table carries every public height from the canonical constant', () => {
    const flags = page('protocol/flag-days.md');
    const map = constants.ANCHOR_ROW_ROOT_ACTIVATION;
    const expected = new Map(PUBLIC_ROW_ROOT_KEYS.map((key) => [key, map[key]]));
    for (const [key, height] of expected) {
        assert.ok(Number.isSafeInteger(height) && height > 0, `${key} must be a positive height`);
    }
    assert.deepEqual(rowRootHeights(flags), expected);
    assert.equal(map.mainnet, 9999999999);
    assert.equal(map.testnet, 9999999999);
    assert.equal(map.regtest, null);
    assert.match(flags, /`mainnet` fallback \| UNARMED/);
    assert.match(flags, /`testnet` fallback \| UNARMED/);
    assert.match(flags, /`regtest` \| UNPINNED; arm with `XC_ANCHOR_ROW_ROOT_REGTEST_ACTIVATION`/);
});

test('the reference registry row holds the same public heights as the canonical constant', () => {
    const twin = gateRegistry.get('anchor_row_root_activation.ANCHOR_ROW_ROOT_ACTIVATION');
    for (const key of PUBLIC_ROW_ROOT_KEYS) {
        assert.equal(twin[key], constants.ANCHOR_ROW_ROOT_ACTIVATION[key], `${key} registry height drifted from constants.js`);
    }
});

test('no page or test writes a row-root gate height literal outside its three homes', () => {
    const literals = PUBLIC_ROW_ROOT_KEYS.map((key) => String(constants.ANCHOR_ROW_ROOT_ACTIVATION[key]));
    const homes = new Set([
        'protocol/constants.js',
        'protocol/flag-days.md',
        'protocol/reference-impl/consensus/gate_registry/shared_rows_5.js',
    ]);
    const walk = (dir) => fs.readdirSync(path.resolve(__dirname, '..', dir), { withFileTypes: true })
        .flatMap((entry) => {
            const rel = path.join(dir, entry.name);
            if (entry.isDirectory()) return walk(rel);
            return /\.(md|js|json)$/.test(entry.name) ? [rel] : [];
        });
    const offenders = [];
    for (const rel of [...walk('protocol'), ...walk('components'), ...walk('test')]) {
        if (homes.has(rel)) continue;
        const text = page(rel);
        for (const literal of literals) {
            if (new RegExp(`(^|[^0-9])${literal}([^0-9]|$)`).test(text)) offenders.push(`${rel}: ${literal}`);
        }
    }
    assert.deepEqual(offenders, []);
});

test('activation prose pins both consensus planes and history behavior', () => {
    const anchor = page('protocol/actions/anchor.md');
    const activation = section(anchor, '### Row-root activation (`ANCHOR_ROW_ROOT_ACTIVATION`)', '###');
    assert.match(activation, /mined DOGE `BLOCK_INDEX`/);
    assert.match(activation, /wire's BTC `SNAPSHOT_BLOCK`/);
    assert.match(activation, /at least 30 blocks beyond/);
    assert.match(activation, /Before activation, form 2 is `invalid: ARCHIVE_COUNT`/);
    assert.match(activation, /Historical form 1 and\nversions 1 and 2 remain valid forever/);
    assert.match(activation, /there is no chunked fallback/);
});

test('recovery requires proved source rows and fails loudly when none survive', () => {
    const recovery = section(page('protocol/actions/anchor.md'), '## Recovery procedure (full-parse)');
    assert.match(recovery, /`--row-source` is repeatable/);
    assert.match(recovery, /requires the body count and root to equal\n   the chain's `ROW_COUNT` and `ROW_ROOT`/);
    assert.match(recovery, /`matches\.length == MATCH_COUNT`/);
    assert.match(recovery, /`FAILED: rows unavailable`/);
    assert.match(recovery, /never skipped silently/);
});

test('COLLECT and hub operations describe one reward and quarantine recovery', () => {
    const collect = page('protocol/actions/collect.md');
    const operations = page('components/hub/operations.md');
    assert.match(collect, /form-2 row-root archive still derives exactly this one `anchor_bundle` reward/);
    assert.match(collect, /never an additional `anchor_archive` reward/);
    assert.match(operations, /GET \/anchor\/quarantine/);
    assert.match(operations, /reverified every 6 hours/);
    assert.match(operations, /Good\n  rows selected in the same cycle continue to publish/);
    assert.match(operations, /`ARCHIVE_COUNT` 0 with checkpoints continuing/);
});
