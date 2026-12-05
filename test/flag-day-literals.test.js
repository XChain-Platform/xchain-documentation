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
 * Flag-day literals in prose.
 *
 * WHY. The coordinated contract-era flag-day has been repinned twice
 * (2026-10-01 -> 2026-08-17 -> 2026-08-07), and each repin rotted a different
 * set of sentences. Measured 2026-08-06: five pages still carried the first
 * retired stamp, and the review findings that flagged them proposed the SECOND
 * retired stamp, so the docs and the report disagreed with the constant in two
 * different directions at once. That timestamp backs 32 mainnet gates; a reader
 * who trusts a rotted page plans a fleet upgrade for the wrong week.
 *
 * WHAT IT CHECKS.
 *
 *   1. protocol/flag-days.md is what bin/generate-flag-days.js emits from the
 *      indexer's registry today. Skipped when the sibling xchain-indexer
 *      checkout is absent, because the generated page is committed and a
 *      standalone documentation clone can still read correct values.
 *   2. No prose page states a live flag-day timestamp or its UTC date. The
 *      generated page is the one place a value lives; every other page names
 *      the gate and links there.
 *   3. No prose page states a RETIRED flag-day date. This half is retroactive
 *      and unconditional: those two dates are dead everywhere in the tree, and
 *      pinning them literally is what stops a revert from being blessed.
 *
 * WHY CHECK 2 NEEDS A CUE AND CHECK 3 DOES NOT. `2026-08-07` is a live gate
 * date AND an ordinary calendar day that the wallet release runbooks use to
 * date seven unrelated measurements ("Re-measured 2026-08-07: both domains now
 * publish SPF"). Banning the string outright would demand those be falsified.
 * So a live date is a finding only next to flag-day language. A RETIRED date
 * has one legitimate use only: the `Released YYYY-MM-DD.` header line of a
 * train on operations/releases.md, a calendar fact (v0.21.1 shipped
 * 2026-10-01). Check 3 skips exactly that line shape on that page.
 *
 * CHANGELOG.md is history, exempt from all three: its entries were true when
 * written, and rewriting them would be the actual lie.
 *
 * Run: node --test test/flag-day-literals.test.js   (Node 22)
 *
 ********************************************************************/

'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const gen = require('../bin/generate-flag-days.js');
const { sibling } = require('./helpers/sibling_checkout.js');

const DOC_ROOT = path.join(__dirname, '..');
const GENERATED = path.join(DOC_ROOT, 'protocol', 'flag-days.md');
// Skips by name on a bare clone; throws under XCHAIN_REQUIRE_SIBLINGS=1 when the registry is unreadable.
const noIndexer = sibling('xchain-indexer', [gen.REGISTRY]).skip;

/**
 * Flag-day dates the platform has retired. Pinned literally, which is the
 * whole point: a value read from today's source cannot know what yesterday's
 * was, so only a written-down list makes this guard retroactive.
 *
 *   2026-10-01  the original contract-era anchor (BTC-height-derived)
 *   2026-08-17  the second repin, itself retired before the docs
 *               that quoted the FIRST one had even been corrected
 */
const RETIRED_DATES = ['2026-10-01', '2026-08-17'];

/** The same two, as the Unix values that appeared alongside them. */
const RETIRED_TIMESTAMPS = ['1790812800', '1786924800'];

/**
 * Flag-day language. A live gate date next to any of these is a claim about
 * the constant; the same date anywhere else is an ordinary calendar date and
 * none of this guard's business. Deliberately narrow: "gate" alone matched a
 * release runbook's artifact-set gate, and a cue that broad turns the guard
 * into a list of sentences somebody had to exempt.
 */
const CUE = /flag[- ]day|contract[- ]era|cohort a|activation|activated|activates/i;

function markdownFiles(dir = DOC_ROOT, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name === 'node_modules' || e.name.startsWith('.') || e.name === 'dist') continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) markdownFiles(p, out);
        // CHANGELOG is a record of what was true when written.
        else if (e.name.endsWith('.md') && e.name !== 'CHANGELOG.md' && p !== GENERATED) out.push(p);
    }
    return out;
}

// Match only a train's release-date header on the mirror page (a calendar date, never a flag day).
function isTrainReleaseDateLine(rel, line) {
    return rel === path.join('operations', 'releases.md')
        && /^Released \d{4}-\d{2}-\d{2}\. \[Release notes and artifacts\]\(https:\/\/github\.com\/XChain-Platform\/xchain-node\/releases\/tag\/v\d+\.\d+\.\d+\)$/.test(line);
}

function proseLines() {
    const out = [];
    for (const file of markdownFiles()) {
        const rel = path.relative(DOC_ROOT, file);
        fs.readFileSync(file, 'utf8').split('\n').forEach((line, i) => out.push({ rel, no: i + 1, line }));
    }
    return out;
}

test('the generated flag-day page matches the indexer registry', { skip: noIndexer }, () => {
    assert.ok(fs.existsSync(GENERATED), 'protocol/flag-days.md is missing. Run node bin/generate-flag-days.js');
    assert.strictEqual(
        fs.readFileSync(GENERATED, 'utf8'),
        gen.generate(),
        'protocol/flag-days.md is stale against xchain-indexer/src/protocol_changes.js. '
        + 'Run `node bin/generate-flag-days.js` and commit the result. Do not hand-edit the page: '
        + 'the values are generated so that a repin costs one file instead of a dozen sentences.',
    );
});

