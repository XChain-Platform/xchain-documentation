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
 **********************************************************************
 *
 * Reads one xchain-indexer module's SOURCE TEXT the way the indexer lays it out.
 *
 * WHY. The indexer splits a long module without moving its require path. The
 * entry stays at `<name>.js` and its body moves into parts under a sibling
 * directory `<name>/`; a directory module keeps `<dir>/index.js` and puts its
 * parts beside it. A check that reads the entry alone goes red when the text it
 * wants moved into a part, and goes BLIND when it asserts the text is ABSENT,
 * because what it must not find now sits in a file it never opens.
 *
 * WHAT. The entry followed by every `.js` file under its part directory, at any
 * depth, in sorted order. Only a directory spelled exactly as the entry's own
 * name, in the entry's own directory, counts, so a look-alike or a same-named
 * directory elsewhere is never read. On a tree where the module was never split
 * that directory does not exist and the read is the entry alone, unchanged.
 */
'use strict';

const fs = require('fs');
const path = require('path');

/** Is `target` at or under `base`? Both must already be absolute and in the same spelling. */
function isWithin(base, target) {
    const relative = path.relative(base, target);
    return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

/** Refuse a call that names no base, so no caller is confined to a guessed root. */
function requireBase(allowedBase) {
    if (typeof allowedBase !== 'string' || allowedBase === '') {
        throw new TypeError('indexer module read needs an explicit allowed base directory');
    }
    return path.resolve(allowedBase);
}

/** Every `.js` file under `dir` at any depth, sorted, without `skip`. */
function jsFilesUnder(dir, skip) {
    const out = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isSymbolicLink()) continue;
        if (e.isDirectory()) out.push(...jsFilesUnder(p, skip));
        else if (e.name.endsWith('.js') && p !== skip) out.push(p);
    }
    return out.sort();
}

/**
 * The entry as this checkout actually spells it.
 *
 * A split leaves `<name>.js` in place while the parts move under `<name>/`, but the
 * split can go one step further and take the entry into the directory as well, which
 * is the shape the sdk pre-flight drift gate requires of a hashed handler (it refuses
 * a directory row while a flat `<name>.js` sits beside it). A caller naming the flat
 * path then names a file that is not there, so it is followed to `<name>/index.js`.
 * The flat path wins whenever it exists, so nothing changes on a tree that still has it.
 *
 * Keeps the entry inside `allowedBase`, as spelled and with symbolic links followed,
 * and reads a relative entry against that base, never the process cwd.
 *
 * @param {string} entry absolute path of `<name>.js` or `<dir>/index.js`
 * @param {string} allowedBase directory the entry and the file it names must stay within
 * @returns {string} the entry that exists, or its resolved spelling when neither does
 */
function moduleEntry(entry, allowedBase) {
    const base = requireBase(allowedBase);
    const normalized = path.normalize(entry);
    if (normalized !== entry && entry.split(path.sep).includes('..')) {
        throw new Error(`indexer module path leaves entry directory: ${entry} resolves to ${normalized}`);
    }
    const resolved = path.resolve(base, entry);
    if (!isWithin(base, resolved)) {
        throw new Error(`indexer module path leaves allowed base: ${entry} resolves to ${resolved}`);
    }
    const inDirectory = path.join(resolved.replace(/\.js$/, ''), 'index.js');
    const chosen = !fs.existsSync(resolved) && inDirectory !== resolved && fs.existsSync(inDirectory)
        ? inDirectory : resolved;
    // Check the followed path only once it exists, so a missing sibling checkout still probes as absent.
    if (fs.existsSync(chosen) && !isWithin(fs.realpathSync(base), fs.realpathSync(chosen))) {
        throw new Error(`indexer module path leaves allowed base: ${entry} resolves to ${fs.realpathSync(chosen)}`);
    }
    return chosen;
}

