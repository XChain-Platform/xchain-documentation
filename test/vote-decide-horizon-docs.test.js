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
 * The VOTE page states the early-close length limits the indexer applies, and the
 * activation catalogue lists their gate.
 *
 ********************************************************************/
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { sibling } = require('./helpers/sibling_checkout.js');

const LIMITS_FILE = 'src/config/message_limits.js';
const indexer = sibling('xchain-indexer', [LIMITS_FILE]);
const read = (file) => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const rule = read('protocol/actions/vote.md').split('\n').find((line) => line.includes('VOTE_DECIDE_HORIZON_ACTIVATION')) || '';

test('the VOTE page states the limit for each chain and the refusal', () => {
    assert.match(rule, /12960 on BTC, 51840 on LTC and 129600 on DOGE/);
    assert.match(rule, /`invalid: END_BLOCK \(more than 12960 blocks ahead with DECIDE_THRESHOLD\)`/);
    assert.match(rule, /without `DECIDE_THRESHOLD` has no maximum length/);
});

test('the activation catalogue lists the gate', () => {
    assert.match(read('protocol/activation-catalogue.md'),
        /\| `vote_decide_horizon_activation` \| `VOTE_DECIDE_HORIZON_ACTIVATION`[^|]*\| height \|/);
});

test('the page limits equal the indexer limits', { skip: indexer.skip }, () => {
    const config = {};
    require(path.join(indexer.root, LIMITS_FILE)).applyMessageAndPollLimits(config);
    const { BTC, LTC, DOGE } = config.MAX_DECIDE_POLL_BLOCKS;
    assert.ok(rule.includes(`${BTC} on BTC, ${LTC} on LTC and ${DOGE} on DOGE`));
});