test('the canonical activation-map index names every newly published gate', () => {
    const names = gen.collectCanonicalActivationMaps();
    for (const name of [
        'AMOUNT_REPRESENTABILITY_ACTIVATION',
        'DISPENSER_FRESHNESS_SHAPE_ACTIVATION',
        'PRICE_ZERO_VALIDITY_ACTIVATION',
        'ARCHIVE_MATCH_COUNT_ACTIVATION',
        'ANCHOR_BUNDLE_ORDER_ACTIVATION',
        'ANCHOR_ARCHIVE_FOLD_TERM_ACTIVATION',
        'ATTEST_BATCH_HEAD_STATE_HASH_ACTIVATION',
        'SLASH_ORACLE_ADMISSION_TAIL_ACTIVATION',
    ]) {
        assert.ok(names.includes(name), `${name} is missing from the canonical activation-map index`);
    }
});

test('every newly published activation map is value-identical to its source registry', { skip: noIndexer }, () => {
    const canonical = require('../protocol/constants.js');
    const registry = require(gen.REGISTRY);
    const referenceRegistry = require('../protocol/reference-impl/consensus/gate_registry.js');
    const rows = {
        AMOUNT_REPRESENTABILITY_ACTIVATION:
            'amount_representability_activation.AMOUNT_REPRESENTABILITY_ACTIVATION',
        DISPENSER_FRESHNESS_SHAPE_ACTIVATION:
            'dispenser_freshness_shape_activation.DISPENSER_FRESHNESS_SHAPE_ACTIVATION',
        PRICE_ZERO_VALIDITY_ACTIVATION:
            'price_zero_validity_activation.PRICE_ZERO_VALIDITY_ACTIVATION',
        ARCHIVE_MATCH_COUNT_ACTIVATION:
            'archive_match_count_activation.ARCHIVE_MATCH_COUNT_ACTIVATION',
        ANCHOR_BUNDLE_ORDER_ACTIVATION:
            'anchor_bundle_order_activation.ANCHOR_BUNDLE_ORDER_ACTIVATION',
        ANCHOR_ARCHIVE_FOLD_TERM_ACTIVATION:
            'anchor_archive_fold_term_activation.ANCHOR_ARCHIVE_FOLD_TERM_ACTIVATION',
        ATTEST_BATCH_HEAD_STATE_HASH_ACTIVATION:
            'stateHash.ATTEST_BATCH_HEAD_STATE_HASH_ACTIVATION',
        SLASH_ORACLE_ADMISSION_TAIL_ACTIVATION:
            'slash_oracle_admission_tail_activation.SLASH_ORACLE_ADMISSION_TAIL_ACTIVATION',
    };

    for (const [name, key] of Object.entries(rows)) {
        const source = name === 'ANCHOR_BUNDLE_ORDER_ACTIVATION' ? referenceRegistry : registry;
        assert.deepStrictEqual(canonical[name], source.get(key),
            `${name} has drifted from its source activation registry`);
    }
});

test('all three gate-collection paths still find their gates', { skip: noIndexer }, () => {
    // collectGates reads the registry with two independent regexes and then
    // scans the sibling `*_activation.js` modules, and the check above cannot
    // tell you when one of the three stops matching: it compares the COMMITTED
    // page against a fresh render, so it goes red only until somebody
    // regenerates. Regenerating on a broken parse rewrites the page to agree
    // with the loss, and the gate list then ships one row short with every test
    // green. These names are the anchor that survives that, one per collection
    // path, so a formatting change or a rename fails here first.
    const byName = new Map(gen.collectGates().map((g) => [g.gate, g.time]));

    // `const NAME_MAINNET_TIME = ...` path (collectGates strips the suffix).
    for (const gate of ['VM_BANNED_ASYNC', 'NATIVE_FEE_PRICE_TIME_GATE']) {
        assert.ok(byName.has(gate),
            `${gate} is absent from collectGates(): the \`const NAME_MAINNET_TIME\` parse in `
            + 'bin/generate-flag-days.js stopped matching, so protocol/flag-days.md is short a row.');
    }

    // `addChange('NAME', 'version', mainnet_time, ...)` path.
    assert.ok(byName.has('DEPLOY_BASE64_CODE'),
        'DEPLOY_BASE64_CODE is absent from collectGates(): the addChange(...) parse in '
        + 'bin/generate-flag-days.js stopped matching, so protocol/flag-days.md is short a row.');

    // Registry-row path (the `addGate(...)` parts). This gate once rode the
    // sibling `const NAME_ACTIVATION = { mainnet: ... }` scan (collectSiblingGates),
    // which reads a DIRECTORY listing filtered on the `_activation.js` suffix; since
    // W5 the indexer keeps no such file and the map is a registry row, so the row
    // reaches the page through the registry arm alone. A row the arm stops
    // reading drops out with nothing loud; the fixture tests below prove the
    // scan's logic against a throwaway tree and by construction cannot see that
    // drift in the real one.
    assert.ok(byName.has('DISPENSER_CAPS_ACTIVATION'),
        'DISPENSER_CAPS_ACTIVATION is absent from collectGates(): the registry arm in '
        + 'bin/generate-flag-days.js stopped reading its row, so protocol/flag-days.md '
        + 'is short a row. It is declared only as the registry row dispenser_caps_activation.DISPENSER_CAPS_ACTIVATION.');

    // All four ride the coordinated instant. Asserted as equality against a
    // value read from the registry, never as a literal: a repin is legitimate
    // and must not have to edit this file. The sibling gate belongs in this
    // list on its own row's authority: the dispenser_caps_activation row pins
    // mainnet to "the coordinated 2.0.0 contract-era flag-day" in the comment
    // above the map.
    const anchor = gen.coordinatedFlagDay(gen.collectGates()).time;
    assert.ok(anchor >= gen.TIMESTAMP_FLOOR && anchor < gen.SENTINEL_FLOOR, 'the anchor is not a plausible gate time');
    for (const gate of ['VM_BANNED_ASYNC', 'NATIVE_FEE_PRICE_TIME_GATE', 'DEPLOY_BASE64_CODE', 'DISPENSER_CAPS_ACTIVATION']) {
        assert.strictEqual(byName.get(gate), anchor, `${gate} no longer rides the coordinated flag day`);
    }
});