/** Is the module present at either spelling? The probe a cross-repo check skips on. */
function moduleExists(entry, allowedBase) {
    return fs.existsSync(moduleEntry(entry, allowedBase));
}

/**
 * The files one module is made of: the entry first, then its parts.
 *
 * @param {string} entry absolute path of `<name>.js` or `<dir>/index.js`
 * @param {string} allowedBase directory the entry must stay within
 * @returns {string[]} the entry, then every part in sorted order
 */
function modulePaths(entryPath, allowedBase) {
    const entry = moduleEntry(entryPath, allowedBase);
    const dir = path.basename(entry) === 'index.js' ? path.dirname(entry) : entry.replace(/\.js$/, '');
    if (dir === entry) return [entry];
    if (!fs.existsSync(dir)) return [entry];
    const resolvedEntry = fs.realpathSync(entry);
    const resolvedDir = fs.realpathSync(dir);
    const resolvedParent = path.dirname(resolvedEntry);
    const relativeDir = path.relative(resolvedParent, resolvedDir);
    if (relativeDir === '..' || relativeDir.startsWith(`..${path.sep}`) || path.isAbsolute(relativeDir)) {
        throw new Error(`indexer module path leaves entry directory: ${entry} resolves to ${resolvedDir}`);
    }
    // Exact spelling, checked by listing the parent: a case-insensitive
    // filesystem would otherwise let `Consensus.js` claim a `consensus/` directory.
    const parent = path.dirname(dir);
    const named = fs.existsSync(parent) && fs.readdirSync(parent, { withFileTypes: true })
        .some((e) => e.isDirectory() && e.name === path.basename(dir));
    return named ? [entry, ...jsFilesUnder(dir, entry)] : [entry];
}

/**
 * The module's text, entry then parts, newline-joined.
 *
 * A module at neither spelling throws naming BOTH, so a claim check that goes red
 * when a handler moves says where it looked instead of an ENOENT on the flat path
 * alone (which reads as "the file is gone" on a tree where it merely moved).
 */
function readModuleSource(entry, allowedBase) {
    if (!moduleExists(entry, allowedBase)) {
        throw new Error('indexer module not found at either spelling: '
            + `${entry} or ${path.join(entry.replace(/\.js$/, ''), 'index.js')}`);
    }
    return modulePaths(entry, allowedBase).map((p) => fs.readFileSync(p, 'utf8')).join('\n');
}

/**
 * The same text as readModuleSource, plus the map back to the file and line
 * an offset in it came from.
 *
 * A reader that refuses a declaration it cannot parse has to say WHERE, and
 * "line 302" of a joined text is no place a person can open. `parts` carries
 * each file's own text at its `start` offset in `text` (the join adds one
 * newline between files), so a caller that transforms the text file by file
 * and re-joins it the same way keeps every offset aligned with `where()`.
 *
 * @param {string} entry absolute path of `<name>.js` or `<dir>/index.js`
 * @param {string} allowedBase directory the entry must stay within
 * @returns {{text: string, parts: Array<{file: string, start: number, text: string}>,
 *   where: (index: number) => {file: string, line: number}}}
 */
function locatedModuleSource(entry, allowedBase) {
    if (!moduleExists(entry, allowedBase)) {
        throw new Error('indexer module not found at either spelling: '
            + `${entry} or ${path.join(entry.replace(/\.js$/, ''), 'index.js')}`);
    }
    const parts = [];
    let start = 0;
    for (const file of modulePaths(entry, allowedBase)) {
        const text = fs.readFileSync(file, 'utf8');
        parts.push({ file, start, text });
        start += text.length + 1;
    }
    const where = (index) => {
        let part = parts[0];
        for (const p of parts) if (p.start <= index) part = p;
        return { file: part.file, line: part.text.slice(0, index - part.start).split('\n').length };
    };
    return { text: parts.map((p) => p.text).join('\n'), parts, where };
}

module.exports = { moduleEntry, moduleExists, readModuleSource, locatedModuleSource };
