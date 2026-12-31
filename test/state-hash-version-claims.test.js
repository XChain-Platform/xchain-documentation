/*********************************************************************
 *
 * Copyright © 2026 Dankest, LLC
 * Based on XChain Platform by Dankest, LLC
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * This file is part of XChain Platform. Licensed under the GNU Affero
 * General Public License v3.0 or later; see LICENSE.md.
 *
 *********************************************************************
 *
 * State hash version claims.
 *
 * WHY. The state hash preimage folds in `state_hash_version`, so a follower
 * built from a page that names the wrong version computes a different digest
 * and halts. The reference implementation's gate registry is the source.
 */
'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('the block-hashes page names the reference implementation STATE_HASH_VERSION', () => {
    const registry = read('protocol/reference-impl/consensus/gate_registry/shared_rows_3.js');
    const m = registry.match(/addGate\('stateHash\.STATE_HASH_VERSION', 'constant', (\d+)\)/);
    assert.ok(m, 'the reference implementation no longer registers stateHash.STATE_HASH_VERSION');
    const version = m[1];
    // The whitepaper names no version; one that comes back must be the right one.
    const paper = read('whitepaper.md');
    for (const [, named] of paper.matchAll(/state_hash_version\W+(\d+)/gi))
        assert.equal(named, version, 'whitepaper.md names a different STATE_HASH_VERSION than the reference implementation');
    assert.match(paper, /fourth fingerprint covers entries whose status can change later[\s\S]*\(\.\/concepts\/block-hashes\.md\)/,
        'the whitepaper no longer describes the state hash and links the page that defines it');
    const hashes = read('concepts/block-hashes.md').match(/`state_hash_version` field \(currently `(\d+)`/);
    assert.ok(hashes, 'concepts/block-hashes.md no longer states the current state_hash_version');
    assert.equal(hashes[1], version, 'concepts/block-hashes.md names a different state_hash_version than the reference implementation');
});
