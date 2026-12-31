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
 * Trading between chains, becoming a validator and running a mainnet node
 * open in a future release. Each main page on one of these subjects says so
 * directly under its title, and the mixed pages say it in their text.
 *
 ********************************************************************/

'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.env.XCHAIN_DOCS_ROOT || path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const CROSS_CHAIN = 'Cross-chain swaps, new transfers to another chain and cross-chain contract calls '
    + 'are not open yet. They become available in a future release.';
const BRIDGE_RETURN = 'Returning a bridged token to its home chain stays open.';
const VALIDATOR = 'Becoming a validator on mainnet is not open yet. '
    + 'It becomes available in a future release. '
    + 'Please do not stake XCHAIN to become a validator until then.';
const NODE = 'Running your own mainnet node is not open yet. '
    + 'It becomes available in a future release.';

const VALIDATOR_SHORT = 'On mainnet, becoming a validator is not open yet. '
    + 'It becomes available in a future release. '
    + 'Please do not stake XCHAIN to become a validator until then. Contract staking is open.';

const NOTICE_PAGES = {
    'user-guide/cross-chain.md': [CROSS_CHAIN],
    'concepts/cross-chain.md': [CROSS_CHAIN],
    'concepts/token-bridge.md': [`${CROSS_CHAIN} ${BRIDGE_RETURN}`],
    'developer-guide/cross-chain-swap.md': [CROSS_CHAIN],
    'components/sdk/crosschain.md': [CROSS_CHAIN],
    'protocol/cross-chain-dex.md': [CROSS_CHAIN],
    'protocol/cross-chain-calls.md': [CROSS_CHAIN],
    'protocol/xchain-bridge.md': [`${CROSS_CHAIN} ${BRIDGE_RETURN}`],
    'protocol/token-bridge.md': [`${CROSS_CHAIN} ${BRIDGE_RETURN}`],
    'protocol/actions/swap.md': [CROSS_CHAIN],
    'protocol/actions/order.md': [CROSS_CHAIN],
    'protocol/actions/xbridge.md': [`${CROSS_CHAIN} ${BRIDGE_RETURN}`],
    'protocol/actions/xcall.md': [CROSS_CHAIN],
    'protocol/actions/stake.md': [VALIDATOR],
    'operations/run-a-validator.md': [VALIDATOR],
    'getting-started/quickstart-validator.md': [VALIDATOR],
    'getting-started/running-a-validator.md': [VALIDATOR],
    'components/hub/decentralization.md': [VALIDATOR],
    'getting-started/quickstart-node-operator.md': [NODE],
    'operations/deployment.md': [NODE],
    'components/node/README.md': [NODE],
    'components/node/operations.md': [NODE],
    'components/node/architecture.md': [NODE],
    'components/node/configuration.md': [NODE],
    'operations/README.md': [NODE, VALIDATOR],
    'whitepaper.md': [CROSS_CHAIN, VALIDATOR, NODE],
};

const TEXT_PAGES = {
    'README.md': [CROSS_CHAIN, VALIDATOR, NODE],
    'getting-started/README.md': [VALIDATOR, NODE],
    'getting-started/overview.md': [CROSS_CHAIN, VALIDATOR, NODE],
    'getting-started/what-is-xchain.md': [CROSS_CHAIN, VALIDATOR, NODE],
    'user-guide/faq.md': [CROSS_CHAIN, VALIDATOR, NODE],
    'user-guide/trading.md': [CROSS_CHAIN],
    'concepts/security-model.md': [VALIDATOR, NODE],
};

// Pages that say stake qualifies a validator carry the short notice beside that text.
const VALIDATOR_NOTE_PAGES = [
    'architecture/data-pipeline.md',
    'components/hub/api.md',
    'components/indexer/actions.md',
    'components/sdk/examples.md',
    'components/sdk/workflows.md',
    'protocol/actions/price.md',
];

// The first block after the page title, or an empty string when it is no notice.
function topNotice(text) {
    const afterTitle = text.slice(text.search(/^# /m)).replace(/^# .*\n+/, '');
    const block = afterTitle.split(/\n\s*\n/)[0];
    return block.startsWith('> **Note:**') ? block.replace(/\n> ?/g, ' ').replace(/\s+/g, ' ') : '';
}

for (const [rel, sentences] of Object.entries(NOTICE_PAGES)) {
    test(`${rel} opens with its future-release notice`, () => {
        const notice = topNotice(read(rel));
        for (const sentence of sentences) {
            assert.ok(notice.includes(sentence), `${rel} has no notice under its title saying: ${sentence}`);
        }
    });
}

for (const [rel, sentences] of Object.entries(TEXT_PAGES)) {
    test(`${rel} says what opens in a future release`, () => {
        const text = read(rel).replace(/\s+/g, ' ');
        for (const sentence of sentences) {
            assert.ok(text.includes(sentence), `${rel} no longer says: ${sentence}`);
        }
    });
}

for (const rel of VALIDATOR_NOTE_PAGES) {
    test(`${rel} notes that mainnet validators open in a future release`, () => {
        const blocks = read(rel).split(/\n\s*\n/);
        assert.ok(blocks.includes(`> **Note:** ${VALIDATOR_SHORT}`), `${rel} has no note saying: ${VALIDATOR_SHORT}`);
    });
}

test('the validator guides do not say that anybody can join mainnet', () => {
    for (const rel of ['operations/run-a-validator.md', 'getting-started/quickstart-validator.md']) {
        const text = read(rel).replace(/\s+/g, ' ');
        assert.doesNotMatch(text, /nobody has to approve you|mainnet follows the same steps/i, rel);
    }
});
