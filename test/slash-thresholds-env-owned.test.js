// Copyright © 2025–2026 Dankest, LLC
// Based on XChain Platform by Dankest, LLC – https://dankest.llc
//
// This file is part of XChain Platform. Licensed under the GNU Affero
// General Public License v3.0 or later; see LICENSE.md. A commercial
// license (without AGPL source-disclosure terms) is available -
// contact legal@dankest.llc.

/* SPDX-License-Identifier: AGPL-3.0-or-later */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const CONFIGURATION = fs.readFileSync(
    path.join(ROOT, 'components/hub/configuration.md'),
    'utf8'
);
const VALIDATOR_GUIDE = fs.readFileSync(
    path.join(ROOT, 'operations/run-a-validator.md'),
    'utf8'
);

function tableRow(document, variable) {
    const prefix = `| \`${variable}\` |`;
    return document.split('\n').find((line) => line.startsWith(prefix)) || '';
}

function assertEnvOwnedAndRefused(text, variable) {
    assert.match(text, new RegExp('`' + variable + '` is env-owned'));
    assert.match(
        text,
        /hub refuses (?:a|any) governance proposal that attempts to change (?:its value|it)/
    );
}

test('SLASH_DEVIATION_THRESHOLD row says the threshold is env-owned and proposals are refused', () => {
    assertEnvOwnedAndRefused(tableRow(CONFIGURATION, 'SLASH_DEVIATION_THRESHOLD'),
        'SLASH_DEVIATION_THRESHOLD');
});

test('SLASH_MISSED_ROUNDS_THRESHOLD row says the threshold is env-owned and proposals are refused', () => {
    assertEnvOwnedAndRefused(tableRow(CONFIGURATION, 'SLASH_MISSED_ROUNDS_THRESHOLD'),
        'SLASH_MISSED_ROUNDS_THRESHOLD');
});

test('validator guide says both thresholds are env-owned and their proposals are refused', () => {
    const paragraph = VALIDATOR_GUIDE.split(/\n\s*\n/).find((block) =>
        block.includes('SLASH_DEVIATION_THRESHOLD')
        && block.includes('SLASH_MISSED_ROUNDS_THRESHOLD')) || '';

    assert.match(
        paragraph,
        /`SLASH_DEVIATION_THRESHOLD` and `SLASH_MISSED_ROUNDS_THRESHOLD` are both\s+env-owned/
    );
    assert.match(
        paragraph,
        /For either\s+variable, the hub refuses a governance proposal that attempts to change its\s+value\./
    );
});

const readDoc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('the pages do not offer slashing thresholds or capability minimums to a vote', () => {
    for (const rel of ['components/hub/api.md', 'components/hub/decentralization.md', 'components/indexer/actions.md',
        'components/indexer/database.md', 'components/sdk/actions.md', 'getting-started/what-is-xchain.md',
        'protocol/actions/price.md', 'protocol/actions/stake.md', 'protocol/actions/anchor.md']) {
        const lines = readDoc(rel).split('\n').filter((l) => /min_stake\[|minimum stake|Governance-configured minimum/.test(l));
        for (const line of lines)
            assert.doesNotMatch(line, /governance[- ](?:configur|tunable|default|`min_stake)/i, `${rel}: ${line.trim()}`);
    }
    assert.match(readDoc('protocol/actions/stake.md'), /The minimums are fixed in the release/);
});

test('the pages say the rest of a slashed bond is burned', () => {
    assert.match(readDoc('whitepaper.md'), /The person who submits the proof receives a part as a bounty\. The rest is burned\./);
    assert.doesNotMatch(readDoc('whitepaper.md'), /slashing thresholds are governance-controlled|minimums are governance-configurable|rest (?:goes )?to the treasury/i);
    for (const rel of ['protocol/actions/slash.md']) {
        const text = readDoc(rel);
        assert.match(text, /remainder is burned as long as no treasury address is set/, rel);
        assert.doesNotMatch(text, /remainder (?:to|is routed to a|routed to) (?:governance )?treasury|routing the remainder to treasury/, rel);
    }
    assert.match(readDoc('protocol/actions/slash.md'), /5% of the bond, at least 50 and at most 1,000 XCHAIN/);
});
