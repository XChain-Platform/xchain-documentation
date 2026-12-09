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
const { execFileSync } = require('node:child_process');

const { moduleExists, readModuleSource } = require('../lib/indexer-source.js');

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

    assert.equal(readModuleSource(entry, modules), 'entry\na\nm\nz');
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

    assert.equal(readModuleSource(entry, modules), 'entry');
});

test('refuses an entry path containing a parent-directory segment', () => {
    const { root, modules } = freshTree();
    const outside = path.join(root, 'outside.js');
    const escaped = modules + '/../outside.js';
    fs.writeFileSync(outside, 'outside');

    assert.throws(() => readModuleSource(escaped, root), (error) => {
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

    assert.throws(() => readModuleSource(entry, modules), (error) => {
        assert.match(error.message, /indexer module path/);
        assert.ok(error.message.includes(entry));
        assert.ok(error.message.includes(fs.realpathSync(outside)));
        return true;
    });
});

test('refuses a leading parent path outside the allowed base', () => {
    const { root, modules } = freshTree();
    fs.writeFileSync(path.join(root, 'outside.js'), 'outside');

    assert.throws(() => readModuleSource('../outside.js', modules), /indexer module path leaves allowed base/);
    assert.throws(() => readModuleSource('../../../../../../../../etc/hosts', modules),
        /indexer module path leaves allowed base/);
});

test('refuses an absolute path outside the allowed base', () => {
    const { root, modules } = freshTree();
    const outside = path.join(root, 'outside.js');
    fs.writeFileSync(outside, 'outside');

    assert.throws(() => readModuleSource(outside, modules), /indexer module path leaves allowed base/);
    assert.throws(() => readModuleSource('/etc/hosts', modules), /indexer module path leaves allowed base/);
});

test('refuses an entry that is a symbolic link out of the allowed base', () => {
    const { root, modules } = freshTree();
    const outside = path.join(root, 'outside.js');
    fs.writeFileSync(outside, 'outside');
    fs.symlinkSync(outside, path.join(modules, 'linked-entry.js'));

    assert.throws(() => readModuleSource(path.join(modules, 'linked-entry.js'), modules),
        /indexer module path leaves allowed base/);
});

test('refuses a directory spelling whose index.js sits out of the allowed base', () => {
    const { root, modules } = freshTree();
    const outside = path.join(root, 'outside-dir');
    fs.mkdirSync(outside);
    fs.writeFileSync(path.join(outside, 'index.js'), 'outside');
    fs.symlinkSync(outside, path.join(modules, 'linked-dir'));

    assert.throws(() => readModuleSource(path.join(modules, 'linked-dir.js'), modules),
        /indexer module path leaves allowed base/);
});

test('reads a relative entry against the allowed base, not the process directory', () => {
    const { modules } = freshTree();
    fs.mkdirSync(path.join(modules, 'dir'));
    fs.writeFileSync(path.join(modules, 'dir', 'index.js'), 'directory entry');

    assert.equal(readModuleSource('dir.js', modules), 'directory entry');
});

test('refuses a call that names no allowed base', () => {
    const { modules } = freshTree();
    const entry = path.join(modules, 'plain.js');
    fs.writeFileSync(entry, 'plain');

    assert.throws(() => readModuleSource(entry), TypeError);
    assert.throws(() => moduleExists(entry, ''), TypeError);
});

test('loads and probes as absent with no sibling checkout beside it', () => {
    const { root } = freshTree();
    const lib = path.join(root, 'xchain-documentation', 'lib');
    fs.mkdirSync(lib, { recursive: true });
    fs.copyFileSync(path.join(__dirname, '..', 'lib', 'indexer-source.js'), path.join(lib, 'indexer-source.js'));
    const indexer = path.join(root, 'xchain-indexer', 'src');
    const probe = `const m = require(${JSON.stringify(path.join(lib, 'indexer-source.js'))});`
        + `process.stdout.write(String(m.moduleExists(${JSON.stringify(path.join(indexer, 'actions', 'send.js'))},`
        + ` ${JSON.stringify(indexer)})));`;

    assert.equal(execFileSync(process.execPath, ['-e', probe], { encoding: 'utf8' }), 'false');
});
