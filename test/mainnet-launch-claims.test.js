/*********************************************************************
 *
 * Copyright © 2025-2026 Dankest, LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Mainnet launch claims in user-facing introductions.
 *
 * Mainnet is open to user actions from its published launch instant.
 * Introductory pages must say so, link that instant, and never return to the
 * pre-launch wording.
 *
 ********************************************************************/

'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.env.XCHAIN_DOCS_ROOT || path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const constants = require('../protocol/constants.js');

const INTRO_PATHS = [
    'getting-started/overview.md',
    'getting-started/what-is-xchain.md',
    'user-guide/faq.md',
    'user-guide/README.md',
    'concepts/blockchains.md',
];

test('the pages give the published launch instant', () => {
    const match = read('protocol/flag-days.md').match(/\| `MAINNET_LAUNCH_ACTIVATION` \| `(\d+)` \| (\S+ \S+) UTC \|/);
    assert.ok(match, 'Flag-Day Values is missing the MAINNET_LAUNCH_ACTIVATION row');
    const instant = new Date(Number(match[1]) * 1000);
    assert.equal(match[2], instant.toISOString().slice(0, 19).replace('T', ' '));
    const day = instant.toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' });
    const said = `${day}, ${instant.toISOString().slice(11, 16)} UTC`;
    for (const rel of ['whitepaper.md', 'getting-started/overview.md', 'user-guide/faq.md'])
        assert.ok(read(rel).includes(said), `${rel} does not say that mainnet opened on ${said}`);
});

test('the five launch validators have no armed mainnet lift height', () => {
    assert.equal(constants.MAINNET_LAUNCH_VALIDATOR_PUBKEYS.length, 5);
    assert.deepEqual(constants.LAUNCH_VALIDATOR_SET_LIFT_HEIGHT, {
        mainnet: 9999999999,
        testnet: 0,
        regtest: 0,
    });
});

test('user-facing introductions describe mainnet as open', () => {
    const pages = INTRO_PATHS.map((rel) => ({ rel, text: read(rel) }));
    assert.ok(pages.length === 5, 'the launch-claim selection must not be empty');
    for (const { rel, text } of pages) {
        assert.doesNotMatch(text, /pre-launch|user actions open(?:ing)? at the launch|does not index ordinary user actions/i,
            `${rel} still describes mainnet as not open`);
        assert.match(text, /flag-days\.md/,
            `${rel} does not link readers to the published launch status`);
    }
    assert.equal(read('concepts/blockchains.md').match(/\| Mainnet, testnet and regtest active \|/g)?.length, 3,
        'the supported-blockchains table does not mark mainnet as active on all three chains');
    assert.match(read('user-guide/faq.md'), /MAINNET_PRELAUNCH/,
        'the FAQ does not explain the encoder refusal before launch');
});

test('platform-map copies carry the same status', () => {
    const json = JSON.parse(read('architecture/platform-map.json'));
    const html = read('architecture/platform-map-app.html');
    for (const text of [json.meta.description, html]) {
        assert.match(text, /mainnets, testnets and regtest\./);
        assert.doesNotMatch(text, /mainnet remains pre-launch/i);
    }
});

test('supply pages say the cap is locked and the two mint locks are still open', () => {
    for (const rel of ['getting-started/overview.md', 'concepts/gas.md', 'operations/xchain-genesis.md']) {
        const text = read(rel).replace(/\s+/g, ' ');
        assert.match(text, /`LOCK_MAX_SUPPLY` has frozen (?:it|the cap) since December 31, 2026/, rel);
        assert.match(text, /`LOCK_MINT_SUPPLY` closes owner issuance/, rel);
        assert.doesNotMatch(text, /still editable|can change the cap|sets all three terminal locks/, rel);
    }
    const paper = read('whitepaper.md');
    assert.match(paper, /`LOCK_MAX_SUPPLY` was set on December 31, 2026, in Bitcoin block 982,482\./);
    assert.match(paper, /`LOCK_MINT` ends public minting\. `LOCK_MINT_SUPPLY` ends issuance by the owner\. Both are planned/);
    for (const rel of ['concepts/gas.md', 'operations/xchain-genesis.md'])
        assert.match(read(rel).replace(/\s+/g, ' '), /Bitcoin block 982,482/, rel);
});

test('the pages describe the validators that run today', () => {
    for (const rel of ['whitepaper.md', 'components/hub/decentralization.md', 'concepts/security-model.md']) {
        const text = read(rel);
        assert.match(text, /[Ff]ive official root validators run the network today/, rel);
        assert.match(text, /four of five must sign/, rel);
        assert.doesNotMatch(text, /\b(?:one|two|three|five|all) of (?:the )?five must sign/i, rel);
        assert.doesNotMatch(text, /independent operators with no single operator/, rel);
    }
    for (const rel of ['whitepaper.md', 'components/hub/decentralization.md'])
        assert.match(read(rel), /25,000 XCHAIN at stake, which makes 125,000 in total/, rel);
    // Answers to contracts need only the validators the contract chose.
    assert.match(read('whitepaper.md'), /only the one, three or five validators that the contract chose must sign/);
    for (const rel of ['components/hub/decentralization.md', 'concepts/security-model.md'])
        assert.match(read(rel), /only the one, three or five validators that the contract chose must sign/, rel);
    // The rule is three times the signed stake above twice the total.
    const signs = (count) => 3 * count > 2 * constants.MAINNET_LAUNCH_VALIDATOR_PUBKEYS.length;
    assert.equal(signs(3), false);
    assert.equal(signs(4), true);
});

test('the activation page says the archive fold is live from genesis on mainnet', () => {
    assert.match(read('protocol/protocol-activation.md').replace(/\s+/g, ' '), /The fold gate is live from genesis on mainnet/);
    assert.equal(constants.ANCHOR_FOLD_ACTIVATION.mainnet, 0);
});

test('the user guide counts mainnet in', () => {
    assert.match(read('user-guide/README.md'), /workflows are available on mainnet, testnet and regtest, except where the table says coming soon/);
});

test('the overview lists only what is still to come', () => {
    const nearTerm = read('getting-started/overview.md').split('\n').find((l) => l.startsWith('Near term:')) || '';
    assert.match(nearTerm, /protocol freeze/);
    assert.doesNotMatch(nearTerm, /public site|documentation|light-client/);
});
