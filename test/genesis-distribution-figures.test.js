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
 * Genesis supply, distribution and snapshot figures.
 *
 * WHY. White paper §13.3 carried a placeholder for over a year: "genesis
 * distribution figures are finalized at genesis and announced separately".
 * While it stood, four other pages filled the vacuum with absolutes that were
 * true only of the placeholder world, chiefly "supply is created only through
 * public mints" and "there is no operator allocation". Those sentences are
 * cheap to write and expensive to leave behind: the moment the real split was
 * published, every one of them became a published contradiction of the same
 * repo's own token page, and nothing in the suite could tell.
 *
 * WHAT IT CHECKS.
 *
 *   1. The §13.3 allocation table is arithmetically closed: the legs sum to
 *      the cap the same section states, and the percentages sum to 100.
 *      A table that does not add up is the failure mode a reader spots first.
 *   2. The cap in §13.3 equals the cap the genesis runbook documents as the
 *      pinned `MAX_SUPPLY`, so prose and runbook cannot drift apart.
 *   3. The snapshot pins named in §13.3 equal the genesis pins in the runbook.
 *   4. The open-mint terms (per-mint quantity, per-address cap and 60-day
 *      block window) appear in both places and agree.
 *   5. The operator-issued 71,000,000 XCHAIN prelaunch allocation is explicit
 *      in the white paper, overview and Gate 5 runbook.
 *   6. The Gate 5 prelaunch stages remain in their required order.
 *   7. The seven airdrop groups add up to the airdrop leg, the overview and
 *      runbook give the same amounts, and the treasury text says what the
 *      treasury is for.
 *   8. The retired placeholder, and the absolutes that only held while it
 *      stood, appear nowhere in the published set.
 *
 * Nothing here is typed as an expected constant except the two identities the
 * check is ABOUT: the table must close on itself, and the pages must agree
 * with each other. A future genesis re-cut therefore edits the documents and
 * this guard follows, while a re-cut that lands in one page only goes red.
 *
 ********************************************************************/

const assert = require('node:assert/strict');
const { test, describe } = require('node:test');
const fs   = require('node:fs');
const path = require('node:path');

const DOC_ROOT   = path.join(__dirname, '..');
const WHITEPAPER = path.join(DOC_ROOT, 'whitepaper.md');
const RUNBOOK    = path.join(DOC_ROOT, 'operations', 'xchain-genesis.md');
const OVERVIEW   = path.join(DOC_ROOT, 'getting-started', 'overview.md');

const read = (p) => fs.readFileSync(p, 'utf8');
// Line wrapping is an authoring artifact: "BTC mainnet block\n950,000" and
// "BTC mainnet block 950,000" are the same claim, so every regex below runs
// against a single-spaced copy.
const flat = (s) => s.replace(/\s+/g, ' ');
const num  = (s) => Number(String(s).replace(/[,\s]/g, ''));

function section(markdown, heading) {
    const start = markdown.indexOf(heading);
    assert.notEqual(start, -1, `section heading not found: ${heading}`);
    const rest = markdown.slice(start + heading.length);
    const end  = rest.search(/\n#{2,4} /);
    return rest.slice(0, end === -1 ? rest.length : end);
}

// Every markdown file that ships, so the placeholder sweep is repo-wide rather
// than a list someone has to remember to extend.
function markdownFiles(dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) markdownFiles(p, out);
        else if (e.name.endsWith('.md')) out.push(p);
    }
    return out;
}

const whitepaper = read(WHITEPAPER);
const runbook    = read(RUNBOOK);
const overview   = read(OVERVIEW);
const genesis    = section(whitepaper, '### 13.3 Genesis and fair launch');

// The allocation table: | name | XCHAIN | share | notes |. Header and the
// |---|---| rule are skipped by requiring a numeric second column.
function allocationRows(md) {
    const rows = [];
    for (const line of md.split('\n')) {
        if (!line.trim().startsWith('|')) continue;
        const cells = line.split('|').slice(1, -1).map((c) => c.trim());
        if (cells.length < 3) continue;
        if (!/^\*{0,2}[\d,]+\*{0,2}$/.test(cells[1])) continue;
        const share = cells[2].match(/^([\d.]+)%$/);
        if (!share) continue;
        rows.push({ name: cells[0], amount: num(cells[1].replace(/\*/g, '')), share: Number(share[1]) });
    }
    return rows;
}

