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
 * Encoder operational-reason and method registry coverage gate.
 *
 * protocol/error-codes.md promises every `-32010` `error.data.reason` is a
 * stable, append-only string with a registry row, and wallets branch on it.
 * This test re-reads every reason the encoder source raises and fails naming
 * any reason with no row, so a new reason cannot ship unregistered.
 *
 ********************************************************************/

'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs   = require('node:fs');
const path = require('node:path');
const { sibling } = require('./helpers/sibling_checkout.js');

const ROOT          = path.resolve(__dirname, '..');
const ENCODER_SRC   = path.resolve(ROOT, '../xchain-encoder/src');
const ENCODER_API   = path.join(ENCODER_SRC, 'api/json_rpc_methods.js');
const ERROR_SANITIZE = path.join(ENCODER_SRC, 'common/error_sanitize.js');
const REGISTRY_PAGE = path.join(ROOT, 'protocol/error-codes.md');

// Emit shapes: an OperationalError constructor, an xchainCode or verdict code
// assignment, and a `reason:` line in a hand-built JSON-RPC error.
const CODE = "'([A-Z][A-Z0-9_]{2,})'";
const EMIT_SHAPES = [
    new RegExp('OperationalError\\(\\s*' + CODE, 'g'),
    new RegExp('xchainCode\\s*=\\s*' + CODE, 'g'),
    new RegExp('\\.code\\s*=\\s*' + CODE, 'g'),
    new RegExp('reason:[^\\n]*?' + CODE + '(?:[^\\n]*?' + CODE + ')?', 'g'),
];

// Reasons that never reach a JSON-RPC caller, each with why it needs no row.
const NO_ROW_NEEDED = {
    // The encoder constructor raises it at startup, before the API listens.
    UTXO_TRACKER_NOT_CONFIGURED: 'startup configuration check',
    // Marks a plain error as a transport failure; the encoder replaces it before it answers.
    ETIMEDOUT: 'transport code, a build answers UTXO_TRACKER_ERROR or UTXO_TRACKER_UNREACHABLE',
};

// Pass-through constructors rethrow reasons that originate as literals elsewhere.
const PASS_THROUGH_EMITTERS = {
    'XChainEncoder/trackerless_profile.js': 'throwIfRefused rethrows codes already collected from trackerless_profile.js and request_resolution.js',
    'build/tracker_ready_wait.js': 'operationalRefusal rethrows codes already collected from trackerless_profile.js and request_resolution.js',
    'build/utxo_tracker.js': 'mergeUtxoPage rethrows codes already collected from trackerless_profile.js and request_resolution.js',
};

// A public method whose body uses the shared mapper but whose reachable errors
// are validation-only. Keep the reason beside the exclusion so additions are reviewed.
const NO_OPERATIONAL_CODE = {
    release_inputs: 'releaseReservation raises only validation errors or returns found:false',
};

const noEncoder = sibling('xchain-encoder').skip;

// Every .js file under a directory, sorted for a stable report.
function jsFilesUnder(dir) {
    const out = [];
    for (const name of fs.readdirSync(dir).sort()) {
        const abs = path.join(dir, name);
        if (fs.statSync(abs).isDirectory()) out.push(...jsFilesUnder(abs));
        else if (name.endsWith('.js')) out.push(abs);
    }
    return out;
}

// Map each raised reason to the first file that raises it.
function raisedReasons() {
    assert.ok(fs.existsSync(ENCODER_SRC), 'xchain-encoder has no src/ directory; repoint ENCODER_SRC');
    const found = new Map();
    for (const file of jsFilesUnder(ENCODER_SRC)) {
        const text = fs.readFileSync(file, 'utf8');
        for (const shape of EMIT_SHAPES) {
            for (const m of text.matchAll(shape)) {
                for (const reason of m.slice(1).filter(Boolean)) {
                    if (!found.has(reason)) found.set(reason, path.relative(ENCODER_SRC, file));
                }
            }
        }
    }
    return found;
}

function missingOperationalReasons(registry) {
    const reasonTable = between(registry, '### Encoder operational reasons',
        '#### `broadcast_tx` `node_reason` values');
    return [...raisedReasons()]
        .filter(([reason]) => !(reason in NO_ROW_NEEDED) && !reasonTable.includes('| `' + reason + '` |'))
        .map(([reason, where]) => `${reason} (raised in ${where})`);
}

