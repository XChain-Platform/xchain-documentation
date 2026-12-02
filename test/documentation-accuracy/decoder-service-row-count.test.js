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
 * Keep the decoder service summary aligned with its authoritative table.
 ********************************************************************/

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const PAGE = fs.readFileSync(
    path.join(__dirname, '..', '..', 'protocol', 'protocol-activation.md'),
    'utf8',
);
const NUMBER_WORDS = [
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
    'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
    'seventeen', 'eighteen', 'nineteen', 'twenty',
];

function decoderSection(page) {
    const heading = '## Decoder-carried gates\n';
    const start = page.indexOf(heading);
    assert.notEqual(start, -1, 'Decoder-carried gates section is missing');
    const tail = page.slice(start + heading.length);
    const next = tail.search(/^## /m);
    const text = next === -1 ? tail : tail.slice(0, next);
    const rows = text.split('\n').filter((line) => line.startsWith('| **'));
    assert.ok(rows.length >= 10, `decoder table parse found only ${rows.length} rows`);
    return { text, rows };
}

function statedNumbers(row) {
    const found = new Set([...row.matchAll(/\b(?:\d+|[a-z]+)\b/gi)].map((m) => {
        const token = m[0].toLowerCase();
        return /^\d+$/.test(token) ? Number(token) : NUMBER_WORDS.indexOf(token);
    }).filter((value) => value >= 0));
    return found;
}

function assertRowMatches(row, section) {
    const numbers = statedNumbers(row);
    assert.ok(numbers.has(section.rows.length),
        `decoder service row does not state its ${section.rows.length}-gate count`);
    const identifiers = row.match(/[A-Z][A-Z0-9_]*_ACTIVATION/g) || [];
    for (const identifier of identifiers) {
        assert.match(section.text, new RegExp(`\\b${identifier}\\b`));
    }
    const blockTime = section.rows.filter((line) => /\| block time \|/.test(line)).length;
    const localHeight = section.rows.filter((line) => /\| per-chain \*\*local height\*\* \|/.test(line)).length;
    assert.ok(numbers.has(blockTime), `decoder service row omits the ${blockTime} block-time gates`);
    assert.ok(numbers.has(localHeight), `decoder service row omits the ${localHeight} local-height gates`);
}

test('decoder service summary matches the decoder-carried gate table', () => {
    const section = decoderSection(PAGE);
    const row = PAGE.split('\n').find((line) => line.startsWith('| `xchain-decoder` |'));
    assert.ok(row, 'xchain-decoder service row is missing');
    assertRowMatches(row, section);
});

test('decoder service count guard rejects the former six-map summary', () => {
    const oldRow = '| `xchain-decoder` | the six activation maps consumed in the decoder parse path |';
    assert.throws(() => assertRowMatches(oldRow, decoderSection(PAGE)), /13-gate count/);
});