// The cap as the allocation sentence states it.
const statedCap = () => num(genesis.match(/The \*\*([\d,]+)\*\* XCHAIN are divided as follows/)[1]);
const paragraph = (lead) => genesis.split('\n').find((l) => l.startsWith(lead)) || '';

describe('white paper §13.3 genesis figures', () => {

    test('the section states a cap and no longer defers it', () => {
        assert.match(genesis, /\*\*100,000,000\*\*/,
            '§13.3 must state the XCHAIN cap in figures');
        assert.doesNotMatch(whitepaper, /announced separately/i,
            'the "announced separately" deferral is retired; §13.3 states the figures');
    });

    test('the allocation table closes on the stated cap', () => {
        const rows = allocationRows(genesis);
        assert.ok(rows.length >= 5, `expected the allocation legs, parsed ${rows.length} rows`);

        const cap = statedCap();
        const allocated = rows.reduce((t, r) => t + r.amount, 0);
        assert.equal(allocated, cap,
            `allocations sum to ${allocated}, cap is ${cap}: ${rows.map((r) => `${r.name}=${r.amount}`).join(', ')}`);

        // Shares are quoted to one decimal, so compare in tenths of a percent
        // rather than in floats.
        const shares = rows.reduce((t, r) => t + Math.round(r.share * 10), 0);
        assert.equal(shares, 1000, `share column sums to ${shares / 10}%, not 100%`);
    });

    test('each leg\'s share matches its own amount', () => {
        const cap = statedCap();
        for (const r of allocationRows(genesis)) {
            const derived = Math.round((r.amount / cap) * 1000) / 10;
            assert.equal(derived, r.share,
                `${r.name}: ${r.amount} of ${cap} is ${derived}%, table says ${r.share}%`);
        }
    });

    test('a zero-allocation team leg is stated, not merely implied', () => {
        const team = allocationRows(genesis).find((r) => /team|founder/i.test(r.name));
        assert.ok(team, '§13.3 must name the team/founder leg explicitly');
        assert.equal(team.amount, 0, 'the team leg is zero');
    });
});

