// Copyright (c) 2026 Dankest, LLC
// SPDX-License-Identifier: AGPL-3.0-or-later

'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SOURCE = path.resolve(__dirname, '../protocol/january-start-blocks.json');
const UNARMED = 9999999999;
const COINS = ['BTC', 'LTC', 'DOGE'];
const NETWORKS = ['mainnet', 'testnet'];
const RULES = [
    ['xchain_fee_mode_all_chains_activation.XCHAIN_FEE_MODE_ALL_CHAINS_ACTIVATION',
        'XCHAIN fee payment where the token exists'],
    ['contract_coin_fee_activation.CONTRACT_COIN_FEE_ACTIVATION',
        'contract fees without an XCHAIN token'],
    ['xchain_name_reserved_activation.XCHAIN_NAME_RESERVED_ACTIVATION',
        'new names containing XCHAIN are reserved'],
    ['dispenser_send_legs_activation.DISPENSER_SEND_LEGS_ACTIVATION',
        'one SEND can buy from several dispensers'],
];
const SLOTS = NETWORKS.flatMap(network => COINS.map(coin => `${coin}:${network}`));

function validateStartBlocks(blocks) {
    const keys = RULES.map(([key]) => key);
    // Require every rule exactly once so an omitted gate cannot pass the release check.
    if (!blocks || Object.keys(blocks).sort().join() !== keys.sort().join()) {
        throw new Error('January start blocks must name exactly the four update rules');
    }
    for (const [key] of RULES) {
        const row = blocks[key];
        // Require every public chain and the explicit regtest entry.
        if (!row || Object.keys(row).sort().join() !== [...SLOTS, 'regtest'].sort().join()) {
            throw new Error(`${key}: expected all six public chain slots and regtest`);
        }
        // Keep regtest active from genesis, independent of public release scheduling.
        if (row.regtest !== 0) throw new Error(`${key}: regtest must be 0`);
        for (const slot of SLOTS) {
            const height = row[slot];
            // Allow a visible draft placeholder, never a null or sentinel posing as a height.
            if (height !== 'PLACEHOLDER' && (!Number.isSafeInteger(height) || height < 0 || height >= UNARMED)) {
                throw new Error(`${key} ${slot}: expected a block height or PLACEHOLDER`);
            }
        }
    }
    return blocks;
}

function readStartBlocks() {
    return validateStartBlocks(JSON.parse(fs.readFileSync(SOURCE, 'utf8')));
}

function assertReleaseReady(blocks = readStartBlocks()) {
    validateStartBlocks(blocks);
    const pending = RULES.flatMap(([key]) => SLOTS
        .filter(slot => blocks[key][slot] === 'PLACEHOLDER').map(slot => `${key} ${slot}`));
    // Refuse publication until the release operator has chosen every start block.
    if (pending.length) throw new Error(`Unfilled start blocks (${pending.length}):\n${pending.join('\n')}`);
}

function activationMaps(blocks = readStartBlocks()) {
    validateStartBlocks(blocks);
    return Object.fromEntries(RULES.map(([key]) => {
        const fallback = key.startsWith('xchain_fee_mode_all_chains_activation.') ? 0 : UNARMED;
        const slots = SLOTS.map(slot => [slot, blocks[key][slot] === 'PLACEHOLDER' ? UNARMED : blocks[key][slot]]);
        return [key.split('.')[1], Object.freeze({ mainnet: fallback, testnet: fallback,
            ...Object.fromEntries(slots), regtest: blocks[key].regtest })];
    }));
}

function assertRegistryParity(rows, blocks = readStartBlocks()) {
    validateStartBlocks(blocks);
    for (const [key] of RULES) {
        const row = rows.find(candidate => candidate.key === key);
        // Require a readable indexer row so a missing implementation cannot look unarmed.
        if (!row) throw new Error(`${key}: missing indexer height row`);
        for (const slot of SLOTS) {
            const [coin, network] = slot.split(':');
            const actual = row[network] === 'UNARMED' ? UNARMED : row[network][coin];
            const expected = blocks[key][slot] === 'PLACEHOLDER' ? UNARMED : blocks[key][slot];
            // Compare each chain separately, including placeholder-to-unarmed parity.
            if (actual !== expected) throw new Error(`${key} ${slot}: docs ${expected}, indexer ${actual}`);
        }
        // Check the genesis arm as well as the public thresholds.
        if (row.regtest !== blocks[key].regtest) throw new Error(`${key}: regtest differs from the indexer`);
    }
}

function renderStartBlocks(blocks = readStartBlocks()) {
    validateStartBlocks(blocks);
    const pending = RULES.some(([key]) => SLOTS.some(slot => blocks[key][slot] === 'PLACEHOLDER'));
    const notice = pending
        ? 'Start blocks are not yet announced.'
        : 'These are the start blocks of the January update.';
    const rows = RULES.flatMap(([key, behavior]) => COINS.map(coin =>
        `| \`${key}\` | ${coin} | ${blocks[key][`${coin}:mainnet`]} | ${blocks[key][`${coin}:testnet`]} | ${blocks[key].regtest} | ${behavior} |`));
    return `## January update start blocks

${notice}

Each rule starts at the named chain's own block height, inclusive. Below it the earlier rule remains.
Regtest starts at 0. Bitcoin already accepts XCHAIN fees; its payment behavior stays the same.

| Rule | Chain | Mainnet block | Testnet block | Regtest block | What changes |
|---|---|---:|---:|---:|---|
${rows.join('\n')}

Install the update, and the latest wallet, before the first start block of the chain you use.`;
}

module.exports = { SOURCE, UNARMED, COINS, NETWORKS, RULES, SLOTS, validateStartBlocks,
    readStartBlocks, assertReleaseReady, activationMaps, assertRegistryParity, renderStartBlocks };
