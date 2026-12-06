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

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const { sibling } = require('./helpers/sibling_checkout.js');

const ROOT = path.resolve(__dirname, '..');
const ROUTES = path.resolve(ROOT, '../xchain-explorer/src/http/connect_demo_routes.js');
const REGISTRY = path.join(ROOT, 'protocol/error-codes.md');
const noExplorer = sibling('xchain-explorer').skip;

function emittedCodes(source) {
    const codes = new Map();
    const pattern = /res\.status\(([0-9]{3})\)\.json\(\{[^\n]*\bcode:\s*'([A-Z][A-Z0-9_]*)'/g;
    for (const match of source.matchAll(pattern)) {
        const status = Number(match[1]);
        const existing = codes.get(match[2]);
        assert.ok(existing === undefined || existing === status,
            `${match[2]} is emitted with conflicting statuses`);
        codes.set(match[2], status);
    }
    return codes;
}

function registryRows(page) {
    const start = page.indexOf('## Explorer REST API');
    const end = page.indexOf('\n## ', start + 1);
    assert.ok(start >= 0 && end > start, 'Explorer REST registry section is missing');
    const rows = new Map();
    const pattern = /^\| `([A-Z][A-Z0-9_]*)` \| ([0-9]{3})(?:[^|]*) \|/gm;
    for (const match of page.slice(start, end).matchAll(pattern))
        rows.set(match[1], Number(match[2]));
    return rows;
}

function missingCodes(emitted, rows) {
    return [...emitted].filter(([code, status]) => rows.get(code) !== status).map(([code]) => code);
}

test('connect-demo error codes stay in the Explorer REST registry', { skip: noExplorer }, () => {
    const source = fs.readFileSync(ROUTES, 'utf8');
    const page = fs.readFileSync(REGISTRY, 'utf8');
    const emitted = emittedCodes(source);
    const rows = registryRows(page);

    assert.ok(emitted.size >= 4, `collected only ${emitted.size} connect-demo codes`);
    assert.deepEqual(missingCodes(emitted, rows), []);
    for (const [code, status] of emitted) {
        assert.equal(rows.get(code), status, `${code} must be registered with HTTP ${status}`);
        const dropped = page.replace(new RegExp('^\\| `' + code + '` \\|.*\\n', 'm'), '');
        assert.notEqual(dropped, page, `falsification fixture did not drop ${code}`);
        assert.deepEqual(missingCodes(emitted, registryRows(dropped)), [code]);
    }
});