describe('§13.3 agrees with the genesis runbook', () => {

    test('the cap is the same number in both', () => {
        const paper = num(section(whitepaper, '### 13.2 The XCHAIN monetary model').match(/\*\*([\d,]+)\*\* \(8 decimals\)/)[1]);
        const table = num(flat(runbook).match(/\| `MAX_SUPPLY` \| `(\d+)` \|/)[1]);
        const prose = num(flat(runbook).match(/`MAX_SUPPLY` of ([\d,]+)/)[1]);
        assert.equal(paper, table, 'white paper cap vs the pinned genesis ISSUE');
        assert.equal(prose, table, 'runbook prose cap vs its own pinned table');
        assert.equal(num(whitepaper.match(/^\| Maximum supply of XCHAIN \| ([\d,]+), locked \|$/m)[1]), table, 'Appendix B cap vs the pinned genesis ISSUE');
        assert.equal(statedCap(), table, '§13.3 cap vs the pinned genesis ISSUE');
    });

    test('the snapshot pins are the same heights in both', () => {
        const names = paragraph('**Names from earlier systems.**');
        const paperBTC  = num(names.match(/Bitcoin block ([\d,]+)/)[1]);
        const paperDOGE = num(names.match(/Dogecoin block ([\d,]+)/)[1]);
        const rb = flat(runbook);
        assert.equal(paperBTC,  num(rb.match(/BTC mainnet block ([\d,]+)/)[1]));
        assert.equal(paperDOGE, num(rb.match(/DOGE mainnet block ([\d,]+)/)[1]));

        assert.match(names, /except six that are reserved for other chains\./);
        assert.match(rb, /Six names are left out because they are reserved for other chains: BASE, DASH, HBAR, HOOD, HYPE and NEAR\./);

        // The "this is live" banner names the height genesis actually
        // activated at; a snapshot pin that disagreed with it would be a
        // re-cut nobody performed.
        assert.equal(paperBTC, num(rb.match(/genesis activated at block ([\d,]+)/)[1]));
    });

    test('the open-mint terms are the same terms in both', () => {
        const perMint = /1,000 XCHAIN per (?:`MINT`|mint)/;
        const mint = paragraph('**The public mint.**');
        const row = genesis.split('\n').find((l) => l.startsWith('| Public mint |')) || '';
        assert.match(row, /1,000 per mint and per address/, '§13.3 table states both mint limits');
        assert.match(mint, /up to 1,000 XCHAIN, and each address can mint 1,000 in total/, '§13.3 states both mint limits');
        assert.match(flat(runbook), perMint, 'the runbook states the per-mint quantity');
        const perAddress = /1,000 XCHAIN per (?:mint and per address|`MINT`[^.]*per address)/;
        assert.match(flat(runbook), perAddress, 'the runbook states the 1,000 per-address cap');
        const total = num(row.split('|')[2]);
        assert.match(mint, new RegExp(`ends when all ${total.toLocaleString('en-US')} are taken, or at Bitcoin block [\\d,]+\\.`));
        const stop = mint.match(/or at Bitcoin block ([\d,]+)\./)[1];
        assert.ok(whitepaper.includes(`| End of the public mint | All minted, or Bitcoin block ${stop} |`), 'Appendix B names another end of the mint');
        for (const [label, prose] of [['runbook', runbook], ['overview', overview], ['gas.md', read(path.join(DOC_ROOT, 'concepts', 'gas.md'))]])
            assert.match(flat(prose), new RegExp(`or at Bitcoin block ${stop}\\.`), `${label} names another end of the mint`);
        assert.match(flat(runbook), /`MINT_STOP_BLOCK=MINT_START_BLOCK\+8640`/,
            'the runbook states the stop-height projection');
        assert.match(flat(runbook), /8,640 blocks represents 60 days/,
            'the runbook states the projected window duration');
    });

    test('the operator-issued prelaunch allocation is explicit', () => {
        const issuedBeforeLaunch = /(?:Before launch, GAS issues 71,000,000 XCHAIN|GAS issues 71,000,000 XCHAIN before launch)/;
        const issued = allocationRows(genesis).filter((r) => !/^Public mint$/.test(r.name)).reduce((t, r) => t + r.amount, 0);
        assert.equal(issued, 71000000, '§13.3 legs issued before launch');
        assert.match(paragraph('**The public mint.**'), /between 71,000,000 and 100,000,000/, '§13.3 must state the supply issued before launch');
        assert.match(whitepaper, /^\| Supply at launch \| 71,000,000 \|$/m, 'Appendix B must state the supply issued before launch');
        assert.match(flat(overview), issuedBeforeLaunch,
            'the overview must state that GAS issues 71,000,000 XCHAIN before launch');

        const gate = flat(section(runbook, '## Gate 5: Prelaunch sequence'));
        assert.match(gate,
            /GAS issues 50,000,000 XCHAIN[^.]*15,000,000[^.]*5,000,000/,
            'Gate 5 must state every operator-issued prelaunch allocation leg');
        assert.match(gate, /GAS issues 1,000,000 XCHAIN more for the BTNS `GAS` minter airdrop/,
            'Gate 5 must state the BTNS GAS minter airdrop leg');

        for (const [label, prose] of [
            ['whitepaper.md', whitepaper],
            ['getting-started/overview.md', overview],
            ['operations/xchain-genesis.md', runbook]
        ]) {
            assert.doesNotMatch(prose, /\b(?:no|zero) pre-mint\b/i,
                `${label} uses a broad pre-mint denial despite the operator-issued allocation`);
        }
    });

    test('the Gate 5 stages stay in operational order', () => {
        const gate = section(runbook, '## Gate 5: Prelaunch sequence');
        const stages = [
            'GAS issues 50,000,000 XCHAIN',
            'treasury sends 25,000 XCHAIN to each of the five validator stake addresses',
            'GAS bridges 10,000,000 XCHAIN',
            'GAS issues the mint terms',
            'GAS multi-sends 40,000,000 XCHAIN',
            'GAS issues 1,000,000 XCHAIN more',
            'Soak the system'
        ];
        let cursor = -1;
        for (const stage of stages) {
            const next = gate.indexOf(stage, cursor + 1);
            assert.ok(next > cursor, `missing or out-of-order Gate 5 stage: ${stage}`);
            cursor = next;
        }
        assert.match(gate, /LOCK_MINT[\s\S]*LOCK_MINT_SUPPLY[\s\S]*LOCK_MAX_SUPPLY/,
            'the three terminal locks follow the mint window');
    });
});

