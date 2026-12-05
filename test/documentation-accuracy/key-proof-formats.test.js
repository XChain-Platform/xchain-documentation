// Copyright © 2025-2026 Dankest, LLC
// Based on XChain Platform by Dankest, LLC - https://dankest.llc
//
// SPDX-License-Identifier: AGPL-3.0-or-later
//
// This file is part of XChain Platform. Licensed under the GNU Affero
// General Public License v3.0 or later; see LICENSE.md.

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const DOC_ROOT = path.resolve(__dirname, '../..');
const readDoc = (relative) => fs.readFileSync(path.join(DOC_ROOT, relative), 'utf8');

test('key-claim action documentation includes the activated proof field', () => {
    const stake = readDoc('protocol/actions/stake.md');
    const delegate = readDoc('protocol/actions/delegate.md');
    const sdk = readDoc('components/sdk/actions.md');

    assert.match(stake, /`VERSION\|AMOUNT\|SIGNING_PUBKEY\|KEY_PROOF`/);
    assert.match(stake, /`VERSION\|AMOUNT\|SIGNING_PUBKEY\|TARGET_CONTRACT_INDEX\|TICK\|KEY_PROOF`/);
    assert.match(delegate, /`VERSION\|NEW_SIGNING_PUBKEY\|KEY_PROOF`/);
    assert.match(delegate, /`VERSION\|NEW_SIGNING_PUBKEY\|TARGET_CONTRACT_INDEX\|TICK\|KEY_PROOF`/);
    assert.match(stake, /required on each chain from that chain's \[`STAKE_KEY_PROOF_ACTIVATION`\]/);
    assert.match(delegate, /required on each chain from that chain's \[`STAKE_KEY_PROOF_ACTIVATION`\]/);
    assert.match(sdk, /For v1 and v3, `signingKey` is required on chains where `STAKE_KEY_PROOF_ACTIVATION` is active/);
    assert.match(sdk, /For v0 and v1, `signingKey` is required on chains where `STAKE_KEY_PROOF_ACTIVATION` is active/);
});

test('secondary action examples include trailing key proofs', () => {
    const price = readDoc('protocol/actions/price.md');
    const contract = readDoc('protocol/contract-staking.md');
    const hub = readDoc('components/hub/decentralization.md');
    const venue = readDoc('components/e2e-test/staking-venue-policy.md');

    assert.match(price, /STAKE\|1\|<AMOUNT>\|<SIGNING_PUBKEY>\|<KEY_PROOF>/);
    assert.match(contract, /STAKE\|3\|AMOUNT\|SIGNING_PUBKEY\|TARGET_CONTRACT_INDEX\|TICK\|KEY_PROOF/);
    assert.match(contract, /DELEGATE\|1\|NEW_SIGNING_PUBKEY\|TARGET_CONTRACT_INDEX\|TICK\|KEY_PROOF/);
    assert.match(hub, /VERSION\|AMOUNT\|SIGNING_PUBKEY\|KEY_PROOF/);
    assert.match(venue, /freshPubkey\(\) \+ '\|' \+ keyProof/);
});
