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
 *********************************************************************/

/*
 * Keeps the VM operations page's failure tables equal to what xchain-vm freezes.
 * The Error Classification table must carry one row per raw result prefix in
 * STATUS_ERROR_PREFIXES, its lead sentence must state that count, and the
 * Recorded execution status table must name every CONSENSUS_STATUS_TOKENS token.
 * The lists are read from the sibling source text, never typed here.
 */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { sibling } = require('../helpers/sibling_checkout.js');

const ROOT = path.resolve(__dirname, '..', '..');
const VM_RUNTIME_JS = path.resolve(ROOT, '../xchain-vm/src/consensus-runtime.js');
const OPERATIONS_PAGE = 'components/vm/operations.md';
const COUNT_WORDS = { 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };

const noVm = sibling('xchain-vm', [VM_RUNTIME_JS]).skip;

// Read a frozen string array `const NAME = Object.freeze([...])` out of the VM source.
function frozenList(src, name) {
    const m = new RegExp(`const ${name}\\s*=\\s*Object\\.freeze\\(\\[([^\\]]*)\\]`).exec(src);
    assert.ok(m, `${name} declaration not found in consensus-runtime.js; re-point this regex`);
    return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

// Return the text of one `## heading` or `### heading` section, up to the next heading of any level.
function section(md, heading) {
    const lines = md.split('\n');
    const start = lines.findIndex((l) => l.replace(/^#+\s*/, '') === heading && /^#{2,3} /.test(l));
    assert.ok(start >= 0, `${OPERATIONS_PAGE} has no "${heading}" section`);
    const rest = lines.slice(start + 1);
    const end = rest.findIndex((l) => /^#{1,3} /.test(l));
    return (end < 0 ? rest : rest.slice(0, end)).join('\n');
}

// List what the classification section gets wrong against the VM's prefix list.
function classificationProblems(text, prefixes) {
    const problems = [];
    const rows = text.split('\n').filter((l) => /^\| [^-|]/.test(l)).slice(1);
    const cells = rows.map((r) => r.split('|')[2] || '');
    for (const p of prefixes) {
        if (!cells.some((c) => c.includes('`' + p + ':')))
            problems.push(`no Result Prefix row for ${p}:`);
    }
    if (rows.length !== prefixes.length)
        problems.push(`table has ${rows.length} rows, VM freezes ${prefixes.length} prefixes`);
    const word = COUNT_WORDS[prefixes.length];
    if (!new RegExp(`into ${word} categories`).test(text))
        problems.push(`lead sentence does not say "into ${word} categories"`);
    return problems;
}

test('the Error Classification table has one row per VM result prefix', { skip: noVm }, () => {
    const prefixes = frozenList(fs.readFileSync(VM_RUNTIME_JS, 'utf8'), 'STATUS_ERROR_PREFIXES');
    const md = fs.readFileSync(path.join(ROOT, OPERATIONS_PAGE), 'utf8');
    assert.deepEqual(classificationProblems(section(md, 'Error Classification'), prefixes), []);
});

test('the Recorded execution status table names every consensus status token', { skip: noVm }, () => {
    const tokens = frozenList(fs.readFileSync(VM_RUNTIME_JS, 'utf8'), 'CONSENSUS_STATUS_TOKENS');
    const text = section(fs.readFileSync(path.join(ROOT, OPERATIONS_PAGE), 'utf8'), 'Recorded execution status');
    const missing = tokens.filter((t) => !text.includes('| `' + t + '` |'));
    assert.deepEqual(missing, []);
});

test('the classification check flags a table that drops a prefix row', () => {
    const table = 'The VM classifies execution failures into seven categories:\n\n'
        + '| Error Type | Result Prefix | Cause |\n|---|---|---|\n'
        + '| A | `revert: x` | c |\n| B | `error: x` | c |\n';
    const problems = classificationProblems(table, ['revert', 'out_of_resource', 'error']);
    assert.ok(problems.includes('no Result Prefix row for out_of_resource:'), problems.join('; '));
    assert.ok(problems.some((p) => p.startsWith('table has 2 rows')), problems.join('; '));
    assert.ok(problems.some((p) => p.includes('into three categories')), problems.join('; '));
});
