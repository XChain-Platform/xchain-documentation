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
 * ACTION count claims.
 *
 * WHY. Counts of things are the most reliable stale fact in this repo, because
 * adding an ACTION means adding a file and nobody greps for every integer that
 * described the old set. BET landed in July 2026 and by the 2026-07-29 sweep
 * eight surfaces were still quoting pre-BET numbers, across four repos' worth
 * of readers: CONTRIBUTING, OVERVIEW, README, METALAYER, Use_Cases twice, and
 * the SDK's own ACTIONS and SESSIONS pages, which claimed the SDK supported 30
 * action types while documenting all 31 of them on the same page.
 *
 * The trap this guard is built around: 37 and 38 are BOTH correct, for
 * different sets, and a sweep that flattens them makes the docs worse.
 *
 *   38  named ACTIONs         every spec in protocol/actions/
 *   37  wire-decoded ACTIONs  the above minus XCALL, which is mirror-injected
 *                             into the destination chain's index rather than
 *                             decoded from a transaction
 *   32  user-submittable      the above minus the five validator/system
 *                             actions; equals the SDK's builder methods
 *
 * WHAT IT CHECKS:
 *
 *   1. The three counts are derived from protocol/actions/, not typed here.
 *   2. Every "<n> ACTIONs" style claim in the prose is one of those three, or
 *      is listed in SCOPED below with the reason it counts something else.
 *   3. White paper section 6 gives every named ACTION its own bullet, so its
 *      count cannot cover an action its list never describes (XBRIDGE did).
 *
 * WHAT IT DOES NOT CHECK: whether a given page picked the RIGHT one of the
 * three. That is a reading judgement. This catches the number that belongs to
 * no set at all, which is what every one of the eight stale claims was.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { sibling } = require('./helpers/sibling_checkout.js');

const ROOT = path.join(__dirname, '..');
const SPECS = path.join(ROOT, 'protocol', 'actions');
const E2E = sibling('xchain-e2e-test');
const HANDLER_WIRING = 'src/actions/actions_class/handler_wiring.js';
const INDEXER = sibling('xchain-indexer', [HANDLER_WIRING]);

/** Actions that exist but are never decoded from a wire transaction. */
const MIRROR_INJECTED = ['XCALL'];
/** Actions written by validators or synthesized, so never user-submittable. */
const NOT_USER_SUBMITTABLE = ['ANCHOR', 'ATTEST', 'NODEPROOF', 'ROLLCALL', 'SLASH'];

function namedActions() {
  return fs.readdirSync(SPECS)
    .filter((f) => f.endsWith('.md') && f !== 'README.md')
    .map((f) => f.replace(/\.md$/, '').toUpperCase())
    .sort();
}

/*
 * Counts that legitimately measure something other than the ACTION set. Keyed
 * per claim and per occurrence for the same reason as WIRE_SCOPED: a
 * file-plus-number exemption blesses every future claim of that number in that
 * file. Each needs a reason, because an unexplained exemption is how a guard
 * rots into a list of numbers somebody silenced.
 *
 * These exempt a claim from the ACTION-set check; they do NOT assert the number
 * is right. Three were checked against source on 2026-07-29 and two were wrong:
 * the e2e tree said 59 action test files against 64 on disk, and 36 helper
 * modules against 40. Verifying the rest means deriving each from its own repo,
 * which is a separate job. The indexer's figure was one of the wrong ones: it
 * read `46 action` handler classes until 2026-08-06, when xchain-indexer
 * src/actions.js was counted three independent ways (48 requires from
 * src/actions/, 48 `new <handler>(this)` instantiations, 48 unique
 * `if(action=='X')` dispatch cases) and all three agreed on 48. The three
 * src/actions/*.js files actions.js does not require are deploy_chunk.js (a
 * sub-handler deploy.js loads), execContext.js and faultGuard.js (not
 * handlers), which is what the old "51 handler files" tally was counting.
 * The wiring later moved to src/actions/actions_class/handler_wiring.js and
 * grew to 50 after ROLLCALL and XBRIDGE. The handler-count test below now
 * derives that number from the wiring assignments instead of trusting prose.
 */
