#!/usr/bin/env node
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
 * Generates protocol/flag-days.md from the indexer's activation registry and
 * the documentation canon's published activation maps.
 *
 * WHY. Five doc pages and the whitepaper quoted the coordinated
 * contract-era flag-day as a literal DATE. A flag-day date is not a fact about
 * the protocol, it is the current value of a constant, and the constant has
 * been repinned twice (2026-10-01 -> 2026-08-17 -> 2026-08-07). Prose has no
 * way to notice its source moving, so every repin silently rotted a dozen
 * sentences at once, and the 2026-08-06 review found BOTH the pages and the
 * findings that flagged them stale against the same constant.
 *
 * THE REPAIR IS THE DIRECTION OF THE COPY. Rather than sweeping the date into
 * more places and guarding each one, every page now names the GATE and links
 * here, and this one page is generated. A repin regenerates one file; nothing
 * else in the tree carries a value that can rot.
 *
 * WHERE THE VALUES COME FROM. `xchain-indexer/src/protocol_changes.js` is the
 * registry's entry, and its rows live in the part files under
 * `src/protocol_changes/`: the time table as array rows
 * `['NAME', 'X.Y.Z', mainnet_time, ...]` in `changes_*.js` (the older
 * `addChange(name, version, mainnet_time, ...)` call shape is still read, for
 * a tree that predates the split), plus the handful of gates declared as
 * `const NAME_MAINNET_TIME` in `flag_times*.js`. Three more time-keyed gates
 * ship as standalone sibling modules in `src/` (they are registered next to
 * the query they gate rather than in the registry), so those are read too;
 * leaving them out would publish an inventory that calls itself complete and
 * is not.
 *
 * THE SOURCE IS READ AS TEXT, NOT REQUIRED. What this page asserts about the
 * registry is asserted about its LITERALS: a retired row parked in a comment
 * must not be published, a separator-formatted or arithmetic time slot must be
 * refused rather than guessed at, and a declaration in a shape the parse does
 * not know must be loud. A required module has already resolved all of that
 * away, so the fixtures under test/flag-day-literals.test.js could not drive
 * it. The entry plus every part is read as one text (lib/indexer-source.js),
 * and every refusal names the part file and line it came from.
 *
 * A standalone documentation clone has no sibling indexer. The generated page
 * is COMMITTED, so such a clone still reads correct values; only regeneration
 * needs the sibling, and test/flag-day-literals.test.js skips its currency
 * check when the sibling is absent rather than failing on a missing repo.
 *
 * Run: node bin/generate-flag-days.js   (from the documentation repo root)
 *
 ********************************************************************/

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { locatedModuleSource } = require('../lib/indexer-source.js');
const { stripComments } = require('../lib/env-var-doc-coverage.js');
const { renderStartBlocks } = require('../lib/january_release.js');

const DOC_ROOT = path.resolve(__dirname, '..');
const INDEXER_SRC = path.resolve(DOC_ROOT, '../xchain-indexer/src');
const REGISTRY = path.join(INDEXER_SRC, 'protocol_changes.js');
const OUTPUT = path.join(DOC_ROOT, 'protocol', 'flag-days.md');
const CANONICAL_CONSTANTS = path.join(DOC_ROOT, 'protocol', 'constants.js');

// The registry's own files as ONE text, comments blanked, with the map back to
// the part file and line an offset came from. Every registry pass below reads
// this rather than the entry alone, because the rows moved into the parts and
// a pass that read the entry would find no row and publish an empty page.
function registrySources(indexerSrc) {
    const source = locatedModuleSource(path.join(indexerSrc, 'protocol_changes.js'), indexerSrc);
    const rel = (file) => path.relative(indexerSrc, file);
    return {
        indexerSrc,
        raw: source.text,
        // Blanked FILE BY FILE and re-joined the same way, so an unterminated
        // shape in one part cannot blank the next and every offset still maps.
        scannable: source.parts.map((p) => withoutComments(p.text)).join('\n'),
        fileAt: (index) => rel(source.where(index).file),
        where: (index) => { const at = source.where(index); return `${rel(at.file)} line ${at.line}`; },
    };
}

/**
 * Lower bound for "this number is a Unix timestamp, not a block height".
 * Block heights are seven digits today and stay under a billion for centuries;
 * every real activation timestamp is past 2001. The two ranges cannot collide,
 * which is what lets one scan read both kinds of threshold without a per-gate
 * table saying which is which.
 */
const TIMESTAMP_FLOOR = 1_000_000_000;

/**
 * Upper bound past which a value is an UNARMED sentinel rather than a date
 * anybody scheduled. `consensus/gates/price_pair_gate.js` parks 9999999999 (year 2286)
 * exactly so no operator reads it as a plan. Publishing it as a flag day would
 * put a fake commitment on a page implementers read.
 */
const SENTINEL_FLOOR = 4_102_444_800; // 2100-01-01T00:00:00Z

/** `2026-08-07 00:00:00 UTC` from a Unix seconds value. */
function utcInstant(seconds) {
    return `${new Date(seconds * 1000).toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, '')} UTC`;
}

/** `2026-08-07` from a Unix seconds value. */
function utcDate(seconds) {
    return new Date(seconds * 1000).toISOString().slice(0, 10);
}

/** 1-based line number of a character offset, for naming an offending line. */
function lineAt(text, index) {
    return text.slice(0, index).split('\n').length;
}

// The comment stripper is the one lib/env-var-doc-coverage.js owns: it was
// ported from here and the two had to stay byte-identical, so this file now
// reads the one copy instead of carrying a twin. It blanks every comment body,
// keeping length and newlines, so offsets and line numbers still line up with
// the raw text; a regex literal and a string are copied whole, because the
// `//` inside either starts no comment. The completeness scan reads this
// rather than the source, because dead code inside a block comment is not a
// declaration.
const withoutComments = stripComments;

/**
 * A time argument of a call, when it can affect this page.
 *
 * A registry constant is resolved when supplied. Returns null for any value
 * below the time-keyed floor, explicit null/UNPINNED placeholders, empty slots,
 * or calls with too few arguments. The bare UNARMED name is time-keyed by syntax
 * alone. Any other identifier is unreadable, because silently guessing that it
 * is inert can drop a renamed time constant from the generated inventory.
 *
 * Anything else (arithmetic, hex, a member access, a call) returns
 * `{ unreadable: text }` rather than null. Null means "read, and cannot affect
 * this page"; an expression was never read, so its value is unknown and the
 * completeness guard has to refuse it instead of treating it as quiet.
 *
 * `open` is the index of the `(` of a call or the `[` of an array row; the
 * arguments are read the same way from either.
 */
function timeSlotLiteral(text, open, slotIndex, constants = new Map()) {
    if (text[open] !== '(' && text[open] !== '[') return null;

    const args = [];
    let depth = 0;
    let start = open + 1;
    let i = start;
    for (; i < text.length; i++) {
        const ch = text[i];
        if (ch === '(' || ch === '[' || ch === '{') depth++;
        else if (ch === ')' || ch === ']' || ch === '}') {
            if (depth === 0) { args.push(text.slice(start, i)); break; }
            depth--;
        } else if (ch === ',' && depth === 0) { args.push(text.slice(start, i)); start = i + 1; }
    }
    if (args.length <= slotIndex) return null;

    const slot = args[slotIndex].trim();
    if (slot === 'UNARMED') return { time: 'UNARMED', via: null };
    const raw = slot.replace(/_/g, '');
    let time;
    let via = null;
    if (/^\d+$/.test(raw)) time = Number(raw);
    else if (constants.has(slot)) { time = constants.get(slot); via = slot; }
    else if (slot === '' || slot === 'null' || slot === 'UNPINNED') return null;
    else if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(slot)) return { unreadable: slot };
    else return { unreadable: slot };
    return time >= TIMESTAMP_FLOOR ? { time, via } : null;
}

/**
 * The `{ ... }` body of the object literal whose opening brace sits at `open`,
 * or null when the braces never close.
 *
 * Brace-counted rather than matched, because an activation map nests:
 * `consensus/gates/state_subtree_gate.js` keys three per-slot maps inside one const.
 */
function objectBody(text, open) {
    let depth = 0;
    for (let i = open; i < text.length; i++) {
        if (text[i] === '{') depth++;
        else if (text[i] === '}' && --depth === 0) return text.slice(open + 1, i);
    }
    return null;
}

/** Reads a property expression through its top-level comma or closing bracket. */
function propertyValue(text, start) {
    let depth = 0;
    let quote = null;
    for (let i = start; i < text.length; i++) {
        const ch = text[i];
        if (quote !== null) {
            if (ch === '\\') i++;
            else if (ch === quote) quote = null;
            continue;
        }
        if (ch === "'" || ch === '"' || ch === '`') quote = ch;
        else if (ch === '(' || ch === '[' || ch === '{') depth++;
        else if (ch === ')' || ch === ']' || ch === '}') {
            if (depth === 0) return { text: text.slice(start, i).trim(), end: i };
            depth--;
        } else if (ch === ',' && depth === 0) {
            return { text: text.slice(start, i).trim(), end: i };
        }
    }
    return { text: text.slice(start).trim().replace(/;$/, ''), end: text.length };
}

function propertyText(body, pattern) {
    pattern.lastIndex = 0;
    const match = pattern.exec(body);
    return match === null ? null : propertyValue(body, match.index + match[0].length).text;
}

/** A `const NAME = {` activation map in a sibling module. */
const SIBLING_MAP = /const\s+([A-Z][A-Z0-9_]*)\s*=\s*\{/g;

/** A plain network key in any object-literal spelling JavaScript treats alike. */
function networkKeySource(network) {
    return `(?:${network}|'${network}'|"${network}")`;
}

/** The key of a mainnet threshold inside such a map, plain or keyed per coin. */
const SIBLING_MAINNET_SLOT = new RegExp(
    `(?:^|[{,\\s])(${networkKeySource('mainnet')}|['"][A-Z]+:mainnet['"])\\s*:\\s*`,
    'g',
);

/**
 * What the sibling scan makes of a `mainnet:` value: a number it read, a shape
 * it is deliberately quiet about, or one it refuses.
 *
 * Explicit `null`, `UNPINNED` and `UNARMED` shapes stay quiet. Any other
 * identifier is unreadable because treating an unknown name as inert can drop
 * a renamed time constant. Everything else can also hide a live threshold. A
 * number is a `TIME_LITERAL` (separators allowed only between digits), read the
 * same way `registryCalls` reads a time slot.
 */
function readMainnetSlot(raw) {
    const value = raw.trim().replace(/;$/, '');
    if (/^(?:null|UNPINNED|UNARMED)$/.test(value)) return { kind: 'quiet' };
    // Test the separator grammar before stripping, so `_1786060800` stays a name.
    if (TIME_LITERAL.test(value)) return { kind: 'number', time: Number(value.replace(/_/g, '')) };
    if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(value)) return { kind: 'unreadable' };
    return { kind: 'unreadable' };
}

