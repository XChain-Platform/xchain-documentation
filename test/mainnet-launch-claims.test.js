/*********************************************************************
 *
 * Copyright © 2025-2026 Dankest, LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * Mainnet launch claims in user-facing introductions.
 *
 * The launch gate skips ordinary mainnet user actions before its published
 * instant. Introductory pages must identify testnet/regtest as the usable
 * networks and direct readers to the launch status. Once the instant arrives,
 * this guard fails so the pre-launch wording cannot silently remain in place.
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

test('the pre-launch guard has not passed the published launch instant', () => {
    const flagDays = read('protocol/flag-days.md');
    const match = flagDays.match(/\| `MAINNET_LAUNCH_ACTIVATION` \| `(\d+)` \|/);
    assert.ok(match, 'Flag-Day Values is missing the MAINNET_LAUNCH_ACTIVATION row');
    const launchTime = Number(match[1]);
    assert.ok(Math.floor(Date.now() / 1000) < launchTime,
        'the mainnet launch instant has arrived; update the status pages and retire this guard');
});

test('the five launch validators have no armed mainnet lift height', () => {
    assert.equal(constants.MAINNET_LAUNCH_VALIDATOR_PUBKEYS.length, 5);
    assert.deepEqual(constants.LAUNCH_VALIDATOR_SET_LIFT_HEIGHT, {
        mainnet: 9999999999,
        testnet: 0,
        regtest: 0,
    });
});

test('user-facing introductions describe mainnet as pre-launch', () => {
    const pages = INTRO_PATHS.map((rel) => ({ rel, text: read(rel) }));
    assert.ok(pages.length === 5, 'the launch-claim selection must not be empty');
    for (const { rel, text } of pages) {
        assert.doesNotMatch(text, /\blive in production\b/i,
            `${rel} calls the platform live in production before mainnet launch`);
        assert.match(text, /flag-days\.md/,
            `${rel} does not link readers to the published launch status`);
    }
    assert.match(read('concepts/blockchains.md'), /mainnet pre-launch/i,
        'the supported-blockchains table does not mark mainnet as pre-launch');
    assert.match(read('user-guide/faq.md'), /MAINNET_PRELAUNCH/,
        'the FAQ does not explain the encoder refusal before launch');
});

test('platform-map copies carry the same qualified status', () => {
    const json = JSON.parse(read('architecture/platform-map.json'));
    const html = read('architecture/platform-map-app.html');
    assert.match(json.meta.description, /testnets and regtest while mainnet remains pre-launch/i);
    assert.match(html, /testnets and regtest while mainnet remains pre-launch/i);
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

test('the overview lists only what is still to come', () => {
    const nearTerm = read('getting-started/overview.md').split('\n').find((l) => l.startsWith('Near term:')) || '';
    assert.match(nearTerm, /protocol freeze/);
    assert.doesNotMatch(nearTerm, /public site|documentation|light-client/);
});
