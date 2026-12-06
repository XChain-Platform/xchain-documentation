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
const EXPLORER = path.resolve(ROOT, '../xchain-explorer');
const REGISTRY = path.join(ROOT, 'protocol/error-codes.md');
const noExplorer = sibling('xchain-explorer').skip;

function jsFilesUnder(dir) {
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return [];
    const out = [];
    for (const name of fs.readdirSync(dir).sort()) {
        const file = path.join(dir, name);
        if (fs.statSync(file).isDirectory()) out.push(...jsFilesUnder(file));
        else if (name.endsWith('.js')) out.push(file);
    }
    return out;
}

function emittedWsCodes() {
    const wsDir = path.join(EXPLORER, 'src/ws');
    assert.ok(fs.existsSync(wsDir), 'src/ws is gone from xchain-explorer; repoint the WebSocket check');
    const found = new Map();
    for (const file of jsFilesUnder(wsDir)) {
        const source = fs.readFileSync(file, 'utf8');
        for (const match of source.matchAll(/sendError\([^,]+,\s*'([A-Z][A-Z0-9_]{2,})'|code:\s*'([A-Z][A-Z0-9_]{2,})'/g)) {
            const code = match[1] || match[2];
            if (!found.has(code)) found.set(code, path.relative(EXPLORER, file));
        }
    }
    return found;
}

test('the websocket.md Error Codes table matches the codes src/ws sends', { skip: noExplorer }, () => {
    const page = fs.readFileSync(path.join(ROOT, 'components/explorer/websocket.md'), 'utf8');
    const registry = fs.readFileSync(REGISTRY, 'utf8');
    const start = page.indexOf('\n## Error Codes\n');
    assert.ok(start >= 0, 'components/explorer/websocket.md lost its "## Error Codes" section');
    const table = page.slice(start + '\n## Error Codes\n'.length).split(/\n(?:## |---\n)/)[0];
    const rows = [...table.matchAll(/^\| `([A-Z][A-Z0-9_]+)` \|/gm)].map((match) => match[1]);
    const emitted = emittedWsCodes();

    assert.ok(emitted.size >= 8, `collected only ${emitted.size} codes from src/ws; the emit shape changed`);
    const missing = [...emitted].filter(([code]) => !rows.includes(code)).map(([code, where]) => `${code} (${where})`);
    const phantoms = rows.filter((code) => !emitted.has(code));
    assert.deepEqual({ missing, phantoms }, { missing: [], phantoms: [] },
        'websocket.md Error Codes must list exactly the codes the WebSocket server sends');
    assert.match(registry,
        /Errors on the Explorer WebSocket channel[^\n]*including[^\n]*`CATCH_UP_REORGED`[^\n]*websocket\.md#error-codes/,
        'the REST registry pointer must present WebSocket codes as examples and link the complete table');
});