/**
 * Every time-keyed gate the sibling `*_activation.js` modules declare, and the
 * slots this scan refuses to guess at. Since W5 the indexer keeps no top-level
 * `*_activation.js` (every map is a registry row and the logic modules sit under
 * `src/consensus/gates/`), so the scan finds nothing there; it stays as the
 * pre-W3 fallback the registry arm supersedes.
 *
 * READ WITH THE REGISTRY ARM'S RIGOR, which it once lacked in three ways. It
 * scanned raw text, so a retired map parked in a block comment was published as
 * a live row; it took the FIRST `mainnet:` per file, so the second map in a
 * multi-map module could never enter the page (the anchor-reward module
 * alone declares three); and it named the gate after the FILE, which cannot
 * name more than one map. Comments are stripped, every map is scanned, and each
 * gate is named by its enclosing const.
 *
 * WHY THE GUARD IS VALUE-GATED, exactly as `assertEveryDeclarationParsed` is.
 * Eleven of the twenty-four modules declare no bare `mainnet:` slot at all
 * (they key per coin, because one shared height cannot fit BTC and DOGE at
 * once) and one declares no mainnet threshold whatever, so refusing a module
 * that exposes no readable slot would fail the build on twelve correct files.
 * A slot is loud only when it could have carried a row: an unreadable value in
 * any mainnet slot, or a per-coin slot holding a time rather than a height.
 *
 * HONEST LIMIT. A threshold under a RENAMED key (`mainnet_time:`) is still
 * dropped in silence, and cannot be made loud without false-firing on those
 * twelve modules. The registry arm has the same blind spot for the same reason.
 */
function collectSiblingGates(indexerSrc, add) {
    const unreadable = [];

    for (const name of fs.readdirSync(indexerSrc).filter((f) => f.endsWith('_activation.js')).sort()) {
        const text = withoutComments(fs.readFileSync(path.join(indexerSrc, name), 'utf8'));
        for (const decl of text.matchAll(SIBLING_MAP)) {
            const body = objectBody(text, decl.index + decl[0].length - 1);
            if (body !== null) collectMapSlots(body, decl[1], name, name, add, unreadable);
        }
    }

    if (unreadable.length > 0) {
        throw new Error(
            'a sibling activation module declares a mainnet threshold this generator cannot read, so '
            + 'protocol/flag-days.md would publish an inventory that calls itself complete and is not:\n  '
            + unreadable.join('\n  ')
            + '\n\nThe sibling scan reads `mainnet: <digits>` inside a `const NAME = { ... }` map and stays '
            + 'quiet for explicit `null`, `UNPINNED` and `UNARMED` placeholders. Either write the threshold in that '
            + 'shape or widen the parse in bin/generate-flag-days.js deliberately.',
        );
    }
}

/**
 * Every mainnet slot of one activation map body, into `add` as `(gate, time,
 * source)`, or into `unreadable` under `label` when the scan refuses it. The
 * one reader behind the sibling scan and the gate-row pass: the map is the
 * same shape in a `const NAME = {` declaration and in an `addGate` row.
 */
