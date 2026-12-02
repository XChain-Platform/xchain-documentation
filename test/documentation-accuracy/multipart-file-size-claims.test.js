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
 * Keep user-facing multipart limits aligned with carrier capacity.
 ********************************************************************/

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { sibling } = require('../helpers/sibling_checkout.js');

const DOC_ROOT = path.join(__dirname, '..', '..');
const PAGES = [
    'user-guide/faq.md',
    'user-guide/use-cases.md',
    'components/wallet/features.md',
    'components/explorer/api.md',
];
const LIMITS_FILE = 'packages/core/src/flows/fileSizeLimits.js';
const wallet = sibling('xchain-wallet', [LIMITS_FILE]);

function assertPracticalLimits(text) {
    assert.doesNotMatch(text, /about 262 GB/);
    assert.match(text, /about 25\.5 GB/);
    assert.match(text, /about 531 MB/);
}

function exportedNumber(source, name) {
    const match = new RegExp(`export const ${name} = ([0-9_]+);`).exec(source);
    assert.ok(match, `${name} declaration is missing`);
    return Number(match[1].replaceAll('_', ''));
}

test('multipart documentation states practical carrier limits', () => {
    for (const relative of PAGES) {
        assertPracticalLimits(fs.readFileSync(path.join(DOC_ROOT, relative), 'utf8'));
    }
});

test('multipart limit guard rejects the former wire-ceiling claim', () => {
    assert.throws(() => assertPracticalLimits('A file can reach about 262 GB.'), /about 262 GB/);
});

test('published multipart limits follow wallet capacities', { skip: wallet.skip }, () => {
    const source = fs.readFileSync(path.join(wallet.root, LIMITS_FILE), 'utf8');
    const parts = exportedNumber(source, 'MULTIPART_FILE_MAX_PARTS');
    const envelope = exportedNumber(source, 'MULTIPART_ENVELOPE_PART_CAPACITY');
    const standard = exportedNumber(source, 'MULTIPART_STANDARD_PART_CAPACITY');
    assert.equal(Math.floor(parts * envelope / 100_000_000) / 10, 25.5);
    assert.equal(Math.floor(parts * standard / 1_000_000), 531);
});