/*  ------------------------------------------------------------------
 *  Completeness: a declaration the parse cannot read must be LOUD
 *  ------------------------------------------------------------------
 *
 *  The anchor test above can only name gates that already exist, which is no
 *  help for the gate somebody adds tomorrow in a style the regexes miss: it
 *  would drop from the page, the generator would rewrite the page to agree,
 *  and every test here would stay green. These fixtures drive
 *  collectGates against a synthetic registry, so they run in a standalone
 *  clone with no sibling indexer.
 */

/** A throwaway indexer src dir holding one fixture registry. */
function fixtureRegistry(body) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flagday-registry-'));
    fs.writeFileSync(path.join(dir, 'protocol_changes.js'), body);
    fs.mkdirSync(path.join(dir, 'protocol_changes'));
    fs.writeFileSync(path.join(dir, 'protocol_changes', 'core.js'), 'const UNARMED = 9999999999;\n');
    return dir;
}

test('an addChange call the parse cannot read is refused, not skipped', () => {
    const dir = fixtureRegistry('this.addChange("FOO", "1.0.0", 1786060800, 0, 0, 0, 0, 0);\n');
    assert.throws(
        () => gen.collectGates(dir),
        /FOO/,
        'a double-quoted call was dropped in silence, which is how the page ships one row short',
    );
});

// The exemplar moved when the const grammar was widened to the slot parser's.
// `1_786_060_800` is a readable decimal literal now, so the unreadable case has
// to be a shape the literal grammar genuinely refuses. The intent this test
// pins, that a declaration the generator cannot read is REFUSED rather than
// dropped, is unchanged.
test('a drifted _MAINNET_TIME constant is refused, not skipped', () => {
    const dir = fixtureRegistry('const FOO_MAINNET_TIME = 0x6A7B8C9D;\n');
    assert.throws(() => gen.collectGates(dir), /FOO_MAINNET_TIME/);
});

/*  ------------------------------------------------------------------
 *  The CONSTANT DECLARATION, read by the same literal grammar as a slot
 *  ------------------------------------------------------------------
 *
 *  The const scanners demanded bare digits while the slot parser accepted
 *  separators, so `const FOO_TESTNET_TIME = 1_789_257_600;` consumed by an
 *  addChange call resolved to null and its gate dropped out of the testnet
 *  table in silence, extending the page's "genesis-active off mainnet" claim
 *  over a gate that arms on a date of its own. Nothing threw: the completeness
 *  guard scans MAINNET declarations only, and three of the four collectors
 *  never reach it.
 */

test('a separator-bearing testnet constant consumed by a call still publishes its gate', () => {
    const dir = fixtureRegistry(
        'const FOO_TESTNET_TIME = 1_787_961_600;\n'
        + "this.addChange('FOO', '1.0.0', 9999999999, FOO_TESTNET_TIME, 0, 0, 0, 0);\n",
    );
    assert.deepStrictEqual(
        gen.collectTestnetArms(dir).map((g) => [g.gate, g.time]),
        [['FOO', 1787961600]],
    );
});

test('a separator-bearing testnet constant no call consumes publishes under its prefix', () => {
    const dir = fixtureRegistry('const FOO_TESTNET_TIME = 1_787_961_600;\n');
    assert.deepStrictEqual(
        gen.collectTestnetArms(dir).map((g) => [g.gate, g.time]),
        [['FOO', 1787961600]],
    );
});

test('a separator-bearing mainnet constant reaches collectGates', () => {
    const dir = fixtureRegistry('const FOO_MAINNET_TIME = 1_786_060_800;\n');
    assert.deepStrictEqual(
        gen.collectGates(dir).map((g) => [g.gate, g.time]),
        [['FOO', 1786060800]],
    );
});

test('an unreadable _TESTNET_TIME declaration is loud on every arm', () => {
    const dir = fixtureRegistry('const FOO_TESTNET_TIME = 1787961600 + 86400;\n');
    for (const arm of ['collectGates', 'collectTestnetArms', 'collectTestnetUnarmed', 'collectMainnetUnarmed']) {
        assert.throws(() => gen[arm](dir), /FOO_TESTNET_TIME/, `${arm} dropped the declaration in silence`);
    }
});

/*  ------------------------------------------------------------------
 *  The call's TIME ARGUMENT, read whole
 *  ------------------------------------------------------------------
 *
 *  The slot capture asserted no argument terminator, so it failed in both
 *  directions at once and neither reached the completeness check: a
 *  separator-bearing literal matched whole, failed the digits test and left the
 *  page in silence, while an arithmetic slot matched only its PREFIX and
 *  published an instant a day early. Every call fixture above passes a bare
 *  digit literal, which is exactly the one shape that cannot show either.
 */