describe('who received the airdrops, and what the treasury is for', () => {

    const groups = [...genesis.matchAll(/^\| ([^|]+) \| ([\d,]+) \|$/gm)].map((m) => ({ name: m[1], text: m[2], amount: num(m[2]) }));
    const table = section(runbook, '## Who received the airdrops');
    const amounts = (rows) => rows.map((g) => g.amount).sort((a, b) => b - a);

    test('the seven groups add up to the airdrop leg and to the two issued legs', () => {
        assert.equal(groups.length, 7, '§13.3 lists seven groups');
        const minters = groups.filter((g) => /BTNS GAS minters/.test(g.name));
        assert.equal(minters.length, 1, 'one group is the BTNS GAS minters');
        const total = groups.reduce((t, g) => t + g.amount, 0);
        assert.equal(total, allocationRows(genesis).find((r) => r.name === 'Airdrop').amount);
        const gate = flat(section(runbook, '## Gate 5: Prelaunch sequence'));
        assert.equal(minters[0].amount, num(gate.match(/GAS issues ([\d,]+) XCHAIN more for the BTNS/)[1]));
        assert.equal(total - minters[0].amount, num(gate.match(/GAS issues ([\d,]+) XCHAIN/)[1]));
    });

    test('the runbook and the overview give the same amounts', () => {
        const listed = [...table.matchAll(/^\| ([^|]+) \| ([\d,]+) \| [^|]+ \|$/gm)].map((m) => ({ name: m[1], amount: num(m[2]) }));
        assert.deepEqual(listed, groups.map(({ name, amount }) => ({ name, amount })), 'the runbook lists other groups than §13.3');
        assert.deepEqual(amounts(listed), amounts(groups));
        for (const g of groups)
            assert.ok(flat(overview).includes(g.text), `the overview does not give ${g.text} for: ${g.name}`);
    });

    test('the treasury text says what it is for and that later validators bring their own stake', () => {
        assert.match(paragraph('**The treasury.**'),
            /The treasury runs and supports XChain Platform\. At launch, 125,000 XCHAIN from it were staked for the five official root validators\. Anyone who runs a validator later gets and stakes their own XCHAIN\./);
        assert.match(genesis, /^\| Treasury \| 15,000,000 \| 15% \| Runs and supports XChain Platform \|$/m);
    });
});

describe('the published set carries no superseded absolutes', () => {

    // Each phrase was accurate only while §13.3 deferred the figures. With the
    // airdrop, treasury and reward-pool legs published, any
    // page still carrying one contradicts the token page next to it.
    const retired = [
        { re: /announced separately/i,               why: 'the genesis-figures deferral is retired' },
        { re: /created only through public [Mm]ints/, why: 'only the open-mint leg is publicly minted' },
        { re: /no operator allocation/i,             why: 'treasury and reward-pool legs are published in §13.3' },
        { re: /no community airdrop/i,               why: 'the community airdrop is published in §13.3' },
        { re: /no treasury or market allocation/i,   why: 'the treasury leg is published in §13.3' },
        { re: /holder airdrop|holder allocation is/i, why: 'the airdrop went to seven groups, not only to holders' },
        { re: /Funds validator stakes/i,             why: 'validators bring their own stake' }
    ];

    for (const { re, why } of retired) {
        test(`no page says ${re.source}`, () => {
            const hits = [];
            for (const file of markdownFiles(DOC_ROOT)) {
                read(file).split('\n').forEach((line, i) => {
                    // CHANGELOG entries are a record of what past releases
                    // said, not a claim this release makes.
                    if (path.basename(file) === 'CHANGELOG.md') return;
                    if (re.test(line)) hits.push(`${path.relative(DOC_ROOT, file)}:${i + 1}`);
                });
            }
            assert.deepEqual(hits, [], `${why}; still present at ${hits.join(', ')}`);
        });
    }
});