/*
 * The wire-decoded count (named minus XCALL) is correct only where the text is
 * genuinely talking about what comes off a transaction. Everywhere else it is
 * usually a leftover from before the newest ACTION, which is what it was on four
 * pages in the 07-29 sweep. So this count is allowed only where somebody has
 * said why, rather than being a default. A page that means "every ACTION" should
 * use the named count.
 *
 * Each claim's leading number must equal the derived wire count, so a
 * registered sentence goes red when a new ACTION moves that count instead of
 * blessing the old number by exact string.
 *
 * Registered per CLAIM and per occurrence count, not per file. A file-level
 * allowlist would let a NEW bare 35 slip into any page that already had a
 * legitimate one, and the three files below are exactly the pages most likely
 * to grow another. `claim` must equal the matched text exactly; `count` is how
 * many times it legitimately appears. An entry that stops matching anything is
 * itself an error, so a claim that gets deleted takes its entry with it.
 */
const WIRE_SCOPED = [
  { file: 'components/decoder/configuration.md', claim: '37 ACTION names', count: 1,
    why: 'the decoder only ever sees the wire-decoded names' },
  { file: 'concepts/actions.md', claim: '37 ACTION types', count: 1,
    why: 'defines the wire-decoded set, and says so on the same line' },
  { file: 'concepts/actions.md', claim: '37 wire-decoded ACTION types', count: 1,
    why: 'explains XCALL sitting outside that set' },
  { file: 'getting-started/what-is-xchain.md', claim: '37 wire-decoded ACTIONs', count: 1,
    why: 'names the scope explicitly where XCALL is introduced' },
  { file: 'components/indexer/README.md', claim: '37 wire-decoded ACTIONs', count: 1,
    why: 'splits the indexer record-type total into wire-decoded ACTIONs, XCALL and derived/system rows' },
];

const SCOPED = [
  { file: 'components/e2e-test/architecture.md', claim: '143 action', count: 1,
    why: 'test files at every depth, several per action; the recursive mocha glob and git ls-files '
       + 'xchain-e2e-test/test/actions both count the committed tree on 2026-11-20' },
  { file: 'components/e2e-test/README.md', claim: '33 ACTION', count: 1,
    why: 'ACTION names some test/actions suite builds a payload for, not the ACTION set; recounted by '
       + 'xchain-e2e-test bin/count-action-suites.js and pinned to the tree by its '
       + 'test/unit/scripts/action_suite_count.test.js' },
  { file: 'components/e2e-test/architecture.md', claim: '33 ACTION names', count: 1,
    why: 'the same e2e coverage figure as the README bullet, recounted by the same script' },
  { file: 'components/indexer/architecture.md', claim: '50 action', count: 1,
    why: 'handler classes, not the ACTION set: xchain-indexer src/actions/actions_class/handler_wiring.js '
       + 'builds 50 (`new <handler>(...)`), counted on 2026-10-14 after ROLLCALL and XBRIDGE landed' },
  { file: 'components/indexer/actions.md', claim: '21 actions', count: 1,
    why: 'the subset registered at protocol version 0.1.0; 21 + 17 = 38 on the same page' },
  { file: 'components/vm/architecture.md', claim: '19 action types', count: 1,
    why: 'emit-API types the VM can construct; verified against gateway-emit.js 2026-07-29' },
  { file: 'components/wallet/ux.md', claim: '5 actions', count: 1,
    why: 'history strip length, unrelated to the action set' },
  { file: 'components/explorer/websocket.md', claim: '1,000 actions', count: 1,
    why: 'a lag threshold measured in actions, not a set size' },
  { file: 'whitepaper.md', claim: '1 ACTION', count: 1,
    why: 'a false positive on the section number in "4.1 ACTION string format"' },
];

// Two things matter in this regex. The thousands separator, because without it
// "1,000 actions" parses as 0 and the exemption for it never matches. And the
// ORDER of the noun alternatives: they are longest-first, because `ACTIONs?`
// placed first would match inside "36 ACTION names" and every claim would
// report as the uninformative "35 ACTION".
const CLAIM = /\b(\d{1,3}(?:,\d{3})*)\s+(?:standard |named |core |on-chain |protocol |wire-decoded |different |registered |developer-invocable |user-submittable |user-encodable |supported )?(?:ACTION commands?|ACTION definitions?|ACTION types?|ACTION names?|action types?|ACTIONs?|actions?)\b/g;