test('a separator-bearing mainnet slot publishes its gate instead of vanishing', () => {
    const dir = fixtureRegistry(
        "this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n"
        + "this.addChange('SEPARATED', '1.0.0', 1_786_060_800, 0, 0, 0, 0, 0);\n",
    );
    const gates = gen.collectGates(dir);
    assert.deepStrictEqual(gates.map((g) => g.gate).sort(), ['REAL', 'SEPARATED']);
    assert.strictEqual(gates.find((g) => g.gate === 'SEPARATED').time, 1786060800,
        'the separators must be stripped, not read as part of a name');
});

test('a separator-bearing testnet slot reaches collectTestnetArms', () => {
    const dir = fixtureRegistry(
        "this.addChange('SEPARATED', '1.0.0', 9999999999, 1_787_961_600, 0, 0, 0, 0);\n",
    );
    assert.deepStrictEqual(
        gen.collectTestnetArms(dir).map((g) => [g.gate, g.time]),
        [['SEPARATED', 1787961600]],
    );
});

test('an arithmetic mainnet slot is refused, not published at its prefix', () => {
    // The dangerous direction: the old capture stopped at the space and
    // published 1786060800 for a gate that arms a day later, on the page
    // implementers plan fleet upgrades from.
    const dir = fixtureRegistry(
        "this.addChange('EXPR', '1.0.0', 1786060800 + 86400, 0, 0, 0, 0, 0);\n",
    );
    assert.throws(() => gen.collectGates(dir), /EXPR/);
    assert.throws(() => gen.collectGates(dir), /1786060800 \+ 86400/);
});

test('an arithmetic slot is refused on the arms that have no completeness check', () => {
    // collectTestnetArms/Unarmed and collectMainnetUnarmed read the same calls
    // and never reach assertEveryDeclarationParsed, so refusing from the parse
    // itself is what makes them loud too.
    const dir = fixtureRegistry(
        "this.addChange('EXPR', '1.0.0', 9999999999, 1787961600 + 86400, 0, 0, 0, 0);\n",
    );
    assert.throws(() => gen.collectTestnetArms(dir), /EXPR/);
    assert.throws(() => gen.collectMainnetUnarmed(dir), /EXPR/);
});

test('a leading-underscore name in a time slot stays a name, not a number', () => {
    // Stripping separators before testing for digits reads `_1786060800` as a
    // number; it is an unresolved identifier and must be refused.
    const dir = fixtureRegistry(
        "this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n"
        + "this.addChange('NAMED', '1.0.0', _1786060800, 0, 0, 0, 0, 0);\n",
    );
    assert.throws(() => gen.collectGates(dir), /NAMED/);
    assert.throws(() => gen.collectGates(dir), /_1786060800/);
});

test('a bare digit slot and a constant by name still read exactly as before', () => {
    // The widened capture must not change the two shapes the live registry
    // actually uses; `unchanged` from the generator is the fleet-scale version
    // of this, and this is the one that runs without a sibling checkout.
    const dir = fixtureRegistry(
        'const REAL_MAINNET_TIME = 1786060800;\n'
        + "this.addChange('REAL', '2.0.0', REAL_MAINNET_TIME, 0, 0, 0, 0, 0);\n"
        + "this.addChange('PLAIN', '1.0.0', 1787961600, 0, 0, 0, 0, 0);\n",
    );
    assert.deepStrictEqual(
        gen.collectGates(dir).map((g) => [g.gate, g.time]),
        [['REAL', 1786060800], ['PLAIN', 1787961600]],
    );
});

test('the check is structural: a legitimately value-filtered gate does not throw', () => {
    // A block-height threshold and the unarmed sentinel are both READ and then
    // dropped by the value filter. That is correct, and must not read as an
    // unparsable declaration.
    const dir = fixtureRegistry(
        "this.addChange('BY_HEIGHT', '1.0.0', 850000, 0, 0, 0, 0, 0);\n"
        + "this.addChange('UNARMED', '1.0.0', 9999999999, 0, 0, 0, 0, 0);\n"
        + "this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n",
    );
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['REAL']);
});

test('a call passing a collected constant by name does not throw', () => {
    // The registry's own shape for the cohort constants: declared as a const,
    // then handed to addChange by identifier. The call resolves the identifier
    // through the constant map, and the gate appears exactly once.
    const dir = fixtureRegistry(
        'const REAL_MAINNET_TIME = 1786060800;\n'
        + "this.addChange('REAL', '2.0.0', REAL_MAINNET_TIME, 0, 0, 0, 0, 0);\n",
    );
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['REAL']);
});

test('a constant passed by name publishes the gate the call registers, not the constant prefix', () => {
    // The registry's two diverging pairs have this shape: the constant prefix
    // is not a gate key isEnabled accepts, so publishing it names a gate that
    // does not exist and hides the one that does.
    const dir = fixtureRegistry(
        'const FOO_CAP_MAINNET_TIME = 1786060800;\n'
        + "this.addChange('FOO_PER_BLOCK_CAP', '2.0.0', FOO_CAP_MAINNET_TIME, 0, 0, 0, 0, 0);\n",
    );
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['FOO_PER_BLOCK_CAP'],
        'the armed table must carry the addChange gate name and never the constant prefix FOO_CAP');
});

test('an unarmed sentinel passed by name is listed under the gate name', () => {
    const dir = fixtureRegistry(
        'const FOO_CAP_MAINNET_TIME = 9999999999;\n'
        + "this.addChange('FOO_PER_BLOCK_CAP', '2.0.0', FOO_CAP_MAINNET_TIME, 0, 0, 0, 0, 0);\n",
    );
    assert.deepStrictEqual(gen.collectMainnetUnarmed(dir).map((g) => g.gate), ['FOO_PER_BLOCK_CAP'],
        'the unarmed note must name FOO_PER_BLOCK_CAP, the key an operator arms, not FOO_CAP');
});