function nonLiteralOperationalErrors() {
    const found = new Map();
    for (const file of jsFilesUnder(ENCODER_SRC)) {
        const source = fs.readFileSync(file, 'utf8');
        const relative = path.relative(ENCODER_SRC, file);
        for (const match of source.matchAll(/OperationalError\(\s*([^'\s])/g)) {
            const line = source.slice(0, match.index).split('\n').length;
            if (!found.has(relative)) found.set(relative, []);
            found.get(relative).push(line);
        }
    }
    return found;
}

// Split the controller source at public async method starts and top-level function
// boundaries. The sanity floor below makes a source-layout change fail closed.
function publicMethodBodies(source) {
    const starts = [...source.matchAll(/^\s{4}async ([a-z_]+)\([^)]*\) \{/gm)];
    const boundaries = [...source.matchAll(/^(?:async )?function /gm)].map((m) => m.index);
    return new Map(starts.map((match, index) => {
        const candidates = [source.length];
        if (starts[index + 1]) candidates.push(starts[index + 1].index);
        const boundary = boundaries.find((at) => at > match.index);
        if (boundary !== undefined) candidates.push(boundary);
        return [match[1], source.slice(match.index, Math.min(...candidates))];
    }));
}

function operationalMethods(source) {
    const methods = new Set();
    for (const [name, body] of publicMethodBodies(source)) {
        if (/toRpcError\(|assertNodeTierOrRpcError\(|code\s*=\s*-32010/.test(body) &&
            !(name in NO_OPERATIONAL_CODE)) methods.add(name);
    }
    return methods;
}

function missingOperationalMethods(registry, source) {
    const row = registry.split('\n').find((line) => line.startsWith('| `-32010` |')) || '';
    return [...operationalMethods(source)].filter((name) => !row.includes('`' + name + '`')).sort();
}

function between(page, start, end) {
    const from = page.indexOf(start);
    const to = page.indexOf(end, from + start.length);
    assert.notEqual(from, -1, `missing section heading: ${start}`);
    assert.notEqual(to, -1, `missing section boundary: ${end}`);
    return page.slice(from, to);
}

function nodeReasonCodes(source) {
    const rules = source.match(/const NODE_REASON_RULES = \[([\s\S]*?)\n\]/);
    assert.ok(rules, 'NODE_REASON_RULES must remain a literal array; repoint this test if it moves');
    const codes = [...rules[1].matchAll(/code: '([A-Z][A-Z0-9_]{2,})'/g)].map((match) => match[1]);
    assert.ok(codes.length >= 14, `collected only ${codes.length} node reasons; the rule shape changed`);
    return codes;
}

function missingNodeReasons(registry, source) {
    const section = between(registry, '#### `broadcast_tx` `node_reason` values', '\n## Where the specs live');
    return nodeReasonCodes(source).filter((code) => !section.includes('| `' + code + '` |'));
}

test('every encoder operational reason has a registry row', { skip: noEncoder }, () => {
    const registry = fs.readFileSync(REGISTRY_PAGE, 'utf8');
    const raised   = raisedReasons();
    assert.ok(raised.size >= 15,
        `collected only ${raised.size} reasons from the encoder source; the emit shape changed`);
    const missing = missingOperationalReasons(registry);
    assert.deepEqual(missing, [],
        'protocol/error-codes.md is the append-only reason registry, so every reason '
        + 'the encoder raises needs a row there. Missing:\n  ' + missing.join('\n  '));
});

test('every OperationalError constructor names its reason literally', { skip: noEncoder }, () => {
    const indirect = nonLiteralOperationalErrors();
    const unexpected = [...indirect]
        .filter(([relative]) => !(relative in PASS_THROUGH_EMITTERS))
        .map(([relative, lines]) => `${relative}:${lines.join(',')}`);
    assert.deepEqual(unexpected, [],
        'OperationalError reasons must be literals so registry coverage can collect them');
    for (const relative of Object.keys(PASS_THROUGH_EMITTERS)) {
        assert.ok(indirect.has(relative), `stale pass-through allowlist entry: ${relative}`);
    }
});

test('the operational reason guard detects an omitted row', { skip: noEncoder }, () => {
    const registry = fs.readFileSync(REGISTRY_PAGE, 'utf8');
    const withoutBusy = registry.replace(/^\| `PREV_TX_MEMORY_BUSY` \|.*\n/m, '');
    assert.deepEqual(missingOperationalReasons(withoutBusy),
        ['PREV_TX_MEMORY_BUSY (raised in server/request_resources.js)']);
});

test('every broadcast node_reason has a registry row', { skip: noEncoder }, () => {
    const registry = fs.readFileSync(REGISTRY_PAGE, 'utf8');
    const source = fs.readFileSync(ERROR_SANITIZE, 'utf8');
    assert.deepEqual(missingNodeReasons(registry, source), [],
        'protocol/error-codes.md omits broadcast_tx node_reason values');
});

test('broadcast_tx emits the documented optional node_reason field', { skip: noEncoder }, () => {
    const source = fs.readFileSync(ENCODER_API, 'utf8');
    const body = publicMethodBodies(source).get('broadcast_tx');
    assert.ok(body, 'broadcast_tx must remain a public method; repoint this test if it moves');
    assert.match(body, /const nodeReason = nodeReasonCode\(err\)/);
    assert.match(body, /\.\.\.\(nodeReason \? \{ node_reason: nodeReason \} : \{\}\)/);
});

test('the node_reason guard detects an omitted value', { skip: noEncoder }, () => {
    const registry = fs.readFileSync(REGISTRY_PAGE, 'utf8');
    const source = fs.readFileSync(ERROR_SANITIZE, 'utf8');
    const withoutDust = registry.replace(/^\| `DUST` \|.*\n/m, '');
    assert.deepEqual(missingNodeReasons(withoutDust, source), ['DUST']);
});

test('every encoder method that can return -32010 is named in its registry row', { skip: noEncoder }, () => {
    const registry = fs.readFileSync(REGISTRY_PAGE, 'utf8');
    const source = fs.readFileSync(ENCODER_API, 'utf8');
    const methods = operationalMethods(source);
    assert.ok(methods.size >= 5,
        `collected only ${methods.size} operational methods; the controller parse shape changed`);
    assert.deepEqual(missingOperationalMethods(registry, source), [],
        'the -32010 registry row omits public encoder methods');
});

test('the -32010 method guard detects an omitted method', { skip: noEncoder }, () => {
    const registry = fs.readFileSync(REGISTRY_PAGE, 'utf8');
    const source = fs.readFileSync(ENCODER_API, 'utf8');
    const withoutGetUtxos = registry.replace('`get_utxos`', 'get_utxos');
    assert.deepEqual(missingOperationalMethods(withoutGetUtxos, source), ['get_utxos']);
});
