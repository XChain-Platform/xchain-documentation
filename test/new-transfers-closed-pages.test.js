/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Copyright © 2025–2026 Dankest, LLC */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const read = rel => fs.readFileSync(path.resolve(__dirname, '..', rel), 'utf8');

// Every page that explains sending a token to another chain states the closure and the way home.
const PAGES = [
    'README.md',
    'components/sdk/actions.md',
    'concepts/actions.md',
    'concepts/metalayer.md',
    'concepts/scope-and-non-goals.md',
    'concepts/token-bridge.md',
    'getting-started/key-terms.md',
    'getting-started/overview.md',
    'getting-started/what-is-xchain.md',
    'protocol/README.md',
    'protocol/actions/README.md',
    'protocol/actions/xbridge.md',
    'protocol/token-bridge.md',
    'protocol/xchain-bridge.md',
    'user-guide/cross-chain.md',
    'whitepaper.md',
];

test('bridge pages say that new transfers are closed and the way back is open', () => {
    for (const rel of PAGES) {
        const text = read(rel);
        assert.match(text, /new\s+transfers\s+to\s+another\s+chain\s+are\s+closed\s+on\s+mainnet\s+and\s+testnet/i, rel);
        assert.match(text, /tokens\s+that\s+are\s+already\s+on\s+another\s+chain\s+can\s+be\s+sent\s+back/i, rel);
    }
});

test('the action page names the refused and the open versions', () => {
    const page = read('protocol/actions/xbridge.md');
    const section = page.slice(page.indexOf('## New transfers are closed'), page.indexOf('## PARAMS'));
    assert.match(section, /Refused:\*\* a new lock, version `0` or `3`/);
    assert.match(section, /Open:\*\* the way home, version `1` for XCHAIN and version `4`/);
    assert.match(section, /Regtest never closes/);
});