test('a testnet constant passed by name is listed under the gate name', () => {
    const dir = fixtureRegistry(
        'const FOO_CAP_TESTNET_TIME = 9999999999;\n'
        + 'const BAR_WINDOW_TESTNET_TIME = 1787961600;\n'
        + "this.addChange('FOO_PER_BLOCK_CAP', '2.0.0', 9999999999, FOO_CAP_TESTNET_TIME, 0, 0, 0, 0);\n"
        + "this.addChange('BAR_INHERITED_WINDOW', '2.0.0', 9999999999,\n"
        + '    BAR_WINDOW_TESTNET_TIME, 0, 0, 0, 0);\n',
    );
    assert.deepStrictEqual(gen.collectTestnetUnarmed(dir).map((g) => g.gate), ['FOO_PER_BLOCK_CAP']);
    assert.deepStrictEqual(gen.collectTestnetArms(dir).map((g) => g.gate), ['BAR_INHERITED_WINDOW'],
        'a call broken across two lines still resolves its testnet slot');
});

test('a constant no call consumes still reaches the page under its own prefix', () => {
    // A shared constant declared for a second repo and consumed by no addChange
    // call in the registry is published under its prefix, the only name it has.
    const dir = fixtureRegistry(
        'const LONE_MAINNET_TIME = 1786060800;\n'
        + 'const PARKED_MAINNET_TIME = 9999999999;\n',
    );
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['LONE']);
    assert.deepStrictEqual(gen.collectMainnetUnarmed(dir).map((g) => g.gate), ['PARKED']);
});

test('a commented-out declaration is not mistaken for a live one', () => {
    // Written in the SHAPE THE COLLECTOR READS, single-quoted and digit-timed.
    // The earlier fixture double-quoted the retired name, which the
    // single-quote-only changeRe never matched under any implementation, so it
    // passed without the collector ever having stripped a comment.
    const dir = fixtureRegistry(
        "// this.addChange('OLD', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n"
        + '// const OLD_MAINNET_TIME = 1786924800;\n'
        + "this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n",
    );
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['REAL']);
});

/*  ------------------------------------------------------------------
 *  The other half of that check: what it must stay QUIET about
 *  ------------------------------------------------------------------
 *
 *  Most of the registry is not on this page. Around forty gates carry
 *  mainnet_time 0, several carry block heights, and one parks the unarmed
 *  sentinel, so a check that fires on unreadable SYNTAX alone fires hardest on
 *  declarations that could never have contributed a row. Regenerating today's
 *  registry cannot show that, because every call in it is single-quoted and no
 *  arm of the check is exercised at all; only fixtures can.
 */

test('an unreadable call for a gate active since genesis does not throw', () => {
    const dir = fixtureRegistry(
        "this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n"
        + 'this.addChange("ADDRESS", "1.0.0", 0, 0, 0, 0, 0, 0);\n',
    );
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['REAL']);
});

test('an unreadable call keyed to a block height does not throw', () => {
    // Heights are not this page's subject, so an unreadable one drops nothing.
    const dir = fixtureRegistry(
        "this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n"
        + 'this.addChange("BY_HEIGHT", "1.0.0", 961000, 0, 0, 0, 0, 0);\n',
    );
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['REAL']);
});

test('an unreadable row with a time-keyed network slot is loud on every arm', () => {
    const fixtures = [
        '["EMISSION_DEPTH_EXECUTE_ONLY", "0.2.0", UNARMED, 1792303200, UNARMED, 0, 0, 0],',
        'this.addChange("FOO", "1.0.0", 9999999999, 1792303200, 0, 0, 0, 0);',
        "['Foo_gate', '1.0.0', UNARMED, 1792303200, UNARMED, 0, 0, 0],",
        'const BAR_TESTNET_TIME = 1792303200;\n["FOO_GATE", "1.0.0", 0, BAR_TESTNET_TIME, 0, 0, 0, 0],',
    ];
    const arms = ['collectGates', 'collectTestnetArms', 'collectTestnetUnarmed', 'collectMainnetUnarmed'];
    for (const body of fixtures) {
        const dir = fixtureRegistry("this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n" + body);
        for (const arm of arms) assert.throws(() => gen[arm](dir), /declaration of/);
    }
});

test('same-name constants do not hide another unread network slot', () => {
    const fixtures = [
        'const FOO_MAINNET_TIME = 1786060800;\n["FOO", "0.2.0", FOO_MAINNET_TIME, 1792303200, 0, 0, 0, 0],',
        'const FOO_TESTNET_TIME = 1792303200;\n["FOO", "0.2.0", 1786060800, FOO_TESTNET_TIME, 0, 0, 0, 0],',
        'const FOO_MAINNET_TIME = UNARMED;\n["FOO", "0.2.0", FOO_MAINNET_TIME, UNARMED, 0, 0, 0, 0],',
        'const FOO_MAINNET_TIME = 1786060800;\nconst BAR_TESTNET_TIME = 1792303200;\n["FOO", "0.2.0", FOO_MAINNET_TIME, BAR_TESTNET_TIME, 0, 0, 0, 0],',
    ];
    const arms = ['collectGates', 'collectTestnetArms', 'collectTestnetUnarmed', 'collectMainnetUnarmed'];
    for (const body of fixtures) {
        const dir = fixtureRegistry("this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n" + body);
        for (const arm of arms) assert.throws(() => gen[arm](dir), /declaration of FOO/);
    }
});