function markdownFiles() {
  const out = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist') continue;
      const f = path.join(dir, e.name);
      if (e.isDirectory()) walk(f);
      // CHANGELOG is history: its old counts were true when written.
      else if (e.name.endsWith('.md') && e.name !== 'CHANGELOG.md') out.push(f);
    }
  })(ROOT);
  return out;
}

function wiredHandlerCount() {
  const src = fs.readFileSync(path.join(INDEXER.root, HANDLER_WIRING), 'utf8');
  const assignments = src.match(/actions\.action[A-Za-z0-9_]+\s*=\s*new\s+[a-z][A-Za-z0-9_]*\(actions\);/g) || [];
  assert.ok(assignments.length > 0,
    `${HANDLER_WIRING} no longer exposes handler assignments in the expected shape`);
  return assignments.length;
}

function assertHandlerClaims(expected, docs) {
  const patterns = [
    /\b(\d+)\s+(?:(?:dedicated|action)\s+)*handler classes\b/gi,
    /\b(\d+)\s+handlers\s*\+\s*aliases\b/gi,
  ];
  const claims = [];
  for (const { rel, text } of docs) {
    const lines = text.split('\n');
    lines.forEach((line, index) => {
      for (const pattern of patterns) {
        pattern.lastIndex = 0;
        for (const match of line.matchAll(pattern)) {
          claims.push({ count: Number(match[1]), where: `${rel}:${index + 1}` });
        }
      }
    });
  }
  assert.ok(claims.length > 0, 'no handler-count claims were found, so the guard checked nothing');
  const bad = claims.filter(({ count }) => count !== expected)
    .map(({ count, where }) => `${where} claims ${count}, wiring has ${expected}`);
  assert.deepStrictEqual(bad, [], `handler-count claims disagree with the indexer:\n${bad.join('\n')}`);
}

test('published handler-class counts match the indexer wiring', { skip: INDEXER.skip }, () => {
  const docs = markdownFiles().map((file) => ({
    rel: path.relative(ROOT, file),
    text: fs.readFileSync(file, 'utf8'),
  }));
  assertHandlerClaims(wiredHandlerCount(), docs);
});

test('the handler-count guard rejects a stale nonzero claim', { skip: INDEXER.skip }, () => {
  const expected = wiredHandlerCount();
  assert.throws(() => assertHandlerClaims(expected, [
    { rel: 'negative-control.md', text: `${expected - 1} dedicated handler classes` },
  ]), /negative-control\.md:1 claims/);
});

test('the counts are derived from the spec directory, not from prose', () => {
  const named = namedActions();
  assert.ok(named.length > 0, 'protocol/actions/ must hold the ACTION specs');
  for (const a of [...MIRROR_INJECTED, ...NOT_USER_SUBMITTABLE]) {
    assert.ok(named.includes(a), `${a} is named in this test but has no spec in protocol/actions/`);
  }
});

test('the glossary names the canonical validator actions and separates mirror-injected actions', () => {
  const prose = fs.readFileSync(path.join(ROOT, 'getting-started', 'key-terms.md'), 'utf8');
  const start = prose.indexOf('## Validator and System Actions');
  const end = prose.indexOf('\n---', start);
  assert.ok(start >= 0 && end > start,
    'key-terms.md must retain its Validator and System Actions section');
  const section = prose.slice(start, end);
  const entries = new Map([...section.matchAll(/^\*\*([A-Z]+)\*\*: (.+)$/gm)]
    .map((match) => [match[1], match[2]]));
  const canonical = [...entries.keys()]
    .filter((name) => !MIRROR_INJECTED.includes(name))
    .sort();
  assert.deepStrictEqual(canonical, [...NOT_USER_SUBMITTABLE].sort(),
    'glossary validator actions must match the canonical non-user-submittable set');
  for (const name of MIRROR_INJECTED) {
    assert.match(entries.get(name) || '', /mirror-injected/i,
      `${name} must be described as mirror-injected and separate from the canonical five`);
  }
});

