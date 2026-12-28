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
 *
 * Environment-variable documentation coverage: the scanning core.
 *
 * WHY THIS IS A LIBRARY. The gate began as one test file in this repo, which
 * meant it only ever executed when somebody ran the docs suite. A service repo
 * could therefore add a `process.env` read, push it, and leave the gate red
 * with no signal anywhere: it sat red for days after a change added
 * REPLICA_DB_READONLY, and was noticed only because an unrelated run happened
 * to falsify it. The cross-repo trigger that fixes that
 * (`bin/check-env-var-doc-coverage.js` at the platform root) has to apply the
 * SAME rules as the docs suite, and a second copy of a scanner this fiddly
 * would drift within a month. So the rules live here and both callers import
 * them.
 *
 * WHICH TREE GETS SCANNED, AND WHY IT IS ASYMMETRIC. Reading a sibling repo's
 * working tree is what made this gate unusable on a shared checkout: on
 * 2026-08-06 the docs suite went red on two variables that existed only in
 * another session's uncommitted experiment in xchain-indexer, so one session's
 * in-flight edit reddened every other session's suite for an API that might
 * never land in that shape. A repo's committed tree is the only state its
 * neighbours can be held to. Hence two readers, and callers pick per side:
 *
 *   - the docs suite reads SERVICE source from the committed tree (a sibling's
 *     in-flight work is not yet a claim on anyone) and its OWN doc pages from
 *     the working tree (a suite that ignored the row you just wrote would be
 *     useless to edit against);
 *   - the platform-root trigger reads BOTH sides committed, because it is
 *     nobody's working tree and its job is to police the shared reality.
 *
 * WHAT IS CHECKED. Four things, all of which the 2026-07-27 audit proved
 * necessary; see `check*` below for the individual rationales.
 *
 * WHAT IS NOT SCANNED. Only production source (src/, bin/, mcp/, index.js).
 * Test fixtures, benchmarks and operator one-offs set env vars for their own
 * purposes and are not a configuration surface an operator needs documented.
 * Reads inside xchain-node/modules/ are skipped too: that directory holds
 * vendored copies of the other services, whose variables belong to those
 * components' pages.
 *
 * COMPUTED READS ARE A KNOWN BLIND SPOT, now held rather than merely recorded
 *. `ENV_READ` resolves `process.env.NAME`, same-file declared aliases of
 * `process.env` (chains of them, and `env` destructured from `process`,
 * included), the registered config-module env export (as exported from the
 * config module and as required, destructured or aliased by consumers), and
 * quoted literals in
 * brackets; `process.env[envVar]` over a key map, and concatenated per-coin
 * keys (a quoted prefix such as `process.env['FOO_' + coin]` included), carry
 * no name a doc row could be matched against, so they never enter the survey. Measured 2026-11-20 across the committed trees: 216 computed or
 * whole-object escape sites across all 11 gated components, the live count being whatever
 * `COMPUTED_READ_BASELINE` says. Hub reads directly through config.js's `env()`
 * call accessor, including zero-argument local aliases, join that count. That
 * set is RATCHETED by `checkComputedReads`, together with unresolved whole-env
 * object escapes, so the measured blind spot can
 * shrink and cannot silently widen (a surveyed component with no baseline
 * entry fails rather than being skipped). It is not closed: an env object
 * stored on a property, passed as an argument, re-assigned without a
 * declaration, destructured, used as a default value, or exported under the
 * registered key from any file but the config module is counted at that
 * site but not traced; a whole config module passed onward, carrying a
 * registered env export inside it, is neither traced nor counted; and
 * a key added to an EXISTING map creates no new site (xchain-node/src/services/
 * database_service.js reads three keys through one `process.env[envVar]`), and
 * waiving the sites is barred by the KNOWN_GAPS admission rule below, which
 * requires the variable's doc row already written. Recovering the names needs
 * cross-file tracing of the key maps, including prefixes built from constructor
 * arguments (xchain-hub/src/lib/spend_ceiling.js), which is a separate piece of
 * work, not a tightening here.
 *
 ********************************************************************/

'use strict';

const fs   = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { constantExpression, operandContinues } = require('./js-constant-expression.js');

/*  ------------------------------------------------------------------
 *  Layout
 *  ------------------------------------------------------------------ */

// Doc directory name -> service repo name (`xchain-<name>`). Only shipped
// services are gated. xchain-contracts, xchain-e2e-test and xchain-wallet are
// excluded: the first two are harnesses whose env reads configure a test run,
// and the wallet reads build-time `import.meta.env`, not `process.env`.
const COMPONENTS = [
    'decoder', 'encoder', 'explorer', 'hub', 'indexer', 'node',
    'regtest-miner', 'sdk', 'sync', 'utxo-tracker', 'vm'
];

// Top-level directories and entry files that make up a service's production surface.
const SOURCE_ROOTS = ['src', 'bin', 'mcp', 'index.js'];

// Never descend into these, wherever they appear.
const SKIP_DIRS = new Set(['node_modules', '.git', 'coverage', 'dist', 'modules', 'test', 'tests']);

// Injected by the runtime, not configured by an operator, so not documentable.
const NOT_CONFIGURATION = (name) => name.startsWith('npm_') || name === 'NODE_V8_COVERAGE';

/*  ------------------------------------------------------------------
 *  Known gaps at the time this gate landed (2026-07-27)
 *  ------------------------------------------------------------------
 *
 *  This gate is stricter than the audit's own script: it scans every
 *  production source file and requires the variable on the reading
 *  component's OWN pages. That turns up variables the audit's pass missed.
 *  They are listed here rather than left to silently fail, so the gate could
 *  land and hold the line from there.
 *
 *  The list is a ratchet, not a parking lot. It may only shrink: an entry
 *  that no longer describes an undocumented read fails the build and must be
 *  deleted. Document the variable, delete its line.
 */
const KNOWN_GAPS = {
    // Empty as of 2026-07-27: every entry this gate landed with has been
    // documented and deleted. A new entry may only be added with the
    // variable's doc row already written and a reason it cannot land yet.
};

/*  ------------------------------------------------------------------
 *  Path predicates (shared by both readers, so the two trees are
 *  filtered identically)
 *  ------------------------------------------------------------------ */

/** Is this repo-relative path part of a service's production source surface? */
function isSourcePath(rel) {
    const parts = rel.split('/');
    if (parts.some((p) => SKIP_DIRS.has(p))) return false;
    if (!/\.(js|cjs|mjs)$/.test(parts[parts.length - 1])) return false;
    // A bare `index.js` counts; anything else must sit under src/, bin/ or mcp/.
    if (parts.length === 1) return SOURCE_ROOTS.includes(parts[0]);
    return ['src', 'bin', 'mcp'].includes(parts[0]);
}

/** Is this docs-repo-relative path one of `component`'s own pages? */
function isDocPath(rel, component) {
    return rel.startsWith(`components/${component}/`) && rel.endsWith('.md');
}

/*  ------------------------------------------------------------------
 *  Tree readers
 *  ------------------------------------------------------------------
 *
 *  Both expose the same two calls, so the survey builder never knows which
 *  tree it is looking at:
 *
 *    listPaths(repoDir, prefixes) -> repo-relative POSIX paths
 *    readFiles(repoDir, rels)     -> Map<rel, contents>
 */

/** Reads the checkout as it sits on disk, uncommitted edits included. */
function workingTreeReader() {
    return {
        label: 'working tree',
        listPaths(repoDir, prefixes) {
            const out = [];
            const walk = (abs, rel) => {
                let entries;
                try {
                    entries = fs.readdirSync(abs, { withFileTypes: true });
                } catch (err) {
                    // Same policy as readFiles below, and for the same reason:
                    // only the mid-scan race is benign. A directory that cannot
                    // be LISTED (permission, disk, symlink loop) otherwise looks
                    // exactly like a directory with nothing in it, so the survey
                    // reports zero reads for the component and passes.
                    if (err.code === 'ENOENT') return;
                    throw err;
                }
                for (const e of entries) {
                    if (SKIP_DIRS.has(e.name)) continue;
                    const childRel = rel ? `${rel}/${e.name}` : e.name;
                    if (e.isDirectory()) walk(path.join(abs, e.name), childRel);
                    else out.push(childRel);
                }
            };
            for (const prefix of prefixes) {
                const abs = path.join(repoDir, prefix);
                let st;
                try {
                    st = fs.statSync(abs);
                } catch (err) {
                    // ENOENT is the ordinary case: most services have no mcp/.
                    // Anything else means the prefix exists and cannot be
                    // reached, which must not read as "this service has no bin/".
                    if (err.code === 'ENOENT') continue;
                    throw err;
                }
                if (st.isDirectory()) walk(abs, prefix);
                else out.push(prefix);
            }
            return out;
        },
        readFiles(repoDir, rels) {
            const out = new Map();
            for (const rel of rels) {
                try {
                    out.set(rel, fs.readFileSync(path.join(repoDir, rel), 'utf8'));
                } catch (err) {
                    // Tolerate only the genuine race: a file listed a moment ago
                    // can be gone before it is read (an edit landing mid-scan).
                    // Any other fault (permission, disk, is-a-directory) makes
                    // the survey under-report while still reading complete,
                    // which is exactly the failure mode this scanner guards
                    // against, so it surfaces. The
                    // The committed reader fails on every listed blob it
                    // cannot read, so only this working-tree race is skipped.
                    if (err.code === 'ENOENT') continue;
                    throw err;
                }
            }
            return out;
        },
    };
}

/**
 * Reads a git ref, so a neighbour's uncommitted work is invisible.
 *
 * @param {string} ref  any rev-parse-able ref; HEAD in every wired caller
 */
function committedTreeReader(ref = 'HEAD') {
    const pinnedRefs = new Map();
    const pinnedRef = (repoDir) => {
        if (!pinnedRefs.has(repoDir)) {
            const commit = git(
                repoDir, ['rev-parse', '--verify', `${ref}^{commit}`], 'utf8'
            ).trim();
            pinnedRefs.set(repoDir, commit);
        }
        return pinnedRefs.get(repoDir);
    };
    return {
        label: `committed tree (${ref})`,
        ref,
        exact: true,
        listPaths(repoDir, prefixes) {
            // -z because a path with a space or a quote is otherwise shell-quoted
            // by ls-tree and would silently not match anything downstream.
            const out = git(repoDir,
                ['ls-tree', '-r', '-z', '--name-only', pinnedRef(repoDir), '--', ...prefixes],
                'utf8');
            return out.split('\0').filter(Boolean);
        },
        readFiles(repoDir, rels) {
            return catFileBatch(repoDir, pinnedRef(repoDir), rels);
        },
    };
}

/** Does this directory have a git object database to read a ref out of? */
function isGitRepo(repoDir) {
    try {
        git(repoDir, ['rev-parse', '--git-dir'], 'utf8');
        return true;
    } catch { return false; }
}

function git(repoDir, args, encoding) {
    return execFileSync('git', ['-C', repoDir, ...args], {
        encoding, maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
    });
}

/**
 * Reads many blobs out of one `git cat-file --batch` process.
 *
 * One process per repo rather than one per file: the fleet's production
 * surface is a few thousand files, and a spawn each would put this gate out of
 * reach of a pre-push hook, which is where it has to run to be a trigger at all.
 *
 * @returns {Map<string,string>} every requested path, or throws
 */
function catFileBatch(repoDir, ref, rels) {
    if (rels.length === 0) return new Map();

    const input = rels.map((r) => `${ref}:${r}`).join('\n') + '\n';
    const buf = execFileSync('git', ['-C', repoDir, 'cat-file', '--batch'], {
        input, maxBuffer: 512 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'],
    });
    return parseCatFileBatch(buf, rels);
}