test('same-name constants may publish every time-bearing slot of an unread row', () => {
    const dir = fixtureRegistry(
        'const FOO_MAINNET_TIME = 1786060800;\n'
        + 'const FOO_TESTNET_TIME = 1792303200;\n'
        + '["FOO", "0.2.0", FOO_MAINNET_TIME, FOO_TESTNET_TIME, 0, 0, 0, 0],\n',
    );
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['FOO']);
    assert.deepStrictEqual(gen.collectTestnetArms(dir), [{ gate: 'FOO', time: 1792303200 }]);
});

test('unreadable rows with non-time testnet slots stay quiet', () => {
    const dir = fixtureRegistry(
        "this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n"
        + '["BY_HEIGHT", "1.0.0", 0, 961000, 0, 0, 0, 0],\n',
    );
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['REAL']);
    assert.deepStrictEqual(gen.collectTestnetArms(dir), []);
});

test('unresolved identifiers in time slots are refused on every collector arm', () => {
    const dir = fixtureRegistry(
        "this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n"
        + '["UNKNOWN", "1.0.0", 0, SOME_SENTINEL, 0, 0, 0, 0],\n',
    );
    for (const arm of ['collectGates', 'collectTestnetArms', 'collectTestnetUnarmed', 'collectMainnetUnarmed']) {
        assert.throws(() => gen[arm](dir), /UNKNOWN/);
        assert.throws(() => gen[arm](dir), /SOME_SENTINEL/);
    }
});

// The refusals above each cover one bypass: a head the collector does not
// read, and a slot expression the collector cannot read. A declaration with
// BOTH reaches only the completeness guard, so the guard has to refuse the
// expression itself; resolving to no time does not make it quiet.
test('an unreadable slot in a head the collector skips is refused, not read as quiet', () => {
    const fixtures = [
        ['this.addChange("NEW_GATE", "1.0.0", 1786060800 + 86400, 0, 0, 0, 0, 0);', /1786060800 \+ 86400/],
        ["this.addChange ('NEW_GATE', '1.0.0', 1786060800 + 86400, 0, 0, 0, 0, 0);", /mainnet_time/],
        ['["NEW_GATE", "1.0.0", 1786060800 + 86400, 0, 0, 0, 0, 0],', /mainnet_time/],
        ['this.addChange("NEW_GATE", "1.0.0", 0, 1787961600 + 86400, 0, 0, 0, 0);', /testnet_time/],
        ['this.addChange("NEW_GATE", "1.0.0", 0x6A7B8C9D, 0, 0, 0, 0, 0);', /0x6A7B8C9D/],
    ];
    const arms = ['collectGates', 'collectTestnetArms', 'collectTestnetUnarmed', 'collectMainnetUnarmed'];
    for (const [body, detail] of fixtures) {
        const dir = fixtureRegistry("this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n" + body + '\n');
        for (const arm of arms) {
            assert.throws(() => gen[arm](dir), /declaration of NEW_GATE/, `${arm} dropped ${body} in silence`);
            assert.throws(() => gen[arm](dir), detail);
        }
    }
});

test('a quiet slot in a head the collector skips still does not throw', () => {
    // The negative control for the refusal above: zero, null, UNPINNED and a
    // missing argument are read as explicit inert shapes.
    const dir = fixtureRegistry(
        "this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n"
        + 'this.addChange("QUIET", "1.0.0", 0, 0, 0, 0, 0, 0);\n'
        + 'this.addChange("NULL_SLOT", "1.0.0", null, 0, 0, 0, 0, 0);\n'
        + 'this.addChange("UNPINNED_SLOT", "1.0.0", UNPINNED, 0, 0, 0, 0, 0);\n'
        + '["SHORT", "1.0.0", 0],\n',
    );
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['REAL']);
    assert.deepStrictEqual(gen.collectTestnetArms(dir), []);
});

test('a call whose time is an identifier the const pass never saw does not throw', () => {
    const dir = fixtureRegistry(
        "this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n"
        + "this.addChange('UNPINNED_GATE', '1.0.0', UNPINNED, 0, 0, 0, 0, 0);\n",
    );
    for (const arm of ['collectGates', 'collectTestnetArms', 'collectTestnetUnarmed', 'collectMainnetUnarmed']) {
        assert.doesNotThrow(() => gen[arm](dir));
    }
});

test('an unrecognized named sentinel is refused on every collector arm', () => {
    const dir = fixtureRegistry(
        'const PRICE_PAIR_SENTINEL = 9999999999;\n'
        + "this.addChange('PRICE_PAIR', '1.0.0', PRICE_PAIR_SENTINEL, 0, 0, 0, 0, 0);\n",
    );
    for (const arm of ['collectGates', 'collectTestnetArms', 'collectTestnetUnarmed', 'collectMainnetUnarmed']) {
        assert.throws(() => gen[arm](dir), /PRICE_PAIR/);
        assert.throws(() => gen[arm](dir), /PRICE_PAIR_SENTINEL/);
    }
});