test('the published e2e helper-module counts match the committed tree', {
  skip: E2E.skip,
}, () => {
  // Count the checked-out tree: a venue sibling is a detached develop checkout with no origin/develop ref.
  const modules = fs.readdirSync(path.join(E2E.root, 'test', 'helpers'), { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.js')).length;
  const claims = [
    {
      file: 'components/e2e-test/README.md',
      pattern: /action helpers \((\d+) modules\)/,
    },
    {
      file: 'components/e2e-test/architecture.md',
      pattern: /helpers\/\s+# (\d+) modules/,
    },
  ];

  for (const { file, pattern } of claims) {
    const claim = fs.readFileSync(path.join(ROOT, file), 'utf8').match(pattern);
    assert.ok(claim, `${file} no longer publishes its e2e helper-module count`);
    assert.strictEqual(Number(claim[1]), modules,
      `${file} publishes ${claim[1]} e2e helper modules, but the checked-out e2e tree has ${modules}`);
  }
});

test('every ACTION count in the prose refers to a set that exists', () => {
  const named = namedActions().length;
  const wire = named - MIRROR_INJECTED.length;
  const submittable = wire - NOT_USER_SUBMITTABLE.length;
  const allowed = new Set([named, submittable]);
  // Pin every wire-scoped claim to the derived wire count, never to a typed number.
  const offCount = WIRE_SCOPED.filter((s) => Number(s.claim.match(/^\d+/)[0]) !== wire)
    .map((s) => `${s.file}|${s.claim}`);
  assert.deepStrictEqual(offCount, [],
    `WIRE_SCOPED claims must carry the wire-decoded count ${wire}; update the prose and the entry:\n`
    + offCount.join('\n'));
  // Each registered wire-decoded claim is spent as it is matched, so an extra
  // occurrence of an otherwise-legitimate sentence is still caught.
  const budget = new Map([...WIRE_SCOPED, ...SCOPED].map((s) => [`${s.file}|${s.claim}`, s.count]));

  const bad = [];
  for (const file of markdownFiles()) {
    const rel = path.relative(ROOT, file);
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      CLAIM.lastIndex = 0;
      let m;
      while ((m = CLAIM.exec(line))) {
        const n = Number(m[1].replace(/,/g, ''));
        if (allowed.has(n)) continue;
        const key = `${rel}|${m[0].trim()}`;
        const left = budget.get(key) || 0;
        if (left > 0) { budget.set(key, left - 1); continue; }
        bad.push(`${rel}:${i + 1} claims ${n}: "${m[0].trim()}"`);
      }
    });
  }

  // A registered claim that no longer appears is stale. Leaving it would
  // silently re-open the file-level hole this registry exists to close.
  const unspent = [...budget.entries()].filter(([, left]) => left > 0)
    .map(([key, left]) => `${key} (${left} unmatched)`);
  assert.deepStrictEqual(unspent, [],
    'WIRE_SCOPED registers claims that are no longer in the docs. Delete the entry:\n' + unspent.join('\n'));

  assert.deepStrictEqual(bad, [],
    `these do not match an ACTION set. ${named} (named) and ${submittable} (user-submittable) are `
    + `allowed anywhere; ${wire} (wire-decoded) only in the files listed in WIRE_SCOPED, because a `
    + 'bare 35 is usually a pre-XCALL leftover. If a number measures something else entirely, add it '
    + 'to SCOPED with the reason rather than editing prose to fit the guard:\n'
    + bad.join('\n'));
});

/** Names that lead a bullet in white paper section 6 (`**DEPOSIT / WITHDRAW**` gives both). */
function whitepaperSectionSixBullets() {
  const paper = fs.readFileSync(path.join(ROOT, 'whitepaper.md'), 'utf8');
  const start = paper.indexOf('## 6. The ACTION Set');
  const end = paper.indexOf('\n## 7.', start);
  assert.ok(start >= 0 && end > start, 'whitepaper.md no longer has a "## 6. The ACTION Set" section ending at "## 7."');
  const names = new Set();
  for (const m of paper.slice(start, end).matchAll(/^- \*\*([^*]+)\*\*/gm)) {
    for (const word of m[1].split(/[^A-Z]+/)) if (word) names.add(word);
  }
  return names;
}

test('white paper section 6 gives every named ACTION its own bullet', () => {
  const listed = whitepaperSectionSixBullets();
  const missing = namedActions().filter((a) => !listed.has(a));
  assert.deepStrictEqual(missing, [],
    `whitepaper.md section 6 counts every spec in protocol/actions/ but has no bullet for: ${missing.join(', ')}`);
});
