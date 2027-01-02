// Copyright (c) 2026 Dankest, LLC
// SPDX-License-Identifier: AGPL-3.0-or-later

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { sibling } = require('../helpers/sibling_checkout.js');
const { RULES, SLOTS, UNARMED, readStartBlocks, validateStartBlocks, assertReleaseReady,
    assertRegistryParity, activationMaps, renderStartBlocks } = require('../../lib/january_release.js');
const { collectJanuaryReleaseHeightGates, generate } = require('../../bin/generate-flag-days.js');
const indexer = sibling('xchain-indexer', ['src/protocol_changes.js', 'src/protocol_changes/gates_8.js']);
const read = file => fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8');

function filledBlocks() {
    const blocks = structuredClone(readStartBlocks());
    RULES.forEach(([key], ruleIndex) => SLOTS.forEach((slot, slotIndex) => {
        blocks[key][slot] = 1000 + ruleIndex * 100 + slotIndex;
    }));
    return blocks;
}

test('every public placeholder blocks publication, even when all other slots are filled', () => {
    assert.doesNotThrow(() => assertReleaseReady(filledBlocks()));
    for (const [key] of RULES) {
        for (const slot of SLOTS) {
            const blocks = filledBlocks();
            blocks[key][slot] = 'PLACEHOLDER';
            assert.throws(() => assertReleaseReady(blocks), /Unfilled start blocks \(1\)/);
        }
    }
});

test('missing slots, unknown rules and invalid heights cannot be published', () => {
    for (const height of [null, -1, UNARMED, 1.5, '1000', false]) {
        const blocks = filledBlocks();
        blocks[RULES[0][0]][SLOTS[0]] = height;
        assert.throws(() => validateStartBlocks(blocks), /expected a block height/);
    }
    const missing = filledBlocks();
    delete missing[RULES[0][0]][SLOTS[0]];
    assert.throws(() => validateStartBlocks(missing), /six public chain slots/);
    assert.throws(() => validateStartBlocks({ ...filledBlocks(), unknown: {} }), /four update rules/);
});

test('distinct per-chain heights reach both rendered pages and exported constants', () => {
    const blocks = filledBlocks();
    const page = renderStartBlocks(blocks);
    const maps = activationMaps(blocks);
    for (const [key] of RULES) {
        for (const slot of SLOTS) {
            assert.equal(maps[key.split('.')[1]][slot], blocks[key][slot]);
            assert.ok(page.includes(String(blocks[key][slot])));
        }
    }
    assert.doesNotMatch(page, /PLACEHOLDER\s*\|/);
});

test('draft maps match every public chain and regtest in the indexer', { skip: indexer.skip }, () => {
    const rows = collectJanuaryReleaseHeightGates(path.join(indexer.root, 'src'), RULES);
    assert.doesNotThrow(() => assertRegistryParity(rows));
    const changed = structuredClone(rows);
    changed[0].mainnet = { BTC: 123, LTC: UNARMED, DOGE: UNARMED };
    assert.throws(() => assertRegistryParity(changed), /BTC:mainnet/);
    assert.throws(() => assertRegistryParity(rows.slice(1)), /missing indexer/);
    const constants = require('../../protocol/constants.js');
    const maps = activationMaps();
    for (const [key] of RULES) assert.deepEqual(constants[key.split('.')[1]], maps[key.split('.')[1]]);
});

test('the generated page includes the update and matches the indexer', { skip: indexer.skip }, () => {
    assert.equal(read('protocol/flag-days.md'), generate(path.join(indexer.root, 'src')));
});

test('fee pages replace the previous native-only promise with the activation rule', () => {
    for (const page of ['airdrop', 'callback', 'dividend', 'list', 'sweep', 'deploy', 'execute', 'xbridge']) {
        const text = read(`protocol/actions/${page}.md`);
        assert.match(text, /XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION/);
        assert.doesNotMatch(text, /native-coin output is the only accepted form|coming soon on the other chains/);
    }
    const api = read('components/explorer/api.md');
    for (const field of ['feeOutputs', 'feeModeNeeded', 'contractCoinFeeStartHeight',
        'feeModeRequiredHeight', 'leastXchainFee', 'constructorLimitXchainFee']) assert.ok(api.includes(field));
});

test('name and dispenser pages state the new user boundaries', () => {
    const issue = read('protocol/actions/issue.md');
    assert.match(issue, /XCHAIN_NAME_RESERVED_ACTIVATION/);
    assert.match(issue, /segment after the last period/);
    assert.match(issue, /Existing tokens keep their names, edits and re-issuance/);
    const dispenser = read('protocol/actions/dispenser.md');
    assert.match(dispenser, /DISPENSER_SEND_LEGS_ACTIVATION/);
    assert.match(dispenser, /Write each token the same way throughout one SEND/);
    assert.match(dispenser, /in the order you list them/);
});