test('renamed active time constants are refused in either network slot', () => {
    const mainnet = fixtureRegistry(
        'const BATCH_ISSUANCE_LIMITS_ACTIVATION_TIME = 1786838400;\n'
        + "['BATCH_ISSUANCE_LIMITS', '0.2.0', BATCH_ISSUANCE_LIMITS_ACTIVATION_TIME, 0, 0, 0, 0, 0],\n",
    );
    const testnet = fixtureRegistry(
        'const BATCH_ISSUANCE_LIMITS_ACTIVATION_TIME = 1786838400;\n'
        + "['BATCH_ISSUANCE_LIMITS', '0.2.0', 0, BATCH_ISSUANCE_LIMITS_ACTIVATION_TIME, 0, 0, 0, 0],\n",
    );
    for (const dir of [mainnet, testnet]) {
        for (const arm of ['collectGates', 'collectTestnetArms', 'collectTestnetUnarmed', 'collectMainnetUnarmed']) {
            assert.throws(() => gen[arm](dir), /BATCH_ISSUANCE_LIMITS/);
            assert.throws(() => gen[arm](dir), /BATCH_ISSUANCE_LIMITS_ACTIVATION_TIME/);
        }
    }
});

test('a declaration inside a block comment neither throws nor becomes a row', () => {
    // Its own line starts with `this.`, which a leading-token comment test
    // reads as live code. Both declarations are in the shape the collectors
    // read, so this fixture now proves the second half too: a retired gate
    // parked in a block comment must not reach the page.
    const dir = fixtureRegistry(
        "this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n"
        + '/*\n'
        + "this.addChange('OLD', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n"
        + 'const OLD_MAINNET_TIME = 1786924800;\n'
        + '*/\n',
    );
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['REAL']);
});

test('a slash-slash inside a string does not blind the scan to the rest of the file', () => {
    const dir = fixtureRegistry(
        "const DOCS = 'https://xchain.dev/gates';\n"
        + 'this.addChange("FOO", "1.0.0", 1786060800, 0, 0, 0, 0, 0);\n',
    );
    assert.throws(() => gen.collectGates(dir), /FOO/);
});

/*  ------------------------------------------------------------------
 *  The sibling arm: same rigor as the registry arm
 *  ------------------------------------------------------------------
 *
 *  The sibling `*_activation.js` scan once read raw text, took the first
 *  `mainnet:` per FILE, and named the gate after the file. Each of those is a
 *  way for the page to disagree with the indexer while every test here stays
 *  green, so each gets a fixture. The quiet cases matter as much as the loud
 *  ones: eleven real modules key their thresholds per coin and one declares no
 *  mainnet threshold at all, so a guard that fires on "no readable slot" would
 *  fail the build on twelve correct files.
 */

/** A throwaway indexer src dir holding a fixture registry plus sibling modules. */
function fixtureTree(registry, siblings) {
    const dir = fixtureRegistry(registry);
    for (const [name, body] of Object.entries(siblings)) fs.writeFileSync(path.join(dir, name), body);
    return dir;
}

const LIVE_REGISTRY = "this.addChange('REAL', '1.0.0', 1786060800, 0, 0, 0, 0, 0);\n";

test('every activation map in a sibling module is read, not just the first', () => {
    // anchor_reward_activation.js really does declare three. While all three
    // are block heights nothing is lost, and the day the second one is keyed
    // on a time it would never have entered the page.
    const dir = fixtureTree(LIVE_REGISTRY, {
        'multi_activation.js':
            'const FIRST_GATE_ACTIVATION = {\n    mainnet: 961000,\n    testnet: 0,\n};\n'
            + 'const SECOND_GATE_ACTIVATION = {\n    mainnet: 1786060800,\n    testnet: 0,\n};\n',
    });
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['REAL', 'SECOND_GATE_ACTIVATION'],
        'the second activation map in a sibling module was dropped, so the page ships one row short');
});

test('a sibling gate is named by its enclosing const, not by its filename', () => {
    // A filename can name one map; a module may declare several, and the
    // `found` map is first-wins, so filename naming collides them into one.
    const dir = fixtureTree(LIVE_REGISTRY, {
        'renamed_file_activation.js': 'const SOMETHING_ELSE_ACTIVATION = {\n    mainnet: 1786060800,\n};\n',
    });
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['REAL', 'SOMETHING_ELSE_ACTIVATION']);
});

test('a sibling activation map inside a block comment is not published as a gate', () => {
    const dir = fixtureTree(LIVE_REGISTRY, {
        'ghost_activation.js':
            '/*\nconst OLD_ACTIVATION = {\n    mainnet: 1786924800,\n};\n*/\n'
            + 'const GHOST_ACTIVATION = {\n    mainnet: 0,\n};\n',
    });
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['REAL'],
        'a retired sibling map parked in a comment was published as a live flag-day row');
});

test('a sibling mainnet slot the scan cannot read is refused, not skipped', () => {
    const dir = fixtureTree(LIVE_REGISTRY, {
        'odd_activation.js': "const ODD_ACTIVATION = {\n    mainnet: '1786060800',\n};\n",
    });
    assert.throws(() => gen.collectGates(dir), /ODD_ACTIVATION/);
});

test('a per-coin sibling slot holding a block TIME is refused, not skipped', () => {
    // Per-coin maps are heights by construction, so a value inside the
    // time-keyed window is a gate this page would carry through a shape the
    // sibling scan does not collect.
    const dir = fixtureTree(LIVE_REGISTRY, {
        'percoin_activation.js': "const PERCOIN_ACTIVATION = {\n    'BTC:mainnet': 1786060800,\n};\n",
    });
    assert.throws(() => gen.collectGates(dir), /PERCOIN_ACTIVATION/);
});