function parseCatFileBatch(buf, rels) {
    const out = new Map();
    let off = 0;
    for (const rel of rels) {
        const nl = buf.indexOf(0x0a, off);
        if (nl === -1) throw new Error(`git cat-file output for ${rel} is truncated before its header`);
        const header = buf.slice(off, nl).toString('utf8');
        const m = /^([0-9a-f]{40,64}) (\S+) (\d+)$/.exec(header);
        if (!m) throw new Error(`git cat-file failed for ${rel}: ${header || 'empty header'}`);
        const size  = Number(m[3]);
        const start = nl + 1;
        const end = start + size;
        if (!Number.isSafeInteger(size) || end >= buf.length || buf[end] !== 0x0a) {
            throw new Error(`git cat-file payload for ${rel} is truncated`);
        }
        out.set(rel, buf.slice(start, start + size).toString('utf8'));
        off = end + 1;                  // git writes a newline after the payload
    }
    if (off !== buf.length) throw new Error('git cat-file returned unexpected trailing bytes');
    return out;
}

/*  ------------------------------------------------------------------
 *  Scanner
 *  ------------------------------------------------------------------ */

const ENV_READ = /process\.env\.([A-Za-z_][A-Za-z0-9_]*)|process\.env\s*\[\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]\s*\]/g;

/*
 * READS THROUGH A CONFIG VIEW. xchain-explorer's src/config.js exports `env`, a
 * live read-through Proxy over process.env, and its code reads configuration as
 * `env.X`, `this.configInfo.env.X` or `configInfo.env['X']` rather than naming
 * process.env. Every such read is an environment read an operator configures,
 * but ENV_READ cannot see it, so moving a read behind the view silently dropped
 * it from coverage: the variable could lose its doc row and this gate stayed
 * green. The view is matched for the components listed here ONLY, because a
 * bare `env` elsewhere in the fleet is whatever object that file named `env`
 * (a child-process environment, a parsed .env file), not process.env.
 *
 * The prefix is a bare `env` (not a member of anything else, so `process.env`
 * stays ENV_READ's alone and is never counted twice) or `configInfo.env`, with
 * or without `this.`. Names are the upper-case environment spelling only, so a
 * method on the object (`env.hasOwnProperty`) is not read as a variable, and an
 * ASSIGNMENT into an object that happens to be called `env` is not a read.
 *
 * A module can also reach the view without holding it: straight off the module
 * (`require('../config.js').env.X`), or through an accessor the file binds to
 * that expression (`const configEnv = () => require('../config.js').env;`, then
 * `configEnv().X`). The accessor defers the require to read time, because
 * config.js loads modules that load these files back, and it is the form the
 * explorer's feature directories use. Its name is whatever the file bound, so
 * it is read from the file rather than assumed: `configEnv().X` in a file with
 * no such binding is somebody else's function and not counted.
 */
const CONFIG_VIEW_COMPONENTS = new Set(['explorer']);
const CONFIG_CALL_COMPONENTS = new Set(['hub']);
const CONFIG_ENV_EXPORTS = new Map([['regtest-miner', 'PROCESS_ENV']]);

const CONFIG_MODULE = String.raw`require\(\s*['"](?:\.{1,2}\/)+config(?:\.js)?['"]\s*\)`;

const CONFIG_VIEW_ACCESSOR = new RegExp(
    String.raw`(?<![A-Za-z0-9_$.])(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*\(\s*\)\s*=>\s*` +
    String.raw`${CONFIG_MODULE}\.env(?![A-Za-z0-9_$.\[])`, 'g');

/** Names a source binds as zero-argument accessors returning the config view. */
function configViewAccessors(stripped) {
    const names = new Set();
    CONFIG_VIEW_ACCESSOR.lastIndex = 0;
    let m;
    while ((m = CONFIG_VIEW_ACCESSOR.exec(stripped)) !== null) names.add(m[1]);
    return [...names];
}

/**
 * The named-read and computed-read patterns through the view, for a file that
 * binds `accessors`. The `env` alternatives match at `env` itself; an accessor
 * call matches from its name, which leaves the read's line and the call-shaped
 * default rules unchanged, since both balance the empty `()` they walk over.
 */
function configViewPatterns(accessors = []) {
    const alts = [String.raw`(?:(?<![A-Za-z0-9_$.])|(?<=(?<![A-Za-z0-9_$.])(?:this\.)?configInfo\.)|(?<=${CONFIG_MODULE}\.))env`];
    if (accessors.length) {
        const names = accessors.map((n) => n.replace(/\$/g, '\\$')).join('|');
        alts.push(String.raw`(?<![A-Za-z0-9_$.])(?:${names})\(\s*\)`);
    }
    const prefix = `(?:${alts.join('|')})`;
    return {
        read: new RegExp(
            `${prefix}\\.([A-Z_][A-Z0-9_]*)(?![A-Za-z0-9_$])` +
            `|${prefix}\\s*\\[\\s*['"]([A-Z_][A-Z0-9_]*)['"]\\s*\\]`, 'g'),
        // The computed twin of COMPUTED_READ below, through the same view: the exact
        // complement of the bracket half of `read`, so a quoted prefix that goes on
        // to concatenate counts here and every bracket read is one or the other.
        computed: new RegExp(`${prefix}\\s*\\[(?!\\s*['"][A-Z_][A-Z0-9_]*['"]\\s*\\])`, 'g'),
    };
}

// The accessor-free patterns, exported for callers that scan a fragment.
const { read: CONFIG_VIEW_READ, computed: CONFIG_VIEW_COMPUTED_READ } = configViewPatterns();

/** Names bound to this component's config module in one source file. */
function configModuleBindings(stripped) {
    const pattern = new RegExp(
        String.raw`(?<![A-Za-z0-9_$.])(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*${CONFIG_MODULE}`,
        'g');
    const names = new Set();
    let m;
    while ((m = pattern.exec(stripped)) !== null) names.add(m[1]);
    return [...names];
}

function regexNames(names) {
    return names.map((name) => name.replace(/\$/g, '\\$')).join('|');
}

const IDENT_GUARD = String.raw`(?<![A-Za-z0-9_$.])`;
// A view token ends at the identifier boundary and is not itself read through.
const WHOLE_VIEW_END = String.raw`(?![A-Za-z0-9_$]|\s*[.\[])`;

const CONFIG_MODULE_FILE = /(?:^|\/)config(?:\.js|\/index\.js)$/;

/**
 * Local names that `const|let|var { ... } = <source>` binds to `key`, beside any
 * other keys, renamed or defaulted, over one or several lines. Sources are
 * regex alternatives for the whole right side.
 */
function destructuredLocals(stripped, sources, key) {
    const pattern = new RegExp(
        String.raw`${IDENT_GUARD}(?:const|let|var)\s*\{([^{}]*)\}\s*=\s*(?:${sources.join('|')})(?![A-Za-z0-9_$.\[])`,
        'g');
    const entry = /^\s*([A-Za-z_$][A-Za-z0-9_$]*)\s*(?::\s*([A-Za-z_$][A-Za-z0-9_$]*))?\s*(?:=[\s\S]*)?$/;
    const names = new Set();
    let m;
    while ((m = pattern.exec(stripped)) !== null) {
        for (const part of m[1].split(',')) {
            const e = entry.exec(part);
            if (e && e[1] === key) names.add(e[2] || e[1]);
        }
    }
    return [...names];
}

/**
 * Same-file names declared as `const|let|var X = <view>`, where a view is
 * process.env or any name already found, seeded with `env` destructured from
 * `process`. Repeats to a fixed point, so an alias of an alias is traced
 * however long the chain is.
 */
function processEnvAliases(stripped, viewPrefixes = []) {
    const names = new Set(destructuredLocals(stripped, [`${IDENT_GUARD}process`], 'env'));
    for (;;) {
        const known = [String.raw`process\.env`, ...viewPrefixes,
            ...[...names].map((n) => `${IDENT_GUARD}${n.replace(/\$/g, '\\$')}`)];
        const pattern = new RegExp(
            `${IDENT_GUARD}(?:const|let|var)\\s+([A-Za-z_$][A-Za-z0-9_$]*)\\s*=\\s*(?:${known.join('|')})${WHOLE_VIEW_END}`,
            'g');
        const before = names.size;
        let m;
        while ((m = pattern.exec(stripped)) !== null) names.add(m[1]);
        if (names.size === before) return [...names];
    }
}

/** Local names destructured from one registered config-module export, from the module or a name bound to it. */
function configEnvExportLocals(stripped, exportName) {
    if (!exportName) return [];
    const sources = [CONFIG_MODULE];
    const bindings = configModuleBindings(stripped);
    if (bindings.length) sources.push(`${IDENT_GUARD}(?:${regexNames(bindings)})`);
    return destructuredLocals(stripped, sources, exportName);
}

/** Prefixes known to be views of process.env in this source file. */
function envViewPrefixes(stripped, exportName) {
    const guard = IDENT_GUARD;
    const out = [];
    if (exportName) {
        const key = exportName.replace(/\$/g, '\\$');
        out.push(`${CONFIG_MODULE}\.${key}`);
        const bindings = configModuleBindings(stripped);
        if (bindings.length) out.push(`${guard}(?:${regexNames(bindings)})\.${key}`);
        const locals = configEnvExportLocals(stripped, exportName);
        if (locals.length) out.push(`${guard}(?:${regexNames(locals)})`);
    }
    const aliases = processEnvAliases(stripped, out);
    return [...out, ...aliases.map((name) => `${guard}${name.replace(/\$/g, '\\$')}`)];
}

function envViewPatterns(stripped, exportName) {
    const prefixes = envViewPrefixes(stripped, exportName);
    if (prefixes.length === 0) return null;
    const prefix = `(?:${prefixes.join('|')})`;
    return {
        read: new RegExp(`${prefix}\\.([A-Z_][A-Z0-9_]*)(?![A-Za-z0-9_$])|${prefix}\\s*\\[\\s*['\"]([A-Z_][A-Z0-9_]*)['\"]\\s*\\]`, 'g'),
        computed: new RegExp(`${prefix}\\s*\\[(?!\\s*['\"][A-Z_][A-Z0-9_]*['\"]\\s*\\])`, 'g'),
        prefixes,
    };
}

/**
 * A view token that is a traced binding rather than an escape: the right side
 * of a declaration (which processEnvAliases records under the same rule, so
 * the new name is traced), the declared name itself, or a name being bound by
 * a destructuring pattern. A view used as a default value inside a pattern
 * (`{ env = process.env }`) is an escape, since nothing traces the new name.
 */
