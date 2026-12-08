/*********************************************************************
 *
 * Copyright © 2025-2026 Dankest, LLC
 * Based on XChain Platform by Dankest, LLC - https://dankest.llc
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * This file is part of XChain Platform. Licensed under the GNU Affero
 * General Public License v3.0 or later; see LICENSE.md. A commercial
 * license (without AGPL source-disclosure terms) is available -
 * contact legal@dankest.llc.
 *
 **********************************************************************/
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { readModuleSource } = require('../lib/indexer-source.js');

function freshTree() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'xchain-doc-indexer-source-'));
    const modules = path.join(root, 'modules');
    fs.mkdirSync(modules);
    return { root, modules };
}

test('reads a normal split module with its entry first and sorted parts', () => {
    const { modules } = freshTree();
    const entry = path.join(modules, 'normal.js');
    const parts = path.join(modules, 'normal');
    fs.writeFileSync(entry, 'entry');
    fs.mkdirSync(path.join(parts, 'nested'), { recursive: true });
    fs.writeFileSync(path.join(parts, 'z.js'), 'z');
    fs.writeFileSync(path.join(parts, 'a.js'), 'a');
    fs.writeFileSync(path.join(parts, 'nested', 'm.js'), 'm');

    assert.equal(readModuleSource(entry), 'entry\na\nm\nz');
});

test('skips a symbolic link to a JavaScript file under the part directory', () => {
    const { root, modules } = freshTree();
    const entry = path.join(modules, 'linked-file.js');
    const parts = path.join(modules, 'linked-file');
    const outside = path.join(root, 'outside.js');
    fs.writeFileSync(entry, 'entry');
    fs.mkdirSync(parts);
    fs.writeFileSync(outside, 'outside');
    fs.symlinkSync(outside, path.join(parts, 'linked.js'));

    assert.equal(readModuleSource(entry), 'entry');
});

test('refuses an entry path containing a parent-directory segment', () => {
    const { root, modules } = freshTree();
    const outside = path.join(root, 'outside.js');
    const escaped = modules + '/../outside.js';
    fs.writeFileSync(outside, 'outside');

    assert.throws(() => readModuleSource(escaped), (error) => {
        assert.match(error.message, /indexer module path/);
        assert.ok(error.message.includes(escaped));
        assert.ok(error.message.includes(path.normalize(escaped)));
        return true;
    });
});

test('refuses a part directory resolving outside the entry directory', () => {
    const { root, modules } = freshTree();
    const entry = path.join(modules, 'linked-parts.js');
    const outside = path.join(root, 'outside-parts');
    fs.writeFileSync(entry, 'entry');
    fs.mkdirSync(outside);
    fs.writeFileSync(path.join(outside, 'part.js'), 'outside');
    fs.symlinkSync(outside, path.join(modules, 'linked-parts'));

    assert.throws(() => readModuleSource(entry), (error) => {
        assert.match(error.message, /indexer module path/);
        assert.ok(error.message.includes(entry));
        assert.ok(error.message.includes(fs.realpathSync(outside)));
        return true;
    });
});