test('a sibling mainnet slot reads separators the way the registry arm does', () => {
    // Publish valid separators and refuse trailing or doubled separators.
    const dir = fixtureTree(LIVE_REGISTRY, {
        'sep_activation.js': 'const SEP_ACTIVATION = {\n    mainnet: 1_786_060_800,\n};\n',
    });
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => [g.gate, g.time]), [['REAL', 1786060800], ['SEP_ACTIVATION', 1786060800]]);
    for (const bad of ['1786060800_', '1__786060800']) {
        const refused = fixtureTree(LIVE_REGISTRY, { 'bad_activation.js': `const BAD_ACTIVATION = {\n    mainnet: ${bad},\n};\n` });
        assert.throws(() => gen.collectGates(refused), /BAD_ACTIVATION/, `${bad} was read as a number`);
    }
});

test('an unresolved sibling mainnet identifier is refused', () => {
    const dir = fixtureTree(LIVE_REGISTRY, {
        'named_activation.js': 'const NAMED_ACTIVATION = {\n    mainnet: SOME_SENTINEL,\n};\n',
    });
    assert.throws(() => gen.collectGates(dir), /NAMED_ACTIVATION/);
    assert.throws(() => gen.collectGates(dir), /SOME_SENTINEL/);
});

test('the legitimately quiet sibling shapes do not throw', () => {
    // Keep heights, explicit inert shapes, nested maps and numeric sentinels quiet.
    const dir = fixtureTree(LIVE_REGISTRY, {
        'percoin_activation.js': "const PERCOIN_ACTIVATION = {\n    'BTC:mainnet': 961000,\n    'DOGE:mainnet': 6319000,\n};\n",
        'percoin_null_activation.js': "const PERCOIN_NULL_ACTIVATION = {\n    'BTC:mainnet': null,\n};\n",
        'inert_activation.js': 'const INERT_ACTIVATION = {\n    mainnet: null,\n    testnet: 0,\n};\n',
        'unpinned_activation.js': 'const UNPINNED_ACTIVATION = {\n    mainnet: UNPINNED,\n};\n',
        'unarmed_activation.js': 'const UNARMED_ACTIVATION = {\n    mainnet: UNARMED,\n};\n',
        'nested_activation.js': "const NESTED_ACTIVATION = {\n    tokens_root: {},\n    contract_state_root: { 'BTC:regtest': 10000 },\n};\n",
        'sentinel_activation.js': 'const SENTINEL_ACTIVATION = {\n    mainnet: 9999999999,\n};\n',
    });
    assert.deepStrictEqual(gen.collectGates(dir).map((g) => g.gate), ['REAL']);
});

test('the real registry parses clean, so the check is not merely strict', { skip: noIndexer }, () => {
    assert.ok(gen.collectGates().length > 0);
});

function liveLiteralHits(lines, liveStamps, liveDates) {
    const bad = [];
    for (const { rel, no, line } of lines) {
        for (const m of line.matchAll(/\b(\d{10})\b/g)) {
            if (liveStamps.has(m[1])) bad.push(`${rel}:${no} states the block time ${m[1]} directly`);
        }
        if (!CUE.test(line)) continue;
        for (const m of line.matchAll(/\b(20\d{2}-\d{2}-\d{2})\b/g)) {
            if (liveDates.has(m[1])) bad.push(`${rel}:${no} states the flag-day date ${m[1]} in prose`);
        }
    }
    return bad;
}

test('a testnet arm literal is rejected from prose by stamp and cued date', () => {
    const lines = [
        { rel: 'stamp.md', no: 1, line: 'testnet uses 1787961600' },
        { rel: 'date.md', no: 2, line: 'the activation is 2026-08-29' },
        { rel: 'calendar.md', no: 3, line: 'measurement taken 2026-08-29' },
    ];
    const hits = liveLiteralHits(lines, new Set(['1787961600']), new Set(['2026-08-29']));
    assert.deepStrictEqual(hits, [
        'stamp.md:1 states the block time 1787961600 directly',
        'date.md:2 states the flag-day date 2026-08-29 in prose',
    ]);
});

test('the generated page is the only place a live flag-day value appears', { skip: noIndexer }, () => {
    const gates = [...gen.collectGates(), ...gen.collectTestnetArms()];
    const liveDates = new Set(gates.map((g) => gen.utcDate(g.time)));
    const liveStamps = new Set(gates.map((g) => String(g.time)));
    const bad = liveLiteralHits(proseLines(), liveStamps, liveDates);

    assert.deepStrictEqual(bad, [],
        'these pages carry a flag-day value that a repin would rot. Name the gate and link to '
        + 'protocol/flag-days.md instead of quoting the value:\n' + bad.join('\n'));
});

test('no retired flag-day value survives anywhere in the prose', () => {
    const bad = [];
    for (const { rel, no, line } of proseLines()) {
        if (isTrainReleaseDateLine(rel, line)) continue;
        for (const date of RETIRED_DATES) {
            if (line.includes(date)) bad.push(`${rel}:${no} states ${date}, a retired flag-day date`);
        }
        for (const stamp of RETIRED_TIMESTAMPS) {
            if (line.includes(stamp)) bad.push(`${rel}:${no} states ${stamp}, a retired flag-day block time`);
        }
    }
    assert.deepStrictEqual(bad, [],
        'these publish a flag-day the platform repinned away from. Fix the sentence, not the guard:\n'
        + bad.join('\n'));
});

test('every retired value is genuinely retired in the current registry', { skip: noIndexer }, () => {
    // A mainnet-retired value can remain a live testnet arm, so this set stays mainnet-only.
    const live = new Set(gen.collectGates().map((g) => String(g.time)));
    for (const stamp of RETIRED_TIMESTAMPS) {
        assert.ok(!live.has(stamp),
            `${stamp} is listed here as RETIRED but the indexer arms a gate on it today. `
            + 'A revert of the flag-day would otherwise be blessed by its own guard.');
    }
});