function collectMapSlots(body, gate, source, label, add, unreadable) {
    SIBLING_MAINNET_SLOT.lastIndex = 0;
    let slot;
    while ((slot = SIBLING_MAINNET_SLOT.exec(body)) !== null) {
        const value = propertyValue(body, SIBLING_MAINNET_SLOT.lastIndex);
        SIBLING_MAINNET_SLOT.lastIndex = Math.max(SIBLING_MAINNET_SLOT.lastIndex, value.end);
        const key = slot[1].replace(/^(['"])(.*)\1$/, '$2');
        const read = readMainnetSlot(value.text);
        const where = `${label}: ${gate}.${key} = ${value.text || '(nothing this scan can read)'}`;
        if (read.kind === 'unreadable') unreadable.push(where);
        else if (read.kind !== 'number') continue;
        else if (key === 'mainnet') add(gate, read.time, source);
        else if (read.time >= TIMESTAMP_FLOOR && read.time < SENTINEL_FLOOR) unreadable.push(`${where} is a block TIME, so this page would carry it`);
    }
}

/** An `addGate('<stem>.<NAME>', '<unit>', {` row with an object-literal table. */
const GATE_ROW = /addGate\(\s*'([A-Za-z0-9_/]+)\.([A-Z][A-Z0-9_]*)'\s*,\s*'([a-z]+)'\s*,\s*\{/g;

/** A whole string literal in any quoting, with no escapes or nested quotes. */
const STRING_LITERAL = /^(['"`])([^'"`\\]*)\1$/;

/** The key of a plain mainnet slot inside a table body. */
const BARE_MAINNET_SLOT = new RegExp(
    `(?:^|[{,\\s])${networkKeySource('mainnet')}\\s*:\\s*`,
);

/**
 * The first `count` top-level arguments of the call whose `(` sits at `open`, as
 * `{ text, index }` with `index` the offset of the argument's first character.
 * String-aware, so a comma or bracket inside a quoted key or regex body ends
 * nothing.
 */
function callArgs(text, open, count) {
    const args = [];
    let depth = 0;
    let start = open + 1;
    let quote = null;
    const push = (end) => {
        const raw = text.slice(start, end);
        const lead = raw.length - raw.trimStart().length;
        args.push({ text: raw.trim(), index: start + lead });
    };
    for (let i = start; i < text.length && args.length < count; i++) {
        const ch = text[i];
        if (quote !== null) {
            if (ch === '\\') i++;
            else if (ch === quote) quote = null;
            continue;
        }
        if (ch === "'" || ch === '"' || ch === '`') quote = ch;
        else if (ch === '(' || ch === '[' || ch === '{') depth++;
        else if (ch === ')' || ch === ']' || ch === '}') {
            if (depth === 0) { push(i); break; }
            depth--;
        } else if (ch === ',' && depth === 0) { push(i); start = i + 1; }
    }
    return args;
}

/**
 * Refuses a registry `addGate` call that could carry a time-keyed gate but that
 * GATE_ROW cannot read.
 *
 * WHY THIS IS LOUD. GATE_ROW is the only way the mainnet table, both UNARMED lists
 * and the testnet arms find an addGate row, and it demands a single-quoted key, a
 * single-quoted unit and an inline table. A row written any other way (a
 * double-quoted key, a key or table bound to a const first) left every list in
 * silence, the anchor count fell by one, and the currency test stayed green
 * because it compares the page with the same parse.
 *
 * WHY THE UNIT LITERAL FIRES ON SYNTAX while the addChange arm fires on value.
 * An addGate call states its unit, so `'time'` in any quoting already says the
 * row is this page's subject, and a mainnet-only value test would miss the rows
 * that park mainnet on UNARMED, which the UNARMED lists publish. Only a call whose
 * unit is not a literal falls back to the value: loud when its inline table holds
 * a mainnet time literal or UNARMED. A literal non-time unit and the registry's
 * own plumbing (`addGate(key, unit, table)`) stay quiet.
 */
function assertEveryGateRowParsed(sources) {
    const text = sources.scannable;
    const matched = new Set([...text.matchAll(GATE_ROW)].map((m) => m.index));
    const unread = [];
    for (const call of text.matchAll(/\baddGate\s*\(/g)) {
        if (matched.has(call.index)) continue;
        const args = callArgs(text, call.index + call[0].length - 1, 3);
        if (args.length < 2) continue;
        const unit = STRING_LITERAL.exec(args[1].text);
        let loud = unit !== null && unit[2] === 'time';
        if (unit === null && args[2] && args[2].text.startsWith('{')) {
            const body = objectBody(text, args[2].index);
            const value = body === null ? '' : propertyText(body, BARE_MAINNET_SLOT) || '';
            const read = readMainnetSlot(value);
            loud = value === 'UNARMED'
                || read.kind === 'unreadable'
                || (read.kind === 'number' && read.time >= TIMESTAMP_FLOOR);
        }
        if (loud) unread.push(`${sources.where(call.index)}: ${text.slice(call.index, call.index + 80).replace(/\s+/g, ' ')}`);
    }
    if (unread.length > 0) {
        throw new Error(
            'the protocol_changes registry declares a time-keyed addGate row this generator cannot read, so '
            + 'protocol/flag-days.md would publish an inventory that calls itself complete and is not:\n  '
            + unread.join('\n  ')
            + "\n\nThe gate-row pass reads addGate('<stem>.<NAME>', 'time', { ... }) with single quotes and an "
            + 'inline table. Either write the row in that shape or widen GATE_ROW in '
            + 'bin/generate-flag-days.js deliberately.',
        );
    }
}

// The coins the indexer resolves a `'<COIN>:<network>'` key for, as
// `config['COINS']` in xchain-indexer/src/config/currencies.js. The registry is
// read as text, so the list is restated here and a test pins it to that file.
const COINS = ['BTC', 'LTC', 'DOGE'];

/** A row slot read as a literal, `UNARMED`, or a declared registry time constant. */
function slotValue(sources, text, where, gate, constants, consumed) {
    if (text === 'UNARMED') return unarmedValue(sources, where, gate);
    if (constants.has(text)) {
        consumed.add(text);
        return constants.get(text);
    }
    return TIME_LITERAL.test(text) ? Number(text.replace(/_/g, '')) : null;
}

/**
 * What each coin resolves to on `network` for one time row's table `body`, as
 * `[coin, value]` pairs: the coin-qualified key first, then the bare key, the
 * order `resolveThreshold` in the indexer's core.js applies. An absent slot and
 * explicit `null` or `UNPINNED` resolve to null. Declared registry time
 * constants resolve by value. Every other identifier or compound expression is
 * refused for bare and coin-qualified slots. A coin-qualified key naming a coin
 * outside COINS is refused too, because the indexer would never look it up.
 */
function resolveRowCoins(sources, body, network, where, gate, constants, consumed) {
    const slotText = (key) => {
        return propertyText(body, new RegExp(`(?:^|[,\\s{])${key}\\s*:\\s*`));
    };
    const read = (text, key) => {
        if (text === null || /^(?:null|UNPINNED)$/.test(text)) return null;
        const value = slotValue(sources, text, where, gate, constants, consumed);
        if (value !== null) return value;
        throw new Error(`${where}: ${gate} keys ${key} with \`${text}\`, which this generator cannot read, so protocol/flag-days.md would drop the gate.`);
    };
    for (const m of body.matchAll(new RegExp(`['"]([A-Za-z0-9_]+):${network}['"]\\s*:`, 'g'))) {
        if (!COINS.includes(m[1])) {
            throw new Error(`${where}: ${gate} keys ${network} for the coin ${m[1]}, which is not one of ${COINS.join(', ')}, so protocol/flag-days.md would drop the slot.`);
        }
    }
    const bare = slotText(networkKeySource(network));
    return COINS.map((coin) => {
        const own = slotText(`['"]${coin}:${network}['"]`);
        const text = own !== null ? own : bare;
        return [coin, read(text, own !== null ? `${coin}:${network}` : network)];
    });
}

/**
 * Validate both network slots of every registry `addGate(..., 'time', { ... })`
 * row, then send the requested network to `add` as `(gate, value, source)`. The
 * caller's `add` decides the range, so the one reader serves the mainnet table,
 * testnet arms and both UNARMED lists. Returns the registry constants consumed
 * by either slot so callers do not publish their prefixes as independent gates.
 *
 * A row may key a network per coin beside a bare slot, and the indexer prefers
 * the coin key. The page publishes one value per gate, so the value is the one
 * every coin resolves to; a row whose coins resolve differently is refused
 * whenever this pass publishes values. A validation-only caller may disable
 * that check while retaining strict slot parsing.
 */
function collectGateRowSlots(sources, network, add, enforceUniform = true) {
    assertEveryGateRowParsed(sources);
    const constants = registryConstants(sources);
    const consumed = new Set();
    for (const row of sources.scannable.matchAll(GATE_ROW)) {
        if (row[3] !== 'time') continue;
        const body = objectBody(sources.scannable, row.index + row[0].length - 1);
        if (body === null) continue;
        const where = sources.where(row.index);
        for (const candidate of ['mainnet', 'testnet']) {
            const resolved = resolveRowCoins(sources, body, candidate, where, row[2], constants, consumed);
            const values = new Set(resolved.map(([, value]) => value));
            if (enforceUniform && values.size > 1) {
                throw new Error(
                    `${where}: ${row[2]} resolves ${candidate} to different values per coin `
                    + `(${resolved.map(([coin, value]) => `${coin} ${value === null ? 'none' : value}`).join(', ')}), `
                    + 'so protocol/flag-days.md cannot publish one value for it.\n\n'
                    + 'Make every coin resolve to the same slot or render the split in bin/generate-flag-days.js deliberately.',
                );
            }
            const [value] = values;
            if (candidate === network && value !== null) add(row[2], value, sources.fileAt(row.index));
        }
    }
    return consumed;
}

/**
 * Refuses a registry that declares a gate in a style the two regexes above
 * cannot read.
 *
 * WHY THIS IS LOUD RATHER THAN LENIENT. An unrecognised declaration left
 * unread would be skipped in silence, and the generator would then rewrite protocol/flag-days.md to
 * agree with the loss, so the page would ship one row short with the whole suite
 * green: test/flag-day-literals.test.js can only anchor gate names that already
 * exist, which is no help for the gate somebody adds tomorrow.
 *
 * WHY THE CALL ARM IS VALUE-GATED. Most of the registry is not on this page at
 * all: roughly forty gates carry mainnet_time 0, several carry block heights,
 * and seven park the 9999999999 sentinel (see `collectMainnetUnarmed`, which
 * names them on the page rather than dropping them). Failing on unreadable SYNTAX alone
 * therefore fires hardest on declarations that could never have contributed a
 * row, and the evidence that was meant to exclude that (regenerate today's
 * registry, see nothing throw) cannot see it: every call in today's registry is
 * single-quoted, so no arm of the check is exercised at all. A call is loud only
 * when either network slot holds a timestamp, a parked sentinel, or a registry
 * time constant. Those are exactly the values one of this page's lists publishes.
 *
 * An identifier in that slot is resolved when it names one of the registry's own
 * `const NAME_MAINNET_TIME = <digits>;` declarations (see `registryCalls`), and
 * the GATE NAME the call registers is what reaches the page: the constant's
 * prefix is not a gate key, and the two can differ (`CROSS_SETTLE_CAP_MAINNET_TIME`
 * arms `CROSS_SETTLE_PER_BLOCK_CAP`). Any other identifier is refused: treating
 * it as quiet is also a guess, and that guess can silently remove a renamed time
 * constant. Explicit `null` and `UNPINNED` placeholders remain quiet. The
 * constant arm needs no such test, because `NAME_MAINNET_TIME` says in its own
 * name that it is a time.
 *
 * A slot is also fine when it names the same gate and network through a constant
 * no readable call consumes. The constant pass publishes that value under its
 * own prefix. Matching only the gate name is not enough: the other network slot
 * can still carry a value that no collector read.
 *
 * The array row `['NAME', 'X.Y.Z', mainnet_time, ...]` is the same declaration
 * in the part files' shape, and is checked by the same arm: the row's `[` is
 * where a call's `(` is, and the arguments read identically from either.
 */
function assertEveryDeclarationParsed(
    sources, parsedCalls, parsedConstLines, selfPublishedConstants, checkConstants = true,
) {
    const unparsed = [];
    const registry = sources.scannable;
    const constants = registryConstants(sources);

    for (const m of registry.matchAll(/(?:addChange\s*\(|\[)\s*(['"])([A-Za-z0-9_]+)\1\s*,\s*(['"])[0-9.]+\3\s*,/g)) {
        if (parsedCalls.has(m.index)) continue;
        const open = m.index + m[0].search(/[([]/);
        const slots = [
            ['mainnet_time', 'MAINNET', timeSlotLiteral(registry, open, 2, constants)],
            ['testnet_time', 'TESTNET', timeSlotLiteral(registry, open, 3, constants)],
        ];
        // An unreadable slot is refused on its own: the other slot resolving to
        // a quiet value says nothing about what this one would have published.
        const unreadable = slots.filter(([, , resolved]) => resolved !== null && resolved.unreadable !== undefined);
        for (const [slot, , resolved] of unreadable) {
            const expr = resolved.unreadable.split('\n')[0].slice(0, 60);
            unparsed.push(`${sources.where(m.index)}: declaration of ${m[2]} at ${slot} with an unreadable expression \`${expr}\``);
        }
        if (unreadable.length > 0) continue;
        const hit = slots.find(([, network, resolved]) => resolved !== null
            && !(resolved.via === `${m[2]}_${network}_TIME`
                && selfPublishedConstants.has(resolved.via)));
        if (!hit) continue;
        const [slot, , resolved] = hit;
        const via = resolved.via === null ? '' : ` (via ${resolved.via})`;
        unparsed.push(`${sources.where(m.index)}: declaration of ${m[2]} at ${slot} ${resolved.time}${via}`);
    }

    for (const m of checkConstants ? registry.matchAll(/const\s+[A-Z][A-Z0-9_]*_MAINNET_TIME\s*=/g) : []) {
        const line = lineAt(registry, m.index);
        if (parsedConstLines.has(line)) continue;
        unparsed.push(`${sources.where(m.index)}: ${sources.raw.split('\n')[line - 1].trim()}`);
    }

    if (unparsed.length > 0) {
        throw new Error(
            'the protocol_changes registry declares gates this generator cannot read, so protocol/flag-days.md '
            + 'would publish an inventory that calls itself complete and is not:\n  '
            + unparsed.join('\n  ')
            + "\n\nThe collectors read addChange('NAME', 'version', <mainnet>, <testnet>, ...) or the part-file row "
            + "['NAME', 'version', <mainnet>, <testnet>, ...] with single quotes and readable time slots, and "
            + 'const NAME_MAINNET_TIME = <digits>;. A decimal literal may carry `_` separators in either '
            + 'position; a time slot is a literal, a registry constant name or UNARMED. Either write the declaration in one of those shapes or widen the parse in '
            + 'bin/generate-flag-days.js deliberately.',
        );
    }
}

// A decimal literal, separators and all: the SAME grammar the time-slot parser
// in `registryCalls` uses. The two were written apart, digits-only here and
// separator-aware there, and that asymmetry is what made a separator-formatted
// declaration unreadable to the const pass while the identical value in a call
// argument read fine.
const TIME_LITERAL = /^\d(?:_?\d)*$/;

// The head of a time-constant declaration. The initializer is read separately,
// up to its `;`, so an unreadable shape is REFUSED rather than left unmatched:
// a regex that demands digits simply does not match a hex or arithmetic
// initializer, and a declaration nothing matched is a declaration nothing can
// report.
// The house sentinel a time constant may name instead of a literal. Its value
// is whatever core.js declares, so the page never carries a second copy.
const UNARMED_DECL = /(?:^|\n)\s*const\s+UNARMED\s*=\s*([^;\n]*);/;

function unarmedValue(sources, where, name) {
    const file = path.join(sources.indexerSrc, 'protocol_changes', 'core.js');
    const decl = fs.existsSync(file) ? UNARMED_DECL.exec(withoutComments(fs.readFileSync(file, 'utf8'))) : null;
    const text = decl ? decl[1].trim() : '';
    if (!TIME_LITERAL.test(text)) {
        throw new Error(
            `${where}: ${name} is declared as UNARMED, but protocol_changes/core.js does not declare `
            + 'UNARMED as a decimal literal, so the sentinel cannot be resolved and '
            + 'protocol/flag-days.md would publish an inventory that calls itself complete and is not.\n\n'
            + 'Restore `const UNARMED = <digits>;` in core.js or widen the parse in '
            + 'bin/generate-flag-days.js deliberately.',
        );
    }
    return Number(text.replace(/_/g, ''));
}

const TIME_DECL_HEAD = /const\s+([A-Z][A-Z0-9_]*)_(MAINNET|TESTNET)_TIME\s*=/g;

/**
 * The registry's `const NAME_MAINNET_TIME = <literal>;` and
 * `const NAME_TESTNET_TIME = <literal>;` declarations, read from the
 * comment-stripped text as `{ name, prefix, network, value, line }`.
 *
 * ONE SCANNER, and it REFUSES what it cannot read. Both properties are load
 * bearing. A bare-digit regex per collector and per constant map means widening
 * one leaves four un-widened, and a declaration none of them matches vanishes
 * in silence: a `const FOO_TESTNET_TIME = 1_789_257_600;`
 * consumed by an addChange call resolved to null, the gate dropped out of the
 * testnet-exceptions table, and the page then extended its "genesis-active off
 * mainnet" claim over a gate that arms on a date of its own. The completeness
 * guard could not catch it either: it scans MAINNET declarations only, and
 * `collectTestnetArms`, `collectTestnetUnarmed` and `collectMainnetUnarmed`
 * never reach it at all.
 *
 * Refusal lives here for the reason `registryCalls` gives for its own: this
 * runs inside `registryCalls`, which every collector calls, so an unreadable
 * declaration is loud on every arm or it is loud on one. The name says it is a
 * time, so there is no sentinel-versus-timestamp ambiguity to respect.
 */
function declaredTimeConstants(sources) {
    const out = [];
    const scannable = sources.scannable;
    TIME_DECL_HEAD.lastIndex = 0;
    for (const m of scannable.matchAll(TIME_DECL_HEAD)) {
        const name = `${m[1]}_${m[2]}_TIME`;
        const line = lineAt(scannable, m.index);
        const rest = scannable.slice(m.index + m[0].length);
        const end  = rest.indexOf(';');
        const text = (end === -1 ? rest : rest.slice(0, end)).trim();

        if (end !== -1 && text === 'UNARMED') {
            const value = unarmedValue(sources, sources.where(m.index), name);
            out.push({ name, prefix: m[1], network: m[2], value, line, index: m.index });
            continue;
        }

        if (end === -1 || !TIME_LITERAL.test(text)) {
            throw new Error(
                `${sources.where(m.index)}: ${name} is declared with an initializer this `
                + `generator cannot read (\`${text.split('\n')[0].slice(0, 60)}\`), so `
                + 'protocol/flag-days.md would publish an inventory that calls itself complete and is '
                + 'not.\n\nA time constant reads as a decimal literal on one line (`1786060800`, '
                + '`_` separators allowed). Write the declaration in that shape or widen the parse in '
                + 'bin/generate-flag-days.js deliberately.',
            );
        }
        out.push({ name, prefix: m[1], network: m[2], value: Number(text.replace(/_/g, '')), line, index: m.index });
    }
    return out;
}

/**
 * The same declarations as an identifier -> value map, for the slot parser.
 */
function registryConstants(sources) {
    const values = new Map();
    for (const d of declaredTimeConstants(sources)) values.set(d.name, d.value);
    return values;
}

/**
 * Every single-quoted `addChange('GATE', 'version', mainnet_time, testnet_time, ...)`
 * call and every single-quoted part-file row `['GATE', 'version', mainnet_time,
 * testnet_time, ...]` in the comment-stripped registry, as
 * `{ index, gate, mainnet, testnet }`.
 *
 * THE ROW IS THE CALL WITHOUT ITS NAME. The part files hold the time table as
 * array literals that core.applyChanges() spreads into addChange(), argument
 * for argument, so the two shapes carry the same slots in the same order and
 * one pattern reads both. The constants a slot names are declared in
 * `flag_times*.js` and consumed in `changes_*.js`; they resolve across the
 * parts because the const pass runs over the whole joined text first.
 *
 * A time slot holding a digit literal reads as that number. A slot holding an
 * identifier reads as the value of the registry constant it names, so the GATE
 * NAME the call registers is what the collectors publish; the constant's prefix
 * is not a gate key `isEnabled` accepts, and the two differ for
 * `CROSS_SETTLE_CAP_MAINNET_TIME` (arms `CROSS_SETTLE_PER_BLOCK_CAP`) and
 * `BATCH_ROOT_SUB_INDEX_MAINNET_TIME` (arms `BATCH_SUBCOMMAND_ROOT_DISCRIMINATOR`).
 * The bare house sentinel `UNARMED` reads as the value core.js declares, as it
 * does in a `= UNARMED;` declaration, so a row that parks a slot on it is still
 * listed unarmed. Explicit `null` and `UNPINNED` placeholders stay quiet. Any
 * other unresolved identifier is refused. `consumed` names the constants some
 * call resolved, so the constant pass in each collector leaves those to the call
 * and publishes a prefix only for a constant no call reads.
 *
 * THE SLOT PATTERN READS THE WHOLE ARGUMENT, to its `,` or `)`, and never a
 * leading run of it. Capturing `([A-Za-z0-9_]+)` asserted no terminator, so two
 * shapes went wrong in the two directions this generator exists to prevent:
 * `1_786_060_800` matched whole, failed the digits test, resolved to null, and
 * the gate left the page in silence; `1786060800 + 86400` matched only its
 * PREFIX and published an instant a day early. Neither reached
 * `assertEveryDeclarationParsed`, because `collectGates` records the matched
 * head in `parsedCalls` whether or not the slot resolved, and the completeness
 * check skips calls the primary parser matched. Both were reproduced against
 * fixtures before this was written; the live registry carries neither shape
 * today, so this closes a latent hole rather than correcting a published row.
 *
 * REFUSAL LIVES HERE rather than in the completeness check, because
 * `collectTestnetArms`, `collectTestnetUnarmed` and `collectMainnetUnarmed`
 * read the same calls and have no completeness check behind them: a shape this
 * parse cannot read has to be loud on every arm or it is loud on one. The
 * completeness check refuses an unreadable slot too, but only for the calls
 * this pattern does not match.
 */
function registryCalls(sources) {
    const scannable = sources.scannable;
    const constants = registryConstants(sources);
    const consumed = new Set();
    const slot = (arg, gate, index) => {
        if (arg === undefined) return null;
        const text = arg.trim();
        if (text === '') return null;

        // A decimal literal, separators and all. Written as the separator
        // grammar rather than a `_`-strip so `_1786060800` stays an identifier:
        // stripping first reads a leading-underscore NAME as a number.
        if (TIME_LITERAL.test(text)) return Number(text.replace(/_/g, ''));

        // Resolve known constants and explicit sentinel shapes. Refuse every
        // other identifier so a renamed time constant cannot disappear quietly.
        if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(text)) {
            if (constants.has(text)) { consumed.add(text); return constants.get(text); }
            if (text === 'UNARMED') return unarmedValue(sources, sources.where(index), gate);
            if (text === 'null' || text === 'UNPINNED') return null;
        }

        throw new Error(
            `${sources.where(index)}: the ${gate} gate passes a time slot `
            + `this generator cannot read (\`${text}\`), so protocol/flag-days.md would publish an `
            + 'inventory that calls itself complete and is not.\n\n'
            + 'A time slot reads as a decimal literal (`1786060800`, separators allowed) or as the name '
            + 'of a `const NAME_MAINNET_TIME = <digits>;` the registry declares, as the bare `UNARMED` '
            + 'sentinel, or as an explicit `null` or `UNPINNED` placeholder. Write the slot in one of '
            + 'those shapes or widen the parse in bin/generate-flag-days.js deliberately.',
        );
    };
    const callRe = /(?:addChange\(|\[)\s*'([A-Z0-9_]+)'\s*,\s*'[0-9.]+'\s*,\s*([^,)\]]+)(?:\s*,\s*([^,)\]]+))?/g;
    const calls = [];
    for (const m of scannable.matchAll(callRe)) {
        calls.push({
            index: m.index,
            gate: m[1],
            mainnet: slot(m[2], m[1], m.index),
            testnet: slot(m[3], m[1], m.index),
        });
    }
    const selfPublishedConstants = new Set();
    for (const d of declaredTimeConstants(sources)) {
        if (!consumed.has(d.name)) selfPublishedConstants.add(d.name);
    }
    assertEveryDeclarationParsed(
        sources,
        new Set(calls.map((call) => call.index)),
        new Set(),
        selfPublishedConstants,
        false,
    );
    return { calls, consumed };
}

/**
 * Every mainnet time-keyed gate the indexer declares, as
 * `{ gate, time, source }`, sorted by time then name so the output is stable
 * across runs (an unstable generator makes every regeneration look like a
 * change).
 */
function collectGates(indexerSrc = INDEXER_SRC) {
    const found = new Map();

    const add = (gate, time, source) => {
        if (!Number.isFinite(time) || time < TIMESTAMP_FLOOR || time >= SENTINEL_FLOOR) return;
        // First declaration wins: the registry is read before the siblings, so
        // a gate that appears in both is attributed to the registry.
        if (!found.has(gate)) found.set(gate, { gate, time, source });
    };

    // Names the two registry passes understood, so the completeness check below
    // can tell a declaration it READ from one it never saw.
    const parsedCalls = new Set();
    const parsedConstLines = new Set();
    const selfPublishedConstants = new Set();

    // COLLECT FROM THE COMMENT-STRIPPED COPY (registrySources blanks it). Dead
    // code inside a comment is not a declaration, so a retired gate parked in
    // one was collected, published as a row, and counted toward the
    // coordinated flag day: the generator inventing a gate the indexer does not
    // arm, on the page implementers plan fleet upgrades from.
    const sources = registrySources(indexerSrc);

    // addChange('NAME', 'version', mainnet_time, ...) or the part-file row
    // ['NAME', 'version', mainnet_time, ...], the time slot a digit literal or
    // a registry constant passed by name (see registryCalls). "Declared in"
    // names the part the row sits in, where its registration comment is.
    const { calls, consumed } = registryCalls(sources);
    for (const call of calls) {
        parsedCalls.add(call.index);
        if (call.mainnet !== null) add(call.gate, call.mainnet, sources.fileAt(call.index));
    }

    // Resolve each registry time row per coin before publishing its one mainnet
    // value. Keep the constants those rows consume out of the prefix pass.
    const rowConsumed = collectGateRowSlots(sources, 'mainnet', add);

    // const NAME_MAINNET_TIME = 1786060800;  (gates the registry declares as a
    // shared constant because a second repo has to stay byte-identical to it).
    // A constant some call consumes is published under that call's gate name
    // above; only a constant no call reads is published under its own prefix.
    for (const d of declaredTimeConstants(sources)) {
        if (!consumed.has(d.name) && !rowConsumed.has(d.name)) selfPublishedConstants.add(d.name);
        if (d.network !== 'MAINNET') continue;
        parsedConstLines.add(d.line);
        if (consumed.has(d.name) || rowConsumed.has(d.name)) continue;
        add(d.prefix, d.value, sources.fileAt(d.index));
    }

    assertEveryDeclarationParsed(sources, parsedCalls, parsedConstLines, selfPublishedConstants);

    // The sibling modules remain a fallback for older indexer trees.
    collectSiblingGates(indexerSrc, add);

    return [...found.values()].sort((a, b) => (a.time - b.time) || a.gate.localeCompare(b.gate));
}

/**
 * Nonzero TESTNET arms, as `{ gate, time }` sorted by time then name. Almost
 * every time-keyed gate is genesis-active off mainnet, and the page states
 * that as an invariant, so a gate that arms testnet at an instant of its own
 * must be surfaced as the exception rather than left silently contradicting
 * the prose. Read from the same three declaration shapes as the mainnet parse:
 * a `const NAME_TESTNET_TIME = <digits>;` line, a literal nonzero testnet_time
 * slot (the fourth argument) in an addChange call or part-file row, and the testnet
 * slot of an `addGate('<stem>.<NAME>', 'time', { ... })` row, resolved per coin
 * (`'<COIN>:testnet'` first, then the bare `testnet:`). The
 * gate-row pass was once missing, so three gates that arm testnet on an instant
 * of their own were published as genesis-active there.
 */
function collectTestnetArms(indexerSrc = INDEXER_SRC) {
    const sources = registrySources(indexerSrc);
    const found = new Map();
    const add = (gate, time) => {
        if (!Number.isFinite(time) || time < TIMESTAMP_FLOOR || time >= SENTINEL_FLOOR) return;
        if (!found.has(gate)) found.set(gate, { gate, time });
    };
    const { calls, consumed } = registryCalls(sources);
    for (const call of calls) if (call.testnet !== null) add(call.gate, call.testnet);
    const rowConsumed = collectGateRowSlots(sources, 'testnet', add);
    for (const d of declaredTimeConstants(sources)) {
        if (d.network === 'TESTNET' && !consumed.has(d.name) && !rowConsumed.has(d.name)) add(d.prefix, d.value);
    }
    return [...found.values()].sort((a, b) => (a.time - b.time) || a.gate.localeCompare(b.gate));
}

/**
 * TESTNET slots parked on an UNARMED sentinel (>= SENTINEL_FLOOR), as `{ gate, time }`
 * sorted by name.
 *
 * These are the OTHER way the "testnet is genesis-active" invariant can be false, and
 * they were impossible until the public testnet launch of 2026-09-01 made testnet a
 * live ledger: a consensus change registered after it cannot arm testnet at genesis
 * without re-deciding history that outside nodes have already committed, so it parks on
 * the sentinel until an operator names an instant. Leaving them unmentioned would let
 * the page assert that a testnet stack "has always run the post-activation behavior" for
 * a rule testnet has never run at all. Read from the same two declaration shapes as the
 * armed parse.
 */
function collectTestnetUnarmed(indexerSrc = INDEXER_SRC) {
    const sources = registrySources(indexerSrc);
    const found = new Map();
    const add = (gate, time) => {
        if (!Number.isFinite(time) || time < SENTINEL_FLOOR) return;
        if (!found.has(gate)) found.set(gate, { gate, time });
    };
    const { calls, consumed } = registryCalls(sources);
    for (const call of calls) if (call.testnet !== null) add(call.gate, call.testnet);
    const rowConsumed = collectGateRowSlots(sources, 'testnet', add);
    for (const d of declaredTimeConstants(sources)) {
        if (d.network === 'TESTNET' && !consumed.has(d.name) && !rowConsumed.has(d.name)) add(d.prefix, d.value);
    }
    return [...found.values()].sort((a, b) => a.gate.localeCompare(b.gate));
}

/**
 * MAINNET slots parked on an UNARMED sentinel (>= SENTINEL_FLOOR), as `{ gate, time }`
 * sorted by name.
 *
 * `collectGates` drops these deliberately: publishing 9999999999 as a flag day would put
 * a fake commitment on a page implementers plan fleet upgrades from. Dropping them with
 * no trace is the other failure, and it is the one that shipped: a gate absent from the
 * table reads as a gate that does not exist, so `sweep.md` could send a reader here "for
 * where the gate stands on each network" and the page would not say. Naming them without
 * an instant keeps both properties.
 *
 * Scoped to the registry's own files, exactly like the testnet twin above. A sibling
 * `*_activation.js` module can also park a mainnet sentinel, and this scan does not reach
 * it; the note it feeds says so rather than claiming a completeness it does not have.
 */
function collectMainnetUnarmed(indexerSrc = INDEXER_SRC) {
    const sources = registrySources(indexerSrc);
    const found = new Map();
    const add = (gate, time) => {
        if (!Number.isFinite(time) || time < SENTINEL_FLOOR) return;
        if (!found.has(gate)) found.set(gate, { gate, time });
    };
    const { calls, consumed } = registryCalls(sources);
    for (const call of calls) if (call.mainnet !== null) add(call.gate, call.mainnet);
    const rowConsumed = collectGateRowSlots(sources, 'mainnet', add);
    for (const d of declaredTimeConstants(sources)) {
        if (d.network === 'MAINNET' && !consumed.has(d.name) && !rowConsumed.has(d.name)) add(d.prefix, d.value);
    }
    return [...found.values()].sort((a, b) => a.gate.localeCompare(b.gate));
}

/**
 * MAINNET slots armed at genesis (exactly `0`), as `{ gate }` sorted by name.
 *
 * A genesis-armed gate leaves no trace on the page: it has no instant for the table and
 * no sentinel for the UNARMED note. The tests read this list to prove a gate's mainnet
 * slot is `0` itself, which the absence from both other lists cannot tell apart from a
 * `null` placeholder. Read from the same three declaration shapes as the other collectors.
 */
function collectMainnetGenesis(indexerSrc = INDEXER_SRC) {
    const sources = registrySources(indexerSrc);
    const found = new Map();
    const add = (gate, time) => {
        if (time === 0 && !found.has(gate)) found.set(gate, { gate });
    };
    const { calls, consumed } = registryCalls(sources);
    for (const call of calls) if (call.mainnet !== null) add(call.gate, call.mainnet);
    const rowConsumed = collectGateRowSlots(sources, 'mainnet', add);
    for (const d of declaredTimeConstants(sources)) {
        if (d.network === 'MAINNET' && !consumed.has(d.name) && !rowConsumed.has(d.name)) add(d.prefix, d.value);
    }
    return [...found.values()].sort((a, b) => a.gate.localeCompare(b.gate));
}

/**
 * Registry time rows whose MAINNET slot is `null` or the registry's `UNPINNED`
 * alias, as `{ gate }` sorted by name. That value parks an inert placeholder no
 * operator has ratified: it is not the UNARMED sentinel, so
 * `collectMainnetUnarmed` rightly skips it and `collectGates` finds no instant.
 * A row that keys mainnet per coin is not listed, because one coin may carry a
 * real instant.
 */
function collectMainnetUnpinned(indexerSrc = INDEXER_SRC) {
    const sources = registrySources(indexerSrc);
    collectGateRowSlots(sources, 'mainnet', () => {}, false);
    const found = new Map();
    for (const row of sources.scannable.matchAll(GATE_ROW)) {
        if (row[3] !== 'time') continue;
        const body = objectBody(sources.scannable, row.index + row[0].length - 1);
        if (body === null || /['"][A-Za-z0-9_]+:mainnet['"]\s*:/.test(body)) continue;
        const slot = propertyText(body, BARE_MAINNET_SLOT);
        if (slot !== null && /^(?:null|UNPINNED)$/.test(slot)) found.set(row[2], { gate: row[2] });
    }
    return [...found.values()].sort((a, b) => a.gate.localeCompare(b.gate));
}

/** Every activation map the documentation canon publishes, sorted for stable output. */
function collectCanonicalActivationMaps(constantsPath = CANONICAL_CONSTANTS) {
    const resolved = require.resolve(constantsPath);
    delete require.cache[resolved];
    return Object.keys(require(resolved))
        .filter((name) => name.endsWith('_ACTIVATION'))
        .sort();
}

/**
 * The coordinated contract-era flag day: the timestamp the most gates ride.
 * Derived rather than named, because naming it here would reintroduce exactly
 * the hardcoded value this generator exists to remove. Cohort A is 30+ gates
 * on one instant and the outliers are deliberate single rules, so the mode is
 * unambiguous by a wide margin; a tie means the cohort has genuinely split and
 * a human has to say which is the anchor.
 */
function coordinatedFlagDay(gates) {
    const counts = new Map();
    for (const g of gates) counts.set(g.time, (counts.get(g.time) || 0) + 1);
    const ranked = [...counts.entries()].sort((a, b) => (b[1] - a[1]) || (a[0] - b[0]));
    if (ranked.length === 0) throw new Error('no mainnet time-keyed gates found; the registry parse is wrong');
    if (ranked.length > 1 && ranked[0][1] === ranked[1][1]) {
        throw new Error(
            `two timestamps tie for the coordinated flag day (${ranked[0][0]} and ${ranked[1][0]}, `
            + `${ranked[0][1]} gates each). The cohort has split; name the anchor explicitly rather than deriving it.`,
        );
    }
    return { time: ranked[0][0], count: ranked[0][1] };
}

/** Render the ruled per-chain height map for ANCHOR v3 archive form 2. */
function renderAnchorRowRootGate(map) {
    const publicKeys = [
        'BTC:mainnet', 'LTC:mainnet', 'DOGE:mainnet',
        'BTC:testnet', 'LTC:testnet', 'DOGE:testnet',
    ];
    const rows = publicKeys.map((key) => `| \`${key}\` | \`${map[key]}\` |`).join('\n');
    return `## ANCHOR row-root height gate

\`anchor_row_root_activation.ANCHOR_ROW_ROOT_ACTIVATION\` enables ANCHOR v3 archive form 2. The
indexer requires it on both the mined DOGE height and the wire's BTC \`SNAPSHOT_BLOCK\`; canonical
and light clients use the BTC height. Hubs also require the DOGE tip to clear the DOGE height by
30 blocks before publishing a root. The LTC entries keep the shared registry complete but are
not read by an LTC-plane consumer. All values are height units and are read from the shared gate
registry row.

| Key | Height |
|---|---:|
${rows}
| \`mainnet\` fallback | UNARMED |
| \`testnet\` fallback | UNARMED |
| \`regtest\` | UNPINNED; arm with \`XC_ANCHOR_ROW_ROOT_REGTEST_ACTIVATION\` |

Below the gate, form 2 is \`invalid: ARCHIVE_COUNT\` and hubs publish legacy chunked form 1. At or
above it, new hubs publish form 2 only; legacy forms remain consensus-valid for history and stale
leaders. Public heights are release settings and are resized from chain tips at cut time if needed,
without moving a reached height.`;
}

/** Render the wallet-only gates that change authored transaction bytes. */
function renderWalletSignedPolicyGates() {
    const registry = require('../protocol/reference-impl/consensus/gate_registry.js');
    const gates = [
        ['wallet_cpfp_descriptor_parity.CPFP_DESCRIPTOR_PARITY_ACTIVATION',
            'CPFP uses descriptor-capped RBF signals and stored flags'],
        ['wallet_chunk_reveal_policy.CHUNK_REVEAL_POLICY_ACTIVATION',
            'chunk reveals use the approved fee policy and verify the signed rate'],
        ['wallet_atomic_fee_rate_policy.ATOMIC_FEE_RATE_POLICY_ACTIVATION',
            'atomic builds retry at the selected sigop-adjusted fee rate'],
    ];
    const rows = gates.map(([key, behavior]) => {
        const value = registry.get(key);
        const shown = (network) => {
            const heights = Object.fromEntries(COINS.map((coin) => [coin,
                value[`${coin}:${network}`] === undefined ? value[network] : value[`${coin}:${network}`]]));
            const unique = [...new Set(Object.values(heights))];
            if (unique.length === 1) return unique[0] === registry.UNARMED ? 'UNARMED' : `\`${unique[0]}\``;
            return renderHeightCell(heights);
        };
        return `| \`${key}\` | ${shown('mainnet')} | ${shown('testnet')} | ${shown('regtest')} | ${behavior} |`;
    }).join('\n');
    return `## Wallet signed-policy height gates

These gates change transaction bytes authored by the wallet, without changing how an indexer
grades an action. Public chains switch at the v1.0.13 per-chain heights; regtest exercises each
new policy from genesis.

| Gate | Mainnet | Testnet | Regtest | Active behavior |
|---|---:|---:|---:|---|
${rows}`;
}

/**
 * Read a VM height row that is parked on every live chain and on from regtest genesis,
 * refusing a row that is missing, repeated or armed anywhere else.
 */
function collectVmGate(key, indexerSrc, parkedOnly) {
    const sources = registrySources(indexerSrc);
    const matches = [...sources.scannable.matchAll(GATE_ROW)]
        .filter((row) => `${row[1]}.${row[2]}` === key && row[3] === 'height');
    if (matches.length !== 1) {
        throw new Error(`${key} must have exactly one readable height row; found ${matches.length}`);
    }
    const row = matches[0];
    const body = objectBody(sources.scannable, row.index + row[0].length - 1);
    if (body === null) throw new Error(`${sources.where(row.index)}: ${key} table is not closed`);
    const constants = registryConstants(sources);
    const consumed = new Set();
    const parked = unarmedValue(sources, sources.where(row.index), key);
    const networks = {};
    for (const network of ['mainnet', 'testnet']) {
        const slots = resolveRowCoins(
            sources, body, network, sources.where(row.index), row[2], constants, consumed);
        if (parkedOnly && slots.some(([, value]) => value !== parked)) {
            throw new Error(`${sources.where(row.index)}: ${key} must be UNARMED on every ${network} chain`);
        }
        if (!parkedOnly && slots.some(([, value]) => value === null || value === parked)) {
            throw new Error(`${sources.where(row.index)}: ${key} must name an armed height on every ${network} chain`);
        }
        networks[network] = Object.fromEntries(slots);
    }
    const regtest = propertyText(body, new RegExp(`(?:^|[,\\s{])${networkKeySource('regtest')}\\s*:\\s*`));
    if (regtest !== '0') {
        throw new Error(`${sources.where(row.index)}: ${key} regtest must be the literal 0`);
    }
    return {
        key,
        mainnet: parkedOnly ? 'UNARMED' : networks.mainnet,
        testnet: parkedOnly ? 'UNARMED' : networks.testnet,
        regtest: 0,
    };
}

function collectParkedVmGate(key, indexerSrc) {
    return collectVmGate(key, indexerSrc, true);
}

function collectArmedVmGate(key, indexerSrc) {
    return collectVmGate(key, indexerSrc, false);
}

function renderHeightCell(value) {
    if (typeof value === 'string') return value;
    return COINS.map((coin) => `${coin} \`${value[coin]}\``).join('<br>');
}

/** Read the VM payment-address height row from the indexer registry. */
function collectVmPayableAddressGate(indexerSrc = INDEXER_SRC) {
    return collectArmedVmGate('vm_payable_address_heights.VM_PAYABLE_ADDRESS_ACTIVATION', indexerSrc);
}

/** Read the VM allocation-meter height row from the indexer registry. */
function collectVmAllocationMeterGate(indexerSrc = INDEXER_SRC) {
    return collectArmedVmGate('vm_allocation_meter_activation.VM_ALLOCATION_METER_ACTIVATION', indexerSrc);
}

/** Read the VM native-depth height row from the indexer registry. */
function collectVmNativeDepthGate(indexerSrc = INDEXER_SRC) {
    return collectArmedVmGate('vm_native_depth_activation.VM_NATIVE_DEPTH_ACTIVATION', indexerSrc);
}

/** Read the metered size limit height row from the indexer registry. */
function collectVmMeteredSizeLimitGate(indexerSrc = INDEXER_SRC) {
    return collectArmedVmGate('metered_size_limit_heights.METERED_SIZE_LIMIT_ACTIVATION', indexerSrc);
}

const JANUARY_RELEASE_HEIGHT_GATES = Object.freeze([
    ['attest_contract_request_refusal_activation.ATTEST_CONTRACT_REQUEST_REFUSAL_ACTIVATION',
        'contract attestation request refusal'],
    ['contract_bulk_emission_refusal_activation.CONTRACT_BULK_EMISSION_REFUSAL_ACTIVATION',
        'contract AIRDROP, DIVIDEND, CALLBACK and SWEEP refusal'],
    ['contract_work_limit_activation.CONTRACT_WORK_LIMIT_ACTIVATION',
        'block work limit, XCALL closure and binding-poll callback closure'],
    ['cross_chain_offers_closed_activation.CROSS_CHAIN_OFFERS_CLOSED_ACTIVATION',
        'new cross-chain ORDER and SWAP offer closure on mainnet and testnet'],
    ['cross_chain_transfers_closed_activation.CROSS_CHAIN_TRANSFERS_CLOSED_ACTIVATION',
        'new cross-chain transfer closure (XBRIDGE versions 0 and 3) on mainnet and testnet'],
    ['order_match_waiting_price_activation.ORDER_MATCH_WAITING_PRICE_ACTIVATION',
        'local ORDER settlement at the waiting offer price'],
]);

function collectJanuaryReleaseHeightGates(indexerSrc = INDEXER_SRC, definitions = JANUARY_RELEASE_HEIGHT_GATES) {
    const sources = registrySources(indexerSrc);
    const constants = registryConstants(sources);
    const parked = unarmedValue(sources, 'January release gates', 'UNARMED');
    return definitions.map(([key, behavior]) => {
        const matches = [...sources.scannable.matchAll(GATE_ROW)]
            .filter((row) => `${row[1]}.${row[2]}` === key && row[3] === 'height');
        if (matches.length !== 1)
            throw new Error(`${key} must have exactly one readable height row; found ${matches.length}`);
        const row = matches[0];
        const where = sources.where(row.index);
        const body = objectBody(sources.scannable, row.index + row[0].length - 1);
        if (body === null) throw new Error(`${where}: ${key} table is not closed`);
        const networkCell = (network) => {
            const slots = resolveRowCoins(sources, body, network, where, row[2], constants, new Set());
            if (slots.every(([, value]) => value === parked)) return 'UNARMED';
            if (slots.some(([, value]) => value === null || value === parked))
                throw new Error(`${where}: ${key} has a partial ${network} height row`);
            return Object.fromEntries(slots);
        };
        const regtest = propertyText(body,
            new RegExp(`(?:^|[,\\s{])${networkKeySource('regtest')}\\s*:\\s*`));
        if (regtest !== '0' && regtest !== 'UNARMED')
            throw new Error(`${where}: ${key} regtest must be 0 or UNARMED`);
        return {
            key, behavior,
            mainnet: networkCell('mainnet'),
            testnet: networkCell('testnet'),
            regtest: regtest === '0' ? 0 : 'UNARMED',
        };
    });
}

function renderJanuaryReleaseHeightGates(gates) {
    const rows = gates.map((gate) => `| \`${gate.key}\` | ${renderHeightCell(gate.mainnet)} | `
        + `${renderHeightCell(gate.testnet)} | ${typeof gate.regtest === 'number' ? `\`${gate.regtest}\`` : gate.regtest} | `
        + `${gate.behavior} |`);
    return `## January release height gates

These rows carry the current release heights. An unreached public height can move when the release
pin tool updates every repository together.

| Gate | Mainnet | Testnet | Regtest | Active behavior |
|---|---:|---:|---:|---|
${rows.join('\n')}`;
}

/** Render the contract-visible chain-aware address validator activation. */
function renderVmPayableAddressGate(gate) {
    return `## VM payable-address height gate

The contract gateway exposes \`isPayableAddress(address)\` only when
\`${gate.key}\` is active. It applies the processing coin and network's native SEND
address rules, including checksum, version bytes, and witness HRP. Escrow templates retain their
legacy address-shape validation while the method is absent.

| Gate | Mainnet | Testnet | Regtest | Active behavior |
|---|---:|---:|---:|---|
| \`${gate.key}\` | ${renderHeightCell(gate.mainnet)} | ${renderHeightCell(gate.testnet)} | \`${gate.regtest}\` | contracts can require the same chain-aware address verdict as SEND |

Public chains arm at the v1.0.13 per-chain heights; regtest exercises the full validator from genesis.`;
}

// What a contract pays for memory while the allocation meter is active.
const VM_ALLOCATION_PRICES = `| What the contract does | Gas |
|---|---|
| Object or array literal | 8, plus 3 for each property or 1 for each array element |
| Arrow function, or a declared or stored function | 8, plus 1 for each variable it can keep in reach |
| A \`function\` expression used where it is written | 16 |
| A class | 24, plus 8 for each method |
| A write to a property or an array element | 9, plus the room the write adds |
| \`new\` | 64, plus 1 for each argument, plus what the constructor makes |
| A built-in that runs a contract constructor, or that is handed a view or buffer whose constructor the contract changed | 64 more for each object |
| A call of a function that uses \`arguments\` | room for the arguments, plus 8, plus 1 for each parameter and variable of the function |
| Joined text, templates and spreads, past the first 500 in one contract source | 16 for each one in the source, each time the contract is run |
| \`delete\` | 128 |
| The text the VM keeps of a contract's functions, original and metered, past the first 65,536 characters | 1 for each 4 characters, each time the contract is run |
| Text made by \`+\` or \`+=\` | 1 for each 4 characters of the whole result, each time it is made |
| A template string | 8, plus 1 for each part, plus 1 for each 4 characters, each joined part counting as 8 more |
| Number arithmetic, comparison and \`++\` | nothing beyond the ordinary statement charge |`;

const VM_WORK_PRICES = `| What the contract does | Gas |
|---|---|
| Comparing two strings of one length with \`==\`, \`===\`, a \`switch\` case or \`Object.is\`, or any two with \`<\` | 1 for each 4,096 characters they can share |
| \`indexOf\`, \`lastIndexOf\`, \`includes\`, \`split\` and \`replace\` on text | 1 for each 4,096 steps: every place the search can start, times the length of what is looked for, plus 8 for each character |
| \`indexOf\`, \`lastIndexOf\` and \`includes\` of a string in an array | 1 for each 4,096 steps: the elements times the length of the string |
| A \`sort\` without a comparison function, of text over 64 characters or of objects | 1 for each 4,096 characters each comparison can read, plus the text of each object each time it is asked for |
| A lookup in a \`Map\` or a \`Set\`, each group \`Map.groupBy\` looks up or adds included | a quarter, plus 1 for each 1,024 entries it holds, plus 1 for each 4,096 characters of a text key |
| \`forEach\` on a \`Map\` or a \`Set\` | 1 for each 128 entries, plus what the callback does |
| \`%\` with a quotient past the safe integers | a half |
| Long straight code | 1 for each 1,024 of its weight: 256 for a call, 64 for an operator the VM rewrites, 16 for a member, 3 for anything else |
| Each \`catch\` and \`finally\` that runs | 1 for each 1,024 of the size of its function: 96 for a call, 128 for a \`try\`, 640 for a \`for-of\` or an array pattern |
| A \`TypeError\` the engine raises | 1 for each 32 characters of the contract's longest function |
| \`xchain.math\` \`sqrt\`, \`log\` / \`log10\` / \`pow\`, \`log2\` | 300 / 400 / 900 more |`;

const VM_SOURCE_PRICE = `A run also pays for its own source to be checked and metered, by the tokens in it: the names, numbers,
strings, operators and marks the parser reads, not spaces, comments or the length of a string.

| Tokens in the contract source | Gas, each time the contract is run |
|---|---|
| Up to 6,144 | 1 for each 16, and at least 1 |
| Each one past 6,144 | 14 more |

Every contract in the XChain library has fewer than 4,500 tokens and pays under 300 gas. The most a 64 KB
source can pay is 835,584. The price is the same whether or not a node still holds the metered text, and it is
paid first, so a run that cannot pay ends as \`out_of_gas\` before its source is checked. A deploy whose
constructor runs pays it in that run; a deploy without a constructor pays it on top of the deploy fee. A call
with a small gas limit must cover it too: 5,000 gas, the least another contract can pass on, is enough for a
source of up to about 6,470 tokens.`;

/** Render the contract-visible allocation price activation. */
function renderVmAllocationMeterGate(gate) {
    return `## VM allocation-meter height gate

While \`${gate.key}\` is active, a contract pays for the
memory a value can take before the value is made. Each syntax form that allocates, such as object
and array literals, spreads, classes and text concatenation, has a price, and so does every
built-in function a contract can reach. The prices are set so that a run spends its gas before it
can exhaust the isolate's memory, and most contracts cost more gas than they do without the gate.
The isolate heap limit is fixed at 512 MB under the gate, whatever \`maxMemory\` a node configures,
and stays at the configured value where the gate is not active. A run that still reaches the limit
ends as \`out_of_memory\`, a contract result like any other.

Most prices are one gas for each eight bytes a value can take. A few are higher, because the
engine can later set aside more room than the value first shows:

${VM_ALLOCATION_PRICES}

Built-in steps that make nothing still take time, more of it the larger their input is. These pay for the
work they can do, counted before they do it. Parts of a gas add up over a run:

${VM_WORK_PRICES}

${VM_SOURCE_PRICE}

Three things have a limit instead of a price, because no price known in advance could cover them. A
prototype chain may be at most 32 objects long, and a run may give existing objects another prototype for
at most 64 links in all: past either it throws \`prototype chain is too long\` or \`too many prototype changes\`.
Regular expressions, which can take any time at all on a short text, stay refused: the deploy lint bans the
literal, and \`RegExp\`, \`match\`, \`matchAll\` and \`search\` are not available.

With these prices gas ends a run long before the clock does. The slowest program known takes under 3 seconds
of an ordinary x86-64 core for the full 1,000,000 gas. So under the gate the wall clock is no longer a
result: a run that is still going after 120 seconds is a host fault. Nothing is stored for it, and the
indexer stops at that block and tries it again.

The meter works by default deny. It prices only the syntax in its closed table, and a form the
table does not name is refused rather than run unpriced. A contract may not use, while the gate is
active:

- a write through \`super\` (\`super.x = v\`, \`super.x += v\`, \`super.x++\`, or \`super.x\` inside a
  destructuring pattern), \`delete super.x\`, or \`super[expr]\` in any position, reads included;
- a member expression as a destructuring target, such as \`({ x: o.a } = s)\`, \`[o.a] = s\`,
  \`[o.a = 1] = s\` or \`[...o.a] = s\`; destructure into plain names instead;
- a member expression as the head of a \`for-in\` or \`for-of\` loop, such as \`for (o.k in s)\`;
- getter or setter properties inside an object pattern;
- \`new.target\`, BigInt literals, \`debugger\`, \`with\`, \`async\` functions, \`await\`, generators,
  \`yield\`, \`for await\` and \`import()\`, most of which the deploy lint already refuses;
- any syntax a later parser adds, until the table names it.

A deploy that uses one of these forms is refused with
\`invalid: CODE_ENCODING (unsupported syntax under the allocation meter)\`. Code stored before the
gate armed is checked again on every run: such a run ends as \`failed\` with
\`error: banned syntax: unsupported syntax under the allocation meter\` and a fixed charge of 1,000 gas
on top of the source lint, clamped to the ceiling. The names the meter itself uses, such as \`__gas\`,
are not on the global object, so \`globalThis['__gas']\` is \`undefined\`. Built-in functions follow the same rule: one
the price table does not allow, such as \`Object.isFrozen\` or \`Object.isSealed\`, throws
\`this built-in function is not available\` when called. Where the gate is not active none of
this applies, and every contract deploys and runs as before.

| Gate | Mainnet | Testnet | Regtest | Active behavior |
|---|---:|---:|---:|---|
| \`${gate.key}\` | ${renderHeightCell(gate.mainnet)} | ${renderHeightCell(gate.testnet)} | \`${gate.regtest}\` | allocations are charged before they are made |

Public chains arm at the v1.0.13 per-chain heights. A chain may only be armed at a height where every
function its contracts can reach has a price, where the
native-stack rule is also active, together with the [native-depth gate](#vm-native-depth-height-gate)
at the same height, and with the [metered-size gate](#vm-metered-size-height-gate) at that height or earlier; regtest runs the meter from genesis.`;
}

/** Render the contract-visible nesting limits activation. */
function renderVmNativeDepthGate(gate) {
    return `## VM native-depth height gate

While \`${gate.key}\` is active, a contract that nests too deep
ends the same way on every host, whatever stack its engine runs on. Three rules hold together:

- the VM's own steps around a contract use only functions and objects taken before the contract
  runs, so replacing a built-in such as \`String.prototype.charCodeAt\` or the global \`JSON\` changes
  what the contract sees and nothing the VM does;
- nesting is counted, not left to the native stack. One value or JSON text may nest 256 levels, in
  \`JSON.parse\`, \`JSON.stringify\`, \`flat\`, contract state, call arguments and return values. Contract
  frames and built-in functions running inside each other share a budget of 528 levels, so a deep
  \`join\` or a chain of bound built-ins is counted too. Each running thing takes one level: a contract
  frame, a built-in, a spread, an operator that turns an object into a number or text, a level of a
  nested value. A contract frame takes more when it has many parameters or locals, or holds a long
  argument list while a call runs: one more level for every 32 of them. That counts wherever the list
  stands, in the right side of \`*\` or \`-=\` and in a parameter's default too. So about 256 plain calls
  fit inside each other, or 524 built-ins that only call each other. Some built-ins run in two
  or three steps that each count, so recursion through a callback of \`map\` or \`sort\` goes 84 deep.
  A function may be bound again at most 64 times.
  \`instanceof\` on a bound function takes a level for each link plus one, a class with \`extends\` and no
  constructor takes the levels of one that passes its arguments on, and long argument lists take a level
  for each 64 arguments a built-in passes on. A class of that kind also pays the gas of the constructor it
  leaves out. A
  function whose parameter list runs code (a default that is not a plain literal, or a destructuring
  pattern) counts as two contract frames and pays 64 gas more for each call. The extra frame runs
  the parameter list once: a contract that gets hold of it through \`caller\` and calls it again ends its run;
- the contract runs on a thread the VM starts with a 64 MB stack, of which the engine may use 56 MB. The
  budget ends a run long before that: the programs known to take the most stack still end on the budget
  when it is 20 times as large. A host that cannot start the thread, or loses it during a run, reports a
  host fault and gives no result, so an indexer stops and tries the block again.

The engine's own \`Symbol.hasInstance\` function cannot be reached through an optional chain, a
destructuring pattern or a template tag; read it as \`f[Symbol.hasInstance]\`. A run whose stored state
holds a value nested past 256 levels ends before it starts.

A run past any of these limits ends with \`out_of_stack: maximum call depth exceeded\` and is charged the
full gas ceiling. A contract cannot catch the fault.

The gate changes more than nesting limits. It switches on the native-stack, host-call bound and
\`JSON.stringify\` re-entry rules with it, whatever their own gates say. It also moves ordinary gas: a run that
ends in an error the VM wrapper builds (a revert, a refused state write or emit, a failed \`xchain.math\`
call) costs 64 gas less, because the VM builds that error with the error constructor it took before the
contract ran.

| Gate | Mainnet | Testnet | Regtest | Active behavior |
|---|---:|---:|---:|---|
| \`${gate.key}\` | ${renderHeightCell(gate.mainnet)} | ${renderHeightCell(gate.testnet)} | \`${gate.regtest}\` | deep nesting ends at fixed counts, and the VM uses no function a contract can replace |

Public chains arm at the v1.0.13 per-chain heights. This gate and the
[allocation-meter gate](#vm-allocation-meter-height-gate) start together, at one height. The
[metered-size gate](#vm-metered-size-height-gate) starts at that height or earlier, on purpose: it stands on its
own, and the other two need it. A VM whose tables give a chain any other set of heights refuses to load. Regtest runs all three from genesis.`;
}

/** Render the metered text limit activation. */
function renderVmMeteredSizeLimitGate(gate) {
    return `## VM metered-size height gate

Metering adds the gas charges to a contract's source and keeps a second copy of the text of every function,
so nested functions can turn a few hundred bytes of source into millions of characters. While
\`${gate.key}\` is active, the VM measures the
metered text a run would use before it compiles anything. A text over the limit ends the run with
\`error: contract too large to run once metered\`, on every host alike and for only the gas charged so far.

- With the allocation-meter gate active the limit is 1,048,576 characters, fourteen times the largest contract
  in use. It bounds the time and memory a run takes before it has paid any gas. Function text whose price is more than any call can spend is left out of the metered
  text, so it does not count; such a run ends as \`out_of_gas\`.
- Without it the limit is what the engine compiles in the configured heap: 131,072 characters for each MB of
  \`maxMemory\`, less 49, which is 1,048,527 at 8 MB.

The largest contract in the template library meters to fewer than 100,000 characters. A deploy over the limit is
refused with \`invalid: CONTRACT_MANIFEST (manifest read failed)\`, and a contract stored before the gate armed
ends each run as \`failed\`. Where the gate is not active, such a contract ends by whatever the host's engine does
with it, which can stop an indexer.

| Gate | Mainnet | Testnet | Regtest | Active behavior |
|---|---:|---:|---:|---|
| \`${gate.key}\` | ${renderHeightCell(gate.mainnet)} | ${renderHeightCell(gate.testnet)} | \`${gate.regtest}\` | a contract too large to compile once metered ends with one fixed error |

Public chains arm at the v1.0.13 per-chain heights. This gate may start
earlier than the allocation-meter and native-depth gates, on purpose, and never later. From its height until
theirs the second limit above applies. Regtest runs the limit from genesis.`;
}

/** Render the VM memory and depth gates, which start together, and the size gate, which may start earlier. */
function renderVmJointGates(allocationMeterGate, nativeDepthGate, meteredSizeGate) {
    return [[allocationMeterGate, renderVmAllocationMeterGate], [nativeDepthGate, renderVmNativeDepthGate],
        [meteredSizeGate, renderVmMeteredSizeLimitGate]]
        .filter(([gate]) => gate !== null).map(([gate, section]) => `\n\n${section(gate)}`).join('');
}

function render(gates, testnetArms = [], testnetUnarmed = [], mainnetUnarmed = [], canonicalActivationMaps = [],
                mainnetUnpinned = [], vmPayableAddressGate = null, vmAllocationMeterGate = null,
                vmNativeDepthGate = null, vmMeteredSizeGate = null, januaryReleaseHeightGates = []) {
    const anchor = coordinatedFlagDay(gates);
    const others = gates.filter((g) => g.time !== anchor.time);

    const rows = gates.map((g) => {
        const note = g.time === anchor.time ? 'contract-era flag day' : 'own date';
        return `| \`${g.gate}\` | \`${g.time}\` | ${utcInstant(g.time)} | ${note} | \`${g.source}\` |`;
    });
    const canonicalRows = canonicalActivationMaps.map((name) => `- \`${name}\``);
    const rowRootGate = renderAnchorRowRootGate(require(CANONICAL_CONSTANTS).ANCHOR_ROW_ROOT_ACTIVATION);
    const walletSignedPolicyGates = renderWalletSignedPolicyGates();
    const januaryReleaseSection = renderJanuaryReleaseHeightGates(januaryReleaseHeightGates);
    const vmPayableAddressSection = vmPayableAddressGate === null
        ? '' : `\n\n${renderVmPayableAddressGate(vmPayableAddressGate)}`;
    const vmJointSections = renderVmJointGates(vmAllocationMeterGate, vmNativeDepthGate, vmMeteredSizeGate);

    const outliers = others.length === 0
        ? 'Every mainnet time-keyed gate rides the coordinated instant; none carries a date of its own.'
        : `${others.length === 1 ? 'One gate does' : `${others.length} gates do`} not ride it and `
          + `${others.length === 1 ? 'carries' : 'carry'} a date of its own: `
          + `${others.map((g) => `\`${g.gate}\` at ${utcInstant(g.time)}`).join(', ')}. `
          // POINT AT THE DECLARATION, not at a curated section. This used to promise the
          // rationale at protocol-activation.md#additional-armed-gates-service-carried,
          // which covers a disjoint set: that section inventories the HEIGHT-keyed
          // service-carried gates, and every gate this page can list is TIME-keyed, so a
          // reader following it for three of these four found nothing. The reason each is
          // armed on its own date is written where the gate is registered, which is the
          // one place that cannot drift away from the value, and the table below already
          // names that file per gate.
          + 'Each carries the reason it is armed separately in its registration comment, in '
          + 'the file the **Declared in** column names below. For how a gate is evaluated '
          + 'and what happens to a node that misses one, see '
          + '[Protocol Activation](./protocol-activation.md).';

    // A testnet arm is rare enough to be prose, not a table: the invariant
    // paragraph above stays true for every other gate, and the exception names
    // itself with its value so a repin regenerates the sentence.
    const testnetNote = testnetArms.length === 0
        ? 'The values on this page are mainnet values only.'
        : `${testnetArms.length === 1 ? 'One gate is the exception' : `${testnetArms.length} gates are the exception`}: `
          + testnetArms.map((g) => `\`${g.gate}\` arms testnet at \`${g.time}\` (${utcInstant(g.time)})`).join(', ')
          + '. The reason it cannot be genesis-active there is written in its registration '
          + 'comment under \`xchain-indexer/src/protocol_changes/\`. The values on this page are otherwise '
          + 'mainnet values only.';

    // The other way a gate can be off the genesis-active invariant: parked on the UNARMED
    // sentinel on testnet, so testnet has never run that rule and is waiting on an
    // operator to name an instant. Prose for the same reason an arm is.
    const unarmedNote = testnetUnarmed.length === 0
        ? ''
        : `\n\n**${testnetUnarmed.length === 1 ? 'One gate is UNARMED on testnet' : `${testnetUnarmed.length} gates are UNARMED on testnet`}** `
          + `(${testnetUnarmed.map((g) => `\`${g.gate}\``).join(', ')}): testnet carries the `
          + 'sentinel rather than `0`, so a testnet stack has **never** run the '
          + 'post-activation behavior and will not until an operator arms it. A consensus '
          + 'change registered after the public testnet launch cannot be genesis-active '
          + 'there without re-deciding history that outside nodes have already committed. '
          + 'Each names its reason in its registration comment under `xchain-indexer/src/protocol_changes/`.';

    // The symmetric mainnet note. Without it a sentinel-parked gate leaves no trace on the
    // page at all, so the table below reads as the whole registry and the testnet sentence
    // above reads as if mainnet were armed. Names, never instants: the sentinel is not a
    // date anybody scheduled.
    const mainnetUnarmedNote = mainnetUnarmed.length === 0
        ? ''
        : `\n\n**${mainnetUnarmed.length === 1 ? 'One gate is UNARMED on mainnet' : `${mainnetUnarmed.length} gates are UNARMED on mainnet`}** `
          + `(${mainnetUnarmed.map((g) => `\`${g.gate}\``).join(', ')}): each parks the sentinel `
          + 'rather than an instant, so mainnet has **never** run the post-activation behavior '
          + 'and will not until an operator names a date. They carry no row in the table below, '
          + 'because publishing the sentinel as a flag day would put a commitment on this page '
          + 'that nobody made. Each names its reason in its registration comment under '
          + '`xchain-indexer/src/protocol_changes/`. This note covers the registry only; a sibling '
          + '`*_activation.js` module can park a mainnet sentinel too, and those are not '
          + 'enumerated here.';

    // A registry row can also park mainnet on `null`, an inert placeholder rather than the
    // sentinel. It is off on mainnet exactly like an UNARMED gate, but the registry and the
    // consensus fingerprint keep the two states apart, so the page does too.
    const mainnetUnpinnedNote = mainnetUnpinned.length === 0
        ? ''
        : `\n\n**${mainnetUnpinned.length === 1 ? 'One gate has no mainnet instant' : `${mainnetUnpinned.length} gates have no mainnet instant`}** `
          + `(${mainnetUnpinned.map((g) => `\`${g.gate}\``).join(', ')}): the registry row leaves the `
          + 'mainnet slot `null`, an inert placeholder no operator has ratified and not the UNARMED '
          + 'sentinel, so mainnet has **never** run the post-activation behavior and will not until '
          + 'a real instant is written. They carry no row in the table below. Each names its reason '
          + 'in its registration comment under `xchain-indexer/src/protocol_changes/`.';

    return `<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->
<!-- Copyright © 2025-2027 Dankest, LLC -->
<!-- GENERATED FILE. Do not edit: run \`node bin/generate-flag-days.js\`. -->

# Flag-Day Values

**This page is generated** from \`xchain-indexer/src/protocol_changes.js\`, its part files
under \`src/protocol_changes/\`, the time-keyed activation modules beside them, and
\`protocol/constants.js\`. Do not edit it by hand: run \`node bin/generate-flag-days.js\`
from the repository root and commit the result.

Every other page in this documentation set names the **gate** and links here
instead of quoting a date, because a flag-day value is not a fact about the
protocol, it is the current setting of a constant, and it has been repinned
before. One generated page moves on a repin; a dozen sentences do not.

For what a flag day is, how \`isEnabled\` evaluates it, which cohort a gate
belongs to, and what happens to a node that misses one, see
[Protocol Activation](./protocol-activation.md).

${renderStartBlocks()}

## Native EXECUTE metering height gate

\`EXECUTE_NATIVE_METERED_GAS_ACTIVATION\` is live from block 0 on mainnet and activates on testnet at
\`BTC:testnet\` 169381, \`LTC:testnet\` 5206635, and \`DOGE:testnet\` 68222171. Its regtest slot is UNPINNED
and becomes active only when \`XC_EXECUTE_NATIVE_METERED_GAS_REGTEST_ACTIVATION\` arms it. This gate is height-keyed, so it has
no timestamp row in the time-keyed table below. Its before and after rule is documented under
[EXECUTE](./actions/execute.md#top-level-gas-budget-and-fees).

${rowRootGate}

${walletSignedPolicyGates}

${januaryReleaseSection}
${vmPayableAddressSection}${vmJointSections}

## Canonical activation maps

These names are exported by [\`protocol/constants.js\`](./constants.js). The index includes
scheduled, inert, genesis-active, time-keyed, and height-keyed maps so a gate remains
discoverable here even when it has no mainnet date for the table below.

${canonicalRows.join('\n')}

## Contract-era flag day

The coordinated instant that the **Cohort A** contract-era rules switch on,
simultaneously on Bitcoin, Litecoin, and Dogecoin.

| | |
|---|---|
| **Mainnet block time** | \`${anchor.time}\` |
| **UTC instant** | ${utcInstant(anchor.time)} |
| **Gates riding it** | ${anchor.count} |

${outliers}${mainnetUnarmedNote}${mainnetUnpinnedNote}

**Testnet is genesis-active by default** for the time-keyed gates, subject to
the derived exceptions below. ${testnetNote}${unarmedNote}

**Regtest activation is defined per gate.** A regtest slot can be genesis-active,
UNARMED, or armed by an environment override. Read the gate's registration under
\`xchain-indexer/src/protocol_changes/\` before treating a regtest run as coverage
of its post-activation behavior.

## Mainnet time-keyed gates

| Gate | Block time | UTC instant | Rides | Declared in |
|---|---|---|---|---|
${rows.join('\n')}

Thresholds keyed on a **block height** rather than a block time (the
validator-era Cohort B rules and the per-chain Cohort C rules) are not listed
here; they are inventoried on
[Protocol Activation](./protocol-activation.md#the-three-cohorts).
`;
}

function generate(indexerSrc = INDEXER_SRC) {
    return render(collectGates(indexerSrc), collectTestnetArms(indexerSrc),
                  collectTestnetUnarmed(indexerSrc), collectMainnetUnarmed(indexerSrc),
                  collectCanonicalActivationMaps(), collectMainnetUnpinned(indexerSrc),
                  collectVmPayableAddressGate(indexerSrc), collectVmAllocationMeterGate(indexerSrc),
                  collectVmNativeDepthGate(indexerSrc), collectVmMeteredSizeLimitGate(indexerSrc),
                  collectJanuaryReleaseHeightGates(indexerSrc));
}

if (require.main === module) {
    if (!fs.existsSync(REGISTRY)) {
        console.error(`cannot generate: ${REGISTRY} is not present.\n`
            + 'This generator needs the sibling xchain-indexer checkout. The generated page is\n'
            + 'committed, so a standalone documentation clone reads correct values without it.');
        process.exit(1);
    }
    const text = generate();
    const unchanged = fs.existsSync(OUTPUT) && fs.readFileSync(OUTPUT, 'utf8') === text;
    // Refuse stale generated output without changing the committed page.
    if (process.argv.includes('--check')) {
        if (!unchanged) { console.error('flag-days.md is stale'); process.exitCode = 1; }
    } else if (!unchanged) fs.writeFileSync(OUTPUT, text);
    console.log(`${unchanged ? 'unchanged' : process.argv.includes('--check') ? 'stale' : 'WROTE'}  ${path.relative(DOC_ROOT, OUTPUT)}`);
    if (!unchanged) {
        console.log('The flag-day values moved. Stage this page; no prose page needs editing.');
    }
}

module.exports = {
    collectGates, collectTestnetArms, collectTestnetUnarmed, collectMainnetUnarmed,
    collectMainnetGenesis, collectMainnetUnpinned, collectCanonicalActivationMaps,
    collectVmPayableAddressGate, collectVmAllocationMeterGate, collectVmNativeDepthGate, collectVmMeteredSizeLimitGate, coordinatedFlagDay, render, generate, utcInstant, utcDate,
    collectJanuaryReleaseHeightGates, renderJanuaryReleaseHeightGates,
    DOC_ROOT, INDEXER_SRC, REGISTRY, OUTPUT, CANONICAL_CONSTANTS, TIMESTAMP_FLOOR, SENTINEL_FLOOR, COINS,
};
