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
 * SDK action-surface gate: which actions, not how many.
 *
 * WHY. action-count-claims.test.js pins the integers, and integers are the
 * cheap half of the problem. On 2026-07-29, with every count correct, the
 * sessions.md convenience-method table was still missing `bet` and `vote` and
 * still implied `batch` was among them. A reader counting the table would have
 * got a plausible number and the wrong set, which is precisely the drift a
 * count guard cannot see.
 *
 * That same session also produced the mistake this file exists to stop: the
 * sessions.md count was "corrected" from 30 to 31 using the XChainSDK builder
 * list, which is the wrong authority for a page about sessions. Sessions expose
 * 30 of the 31 action types; BATCH is composed with the batch builder instead.
 * Two nearly identical surfaces, two different correct numbers.
 *
 * WHAT IT CHECKS, against xchain-sdk source rather than against prose:
 *
 *   1. concepts/actions.md names every action in protocol/actions/.
 *   2. components/sdk/actions.md names exactly the SDK-invocable set, and
 *      never the five that are not invocable, so nobody goes looking for a
 *      builder that does not exist.
 *   3. The sessions.md convenience table lists exactly the action types the
 *      SDK's wallet-session module actually exposes, whichever side of the
 *      SDK's layout move the sibling checkout sits on.
 *   4. No JavaScript example anywhere in the docs calls a session method or a
 *      root `sdk.` method the SDK source does not define, so a copied snippet
 *      cannot die on "is not a function" (a stake-and-execute example once
 *      called a session `batch` and a root `stakeToContract`, neither of which
 *      exists).
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { sibling } = require('./helpers/sibling_checkout.js');
// an entry plus every part it was split into, the platform's split convention
const { readModuleSource } = require('../lib/indexer-source.js');

const ROOT = path.join(__dirname, '..');
const SPECS = path.join(ROOT, 'protocol', 'actions');
const SDK = path.join(ROOT, '..', 'xchain-sdk', 'src');

/* The session surface is read as SOURCE TEXT and matched with a regex, so the file
 * this resolves to has to be the one that declares the methods. The SDK's layout pass
 * moved walletSession.js to utils/wallet_session.js and left a one-line re-export at
 * the old path, which keeps require() working but carries none of the declarations,
 * and a sibling checkout can sit on either side of that move. Follow a bare re-export
 * to its target and fall back to the pre-move spelling, then report the path that was
 * READ: pinning one spelling makes this guard fail against a stub on one side of the
 * move and skip silently on the other, and neither reading checks the docs.
 *
 * The declarations are then read as the ENTRY PLUS ITS PARTS: the SDK's structure pass
 * moved the per-action shortcuts out of utils/wallet_session.js into
 * utils/wallet_session/action_shortcuts.js, and reading the entry alone reported every
 * session method as missing while the docs and the code still agreed. */
function resolveSdkSource(pinned, premove) {
  const read = (rel) => {
    const abs = path.join(SDK, rel);
    if (!fs.existsSync(abs)) return null;
    const body = fs.readFileSync(abs, 'utf8');
    const reexport = body.match(/^module\.exports\s*=\s*require\('([^']+)'\);\s*$/m);
    const code = body.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').trim();
    if (!reexport || code !== reexport[0].trim()) return { rel, body: readModuleSource(abs, SDK) };
    const target = path.join(path.dirname(rel), reexport[1]);
    const abs2 = path.join(SDK, target);
    return fs.existsSync(abs2) ? { rel: target, body: readModuleSource(abs2, SDK) } : null;
  };
  return read(pinned) || read(premove);
}

const SDK_MAIN = path.join(SDK, 'XChainSDK.js');
const SDK_MAIN_DIRECTORY = path.join(SDK, 'XChainSDK/index.js');
const SESSION = resolveSdkSource('utils/wallet_session.js', 'walletSession.js');
const SESSION_PATH = SESSION ? `xchain-sdk/src/${SESSION.rel}` : 'xchain-sdk/src/utils/wallet_session.js';

/** Actions that exist but are never user-submittable, so never in the SDK. */
const NOT_INVOCABLE = ['ANCHOR', 'ATTEST', 'NODEPROOF', 'ROLLCALL', 'SLASH', 'XCALL'];

const NAMED = fs.readdirSync(SPECS)
  .filter((f) => f.endsWith('.md') && f !== 'README.md')
  .map((f) => f.replace(/\.md$/, '').toUpperCase())
  .sort();

/** Action names for which `source` defines a method of the same name. */
function methodsFor(source) {
  return NAMED.filter((n) => new RegExp(`\\n\\s*(async\\s+)?${n.toLowerCase()}\\s*\\(`, 'i').test(source)).sort();
}

