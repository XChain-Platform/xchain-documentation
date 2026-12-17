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
 ********************************************************************/

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');

function read(relativePath) {
    return fs.readFileSync(path.join(ROOT, relativePath), 'utf8').replace(/\s+/g, ' ');
}

// Summary pages stay short and send readers to the canonical ISSUE section instead of
// duplicating activation heights and slowly drifting away from the protocol rule.
const SUMMARY_LINKS = {
    'user-guide/creating-tokens.md': '../protocol/actions/issue.md#token-name-rules',
    'concepts/tokens.md': '../protocol/actions/issue.md#token-name-rules',
    'getting-started/key-terms.md': '../protocol/actions/issue.md#token-name-rules',
    'protocol/actions/README.md': './issue.md#token-name-rules',
    'components/sdk/actions.md': '../../protocol/actions/issue.md#token-name-rules',
    'components/indexer/configuration.md': '../../protocol/actions/issue.md#token-name-rules',
    'whitepaper.md': './protocol/actions/issue.md#token-name-rules',
};

test('every ticker summary links the canonical ISSUE token-name rules', () => {
    const bad = [];
    for (const [rel, link] of Object.entries(SUMMARY_LINKS)) {
        const md = read(rel);
        if (!md.includes(`](${link})`)) bad.push(`${rel} does not link ${link}`);
    }
    assert.deepStrictEqual(bad, [], bad.join('\n'));
});

test('the canonical ISSUE section states every token-name rule', () => {
    const issue = read('protocol/actions/issue.md');
    for (const phrase of [
        '1 to 250 characters',
        'invalid: TICK (length)',
        'creation-only rule',
        'full name is measured',
        'immediate parent must already exist and be owned by the creator',
        'compact `^id` reference',
        '`BTC`, `LTC`, `DOGE`, and `XCHAIN`',
        'invalid: TICK (reserved)',
        'reserved root cannot be created as a parent',
    ]) assert.ok(issue.includes(phrase), `protocol/actions/issue.md is missing "${phrase}"`);
});

test('the ISSUE spec points at constants.js, not flag-days.md, for the reserved-root list', () => {
    const issue = read('protocol/actions/issue.md');
    assert.ok(!issue.includes('[Flag-Day Values](../flag-days.md) for the exact list'),
        'protocol/actions/issue.md sends readers to flag-days.md for a list that page does not hold');
    assert.ok(issue.includes('`RESERVED_FUTURE_ROOTS` in [`protocol/constants.js`](../constants.js)'),
        'protocol/actions/issue.md must point the exact reserved-root list at constants.js');
});

// flag-days.md is generated and lists a gate with no mainnet date only as a bare name in
// its index, so a link there cannot tell a reader where this gate is active. Pages state
// the status themselves, and the status words are tied to protocol/constants.js below.
const GATE_LINK_PAGES = ['protocol/actions/issue.md'];

/** Paragraphs and bullets with hard wraps flattened; tables and headings are dropped. */
function paragraphs(markdown) {
    return markdown
        .split(/\n\s*\n|\n(?=\s*- )/)
        .map((block) => block.split('\n').filter((l) => !/^\s*[|#]/.test(l)).join(' ').trim())
        .filter(Boolean);
}

test('no page sends a reader to flag-days.md for a gate that page holds no status for', () => {
    const flagDays = fs.readFileSync(path.join(ROOT, 'protocol/flag-days.md'), 'utf8');
    const mentions = flagDays.split('\n').filter((l) => l.includes('TICK_NAMESPACE_ACTIVATION'));
    assert.ok(mentions.length >= 1, 'protocol/flag-days.md no longer names TICK_NAMESPACE_ACTIVATION at all');
    const indexOnly = mentions.every((l) => l.trim() === '- `TICK_NAMESPACE_ACTIVATION`');
    if (!indexOnly) return;
    const bad = [];
    for (const rel of GATE_LINK_PAGES) {
        const md = fs.readFileSync(path.join(ROOT, rel), 'utf8');
        for (const para of paragraphs(md)) {
            if (para.includes('TICK_NAMESPACE_ACTIVATION') && /flag-days\.md\)/.test(para)) bad.push(`${rel}: ${para.slice(0, 160)}`);
        }
    }
    assert.deepStrictEqual(bad, [], bad.join('\n'));
});

test('the canonical ISSUE section states every per-chain TICK_NAMESPACE_ACTIVATION height', () => {
    const { TICK_NAMESPACE_ACTIVATION: gate } = require(path.join(ROOT, 'protocol', 'constants.js'));
    assert.ok(gate && typeof gate === 'object', 'protocol/constants.js no longer exports TICK_NAMESPACE_ACTIVATION');
    const expected = {
        'BTC:mainnet': 980201,
        'LTC:mainnet': 3120001,
        'DOGE:mainnet': 6498501,
        'BTC:testnet': 154567,
        'LTC:testnet': 4903068,
        'DOGE:testnet': 67951140,
        regtest: 0,
    };
    for (const [key, value] of Object.entries(expected)) {
        assert.equal(gate[key], value, `${key} TICK_NAMESPACE_ACTIVATION moved`);
    }
    const issue = read('protocol/actions/issue.md');
    const documented = {
        'BTC:mainnet': 'BTC mainnet block `980201`',
        'LTC:mainnet': 'LTC mainnet block `3120001`',
        'DOGE:mainnet': 'DOGE mainnet block `6498501`',
        'BTC:testnet': 'BTC testnet block `154567`',
        'LTC:testnet': 'LTC testnet block `4903068`',
        'DOGE:testnet': 'DOGE testnet block `67951140`',
        regtest: 'regtest activates at block `0`',
    };
    const bad = [];
    for (const [key, phrase] of Object.entries(documented)) {
        if (!issue.includes(phrase)) bad.push(`protocol/actions/issue.md does not state ${key} as ${expected[key]}`);
    }
    assert.deepStrictEqual(bad, [], bad.join('\n'));
});

test('the user guide says a ticker cannot start with a caret', () => {
    const guide = read('user-guide/creating-tokens.md');
    assert.match(guide, /caret \(`\^`\)[^.]*first character/,
        'user-guide/creating-tokens.md lists `^` as allowed without saying it cannot start a name');
});
