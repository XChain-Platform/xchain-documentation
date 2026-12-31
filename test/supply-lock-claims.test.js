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
 * Supply-permanence claims in the token-creation guide.
 *
 * WHY. Two of the guide's promises were absolute where the handlers are
 * conditional, and both are the kind a token buyer prices in.
 *
 *   1. MAX_SUPPLY was described as a lifetime issuance ceiling ("how many
 *      tokens can ever exist ... like a gold mine"). The handler compares
 *      SUPPLY + AMOUNT against MAX_SUPPLY, where SUPPLY is the LEDGER total
 *      (credits - debits + escrows) and DESTROY pushes a debit. Burning
 *      therefore returns mint headroom, so the cap bounds what is OUTSTANDING
 *      at one time, never what has been issued over a token's life.
 *   2. LOCK_MINT was described as closing supply creation outright. It gates
 *      the MINT command alone. The issuer's own MINT_SUPPLY path is gated by
 *      the separate LOCK_MINT_SUPPLY flag, and LOCK_MINT is consulted nowhere
 *      in the ISSUE handler, so an owner can still create supply with
 *      LOCK_MINT set and LOCK_MINT_SUPPLY unset.
 *   3. MAX_SUPPLY = 0 was described as plain "unlimited supply". That reading
 *      is the UNCAPPED_MAX_SUPPLY_ZERO protocol change, which is active from
 *      genesis on mainnet, testnet and regtest. Below the gate mint.js compares
 *      SUPPLY + AMOUNT against a zero ceiling, but no network now reaches that
 *      legacy branch through its registered activation value.
 *   4. LOCK_CALLBACK was described as proving the recall terms cannot be
 *      altered. callback.js refuses the action outright when the flag is set,
 *      so the flag does not preserve a usable recall, it removes recall
 *      entirely. It was the only lock in the list not phrased as a
 *      prohibition, which is how the consequence went unstated.
 *   5. The allow and block lists were described as lockable ("unless you
 *      choose to lock them permanently"). The ISSUE lock set has no list
 *      entry, format 5 carries no lock field, and the edit rules guard no
 *      list, so the membership gate stays editable for a token's whole life.
 *   6. XCHAIN pages called the genesis cap permanent even though genesis sets
 *      no supply locks. Burns can reopen public-mint headroom, and the owner
 *      paths remain open until the three separate supply locks are set.
 *   7. The FAQ called explicit locks the only edit restriction. DECIMALS is
 *      unchangeable while supply is positive, and the callback fields are
 *      unchangeable while supply is distributed, without any lock flag.
 *
 * WHAT IT CHECKS. Both sides, because either one alone is a half guard:
 *
 *   - The SOURCE facts the corrected wording rests on still hold in the
 *     sibling indexer. If LOCK_MINT ever becomes a guard in issue.js, or the
 *     ceiling stops being compared against ledger supply, the doc sentence is
 *     no longer the accurate one and this guard says so.
 *   - The PROSE no longer states either permanence claim, and does state the
 *     condition that makes it conditional.
 *
 * The prose side runs unconditionally; only the source side skips when the
 * sibling checkout is absent, so the guard can never come back all-skip.
 *
 * XCHAIN_DOCS_ROOT overrides the docs root, matching
 * settlement-and-delivery-claims.test.js. It exists so the negative control is
 * runnable: point it at a checkout of an older commit and the prose assertions
 * below go red, which is how they were verified to be capable of failing.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { readModuleSource } = require('../lib/indexer-source.js'); // an entry plus every part it was split into
const { sibling } = require('./helpers/sibling_checkout.js');

const DOC_ROOT = process.env.XCHAIN_DOCS_ROOT || path.join(__dirname, '..');
const INDEXER  = path.resolve(path.join(__dirname, '..'), '../xchain-indexer/src');
const GUIDE    = path.join(DOC_ROOT, 'user-guide', 'creating-tokens.md');
const USECASES = path.join(DOC_ROOT, 'user-guide', 'use-cases.md');
const FAQ      = path.join(DOC_ROOT, 'user-guide', 'faq.md');

const readSrc = (rel) => readModuleSource(path.join(INDEXER, rel), INDEXER);
const guide = fs.readFileSync(GUIDE, 'utf8');
const useCases = fs.readFileSync(USECASES, 'utf8');

// Slice a markdown section by its heading, up to the next heading of any depth.
function section(md, heading, label = 'creating-tokens.md'){
    const lines = md.split('\n');
    const start = lines.findIndex((l) => l.trim() === heading);
    assert.notStrictEqual(start, -1, `${label} no longer has the "${heading}" heading`);
    let end = lines.length;
    for(let i = start + 1; i < lines.length; i++){
        if(/^#{1,6}\s/.test(lines[i])){ end = i; break; }
    }
    return lines.slice(start, end).join('\n');
}

const supplySection = section(guide, '### Supply');
const lockSection   = section(guide, '## Building Trust: Locking Parameters');
const lockMintBullet = lockSection.split('\n').find((l) => l.startsWith('- **LOCK_MINT**:'));
const lockCallbackBullet = lockSection.split('\n').find((l) => l.includes('LOCK_CALLBACK'));

/* Skips by name on a bare clone. A run that declared the sibling supplied
 * (XCHAIN_REQUIRE_SIBLINGS=1, which bin/ci-all.sh and the venue set, with xchain-indexer
 * in .ci-siblings) throws in the helper instead, so a dropped checkout cannot leave the
 * source half uncompared while the file still reports green. Both spellings of the entry
 * are tried, since the indexer's split convention moves `mint.js` to `mint/index.js`. */
const skipNoIndexer = sibling('xchain-indexer',
    [[path.join(INDEXER, 'actions', 'mint.js'), path.join(INDEXER, 'actions', 'mint', 'index.js')]]).skip;

test('the source facts the supply wording rests on still hold', { skip: skipNoIndexer }, () => {
    const mint = readSrc('actions/mint.js');
    // getTokenSupply moved out of the monolithic src/db.js into the credits mixin when
    // the database layer was split. Read that one mixin rather than the whole src/db/
    // tree: a match anywhere in 59 files would not prove the ledger formula still lives
    // in the function the guide's "outstanding at one time" wording rests on.
    const credits = readSrc('db/credits.js');
    const destroy = readSrc('actions/destroy.js');

    assert.match(mint, /bcadd\(data\['SUPPLY'\],data\['AMOUNT'\]/,
        'mint.js no longer compares SUPPLY + AMOUNT against the ceiling; the guide\'s '
        + '"outstanding at one time" wording may need to change back');
    assert.match(mint, /MAX_SUPPLY/, 'mint.js no longer names MAX_SUPPLY');
    assert.match(credits, /bcadd\(this\.util\.bcsub\(credits, debits, exact\), escrows, decimals\)/,
        'db/credits.js getTokenSupply no longer computes supply as credits - debits + escrows, '
        + 'so burning may no longer return mint headroom');
    assert.match(destroy, /debits\.push\(\[destroy\['TICK'\], destroy\['AMOUNT'\], destroy\['SOURCE'\]\]\)/,
        'destroy.js no longer debits the burned amount, so DESTROY may no longer lower supply');
});

test('the source facts the LOCK_MINT wording rests on still hold', { skip: skipNoIndexer }, () => {
    const mint = readSrc('actions/mint.js');
    const issue = readSrc('actions/issue.js');

    assert.match(mint, /tokenInfo\['LOCK_MINT'\]==1/,
        'mint.js no longer gates the MINT command on LOCK_MINT');
    assert.match(issue, /tokenInfo\['LOCK_MINT_SUPPLY'\]==1/,
        'issue.js no longer gates MINT_SUPPLY on LOCK_MINT_SUPPLY');
    assert.doesNotMatch(issue, /tokenInfo\['LOCK_MINT'\]/,
        'issue.js now consults LOCK_MINT; if it gates MINT_SUPPLY, the guide\'s '
        + '"LOCK_MINT_SUPPLY is also required" wording is no longer accurate');
});

test('the Supply section does not promise a lifetime issuance ceiling', () => {
    for(const phrase of ['can ever exist', 'no more can be created', 'gold mine']){
        assert.ok(!supplySection.includes(phrase),
            `creating-tokens.md "### Supply" states "${phrase}". MAX_SUPPLY bounds OUTSTANDING `
            + 'supply (mint.js compares SUPPLY + AMOUNT), and DESTROY returns headroom.');
    }
});

test('the Supply section says the cap is on outstanding supply and that burning frees headroom', () => {
    assert.match(supplySection, /outstanding/i,
        'creating-tokens.md "### Supply" no longer describes the cap as an outstanding-supply limit');
    assert.match(supplySection, /destroy|burn/i,
        'creating-tokens.md "### Supply" no longer says that destroying tokens frees headroom, '
        + 'which is the fact that makes the cap conditional');
});

test('the LOCK_MINT bullet scopes itself to the MINT command and names the companion lock', () => {
    assert.ok(lockMintBullet, 'creating-tokens.md no longer carries a "- **LOCK_MINT**:" bullet');
    assert.ok(!lockMintBullet.includes('no new supply can ever be created'),
        'the LOCK_MINT bullet still promises that no new supply can ever be created. LOCK_MINT '
        + 'gates the MINT command only; issue.js gates MINT_SUPPLY on LOCK_MINT_SUPPLY.');
    assert.match(lockMintBullet, /LOCK_MINT_SUPPLY/,
        'the LOCK_MINT bullet does not name LOCK_MINT_SUPPLY, so a reader is not told that '
        + 'the issuer path stays open');
});

test('use-cases.md does not promise permanently closed issuance', () => {
    for(const phrase of ['no one (including you) can ever create more',
                         'no more tokens can be created']){
        assert.ok(!useCases.includes(phrase),
            `user-guide/use-cases.md states "${phrase}". Locking the ceiling or closing the `
            + 'public mint window closes neither issuance path for good: DESTROY frees headroom '
            + 'under the cap and issue.js still credits MINT_SUPPLY unless LOCK_MINT_SUPPLY is '
            + 'set. Permanent closure needs LOCK_MINT and LOCK_MINT_SUPPLY together.');
    }
    assert.match(useCases, /LOCK_MINT_SUPPLY/,
        'user-guide/use-cases.md never names LOCK_MINT_SUPPLY, so its supply-permanence '
        + 'passages do not tell the reader what actually closes the issuer path');
});

test('the source facts the zero-max-supply wording rests on still hold', { skip: skipNoIndexer }, () => {
    const changes = readSrc('protocol_changes.js');
    const mint = readSrc('actions/mint.js');

    assert.match(changes, /const UNARMED = 9999999999;/,
        'the indexer no longer defines UNARMED as the 9999999999 sentinel');
    assert.match(changes,
        /UNCAPPED_MAX_SUPPLY_ZERO_MAINNET_TIME\s*=\s*0;/,
        'protocol_changes.js no longer arms UNCAPPED_MAX_SUPPLY_ZERO_MAINNET_TIME at genesis. '
        + 'The "### Supply" wording in user-guide/creating-tokens.md says a zero max supply is '
        + 'uncapped on mainnet from genesis and must be updated in the same commit.');
    assert.match(mint, /isEnabled\('UNCAPPED_MAX_SUPPLY_ZERO'/,
        'mint.js no longer resolves the uncapped exemption through '
        + 'isEnabled(\'UNCAPPED_MAX_SUPPLY_ZERO\'), so the guide\'s gate-conditional wording '
        + 'no longer describes how a zero ceiling is treated');
});

test('the Supply section qualifies the zero-max-supply sentinel by network', () => {
    assert.match(supplySection, /mainnet/i,
        'creating-tokens.md "### Supply" describes a zero max supply without naming mainnet. '
        + 'The uncapped reading is live on every network, mainnet from genesis.');
    assert.match(supplySection, /protocol-activation\.md/,
        'creating-tokens.md "### Supply" no longer links protocol/protocol-activation.md, so a '
        + 'reader cannot look up when the uncapped reading turns on for mainnet');
    assert.match(supplySection,
        /That reading is live from genesis on mainnet and is also in force on testnet and regtest\./,
        'creating-tokens.md "### Supply" no longer says that the uncapped reading is live from '
        + 'genesis on mainnet and in force on testnet and regtest');
    assert.ok(!/not active[^.]*no published activation date|refuses every positive mint/i.test(supplySection),
        'creating-tokens.md "### Supply" again tells mainnet issuers the uncapped reading is '
        + 'inactive, while the UNCAPPED_MAX_SUPPLY_ZERO mainnet slot is armed at genesis');
    assert.ok(!/zero means the supply is unlimited/.test(supplySection),
        'creating-tokens.md "### Supply" states unconditionally that a max supply of zero means '
        + 'unlimited supply without naming where the UNCAPPED_MAX_SUPPLY_ZERO gate is live.');
});

test('the source fact the LOCK_CALLBACK wording rests on still holds', { skip: skipNoIndexer }, () => {
    const callback = readSrc('actions/callback.js');

    assert.match(callback, /tokenInfo\['LOCK_CALLBACK'\]==1/,
        'callback.js no longer refuses the CALLBACK action when LOCK_CALLBACK is set, so the '
        + 'guide\'s "recall becomes impossible" wording may no longer be accurate');
    assert.match(callback, /invalid: LOCK_CALLBACK/,
        'callback.js no longer emits the invalid: LOCK_CALLBACK refusal');
});

test('the LOCK_CALLBACK bullet is phrased as a prohibition, not an assurance', () => {
    assert.ok(lockCallbackBullet, 'creating-tokens.md no longer carries a LOCK_CALLBACK bullet');
    assert.ok(!lockCallbackBullet.includes('proves the recall terms cannot be altered'),
        'the LOCK_CALLBACK bullet still frames the flag as proving the recall terms are fixed. '
        + 'callback.js refuses CALLBACK outright when the flag is set, so recall becomes '
        + 'impossible rather than fixed.');
    assert.match(lockCallbackBullet, /never|impossible/i,
        'the LOCK_CALLBACK bullet does not tell the issuer that recall becomes impossible, '
        + 'which is the irreversible consequence of setting it');
});

test('the source facts the no-list-lock wording rests on still hold', { skip: skipNoIndexer }, () => {
    const issue = readSrc('actions/issue.js');
    const lockSet = issue.match(/this\.fieldList\['LOCK'\]\s*=\s*\[([^\]]*)\]/);

    assert.ok(lockSet, 'issue.js no longer declares fieldList[\'LOCK\'], so the lock set cannot be read');
    assert.doesNotMatch(lockSet[1], /LIST/,
        'the ISSUE lock set now names a list lock. If ALLOW_LIST/BLOCK_LIST can be frozen, the '
        + 'guide\'s "no lock flag covers the lists" wording is no longer accurate');
    assert.match(issue, /this\.formats\[5\]\s*=\s*'VERSION\|TICK\|ALLOW_LIST\|BLOCK_LIST\|MEMO'/,
        'ISSUE format 5 no longer carries only the two lists; re-check whether a list lock was added');
    assert.doesNotMatch(issue, /'invalid: (ALLOW|BLOCK)_LIST \(locked\)'/,
        'issue.js now refuses a locked list edit, so the lists can be frozen after all');
});

test('every lock flag in the ISSUE lock set is listed on each docs lock list', { skip: skipNoIndexer }, () => {
    // The issuer guide's list drifted once already: LOCK_BRIDGE joined fieldList['LOCK']
    // and the guide and the SDK reference never named it.
    const lockSet = readSrc('actions/issue.js').match(/this\.fieldList\['LOCK'\]\s*=\s*\[([^\]]*)\]/);
    assert.ok(lockSet, 'issue.js no longer declares fieldList[\'LOCK\'], so the lock set cannot be read');
    const names = lockSet[1].match(/LOCK_[A-Z_]+/g) || [];
    assert.ok(names.length >= 8, `fieldList['LOCK'] parsed to ${names.length} names; the parse broke`);
    const sdk = section(fs.readFileSync(path.join(DOC_ROOT, 'components/sdk/actions.md'), 'utf8'), '### Lock fields');
    const concepts = section(fs.readFileSync(path.join(DOC_ROOT, 'concepts/tokens.md'), 'utf8'), '## Locking Parameters');
    const missing = names.flatMap((n) => [
        lockSection.split('\n').some((l) => l.startsWith(`- **${n}**:`)) || `creating-tokens.md: ${n}`,
        sdk.includes(`\`${n}\``) || `components/sdk/actions.md: ${n}`,
        concepts.includes(`\`${n}\``) || `concepts/tokens.md: ${n}`,
    ]).filter((m) => m !== true);
    assert.deepStrictEqual(missing, [], 'lock flags the indexer enforces that a docs lock list omits');
});

test('the guide does not promise a lock on the allow and block lists', () => {
    const accessSection = section(guide, '## Access Control');
    for(const [page, text, phrase] of [
        ['creating-tokens.md', accessSection, 'lock them permanently'],
        ['use-cases.md', useCases, 'lock the membership rules permanently'],
    ]){
        assert.ok(!text.includes(phrase),
            `user-guide/${page} states "${phrase}". No lock flag covers ALLOW_LIST or BLOCK_LIST: `
            + 'the ISSUE lock set has no list entry and the edit rules guard no list.');
    }
    assert.match(lockSection, /allow and block lists/i,
        'creating-tokens.md "## Building Trust: Locking Parameters" no longer names the lists '
        + 'among what the lock flags do not cover, which is where a reader looks for it');
});

test('the FAQ lock answer does not promise a lifetime issuance ceiling', () => {
    const faq = fs.readFileSync(path.join(DOC_ROOT, 'user-guide', 'faq.md'), 'utf8');
    const answer = section(faq, '### What happens if I lock a parameter?', 'faq.md');
    assert.ok(!answer.includes('impossible for more tokens to be created'),
        'faq.md promises a locked max supply stops further creation. The cap bounds supply '
        + 'OUTSTANDING at one time, and DESTROY frees headroom under it.');
    assert.match(answer, /outstanding/i, 'faq.md does not scope the max-supply lock to outstanding supply');
    assert.match(answer, /LOCK_MINT\b/, 'faq.md does not name LOCK_MINT, which closes public minting');
    assert.match(answer, /LOCK_MINT_SUPPLY/, 'faq.md does not name LOCK_MINT_SUPPLY, which closes the issuer path');
});

test('the source facts the XCHAIN supply wording rests on still hold', { skip: skipNoIndexer }, () => {
    const genesis = readSrc('chain/genesis/protocol_token.js');
    assert.match(genesis, /lockMaxSupply:\s*''/,
        'XCHAIN genesis now locks MAX_SUPPLY; revisit the lock-dependent supply wording');
    assert.match(genesis, /locks:\s*\{\}/,
        'XCHAIN genesis now sets lock flags; revisit the lock-dependent supply wording');
});

test('XCHAIN supply pages describe closure as dependent on all three locks', () => {
    const pages = [
        ['overview.md', 'getting-started/overview.md', '## Token and economics'],
        ['gas.md', 'concepts/gas.md', '## The XCHAIN Token'],
        ['whitepaper.md', 'whitepaper.md', '### 13.2 The XCHAIN monetary model'],
        ['xchain-genesis.md monetary model', 'operations/xchain-genesis.md', '## Monetary model (why)'],
        ['xchain-genesis.md Gate 5 sequence', 'operations/xchain-genesis.md', '## Gate 5: Prelaunch sequence'],
    ];
    for(const [label, rel, heading] of pages){
        const prose = section(fs.readFileSync(path.join(DOC_ROOT, rel), 'utf8'), heading, label);
        assert.doesNotMatch(prose, /can ever be created|only ever \*?decreases|permanent `MAX_SUPPLY`|Permanent cap/i,
            `${label} still promises supply permanence that genesis does not enforce`);
        for(const lock of ['LOCK_MAX_SUPPLY', 'LOCK_MINT_SUPPLY', 'LOCK_MINT']){
            assert.match(prose, new RegExp(lock), `${label} does not name ${lock}`);
        }
    }
});

test('the token pages name the locks the indexer has, and no others', { skip: skipNoIndexer }, () => {
    const list = /fieldList\['LOCK'\]\s*=\s*\[([^\]]*)\]/.exec(readSrc('actions/issue.js'));
    assert.ok(list, 'issue.js no longer declares the lock list');
    const locks = list[1].match(/LOCK_\w+/g).sort();
    const tokens = fs.readFileSync(path.join(DOC_ROOT, 'concepts', 'tokens.md'), 'utf8').split('\n');
    const named = tokens.filter((l) => /^- (?:Supply locks: )?`LOCK_/.test(l)).join('\n').match(/LOCK_\w+/g);
    assert.deepEqual([...new Set(named)].sort(), locks, 'concepts/tokens.md lists other locks than the indexer');
    assert.ok(tokens.some((l) => l.startsWith("There is no lock for a token's allow list or block list, for a controller binding, or against transferring ownership")),
        'concepts/tokens.md no longer names what cannot be locked');
    const paper = fs.readFileSync(path.join(DOC_ROOT, 'whitepaper.md'), 'utf8');
    assert.match(paper, /Not every setting can be locked: address lists, a guard contract \(section 7\.4\) and the transfer of ownership have no lock\./);
});

test('the source facts the implicit edit restrictions rest on still hold', { skip: skipNoIndexer }, () => {
    const issue = readSrc('actions/issue.js');
    const tokenInfo = readSrc('db/issues/token_info.js');
    assert.match(issue, /tokenInfo\['SUPPLY'\][\s\S]*DECIMALS \(locked\)/,
        'ISSUE no longer refuses DECIMALS edits while current supply is positive');
    assert.match(tokenInfo, /key=='DECIMALS' && data\[key\] > value[\s\S]*continue;/,
        'token state no longer ignores DECIMALS decreases');
    for(const field of ['CALLBACK_BLOCK', 'CALLBACK_TICK', 'CALLBACK_AMOUNT']){
        assert.match(issue, new RegExp(`${field} \\(supply distributed\\)`),
            `ISSUE no longer refuses ${field} edits while supply is distributed`);
    }
});

test('NFT and ISSUE specs describe the current-supply DECIMALS lock', () => {
    const nft = fs.readFileSync(path.join(DOC_ROOT, 'protocol', 'nft-standard.md'), 'utf8');
    const issue = fs.readFileSync(path.join(DOC_ROOT, 'protocol', 'actions', 'issue.md'), 'utf8');
    for(const prose of [nft, issue]){
        assert.match(prose, /current supply/,
            'DECIMALS guidance no longer names current supply');
        assert.match(prose, /full burn/,
            'DECIMALS guidance no longer covers the zero-supply state after a burn');
        assert.match(prose, /lower value[^.]*no effect/,
            'DECIMALS guidance no longer explains ignored decreases');
    }
    assert.doesNotMatch(nft, /DECIMALS` cannot be changed once supply exists/);
    assert.doesNotMatch(issue, /DECIMALS` can not be changed after `TICK` supply/);
});

test('the issuer guide names state-dependent edit restrictions beyond locks', () => {
    const faq = fs.readFileSync(FAQ, 'utf8');
    const answer = section(faq, "### Can I change my token's settings after creation?", 'faq.md');
    const decimals = section(guide, '### Decimals');
    assert.ok(!answer.includes('The only settings you cannot change are ones you have explicitly locked.'),
        'faq.md still says explicit locks are the only edit restrictions');
    assert.match(answer, /decimals/i, 'faq.md does not name the DECIMALS restriction');
    assert.match(answer, /callback/i, 'faq.md does not name the callback restriction');
    assert.match(decimals, /supply/i, 'the Decimals section does not tie editability to current supply');
    for(const field of ['DECIMALS', 'CALLBACK_BLOCK', 'CALLBACK_TICK', 'CALLBACK_AMOUNT']){
        assert.match(lockSection, new RegExp(field), `the Locking Parameters section omits ${field}`);
    }
});