function doc(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

/** Actions named anywhere in a document. */
function named(text) {
  return NAMED.filter((n) => new RegExp(`\\b${n}\\b`).test(text)).sort();
}

/* The skips below are for a bare clone, by name. A run that declared the sibling
 * supplied (XCHAIN_REQUIRE_SIBLINGS=1, which bin/ci-all.sh and the venue set) throws in
 * the helper instead, naming the entry and both session spellings tried: the surface
 * these pages describe lives in that checkout, and skipping leaves the drift this file
 * exists to catch unchecked but green. */
const noSdk = sibling('xchain-sdk', [[SDK_MAIN, SDK_MAIN_DIRECTORY]].concat(SESSION ? [] : [[
  path.join(SDK, 'utils/wallet_session.js'), path.join(SDK, 'walletSession.js'),
]])).skip;

test('concepts/actions.md names every action that has a spec', () => {
  const missing = NAMED.filter((n) => !named(doc('concepts/actions.md')).includes(n));
  assert.deepStrictEqual(missing, [],
    'the canonical ACTION concept page does not mention: ' + missing.join(', '));
});

test('the SDK reference covers exactly the invocable set',
  { skip: noSdk }, () => {
    // Same entry-plus-parts reading as SESSION above: the SDK's structure pass moved
    // the action shorthands (send, deploy, batch, ...) out of XChainSDK.js into
    // src/XChainSDK/*.js parts that installMethods() attaches to the prototype, so
    // the entry alone no longer declares them. readModuleSource follows the platform's
    // split convention (entry first, then every part under a same-named directory) and
    // reads the entry alone, unchanged, on a tree that was never split.
    const invocable = methodsFor(readModuleSource(SDK_MAIN, SDK));
    assert.deepStrictEqual(invocable, NAMED.filter((n) => !NOT_INVOCABLE.includes(n)),
      'the SDK builder methods no longer match "every action except ' + NOT_INVOCABLE.join(', ')
      + '". Re-derive the split before touching the docs.');

    const listed = named(doc('components/sdk/actions.md'));
    const missing = invocable.filter((n) => !listed.includes(n));
    const bogus = NOT_INVOCABLE.filter((n) => listed.includes(n));

    assert.deepStrictEqual(missing, [],
      'components/sdk/actions.md documents the SDK surface but never mentions: ' + missing.join(', '));
    assert.deepStrictEqual(bogus, [],
      'components/sdk/actions.md names actions the SDK cannot build, which sends a developer '
      + 'hunting for a method that does not exist: ' + bogus.join(', '));
  });

test('the session convenience table lists exactly the session methods',
  { skip: noSdk }, () => {
    const sessionActions = methodsFor(SESSION.body);

    // Only the convenience-method table, not the whole page: the prose below it
    // discusses BATCH and the version-pinned variants by name on purpose.
    const page = doc('components/sdk/sessions.md');
    const from = page.indexOf('### Available Action Methods');
    assert.notStrictEqual(from, -1, 'the "Available Action Methods" heading moved; re-point this test');
    const table = page.slice(from, page.indexOf('\n###', from + 1));

    const listed = [...new Set([...table.matchAll(/`([a-z][a-zA-Z]*)`/g)].map((m) => m[1].toUpperCase()))];
    const missing = sessionActions.filter((n) => !listed.includes(n));
    const absent = listed.filter((n) => NAMED.includes(n) && !sessionActions.includes(n));

    assert.deepStrictEqual(missing, [],
      `${SESSION_PATH} exposes these action types and the table omits them: ` + missing.join(', '));
    assert.deepStrictEqual(absent, [],
      `the table offers action methods ${SESSION_PATH} does not have: ` + absent.join(', '));
  });

/** Every Markdown file in the docs tree, skipping dependencies and git metadata. */
function markdownFiles(dir = ROOT) {
  let out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out = out.concat(markdownFiles(full));
    else if (ent.name.endsWith('.md')) out.push(full);
  }
  return out;
}

/** Whether `source` declares `name` as a method, an object-literal member or an assigned property. */
function defines(source, name) {
  return new RegExp(`\\n\\s*(async\\s+)?${name}\\s*\\(|\\b${name}\\s*:|\\.${name}\\s*=`).test(source);
}

test('docs code examples call only session and sdk methods the SDK defines',
  { skip: noSdk }, () => {
    const rootSource = readModuleSource(SDK_MAIN, SDK);
    const missing = [];
    let calls = 0;
    for (const file of markdownFiles()) {
      const text = fs.readFileSync(file, 'utf8');
      for (const block of text.matchAll(/```(?:js|javascript)\n([\s\S]*?)```/g)) {
        // A receiver named like a session (session, stakerSession, adminSession) is a WalletSession.
        for (const m of block[1].matchAll(/\b(\w*[sS]ession)\.(\w+)\(/g)) {
          calls += 1;
          if (!defines(SESSION.body, m[2])) missing.push(`${path.relative(ROOT, file)}: ${m[1]}.${m[2]}()`);
        }
        for (const m of block[1].matchAll(/\bsdk\.(\w+)\(/g)) {
          calls += 1;
          if (!defines(rootSource, m[1])) missing.push(`${path.relative(ROOT, file)}: sdk.${m[1]}()`);
        }
      }
    }
    // An unmatched corpus passes the loop above without reading a page, so floor the match count.
    assert.ok(calls >= 50,
      `only ${calls} session/sdk calls matched across the docs; the code-block parse in this test `
      + 'stopped matching, and an empty match set would pass without checking anything.');
    assert.deepStrictEqual([...new Set(missing)], [],
      `these examples call methods that neither ${SESSION_PATH} nor xchain-sdk/src/XChainSDK.js `
      + 'defines, so copying them throws "is not a function". Fix the example, not this test.');
  });
