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
 * Keep the documented key-handoff transport aligned with the SDK wire form.
 ********************************************************************/

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { sibling } = require('../helpers/sibling_checkout.js');

const DOC_ROOT = path.join(__dirname, '..', '..');
const TOKEN_GATE = fs.readFileSync(path.join(DOC_ROOT, 'protocol', 'token-gated-content.md'), 'utf8');
const MESSAGE = fs.readFileSync(path.join(DOC_ROOT, 'protocol', 'actions', 'message.md'), 'utf8');
const SDK_FILE = 'src/actions/messaging/ecies.js';
const sdk = sibling('xchain-sdk', [SDK_FILE]);

test('key-handoff docs specify the hex transport and 62-byte envelope', () => {
    assert.doesNotMatch(TOKEN_GATE, /base64 transport|~61 bytes envelope/);
    assert.match(TOKEN_GATE, /ECIES envelope adds 62 bytes/);
    assert.match(TOKEN_GATE, /190 hex characters/);
    const transport = TOKEN_GATE.split('\n').find((line) => line.startsWith('- **Transport.**'));
    assert.match(transport, /lowercase hex encoding/);
    const messageRow = MESSAGE.split('\n').find((line) => line.includes('`ENCRYPTED_MESSAGE`'));
    assert.match(messageRow, /hex-encoded ciphertext/i);
});

test('SDK packs and emits the documented ECIES transport', { skip: sdk.skip }, () => {
    const source = fs.readFileSync(path.join(sdk.root, SDK_FILE), 'utf8');
    assert.match(source, /version\(1\) \+ ephemeralPubkey\(33\) \+ iv\(12\) \+ authTag\(16\) \+ encrypted/);
    assert.match(source, /ciphertext\.toString\('hex'\)/);
    assert.match(source, /Buffer\.from\(ciphertext, 'hex'\)/);
});