function isEnvBinding(text, start, end) {
    const before = text.slice(Math.max(0, start - 400), start);
    const after = text.slice(end, end + 400);
    if (/(?<![A-Za-z0-9_$.])(?:const|let|var)\s+[A-Za-z_$][A-Za-z0-9_$]*\s*=\s*$/.test(before)) return true;
    if (/(?:const|let|var)\s+$/.test(before) && /^\s*=/.test(after)) return true;
    return /(?:const|let|var)\s*\{[^{}]*$/.test(before) && /[{,:]\s*$/.test(before) &&
        /^(?:\s*(?:[,=]|:\s*[A-Za-z_$])[^{}]*)?\s*\}\s*=/.test(after);
}

/**
 * The token is the value the config module exports under the registered key,
 * which the export tracing follows. Callers apply it only inside the config
 * module, since consumers are traced only through a require of that module.
 */
function isRegisteredExport(text, start, exportName) {
    const key = exportName.replace(/\$/g, '\\$');
    const before = text.slice(Math.max(0, start - 4000), start);
    return new RegExp(String.raw`(?:module\.exports\s*=\s*\{(?:[^{}]*,)?\s*${key}\s*:|(?:module\.)?exports\.${key}\s*=)\s*$`).test(before);
}

function envEscapeLines(stripped, exportName, configModule) {
    const lineAt = lineIndex(stripped);
    const prefixes = [String.raw`process\.env`, ...envViewPrefixes(stripped, exportName)];
    const re = new RegExp(`(?:${prefixes.join('|')})(?![A-Za-z0-9_$])`, 'g');
    const lines = [];
    let m;
    while ((m = re.exec(stripped)) !== null) {
        const end = m.index + m[0].length;
        if (/^\s*[.\[]/.test(stripped.slice(end))) continue;
        if (isEnvBinding(stripped, m.index, end)) continue;
        // An object key that merely shares a view's name (`{ PROCESS_ENV: x }`) is not a use of it.
        if (/[{,]\s*$/.test(stripped.slice(Math.max(0, m.index - 40), m.index)) && /^\s*:/.test(stripped.slice(end))) continue;
        if (exportName && configModule && isRegisteredExport(stripped, m.index, exportName)) continue;
        lines.push(lineAt(m.index));
    }
    return lines;
}

/** Local names bound to a zero-argument call of the config module's env accessor. */
function configCallAliases(stripped, bindings) {
    if (bindings.length === 0) return [];
    const bound = regexNames(bindings);
    const pattern = new RegExp(
        String.raw`(?<![A-Za-z0-9_$.])(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:${bound})\.env\(\s*\)`,
        'g');
    const names = new Set();
    let m;
    while ((m = pattern.exec(stripped)) !== null) names.add(m[1]);
    return [...names];
}

/**
 * Index just past the `)` that closes the call whose `(` ends at `from`, or -1
 * when it never closes. Parentheses inside a string argument do not count, so
 * a nested call such as `env(pick(opts))` balances like any other.
 */
function balancedCallEnd(text, from) {
    let depth = 1;
    for (let i = from; i < text.length; i++) {
        const ch = text[i];
        if (ch === "'" || ch === '"' || ch === '`') {
            i++;
            while (i < text.length && text[i] !== ch) i += text[i] === '\\' ? 2 : 1;
        } else if (ch === '(') {
            depth++;
        } else if (ch === ')' && --depth === 0) {
            return i + 1;
        }
    }
    return -1;
}

const CALL_TAIL_NAMED = /\.([A-Z_][A-Z0-9_]*)(?![A-Za-z0-9_$])/y;
const CALL_TAIL_QUOTED = /\s*\[\s*['"]([A-Z_][A-Z0-9_]*)['"]\s*\]/y;
const CALL_TAIL_COMPUTED = /\s*\[(?!\s*['"][A-Z_][A-Z0-9_]*['"]\s*\])/y;

/**
 * Named and computed reads through config.js's env() call accessor.
 *
 * The call is located by its opening `(` and closed by a balanced walk, so an
 * argument of any shape is accepted, then the member read after it is matched.
 * A zero-argument local alias of the call is a prefix with no call to close.
 *
 * @returns {{named: Array<{name:string, index:number, end:number}>, computed: Array<{index:number, open:number}>}}
 */
function configCallSites(stripped) {
    const named = [];
    const computed = [];
    const bindings = configModuleBindings(stripped);
    const guard = String.raw`(?<![A-Za-z0-9_$.])`;
    const callers = [CONFIG_MODULE];
    if (bindings.length) callers.push(`${guard}(?:${regexNames(bindings)})`);
    const anchors = [{ re: new RegExp(String.raw`(?:${callers.join('|')})\.env\s*\(`, 'g'), call: true }];
    const aliases = configCallAliases(stripped, bindings);
    if (aliases.length) anchors.push({ re: new RegExp(`${guard}(?:${regexNames(aliases)})`, 'g'), call: false });

    for (const { re, call } of anchors) {
        let m;
        while ((m = re.exec(stripped)) !== null) {
            const at = m.index + m[0].length;
            const tail = call ? balancedCallEnd(stripped, at) : at;
            if (tail === -1) continue;
            for (const re2 of [CALL_TAIL_NAMED, CALL_TAIL_QUOTED]) {
                re2.lastIndex = tail;
                const t = re2.exec(stripped);
                if (t) named.push({ name: t[1], index: m.index, end: tail + t[0].length });
            }
            CALL_TAIL_COMPUTED.lastIndex = tail;
            const c = CALL_TAIL_COMPUTED.exec(stripped);
            if (c) computed.push({ index: m.index, open: tail + c[0].length });
        }
    }
    return { named, computed };
}

/**
 * Is the member expression ending at `end` written to rather than read?
 * `env[key] = value` builds an object; it configures nothing.
 */
function isAssignmentTarget(text, end) {
    let i = end;
    while (i < text.length && /\s/.test(text[i])) i++;
    return text[i] === '=' && text[i + 1] !== '=' && text[i + 1] !== '>';
}

// Coercions that take the read as their ONLY argument, so a `|| default` after
// them still belongs to the variable. Deliberately numeric-only: broadening this
// to any single-identifier call misreads `getConfig(env.X).timeout || 5000`.
const NUMERIC_WRAPPERS = new Set(['parseInt', 'parseFloat', 'Number']);

// Helpers whose SECOND argument is the fallback value rather than parseInt's
// radix. Every name here is a function that exists in the fleet and whose second
// parameter is literally the default: `parseIntSafe(val, defaultVal)` plus
// `parseIntMin0`/`parseIntMin1` in the sync, indexer, explorer and sdk config
// modules, and `resolveLimit(rawValue, defaultLimit)` in each service's
// concurrencyGate. A name reaches this set by grep, never by analogy: a
// plausible-sounding sibling that nothing defines (`parseFloatSafe` was in this
// set for exactly that reason) costs a wrong default read the day
// somebody writes a real function under that name with a different signature.
// `parseInt` is emphatically NOT here, which is the distinction the whole
// scanner exists to keep.
const DEFAULT_ARG_HELPERS = new Set([
    'parseIntSafe', 'parseIntMin0', 'parseIntMin1', 'resolveLimit',
]);

/**
 * Names the call that directly encloses the read, or null when it sits bare.
 *
 * Scans BACKWARD from the read, because the two rules that need this fire at
 * the call's closing `)` or its argument comma, by which point the callee is
 * long behind the cursor. Bracket reads (`process.env['X']`) balance out on the
 * way back, so the same walk serves both read forms.
 *
 * @returns {string|null} the final segment, so `gate.resolveLimit` reads as `resolveLimit`
 */
function enclosingCallName(text, from) {
    let depth = 0;
    let i = from - 1;
    for (; i >= 0; i--) {
        const ch = text[i];
        if (ch === ')' || ch === ']' || ch === '}') { depth++; continue; }
        if (ch === '(' || ch === '[' || ch === '{') {
            if (depth === 0) break;
            depth--;
        }
    }
    if (i < 0 || text[i] !== '(') return null;

    let j = i - 1;
    while (j >= 0 && /\s/.test(text[j])) j--;
    const end = j + 1;
    while (j >= 0 && /[A-Za-z0-9_$.]/.test(text[j])) j--;
    const name = text.slice(j + 1, end);
    return name ? name.split('.').pop() : null;
}

// The tokens a line may OPEN with and still be finishing the expression the
// previous line started. Deliberately short, and every entry earns its place by
// appearing after a wrapped env read in the fleet: `||` and `??` are the
// fallback itself, `,` is the radix argument on its own line, and `)`/`]`/`}`
// close the call the read sits inside so a numeric coercion's outside fallback
// is still reachable.
//
// The set is a WHITELIST because the failure directions are not symmetric.
// Omitting a token that does continue an expression loses a default, which is
// the silent exemption this scanner already had. Admitting one that does not
// invents a default, and the gate then accuses a doc row that is correct. So
// `.`, `&&`, `?`, `:` and the arithmetic operators stay out: none of them
// introduce a default, and each one is a way to walk into a neighbouring
// expression.
const CONTINUATION_TOKENS = ['||', '??', ',', ')', ']', '}'];

/**
 * Does the source at `i` continue the expression the previous line started?
 *
 * JavaScript has no statement terminator this scanner can rely on: several
 * repos in the fleet are written without semicolons, so a walk that crossed
 * every newline would read the NEXT statement's `|| 'x'` as this read's
 * default. This is the ASI-shaped boundary that stops it, applied only at the
 * read's own bracket depth; inside an open `(`/`[`/`{` a newline is always a
 * continuation and never reaches here.
 */
function continuesExpression(text, i) {
    while (i < text.length && /\s/.test(text[i])) i++;
    return CONTINUATION_TOKENS.some((t) => text.startsWith(t, i));
}

/**
 * Reads the effective default off the expression that follows an env read.
 *
 * Written as a small scanner rather than a regex on purpose. The regex version
 * is what reported false green during the audit: `parseInt(process.env.X, 10)`
 * and `parseInt(process.env.X || '30000', 10)` differ only in where the comma
 * sits, and a pattern loose enough to skip the radix in the first is loose
 * enough to eat the default in the second.
 *
 * Rules, applied left to right from just after the read:
 *   - a `,` at the read's own depth means the read is an argument and what
 *     follows is a sibling argument (the radix), so jump past the enclosing
 *     call and keep looking, UNLESS the call is one of the helpers below whose
 *     second argument is the fallback itself;
 *   - a `)` at the read's own depth ends the enclosing call: that is the end of
 *     the search, unless the call is a bare numeric coercion, which puts the
 *     fallback just outside itself;
 *   - `||` or `??` introduces a fallback: a literal is the default, an
 *     identifier (`cfg.X`) is another lookup, so keep going;
 *   - a NEWLINE at the read's own depth ends the search unless the next line
 *     opens with a continuation token (see `continuesExpression`);
 *   - whitespace between tokens is skipped;
 *   - any other token at the read's own depth ends the search. A later fallback
 *     belongs to the transformed value, not directly to this variable.
 *
 * `'30000'` and `30000` are the same default to an operator, so the quoting is
 * not carried through: what matters downstream is whether the value is a
 * number, since that is the part a doc row gets wrong.
 *
 * @param {string} text  the whole comment-stripped source
 * @param {number} from  index just past the `process.env.X` read
 * @returns {{ value: string, numeric: boolean }|null}
 */
function extractDefault(text, from) {
    let i = from;
    let depth = 0;
    // Both call-shaped rules below describe the call that DIRECTLY encloses the
    // read, so each may fire at most once: past that call, a `,` or `)` at depth
    // zero belongs to some outer expression whose arguments are not ours to read.
    let left = false;

    while (i < text.length) {
        const ch = text[i];

        if (ch === '\n' && depth === 0 && !continuesExpression(text, i + 1)) return null;

        if (ch === '(' || ch === '[' || ch === '{') { depth++; i++; continue; }

        if (ch === ')' || ch === ']' || ch === '}') {
            // Closing past our own depth means the enclosing expression ended.
            if (depth === 0) {
                // ...except that a numeric coercion taking the read as its only
                // argument carries its fallback OUTSIDE itself, as in
                // `parseInt(process.env.X) || 86400000`.
                // Stepping out once reaches it; the `left` guard stops a second
                // step from attributing an outer expression's fallback here.
                if (!left && NUMERIC_WRAPPERS.has(enclosingCallName(text, from))) {
                    left = true; i++; continue;
                }
                return null;
            }
            depth--; i++; continue;
        }

        if (ch === ',' && depth === 0) {
            // A helper whose SECOND argument is the fallback, not a radix, is
            // read rather than skipped: `parseIntMin0(process.env.X, 3006)` is
            // the sync/indexer/sdk config idiom.
            if (!left && DEFAULT_ARG_HELPERS.has(enclosingCallName(text, from))) {
                const arg = readOperand(text, i + 1);
                if (arg && arg.literal) {
                    return { value: arg.value, numeric: /^-?\d+(\.\d+)?$/.test(arg.value) };
                }
            }
            // We are an argument; skip the remaining arguments of this call.
            left = true;
            i = skipToEnclosingClose(text, i);
            if (i === -1) return null;
            continue;
        }

        if (depth === 0 && (text.startsWith('||', i) || text.startsWith('??', i))) {
            const operand = readOperand(text, i + 2);
            if (!operand) return null;
            if (operand.literal) return { value: operand.value, numeric: /^-?\d+(\.\d+)?$/.test(operand.value) };
            // A CALL fallback IS the default and no doc row can carry it, so the
            // search ends here. Walking past one is how `VALIDATOR_ID ||
            // require('os').hostname() || 'unknown'` reported `unknown` as the
            // default against a row that correctly said "system hostname"
            //: the last-resort operand of a computed chain is not
            // the effective default of anything.
            if (operand.call || operand.computed) return null;
            // A non-literal fallback (cfg.X, DEFAULTS.X); the real default is
            // further along the chain, so resume scanning after it.
            i = operand.end;
            continue;
        }

        if (ch === ';') return null;

        if (depth === 0 && !/\s/.test(ch)) return null;
        i++;
    }
    return null;
}

/** Advances past the `)` that closes the call the cursor sits inside. */
function skipToEnclosingClose(text, i) {
    let depth = 0;
    for (; i < text.length; i++) {
        const ch = text[i];
        if (ch === '(' || ch === '[' || ch === '{') depth++;
        else if (ch === ')' || ch === ']' || ch === '}') {
            if (depth === 0) return i + 1;
            depth--;
        }
    }
    return -1;
}

/**
 * Reads one operand after a `||`/`??`. Literal-only arithmetic is reduced, and
 * a literal followed by a member, call or nonconstant operator is computed.
 */
function readOperand(text, i) {
    while (i < text.length && /\s/.test(text[i])) i++;
    if (i >= text.length) return null;

    const ch = text[i];

    if (ch === "'" || ch === '"' || ch === '`') {
        let end = i + 1;
        while (end < text.length && text[end] !== ch) end += text[end] === '\\' ? 2 : 1;
        if (end >= text.length) return null;
        end++;
        if (operandContinues(text, end)) return { literal: false, computed: true, end };
        return { literal: true, value: text.slice(i + 1, end - 1), end };
    }

    const expression = constantExpression(text, i);
    if (expression) {
        if (operandContinues(text, expression.end)) {
            return { literal: false, computed: true, end: expression.end };
        }
        return { literal: true, value: String(expression.value), end: expression.end };
    }

    const boolean = /^(true|false)(?![A-Za-z0-9_$])/.exec(text.slice(i));
    if (boolean) {
        const end = i + boolean[0].length;
        if (operandContinues(text, end)) return { literal: false, computed: true, end };
        return { literal: true, value: boolean[0], end };
    }

    // Identifier, member expression or call: not a string, number or boolean literal default.
    const ident = /^[A-Za-z_$][A-Za-z0-9_$.]*(\([^)]*\))?/.exec(text.slice(i));
    if (ident) return { literal: false, call: /\)$/.test(ident[0]), end: i + ident[0].length };

    return null;
}

// The characters after which a `/` cannot be dividing a finished operand, so
// it opens a regex literal. The one copy: bin/generate-flag-days.js reads
// stripComments from here rather than carrying a twin.
const REGEX_POSITION_AFTER = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);
const REGEX_POSITION_KEYWORDS = new Set(['return', 'typeof', 'case', 'in', 'of', 'new', 'delete', 'void', 'do', 'else', 'yield', 'await']);

/**
 * The index just past the regex literal starting at `i`, or -1 when there is
 * no literal here to read.
 *
 * FAIL-SAFE BY CONSTRUCTION. Both ambiguous cases return -1, which leaves the
 * caller doing exactly what it did before this existed: a `/` that follows a
 * finished operand (so it divides), and a literal with no unescaped closing
 * `/` before the newline (so the line is not the shape it looked like). Only
 * an unambiguous literal takes the branch, so the walk is a strict superset of
 * the previous behaviour rather than a new guess.
 *
 * RESIDUAL LIMIT, and it is deliberate: `}` and `{` are read as regex position
 * even though a division can legally follow a block, and a division after
 * `)` or `]` is always read as division even though no regex can follow those.
 * Both readings are wrong only for source that does not exist here (measured
 * 2026-08-20 across all 696 production files in the 11 gated components: zero
 * change to the env-read survey and zero change to the computed-read ratchet).
 *
 * `[...]` classes are honoured, because a `/` inside one does not close.
 */
function regexLiteralEnd(source, i) {
    let k = i - 1;
    while (k >= 0 && (source[k] === ' ' || source[k] === '\t')) k--;
    if (k >= 0 && source[k] !== '\n' && !REGEX_POSITION_AFTER.has(source[k])) {
        if (!/[A-Za-z0-9_$]/.test(source[k])) return -1;
        let start = k;
        while (start >= 0 && /[A-Za-z0-9_$]/.test(source[start])) start--;
        if (!REGEX_POSITION_KEYWORDS.has(source.slice(start + 1, k + 1))) return -1;
    }

    let j = i + 1;
    let inClass = false;
    while (j < source.length) {
        const c = source[j];
        if (c === '\n') return -1;
        if (c === '\\') { j += 2; continue; }
        if (inClass) { if (c === ']') inClass = false; j++; continue; }
        if (c === '[') { inClass = true; j++; continue; }
        if (c === '/') return j + 1;
        j++;
    }
    return -1;
}

/**
 * The source with every comment blanked to spaces, strings left whole.
 *
 * A commented-out read documents nothing and configures nothing, so the scans
 * below have to see past comments. The per-line `replace(/\/\/.*$/, '')` is
 * not that: it cuts at the first `//` WHEREVER it sits, so
 * `process.env.RPC_URL || 'http://localhost:8332'` was truncated to `'http:`,
 * `readOperand` found no closing quote, and the variable was recorded with no
 * default -- silently exempt from the drift check forever. Any second read after
 * such a string on the same line vanished from the survey outright, which is a
 * false green for the coverage check itself. The same walk also blanks block
 * comments, which the per-line strip never touched at all, so read-shaped text
 * inside one would scan as live configuration.
 *
 * Blanks rather than deletes, so every offset, column and newline survives and
 * the callers' `idx + 1` line numbers still name the real line. Ported from
 * the flag-day generator (bin/generate-flag-days.js), which solved this first
 * and now imports this copy under its old `withoutComments` name.
 *
 * A REGEX LITERAL IS COPIED WHOLE for the same reason a string is: the `//`
 * inside `str.replace(/\/\//, '-')` starts no comment, and blanking from it
 * dropped every env read and `|| 'default'` later on that line. See
 * `regexLiteralEnd` for the two shapes still read as division rather than as a
 * literal, which is the residual heuristic limit here.
 */
function stripComments(source) {
    let out = '';
    let i = 0;
    const blank = (s) => s.replace(/[^\n]/g, ' ');

    while (i < source.length) {
        const two = source.slice(i, i + 2);
        if (two === '//') {
            const end  = source.indexOf('\n', i);
            const stop = end === -1 ? source.length : end;
            out += blank(source.slice(i, stop)); i = stop; continue;
        }
        if (two === '/*') {
            const end  = source.indexOf('*/', i + 2);
            const stop = end === -1 ? source.length : end + 2;
            out += blank(source.slice(i, stop)); i = stop; continue;
        }
        if (source[i] === '/') {
            // Copy the regex literal whole: the `//` inside one starts no
            // comment. Runs AFTER the two branches above, never before them,
            // because `//` is how JavaScript itself spells a comment rather
            // than an empty literal: testing this first reads every ordinary
            // comment line as a zero-length regex, leaves the body live, and
            // any apostrophe in it then opens a string that eats the file.
            const end = regexLiteralEnd(source, i);
            if (end !== -1) { out += source.slice(i, end); i = end; continue; }
        }
        const ch = source[i];
        if (ch === "'" || ch === '"' || ch === '`') {
            // Copy the string whole: a `//` inside one starts no comment.
            let j = i + 1;
            while (j < source.length && source[j] !== ch) j += source[j] === '\\' ? 2 : 1;
            out += source.slice(i, Math.min(j + 1, source.length)); i = j + 1; continue;
        }
        out += ch; i++;
    }
    return out;
}

/**
 * Maps a character offset in `text` back to its 1-based line number.
 *
 * Precomputed once per file, because the scans below need a line number per
 * match and counting newlines from the top for each one is quadratic on the
 * larger service files.
 */
function lineIndex(text) {
    const starts = [0];
    for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
    return (offset) => {
        let lo = 0;
        let hi = starts.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (starts[mid] <= offset) lo = mid; else hi = mid - 1;
        }
        return lo + 1;
    };
}

/**
 * Collects every env read in a source string.
 *
 * SCANS THE WHOLE SOURCE, not one line at a time. The line-split version could
 * not see a fallback that wrapped, so `process.env.X\n    || '/tmp/…'` recorded
 * `default: null`, `comparableDefault` dropped the site, and the drift checks
 * never compared it: the variable could be documented with a completely wrong
 * default and this gate stayed green. Two real reads sat in that blind spot
 * (`XCHAIN_NODE_ENCODER_MAINTENANCE_FILE` in xchain-node, and
 * `CHECKPOINT_FROZEN_TIP_TICKS` in xchain-hub), and the failure direction is a
 * silent pass, which is the one this file exists to stop.
 *
 * `stripComments` blanks rather than deletes, so offsets into the stripped text
 * name the same place in the original and `lineIndex` still reports the real
 * line. The line recorded is the line of the READ, not of the default.
 *
 * With `configView` or `configCall`, reads through the component's config
 * facade are collected too, merged in source order so a variable's first site
 * is still the first place the file reads it.
 *
 * @param {string} source
 * @param {{configView?: boolean, configCall?: boolean, configEnvExport?: string}} [opts]
 * @returns {Map<string, Array<{line:number, default:object|null}>>}
 */
function scanSource(source, opts = {}) {
    const found    = new Map();
    const stripped = stripComments(source);
    const lineAt   = lineIndex(stripped);

    const hits = [];
    ENV_READ.lastIndex = 0;
    let m;
    while ((m = ENV_READ.exec(stripped)) !== null) {
        hits.push({ name: m[1] || m[2], index: m.index, end: m.index + m[0].length });
    }
    const envViews = envViewPatterns(stripped, opts.configEnvExport);
    if (envViews) {
        while ((m = envViews.read.exec(stripped)) !== null) {
            const end = m.index + m[0].length;
            if (isAssignmentTarget(stripped, end)) continue;
            hits.push({ name: m[1] || m[2], index: m.index, end });
        }
    }
    if (opts.configView) {
        const { read } = configViewPatterns(configViewAccessors(stripped));
        while ((m = read.exec(stripped)) !== null) {
            const end = m.index + m[0].length;
            if (isAssignmentTarget(stripped, end)) continue;
            hits.push({ name: m[1] || m[2], index: m.index, end });
        }
    }
    if (opts.configCall) {
        for (const site of configCallSites(stripped).named) {
            if (isAssignmentTarget(stripped, site.end)) continue;
            hits.push(site);
        }
    }
    hits.sort((a, b) => a.index - b.index);

    for (const h of hits) {
        if (!found.has(h.name)) found.set(h.name, []);
        found.get(h.name).push({
            line: lineAt(h.index),
            default: extractDefault(stripped, h.end),
        });
    }

    return found;
}

// A bracket read whose key is not a whole quoted literal: `process.env[envVar]`,
// `process.env[`${coin}_INDEXER_URL`]`, `process.env['FOO_' + coin]`. The
// lookahead is the exact complement of ENV_READ's bracket form, so a quoted
// prefix that concatenates is counted here rather than by neither pattern. The
// space after `[` sits inside the lookahead, so backtracking cannot skip it and
// count `process.env[ 'NAME' ]` on both sides.
const COMPUTED_READ = /process\.env\s*\[(?!\s*['"][A-Za-z_][A-Za-z0-9_]*['"]\s*\])/g;

/**
 * Every computed env read in a source string, by line.
 *
 * With `configView` or `configCall`, a computed read through the component's
 * config facade counts as well, unless it is an assignment target. The source
 * is scanned whole because a wrapped key can put the closing bracket later.
 * `configModule` marks the component's config module, the one file whose
 * export of the env object under `configEnvExport` is traced, not counted.
 *
 * @param {string} source
 * @param {{configView?: boolean, configCall?: boolean, configEnvExport?: string, configModule?: boolean}} [opts]
 * @returns {number[]}
 */
function scanComputedReads(source, opts = {}) {
    const lines    = [];
    const stripped = stripComments(source);
    const lineAt   = lineIndex(stripped);
    let m;
    COMPUTED_READ.lastIndex = 0;
    while ((m = COMPUTED_READ.exec(stripped)) !== null) lines.push(lineAt(m.index));
    const envViews = envViewPatterns(stripped, opts.configEnvExport);
    if (envViews) {
        while ((m = envViews.computed.exec(stripped)) !== null) {
            const close = skipToEnclosingClose(stripped, m.index + m[0].length);
            if (close !== -1 && isAssignmentTarget(stripped, close)) continue;
            lines.push(lineAt(m.index));
        }
    }
    if (opts.configView) {
        const { computed } = configViewPatterns(configViewAccessors(stripped));
        while ((m = computed.exec(stripped)) !== null) {
            const close = skipToEnclosingClose(stripped, m.index + m[0].length);
            if (close !== -1 && isAssignmentTarget(stripped, close)) continue;
            lines.push(lineAt(m.index));
        }
    }
    if (opts.configCall) {
        for (const site of configCallSites(stripped).computed) {
            const close = skipToEnclosingClose(stripped, site.open);
            if (close !== -1 && isAssignmentTarget(stripped, close)) continue;
            lines.push(lineAt(site.index));
        }
    }
    lines.push(...envEscapeLines(stripped, opts.configEnvExport, opts.configModule));
    lines.sort((a, b) => a - b);
    return lines;
}

/** Lines of a component's docs that mention the variable by name. */
function docLinesFor(docLines, name) {
    const mention = new RegExp(`(?<![A-Za-z0-9_])${name}(?![A-Za-z0-9_])`);
    return docLines.filter((l) => mention.test(l));
}

// A leading table cell of the form `SOME_VARIABLE`, which is how every
// configuration table in the doc set names the row's subject.
//
// The bound is two characters, not four. A four-character floor meant a short
// variable's row was never recognised as that variable's claim, so its default
// cell stayed in a NEIGHBOUR's asserting set and could launder the neighbour's
// value; the failure direction is a silent pass, which is the one this file
// exists to stop. Single characters stay out on purpose: the doc set has live
// one-letter leading cells (`B`, `T`, `I`, `O`, `H` in the wire field-code
// tables) that are column codes rather than variables, and dropping those rows
// would lose real assertions.
const ROW_SUBJECT = /`([A-Z][A-Z0-9_]{1,})`/;

/**
 * The mentioning lines that could ASSERT this variable's default.
 *
 * A neighbour's table row mentions a variable all the time, because that is how
 * a row explains what it relates to: `SOURCE_STRIKE_WINDOW`'s row names
 * `SOURCE_EVICT_THRESHOLD`, and its own default cell (`200`) then satisfied the
 * threshold's comparison as readily as the threshold's real `3`. A
 * table row whose leading cell names a DIFFERENT variable is that variable's
 * claim, so it is dropped here. Prose, and rows whose leading cell is a label
 * rather than a variable, are kept: those genuinely do talk about this one.
 */
function assertingRows(rows, name) {
    return rows.filter((r) => {
        if (!/^\s*\|/.test(r)) return true;
        const first = r.split('|')[1];
        if (first === undefined) return true;
        const subject = ROW_SUBJECT.exec(first);
        return !subject || subject[1] === name;
    });
}

// A `|| 0` default is often written as a word. The word must occupy the same
// asserting position as any other default; a description that only explains
// how to disable a nonzero default is not evidence that zero is the default.
const ZERO_WORD = '(?:none|unset|disabled|disable|off|no limit|unlimited)';

/** Escapes a default value so it matches literally, metacharacters and all. */
function escapeLiteral(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// One trailing parenthetical after a value, which is how the doc set glosses a
// number it has just asserted: `4194304` (4 MiB), `0` (auto), `600000` (10 min).
const GLOSS = '(?:\\s*\\([^)]*\\))?';

// The unquoted value must end before whitespace, a table boundary or the end of
// the line. Closing sentence and clause punctuation may sit between the value
// and that boundary, but punctuation belonging to a longer value may not.
const TOKEN_END = '(?=[.,;:!?)\\]]*(?:\\s|\\||$))';
const DEFAULT_KEYWORD = '[Dd][Ee][Ff][Aa][Uu][Ll][Tt][Ss]?';
const DEFAULT_CONNECTOR = '(?:[Tt][Oo]|[Ii][Ss]|=|:)?';

/**
 * Does the row ASSERT this value as the default, rather than merely contain it?
 *
 * Two shapes count, neither of which pins a column: a table cell that is the
 * value and nothing else (`| ... | No | \`true\` | ... |`), or the value
 * IMMEDIATELY after a default keyword (`Defaults to \`true\``). A description
 * that only mentions the value ("Set to `false` to stop this hub publishing
 * ANCHORs") does not. The phrase form allows a connector and nothing else,
 * because a window wide enough to skip prose reaches the row's other value:
 * "defaults to `true`; set it to `false`" would assert both.
 *
 * A value may be QUOTED and it may be GLOSSED, and both are still assertions:
 * the shipped rows write `\`4194304\` (4 MiB)`, `\`0\` (auto)` and `\`"30"\``,
 * which state the default and then explain it. The gloss is one trailing
 * parenthetical, not arbitrary trailing text, so a description cell that opens
 * with the value still fails.
 *
 * Values are case-sensitive because consumers compare environment strings
 * exactly. Only the default keyword and its word connector ignore case.
 */
function assertsDefault(rows, value) {
    const v = escapeLiteral(value);
    // The delimiters are matched in PAIRS. Interpolating an independent `["']?`
    // on each side accepted `'30000"` and a half-open `` `30000 `` as
    // assertions, which credits a malformed row in the one library the platform
    // trusts to judge whether a doc row is correct. Every branch is
    // non-capturing, so nothing downstream reads a group index out of this.
    const quoted  = `(?:"${v}"|'${v}'|${v})`;
    const wrapped = `(?:\`${quoted}\`|${quoted})`;
    const bareCell = new RegExp(`^${wrapped}${GLOSS}$`);
    const asserted = new RegExp(`\\b${DEFAULT_KEYWORD}\\s*${DEFAULT_CONNECTOR}\\s*${wrapped}${TOKEN_END}`);
    return rows.some((r) => r.split('|').some((cell) => bareCell.test(cell.trim())) || asserted.test(r));
}

/** A word meaning zero in a bare table cell or immediately after "default". */
function assertsZeroWord(rows) {
    const wrapped = `(?:\`${ZERO_WORD}\`|${ZERO_WORD})`;
    const bareCell = new RegExp(`^${wrapped}${GLOSS}$`, 'i');
    const asserted = new RegExp(
        `\\b${DEFAULT_KEYWORD}\\s*${DEFAULT_CONNECTOR}\\s*${wrapped}${TOKEN_END}`,
        'i',
    );
    return rows.some((r) => r.split('|').some((cell) => bareCell.test(cell.trim())) || asserted.test(r));
}

// A value token in an asserting position: backticked, quoted, or a bare number.
const VALUE_TOKEN = '(?:`[^`|]+`|"[^"|]+"|\'[^\'|]+\'|-?\\d[\\d_.,]*)';
const ZERO_VALUE = new RegExp(`^(?:0|${ZERO_WORD})$`, 'i');
const VARIABLE_CELL = /^`[A-Z][A-Z0-9_]{1,}`$/;

/** Strips one pair of backticks and then one pair of matching quotes. */
function unwrapToken(token) {
    return token.replace(/^`([^`]*)`$/, '$1').replace(/^(["'])(.*)\1$/, '$2').trim();
}

/**
 * Does any row assert a default other than zero?
 *
 * The zero-word rule does not pin a column, so a description cell that reads
 * only `Disabled` is a bare cell too. A row that also carries a bare nonzero
 * value cell, or a default phrase naming one, is asserting that value, and the
 * zero word must not override it. Cells naming a variable are its subject, not
 * a value.
 */
function assertsNonZero(rows) {
    const cell = new RegExp(`^(${VALUE_TOKEN})${GLOSS}$`);
    const phrase = new RegExp(`\\b${DEFAULT_KEYWORD}\\s*${DEFAULT_CONNECTOR}\\s*(${VALUE_TOKEN})${TOKEN_END}`, 'g');
    const nonZero = (token) => !ZERO_VALUE.test(unwrapToken(token));
    return rows.some((r) => {
        const cells = /^\s*\|/.test(r) ? r.split('|').map((c) => c.trim()) : [];
        const inCell = cells.some((c) => {
            const m = cell.exec(c);
            return m !== null && !VARIABLE_CELL.test(m[1]) && nonZero(m[1]);
        });
        return inCell || [...r.matchAll(phrase)].some((m) => nonZero(m[1]));
    });
}

/**
 * Is the default present on any doc line for the variable?
 *
 * Deliberately lenient about where in the row the value sits: the doc set
 * uses several table shapes, and pinning a column would break on the next one.
 * Strict about the value, which is the part that goes stale.
 *
 * EVERY value shape must be ASSERTED, because presence alone is VACUOUS.
 * A row documenting a switch names both states by
 * construction: `REQUIRE_SIGNATURES` says "Defaults to `true` ... pass `false`
 * to bootstrap", so `true` and `false` were equally "documented" and the check
 * passed whichever one the code held. A number is masked the same way by any
 * other number the row happens to carry: the unit gloss, an HTTP status, a
 * neighbouring variable's value. Measured at HEAD over the 11 gated components,
 * 60 of the 173 numeric passes had a contradicting number in their own rows that
 * matched equally well, `EXPLORER_VM_MAX_STATE_BYTES` among them, where the row
 * asserts `4194304` and the pass came from the `4` in its `(4 MiB)` gloss.
 *
 * The earlier reading that numbers had "zero live instances" of this masking
 * measured only the finding's literal range example (`valid range 1-3000`) and
 * missed the gloss class, which is the one that ships. Requiring assertion for
 * both shapes leaves the whole fleet green, once `readOperand` stops recording
 * `4` for `4 * 1024 * 1024` and the hub's rate limit gets a row that states its
 * default rather than only mentioning it in prose. Together with `assertingRows`
 * dropping a neighbour's table row, that takes the masked numeric passes from 60
 * of 173 to 8.
 *
 * WHAT THE 8 ARE, so the next reader does not re-measure it: a UNIT-CONVERTED
 * gloss that is itself phrased as an assertion, `WS_BACKPRESSURE_MAX_BYTES`'s
 * "default 16 MiB" beside its real `16777216`. Zero words follow the same
 * assertion rule: a bare Default cell or a phrase such as "defaults to off".
 * Incidental words elsewhere in a row do not satisfy a zero default, and
 * neither does a bare zero-word cell when the rows also assert a nonzero value.
 *
 * STRINGS ARE ASSERTED TOO, under the same one rule. The earlier reading gave
 * them a position-free mention, on the ground that a word is not masked by a
 * coincidence the way a digit is. The class that actually ships falsifies it: a
 * row that ENUMERATES the allowed values names the rival value by construction,
 * exactly as a switch row names both states. `SYNC_MODE` is the shipped case,
 * `| \`SYNC_MODE\` | Yes | \`server\` | Operating mode: \`server\` or \`client\` |`
 * against a code default of `server`, where flipping only the Default cell to
 * `client` left the word `server` in the description and the check stayed green.
 * One rule for every value shape, so presence alone is vacuous everywhere.
 */
function defaultDocumented(rows, value) {
    if (value === '0' && assertsZeroWord(rows) && !assertsNonZero(rows)) return true;
    return assertsDefault(rows, value);
}

/**
 * Is this recorded default one a doc row can be checked against?
 *
 * `|| ''` means "unset" rather than a value: it is what a row already says with
 * the word None, and an empty needle matches every row, so comparing it would
 * pass whatever the docs said.
 */
function comparableDefault(site) {
    return Boolean(site.default) && site.default.value !== '';
}

/*  ------------------------------------------------------------------
 *  Survey
 *  ------------------------------------------------------------------ */

/**
 * Which of the gated components are actually checked out beside the docs repo.
 *
 * @param {string} platformRoot
 * @returns {string[]}
 */
function presentComponents(platformRoot) {
    return COMPONENTS.filter((c) => fs.existsSync(path.join(platformRoot, `xchain-${c}`, 'package.json')));
}

function assertExactRead(reader, paths, files, label) {
    if (reader.exact && paths.length !== files.size) {
        throw new Error(`${label}: listed ${paths.length} but read ${files.size}`);
    }
}

/**
 * Builds the env-read + doc-line picture each check below reads from.
 *
 * @param {object} opts
 * @param {string} opts.platformRoot   directory holding the xchain-* repos
 * @param {string} opts.docRoot        the xchain-documentation checkout
 * @param {object} opts.serviceReader  tree reader for the service repos
 * @param {object} opts.docReader      tree reader for the doc pages
 * @param {string[]} [opts.components] defaults to those present on disk
 * @returns {Map<string, {vars: Map<string, Array<object>>, docLines: string[], docProse: string[], computed: Array<{file: string, line: number}>, sourceFiles: number}>}
 */
function buildSurvey({ platformRoot, docRoot, serviceReader, docReader, components }) {
    const present = components || presentComponents(platformRoot);
    const survey  = new Map();

    const docPaths = docReader.listPaths(docRoot, ['components']);

    for (const c of present) {
        const repo  = path.join(platformRoot, `xchain-${c}`);
        const paths = serviceReader.listPaths(repo, SOURCE_ROOTS).filter(isSourcePath);
        const files = serviceReader.readFiles(repo, paths);
        assertExactRead(serviceReader, paths, files, `${c} source files`);

        const vars = new Map();
        const computed = [];
        const scanOpts = {
            configView: CONFIG_VIEW_COMPONENTS.has(c),
            configCall: CONFIG_CALL_COMPONENTS.has(c),
            configEnvExport: CONFIG_ENV_EXPORTS.get(c),
        };
        for (const [rel, source] of files) {
            for (const [name, sites] of scanSource(source, scanOpts)) {
                if (NOT_CONFIGURATION(name)) continue;
                if (!vars.has(name)) vars.set(name, []);
                for (const s of sites) vars.get(name).push({ ...s, file: rel });
            }
            const fileOpts = { ...scanOpts, configModule: CONFIG_MODULE_FILE.test(rel) };
            for (const line of scanComputedReads(source, fileOpts)) computed.push({ file: rel, line });
        }

        const mine  = docPaths.filter((p) => isDocPath(p, c));
        const pages = docReader.readFiles(docRoot, mine);
        assertExactRead(docReader, mine, pages, `${c} documentation pages`);
        // Two views of the same pages. `docLines` is everything, which is what
        // "is this variable mentioned at all" has to read. `docProse` drops
        // fenced blocks, because a `.env` snippet, a `docker run -e` line or a
        // mermaid node DEMONSTRATES a value rather than asserting it, and a
        // demonstration launders a wrong default: SYNC_MODE's table row could
        // be rewritten to `client` and five example lines still carried the
        // word `server`, so the drift the check exists for passed.
        const docLines = [];
        const docProse = [];
        for (const text of pages.values()) {
            let fenced = false;
            for (const l of text.split('\n')) {
                docLines.push(l);
                if (/^\s*(```|~~~)/.test(l)) { fenced = !fenced; continue; }
                if (!fenced) docProse.push(l);
            }
        }

        // How many files the component actually contributed, which is what
        // separates "reads no configuration" from "was not read at all".
        survey.set(c, { vars, docLines, docProse, computed, sourceFiles: files.size });
    }

    return survey;
}

/** Total env reads across the survey; a floor on this catches a dead scanner. */
function totalReads(survey) {
    return [...survey.values()].reduce((n, s) => n + s.vars.size, 0);
}

/**
 * Components that were surveyed and yielded no source file at all.
 *
 * The fleet-wide floor on `totalReads` only catches a scanner that died
 * outright. One component going silent hides under it: the hub alone
 * contributes about a third of the fleet's variables, and losing its entire
 * scan still clears 300, at which point every per-component check for the hub
 * passes over an empty set and proves nothing. Counts FILES rather than
 * variables on purpose, so a component that
 * genuinely reads no configuration is not accused of a broken scan.
 */
function checkEmptyScan(survey) {
    const out = [];
    for (const [c, entry] of survey) {
        if (entry.sourceFiles === 0) {
            out.push(`${c}: scanned 0 production source files (${SOURCE_ROOTS.join(', ')}), so its coverage checks proved nothing`);
        }
    }
    return out;
}

/*  ------------------------------------------------------------------
 *  Checks. Each returns a list of human-readable problems, empty when clean,
 *  so the docs suite can assert on them and the CLI can print them.
 *  ------------------------------------------------------------------ */

/**
 * Coverage, scoped per component. A variable read by the hub must appear on
 * the HUB's pages: matching against the whole doc repo lets a name documented
 * elsewhere, with a different meaning, read as covered.
 */
function checkUndocumented(component, entry) {
    const waived = new Set(KNOWN_GAPS[component] || []);
    const out = [];
    for (const [name, sites] of entry.vars) {
        if (waived.has(name)) continue;
        if (docLinesFor(entry.docLines, name).length === 0) {
            out.push(`${name} (read at ${sites[0].file}:${sites[0].line})`);
        }
    }
    return out;
}

/**
 * Documented defaults match the code. The default written in the docs is
 * cross-checked against the literal on the line that reads the variable; this
 * is what caught the NODE_RPC_TIMEOUT divergence.
 *
 * STRING defaults are compared too. They were extracted and then dropped by a
 * numeric-only filter, so `SYNC_MODE || 'server'` could be documented as
 * `client` and pass. A string value rots exactly the way a number
 * does, and the docs are the only place a reader learns it.
 *
 * The comparison reads PROSE, not every line: an example is not an assertion.
 * Enabling string comparison on its own did not actually close the SYNC_MODE
 * case it was reported for, because rewriting that table row to `client` still
 * left `SYNC_MODE=server` in an env snippet, twice in `export` lines, in a
 * `docker run -e` flag and in a mermaid node, any one of which satisfied the
 * match. Whether the variable is mentioned AT ALL is still read from every
 * line, so a variable documented only inside a fence is drift here rather than
 * silence.
 *
 * OUT OF SCOPE ON PURPOSE: a variable none of whose reads carries a literal
 * fallback. A doc row asserting a default for it is not compared, because a
 * bare read does not mean an unsupplied default. The service config modules
 * read the raw value (`get X() { return process.env.X; }`, `const raw =
 * process.env.X;`) and apply the default in a later layer or another file, so
 * the code a scan can see says nothing about it, and a text scan cannot tell
 * that layer from none. Flagging these accuses correct rows fleet-wide. Closing
 * the gap needs a pass that follows the raw value to where it is defaulted.
 */
function checkDefaultDrift(component, entry) {
    const out = [];
    for (const [name, sites] of entry.vars) {
        if (docLinesFor(entry.docLines, name).length === 0) continue;   // checkUndocumented owns this
        const rows = assertingRows(docLinesFor(entry.docProse, name), name);

        const defaulted = sites.filter(comparableDefault);
        if (defaulted.length === 0) continue;

        // Distinct defaults within one component are usually a per-call
        // override rather than drift, so any documented one counts; a value
        // documented nowhere does not.
        const values = [...new Set(defaulted.map((s) => s.default.value))];
        if (!values.some((v) => defaultDocumented(rows, v))) {
            out.push(`${name}: code default ${values.join(' or ')} (${defaulted[0].file}:${defaulted[0].line}) appears on no doc line for it`);
        }
    }
    return out;
}

/**
 * Cross-component divergence. A variable read by two components with DIFFERENT
 * defaults is a trap: one doc row silently describes the wrong behaviour for
 * the other component, so each side must carry its own value.
 *
 * NODE_RPC_TIMEOUT is why this exists: 30000 in the decoder, encoder and
 * utxo-tracker, 60000 in the regtest-miner. Only the decoder's value was
 * documented, so the miner's real timeout was undocumented behind a number
 * that was wrong for it.
 */
function checkDivergentDefaults(survey) {
    const byName = new Map();
    for (const [c, entry] of survey) {
        for (const [name, sites] of entry.vars) {
            const values = [...new Set(sites.filter(comparableDefault).map((s) => s.default.value))];
            if (values.length !== 1) continue;
            if (!byName.has(name)) byName.set(name, new Map());
            byName.get(name).set(c, values[0]);
        }
    }

    const out = [];
    for (const [name, perComponent] of byName) {
        if (new Set(perComponent.values()).size < 2) continue;
        for (const [c, value] of perComponent) {
            // Prose only, for the reason checkDefaultDrift gives: an example
            // line carrying the other component's value would launder this one.
            if (docLinesFor(survey.get(c).docLines, name).length === 0) continue;   // checkUndocumented owns this
            const rows = assertingRows(docLinesFor(survey.get(c).docProse, name), name);
            if (!defaultDocumented(rows, value)) {
                out.push(`${name} defaults to ${value} in ${c} but components/${c}/ does not say so (values across components: ${[...perComponent].map(([k, v]) => `${k}=${v}`).join(', ')})`);
            }
        }
    }
    return out;
}

/**
 * The computed-read ratchet: the blind spot may shrink, never grow.
 *
 * `checkUndocumented` can only fail on a variable it can NAME, so every
 * `process.env[key]` read is invisible to it. That blind spot cannot be closed
 * here (recovering the names needs cross-file tracing of the key maps, including
 * prefixes built from constructor arguments in xchain-hub/src/lib/
 * spend_ceiling.js), and it cannot be waived either: KNOWN_GAPS admits an entry
 * only with the variable's doc row already written, and a computed read has no
 * variable name at all.
 *
 * What it CAN do is stop the blind spot widening, which is the failure mode the
 * finding's own proposal C names. A new computed read in a component is a new
 * pocket of unscannable configuration and fails here until the count is
 * deliberately raised, in a commit that says why. A count that DROPS fails too,
 * for the reason KNOWN_GAPS does: a stale ratchet is a ratchet that has stopped
 * ratcheting.
 *
 * Honest about what it does not buy: a key added to an EXISTING map creates no
 * new site (xchain-node/src/services/database_service.js reads three tuning keys
 * through one `process.env[envVar]`), so this holds the line rather than gating
 * those. Gating them is proposal B and a separate piece of work.
 *
 * Counts per component rather than per file, so moving a read between files in
 * one component is not a false red; the failure message names the sites, so a
 * swap that keeps the count is still visible to the reader of the diff.
 */
const COMPUTED_READ_BASELINE = {
    // Measured 2026-11-20 against the committed trees of all 11 gated
    // components: 216 computed reads or whole-object escape sites.
    decoder: 16, encoder: 11, explorer: 30, hub: 59, indexer: 31, node: 12,
    'regtest-miner': 7, sdk: 11, sync: 23, 'utxo-tracker': 15, vm: 4,
    // explorer 28 -> 30 on 2026-12-21, measured at xchain-explorer origin/develop 3b55c1c1:
    // the hub-source health reader reads env[name + "_" + COIN] and env[name] for its
    // per-coin age thresholds (src/db/readers/health/hub_source.js:31,33).
    // node 11 -> 12 on 2026-12-09, measured at xchain-node origin/develop 81818813:
    // the generated validator signer reads process.env[coin + '_ENCODER_API_KEY']
    // for BTC, LTC and DOGE (src/config/index.js:189). All three names are read by
    // name too and documented in components/node/configuration.md.
    // decoder, encoder, explorer, hub, indexer, sync and utxo-tracker each
    // +1 on 2026-11-20, measured at each origin/develop (decoder 0c1d4b1b,
    // encoder b4caa433, explorer 416a37a1, hub 210dbbdb, indexer 4b672ff7,
    // sync 09c0e243, utxo-tracker 8cfba5d1): the vendored
    // src/observability/index.js:355 destructures `env = process.env` as a
    // default value, an escape now counted rather than skipped as a binding.
    // Visible, not grown.
    // Every component moved when unresolved process.env object escapes joined
    // the ratchet. The regtest-miner count also includes the unresolved
    // PROCESS_ENV forwarding at src/api.js; its named consumers are now traced.
    // hub 6 -> 59 on 2026-11-20, measured at xchain-hub origin/develop 210dbbdb:
    // direct computed reads through config.js's env() call accessor, its
    // zero-argument local aliases and unresolved whole-object escapes now join
    // the ratchet. Raised because the existing blind spot became visible, not
    // because it grew.
    // explorer 15 -> 16 on 2026-11-19, measured at the review-round explorer tree: src/http/ssrf_guard.js:40
    // reads the four standard proxy names (HTTP_PROXY, HTTPS_PROXY and lowercase) from a fixed list only to log
    // that guarded fetches ignore them; documented in components/explorer/configuration.md.
    // explorer 14 -> 15 on 2026-11-16, measured at xchain-explorer origin/develop d9e70efc: the wallet
    // native-history pass-through (src/explorer/native_history.js:50) resolves the per-coin tracker
    // base as env['UTXO_TRACKER_URL_' + coin], the same documented UTXO_TRACKER_URL_<COIN> the address
    // page reads at src/db/readers/entities/addresses.js:118. No new variable; a second site for it.
    // explorer 8 -> 14 on 2026-10-14, measured at xchain-explorer origin/develop 10515996: the
    // computed lookahead now counts a quoted key that goes on to concatenate, which neither
    // pattern counted before. The six newly visible sites are configEnv()['DECODER_API_URL_' + ...]
    // (src/connectors/decoder.js:58, :59), configEnv()['INDEXER_API_URL_' + ...]
    // (src/connectors/indexer.js:42), env['UTXO_TRACKER_URL_' + code]
    // (src/db/readers/entities/addresses.js) and the two per-coin tip keys
    // (src/db/readers/health/tip.js:98, :114). Raised because the blind spot became VISIBLE, not
    // because it grew: every other component's count is unchanged at its origin/develop.
    // indexer 8 -> 9: regtestTimeOverride(envName) adds the computed read.
    // indexer 9 -> 8: consensus-identity.js reads the arming env by literal name.
    // hub 5 -> 6: its gate_registry/regtest_env.js twin of regtestTimeOverride adds the same read.
    // sync 7 -> 8: its vendored regtest_env.js twin of regtestTimeOverride adds the same read.
    // sdk 4 -> 5: its vendored regtest_env.js twin of regtestTimeOverride adds the same read.
    // explorer 7 -> 8: src/explorer/fees_preflight/fee_schedule_cache.js:53 reads configEnv()[name] for EXPLORER_FEESCHEDULE_CACHE_MS and EXPLORER_FEESCHEDULE_STALE_MAX_MS, both documented.
    // explorer 6 -> 7: its vendored regtest_env.js twin of regtestTimeOverride adds the same read.
    // sync 8 -> 7 on 2026-09-25, re-measured by the gate against xchain-sync origin/develop a063a71:
    // the L019-6m-sync renames turned src/api.js:72 into a named read, leaving src/coins/index.js:120,
    // :182, :202, :399 and src/config.js:153, :181, :269. Lowered because the blind spot shrank.
    // sync 10 -> 8 on 2026-09-20, re-measured at xchain-sync origin/develop 8fb8e4d5 by the
    // gate itself: two computed reads became named reads since the 2026-09-15 count, so the
    // ratchet drops to the eight remaining sites (src/api.js:72, src/coins/index.js:120, src/coins/index.js:182, src/coins/index.js:202, src/coins/index.js:399, src/config.js:146, src/config.js:171, src/config.js:259). Lowered because the
    // blind spot shrank, the only direction this table may move.
    // regtest-miner 7 -> 4 on 2026-09-18, re-measured against xchain-regtest-miner
    // origin/develop 02a8ac9: the API split moved src/api.js's three computed reads (the
    // REQUIRED_ENV_VARS presence and trim pair at :127 and the parseInt at :134) onto named
    // reads, leaving only the four coin-registry sites (src/coins/index.js:120, :182, :202,
    // :399). Lowered because the blind spot shrank, which is the only direction this ratchet
    // may move. The stale 7 was measured against a local checkout that origin had moved past,
    // so every venue run reddened for every pusher while a local run stayed green: measure this
    // table at the sibling's origin ref, never at whatever a working checkout happens to hold.
    // indexer 7 -> 8 on 2026-09-17, re-derived against the v0.20.0 landing set (xchain-indexer
    // daf70507 plus the edit that reads the witness lever by name): the mirror-admission barrier
    // family (xchain-indexer 8c50c9d4) added bin/verify-mirror-admission-replay-equivalence.js,
    // which landed with four computed reads. Three became literal reads (the side-process now
    // reads XC_MIRROR_ADMISSION_ACTIVATION by name, documented in components/indexer/
    // configuration.md) and one stays: process.env[o.db.passEnv] in explicitDbParams(). Raised
    // deliberately for that one: --db-pass-env NAMES the password variable at run time so the
    // password never reaches argv or the tool's output, so the key cannot be a literal.
    // hub 6 -> 5, indexer 8 -> 7 and sync 11 -> 10 (activation registry W4, row P1/P3): the
    // carrier logic pin's one computed read (bin/lib/carrier_logic_pin.js:119, the
    // XCHAIN_<NAME>_DIR key built from the repo name) became three reads by literal name,
    // so the pin module scans to zero computed sites in all three repos. Lowered because
    // the blind spot shrank: the three variables are now visible to the coverage gate.
    // hub 5 -> 6, indexer 6 -> 8 and sync 10 -> 11 on 2026-09-15, re-measured against the
    // landed tips (xchain-hub d6a81150, xchain-indexer da12b6e0 and xchain-sync 0264a43):
    // the carrier logic pin landed in all three repos (bin/lib/carrier_logic_pin.js),
    // one new computed process.env read apiece (line 119 in each). indexer picks up a
    // second new site: xchain-indexer f3ef3d16 has bin/consensus-identity.js print and
    // pin carrier_logic_digest, reading it from process.env at line 164. Raised because
    // the reads are new, not because the blind spot changed shape.
    // sync 9 -> 10 on 2026-09-15: the code-structure pass's call-time readEnvNow(key) accessor in src/config.js reads the state-tree metric cap, a new computed site.
    // explorer 7 -> 6 and indexer 7 -> 6 at explorer 7b2a28e3 / indexer 29a1b18e: the
    // hub-mirror client split (xchain-indexer c3000819, vendored into explorer)
    // consolidated 11 process.env reads scattered across hub_db_sync.js's methods into
    // one vendored reader, src/hub/hub_db_sync/env.js, whose single readEnvNow(key)
    // is the sole process.env[key] site (line 43) every caller now goes through.
    // Lowered because the count fell, NOT because the unscannable surface shrank: the
    // same keys are read, one hop further away.
    // hub 11 -> 5 at hub f3401e34 (52671173 routed the anchor family's six reads through
    // config.env(), the same one-hop-further shape as below). What remains: the prune
    // tool's one and the four vendored src/coins/index.js sites.
    // hub 33 -> 11 on 2026-09-15, re-derived at the hub stack that follows 21cadb00: the
    // code-structure pass routed the api boot check, the attestation relay's per-coin
    // endpoints, the cross-chain engines' indexer keys, the hub indexer-url and peer
    // roster reads, the spend guard, the CLI child env and the roll-call tunables through
    // hubConfig.env(), which this scanner does not match. The eleven left are the anchor
    // family's six (checkpoint_engine/options.js, publisher/state.js, reorg_handler.js),
    // the prune tool's one and the four vendored src/coins/index.js sites. Lowered because
    // the count fell, NOT because the unscannable surface shrank: the same computed keys
    // are read, one hop further away.
    // hub 35 -> 33 on 2026-09-15, re-derived at xchain-hub 21cadb00: the code-structure
    // pass routed SpendCeiling's two computed reads through the config home's call-time
    // accessor, so src/lib/spend_ceiling.js:60 and :62 now read hubConfig.env()[maxKey]
    // and [windowKey] instead of process.env, which this scanner does not match. The
    // pass's api.js, cross-chain, anchor, attestation and rollcall splits moved the
    // other sites between files without changing the count, which is what counting per
    // component rather than per file is for. Lowered because the count fell, NOT because
    // the unscannable surface shrank: the same <PREFIX>_MAX_PUBLISHES_PER_WINDOW and
    // <PREFIX>_SPEND_WINDOW_MS keys are read, one hop further away.
    // explorer 9 -> 7 on 2026-09-15, re-derived at xchain-explorer 4e73514: the query
    // builder split moved the two envPrefix + '_MS' / '_MAX' reads out of
    // src/db/query_sql.js into src/db/query_sql/query_limits.js, where they read the
    // config view rather than process.env, so the scanner no longer matches them. The
    // seven that remain are the four vendored src/coins/index.js sites, the view's own
    // passthrough in src/config.js and the two in the vendored src/hub/hub_db_sync.js.
    // Lowered because the count fell, NOT because the unscannable surface shrank.
    // indexer 10 -> 7 on 2026-09-15, re-derived at xchain-indexer 4759f9eb: the residue
    // landing routed the bridge transport's three origin-chain reads through the config
    // home (src/consensus/bridge_proof_client/transport.js onto src/config.js). Lowered
    // because the count fell, NOT because the surface shrank: the same per-coin keys are
    // read, one hop further away. The sdk stays 4: xchain-sdk bin/preflight_indexer_root.js
    // reads XCHAIN_ALLOW_NO_INDEXER by its literal name, documented in
    // components/sdk/configuration.md.
    // node 23 -> 5 on 2026-09-14, re-derived at xchain-node d384ef4: the config-home pass
    // (xchain-node 11e4000) declared the computed reads outside the config home as named
    // views in src/config/env_views.js, all bound through one process.env[name] at
    // src/config/index.js:453. Lowered because the count fell, NOT because the surface
    // shrank: the views still build names from a module, coin or network.
    // sync 10 -> 9 on 2026-09-14, re-derived at xchain-sync 0e06951: the same pass
    // (xchain-sync 0c5f1ab) routed the pinned-validator, pool-sizing and shutdown reads
    // through two call-time accessors, src/config.js:155 and :239. Lowered on the same terms.
    // indexer 11 -> 10 on 2026-09-14, re-derived at xchain-indexer 427a0b4: the residue fold
    // (xchain-indexer 57e49dd0) moved src/api.js's REQUIRED_ENV boot check from
    // process.env[key] onto the config home's CONFIG_ENV snapshot, whose every key is a
    // named read in src/config.js. The same commit gave SHUTDOWN_TIMEOUT_MS its named
    // read there, which is what surfaced its row in components/indexer/configuration.md.
    // explorer 7 -> 9 on 2026-09-14, re-derived at xchain-explorer a610975: the scanner
    // now matches reads through config.js's `env` view (CONFIG_VIEW_COMPUTED_READ), so
    // the two envPrefix + '_MS' / '_MAX' reads in src/db/query_sql.js:90 and :201 are
    // counted again. Raised because the blind spot became VISIBLE, not because it grew:
    // no new computed read landed. config.js's own process.env[k] (the view's single
    // passthrough, src/config.js:138) stays in the count. Still counted nowhere, by
    // this or by COMPUTED_READ: a bracket key that OPENS with a quote and then
    // concatenates (`env['UTXO_TRACKER_URL_' + code]`, src/db/readers/entities.js:272,
    // and the two per-coin tip-age keys in src/db/readers/health.js:112 and :128).
    // explorer 8 -> 7 on 2026-09-14: the explorer split db.js into reader modules and
    // routed its env reads through config.js's `env` view. The two computed reads of
    // envPrefix + '_MS' and envPrefix + '_MAX' left db.js and now read
    // this.configInfo.env[...] in src/db/query_sql.js, which this scanner does not
    // match, while the view's own process.env[k] (src/config.js) adds one site that
    // stands for every read through it. Lowered because the count fell, NOT because
    // the unscannable surface shrank: the same keys are read, one hop further away.
    // indexer 8 -> 11 on 2026-09-12: the bridge settle pass landed. bridge_proof_client.js
    // resolves the origin chain's indexer through process.env[coin + '_INDEXER_API_URL'],
    // process.env[coin + '_INDEXER_URL'] and process.env[coin + '_INDEXER_API_KEY']
    // (src/consensus/bridge_proof_client.js:132-134), documented as the <COIN>_INDEXER_* rows in
    // components/indexer/configuration.md. Raised deliberately, for the reason the hub's
    // bridge engine was: an escrow proof is only verifiable against the chain the lock
    // landed on, so the key name is built from the origin coin and cannot be a literal.
    // hub 33 -> 35 on 2026-09-12: the cross-chain bridge engine landed as
    // xchain-hub 9d103c8. CrossChainBridgeEngine.js reads process.env[coin +
    // '_INDEXER_URL'] and process.env[coin + '_INDEXER_API_KEY'] per origin chain
    // (src/CrossChainBridgeEngine.js:158-159), both of which carry rows in
    // components/hub/configuration.md. Raised deliberately: the bridge reads one
    // indexer per origin chain rather than one global endpoint, because a bridged
    // token's source leg is only verifiable against the chain it was locked on,
    // so the key name has to be built from the coin and cannot be a literal.
    // sync 9 -> 10 on 2026-09-11: the persistent replica-gap escalation landed as
    // xchain-sync a4c23f9. ClientSync._numericSetting() reads process.env[key]
    // for REPLICA_GAP_ALERT_SWEEPS and REPLICA_GAP_ALERT_REPEAT_MS, both of which
    // carry rows in components/sync/configuration.md. Raised deliberately: the
    // one helper gives both tunables the same config-first, env-second, never-NaN
    // contract, where an unusable value keeps the documented default instead of
    // making a sweep alert always or never.
    // indexer and explorer 7 -> 8 on 2026-09-11: the hub-mirror stream watermark
    // bound landed as xchain-indexer 74fae9c8 and rode into the explorer with the
    // twin resync xchain-explorer 6cdcb0f. resolveWatermarkStallMs() in
    // src/hub/hub_db_sync.js reads process.env[envKey] for HUB_SYNC_WATERMARK_STALL_S
    // and HUB_SYNC_WATERMARK_STALL_EXIT_S, both of which carry rows in
    // components/indexer/configuration.md and components/explorer/configuration.md.
    // One new site per component, because hub_db_sync.js is a byte twin. Raised
    // deliberately: the indirection is what gives both stall windows the same
    // fallback contract, where an unusable value warns and keeps the documented
    // default instead of throwing, since a bad value here can only mis-time a log
    // line and must never stop a service from booting.
    // indexer 6 -> 7 on 2026-09-06: config.js resolveCoinpayExpiration() reads
    // process.env[envKey] for XCHAIN_COINPAY_EXPIRATION_S, which carries a row in
    // components/indexer/configuration.md. Raised deliberately: the indirection is
    // what lets one resolver enforce the regtest-only rule (ignore-with-warning
    // off regtest, positive-integer check on it) for a consensus input, instead
    // of repeating that guard at the read site.
    // hub 31 -> 33 on 2026-09-03: RollcallRound.resolveTunable() reads
    // process.env[name] twice for the three ROLLCALL_*_BLOCKS tunables, and
    // attest_response_timing.js reads ATTEST_RESPONSE_FORWARD_S_OVERRIDE by its
    // constant. All four names carry rows in components/hub/configuration.md.
    // Raised to match the committed trees, which had landed on origin ahead of
    // the rows; the roll-call indirection is what gives each tunable one NaN guard.
    // node 20 -> 23 on 2026-09-04: ConfigService forwards the three hub-mirror
    // grace windows to the indexer by name (process.env[varName] in one loop), so
    // the operator sets each once on the node and the indexer inherits it. All
    // three carry rows in components/node/configuration.md. Raised deliberately:
    // the indirection is what lets regtest default the trio to 0 while a host
    // value still wins, which a per-name read would have to repeat three times.
    // node 17 -> 20 on 2026-09-03: ConfigService passes the roll-call rail env
    // through to the indexer and hub by name (process.env[varName], read three
    // times in one guard), so the operator sets each variable once on the node.
    // node 16 -> 17 on 2026-09-01, with v0.12.2: ValidatorService.resolveImportedWif()
    // reads process.env[envName] so one function serves both key imports, and the two
    // names it resolves (XCHAIN_NODE_STAKE_WIF, XCHAIN_NODE_DOGE_WIF) each carry a row
    // in components/node/configuration.md. Raised deliberately rather than to clear a
    // gate: the indirection is what lets an import fall back to a hidden prompt when
    // the env is unset, which is the behaviour that keeps a private key off the
    // command line in an interactive install.
    // utxo-tracker 7 -> 8 on 2026-08-20: api.js envInt() centralises validation for the
    // five BULK_SYNC_* knobs, so each is read as process.env[name]. Raised deliberately,
    // not to clear a gate: all five carry rows in components/utxo-tracker/configuration.md,
    // and the indirection buys a NaN guard on knobs a bare parseInt degrades silently.
    // utxo-tracker 8 -> 7 on 2026-09-12: the numeric operator-override validation
    // replaced one computed read with a named one, so the ratchet drops to match.
};

function checkComputedReads(survey) {
    const out = [];
    for (const [c, entry] of survey) {
        // Refuse an entry with no computed-read list (a missing list read as zero passes a zero baseline blind).
        if (!Array.isArray(entry.computed)) {
            out.push(`${c}: the survey entry carries no computed-read list, so the ratchet cannot measure it; buildSurvey must set entry.computed to an array.`);
            continue;
        }
        const sites = entry.computed;
        // Fail a surveyed component with no baseline, so a newly gated component cannot join unmeasured.
        if (!(c in COMPUTED_READ_BASELINE)) {
            const where = sites.map((s) => `${s.file}:${s.line}`).join(', ') || 'none';
            out.push(`${c}: ${sites.length} computed env reads and no COMPUTED_READ_BASELINE entry, so the blind spot is unmeasured; add "${c}: ${sites.length}" with a dated comment, measured against the sibling's origin tip, not a local checkout. Sites: ${where}`);
            continue;
        }
        const allowed = COMPUTED_READ_BASELINE[c];
        if (sites.length === allowed) continue;
        const where = sites.map((s) => `${s.file}:${s.line}`).join(', ') || 'none';
        out.push(sites.length > allowed
            ? `${c}: ${sites.length} computed env reads, baseline ${allowed}. A computed read is invisible to the coverage gate, so this is new unscannable configuration; document the variables and raise the baseline deliberately, or read them by name. Sites: ${where}`
            : `${c}: ${sites.length} computed env reads, baseline ${allowed}. The ratchet only holds if it is lowered when the blind spot shrinks; set the baseline to ${sites.length}. Sites: ${where}`);
    }
    return out;
}

/** The ratchet: a KNOWN_GAPS entry that no longer describes a gap, or names no gated component, must go. */
function checkStaleKnownGaps(survey) {
    const out = [];
    for (const [c, names] of Object.entries(KNOWN_GAPS)) {
        // Report a key outside COMPONENTS: no survey ever holds it, so the skip below would hide it forever.
        if (!COMPONENTS.includes(c)) {
            out.push(`${c}: KNOWN_GAPS key is not a gated component (not in COMPONENTS), so its waivers guard nothing; fix the name or delete the entry`);
            continue;
        }
        if (!survey.has(c)) continue;
        const entry = survey.get(c);
        for (const name of names) {
            if (!entry.vars.has(name)) out.push(`${c}/${name}: no longer read by the code`);
            else if (docLinesFor(entry.docLines, name).length > 0) out.push(`${c}/${name}: now documented`);
        }
    }
    return out;
}

module.exports = {
    COMPONENTS, SOURCE_ROOTS, SKIP_DIRS, KNOWN_GAPS, ENV_READ, COMPUTED_READ, NOT_CONFIGURATION,
    CONFIG_VIEW_COMPONENTS, CONFIG_VIEW_READ, CONFIG_VIEW_COMPUTED_READ, configViewAccessors,
    CONFIG_CALL_COMPONENTS, CONFIG_ENV_EXPORTS, CONFIG_MODULE_FILE,
    COMPUTED_READ_BASELINE,
    isSourcePath, isDocPath,
    workingTreeReader, committedTreeReader, parseCatFileBatch, isGitRepo,
    extractDefault, stripComments, scanSource, scanComputedReads, docLinesFor, assertingRows, defaultDocumented,
    presentComponents, buildSurvey, totalReads, checkEmptyScan,
    checkUndocumented, checkDefaultDrift, checkDivergentDefaults, checkStaleKnownGaps,
    checkComputedReads,
};
