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
 * Trading between chains and running a mainnet node are coming soon. Becoming
 * a validator opens after people are running their own nodes. Each main page on
 * one of these subjects says so directly under its title, and the mixed pages
 * say it in their text. The contract functions that open later are named next to
 * each claim about them.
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
    + 'are coming soon. They open on mainnet once they are rock solid.';
const BRIDGE_RETURN = 'Returning a bridged token to its home chain stays open.';
const VALIDATOR = 'Becoming a validator on mainnet opens after people are running their own nodes. '
    + 'Please do not stake XCHAIN to become a validator until then.';
const NODE = 'Running your own mainnet node is coming soon.';

const VALIDATOR_SHORT = `${VALIDATOR} Contract staking is open.`;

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
    test(`${rel} opens with its notice about what opens next`, () => {
        const notice = topNotice(read(rel));
        for (const sentence of sentences) {
            assert.ok(notice.includes(sentence), `${rel} has no notice under its title saying: ${sentence}`);
        }
    });
}

for (const [rel, sentences] of Object.entries(TEXT_PAGES)) {
    test(`${rel} says what opens next`, () => {
        const text = read(rel).replace(/\s+/g, ' ');
        for (const sentence of sentences) {
            assert.ok(text.includes(sentence), `${rel} no longer says: ${sentence}`);
        }
    });
}

test('the user guide index says that returning a bridged token is open', () => {
    const line = read('user-guide/README.md').split('\n').find((row) => row.includes('](./cross-chain.md)'));
    assert.ok(line, 'user-guide/README.md has no line for the cross-chain page');
    assert.ok(line.includes('returning a bridged token to its home chain is open'),
        'the cross-chain line of user-guide/README.md does not name the open return');
});

for (const rel of VALIDATOR_NOTE_PAGES) {
    test(`${rel} notes when mainnet validators open`, () => {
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

const CONTRACT_WEB = 'For now, only contracts on Bitcoin can ask for web data and AI answers.';
const CONTRACT_PRICES = 'Reading prices from a contract is coming soon.';
const CONTRACT_POLLS = 'Polls that call a contract are coming soon.';
const CONTRACT_BULK = 'Airdrops, dividends, callbacks and sweeps from a contract are coming soon.';
const CONTRACT_CALLS = 'Cross-chain contract calls are coming soon.';

const CONTRACT_PAGES = {
    'README.md': [CONTRACT_WEB],
    'whitepaper.md': [CONTRACT_WEB, CONTRACT_PRICES, CONTRACT_POLLS, CONTRACT_BULK],
    'ai-agents/README.md': [CONTRACT_WEB],
    'architecture/data-pipeline.md': [CONTRACT_PRICES],
    'components/contracts/README.md': [CONTRACT_WEB],
    'components/indexer/architecture.md': [CONTRACT_PRICES, CONTRACT_BULK, CONTRACT_CALLS],
    'components/vm/README.md': [CONTRACT_WEB, CONTRACT_BULK],
    'components/vm/configuration.md': [CONTRACT_PRICES],
    'concepts/scope-and-non-goals.md': [CONTRACT_WEB],
    'concepts/smart-contracts.md': [CONTRACT_WEB, CONTRACT_PRICES, CONTRACT_POLLS, CONTRACT_BULK],
    'developer-guide/smart-contract-development.md': [CONTRACT_WEB, CONTRACT_PRICES],
    'developer-guide/solidity-to-xchain.md': [CONTRACT_WEB],
    'getting-started/overview.md': [CONTRACT_WEB],
    'getting-started/what-is-xchain.md': [CONTRACT_WEB],
    'protocol/actions/attest.md': [CONTRACT_WEB],
    'protocol/providers/llm.md': [CONTRACT_WEB],
    'user-guide/faq.md': [CONTRACT_WEB],
    'user-guide/use-cases.md': [CONTRACT_WEB, CONTRACT_POLLS, CONTRACT_BULK],
};

for (const [rel, sentences] of Object.entries(CONTRACT_PAGES)) {
    test(`${rel} says which contract functions are coming soon`, () => {
        const text = read(rel).replace(/\s+/g, ' ');
        for (const sentence of sentences) {
            assert.ok(text.includes(sentence), `${rel} no longer says: ${sentence}`);
        }
    });
}

test('the contract overview and the white paper open with the contract functions that come later', () => {
    for (const rel of ['concepts/smart-contracts.md', 'whitepaper.md']) {
        const notice = topNotice(read(rel));
        for (const sentence of [CONTRACT_WEB, CONTRACT_PRICES, CONTRACT_POLLS, CONTRACT_BULK]) {
            assert.ok(notice.includes(sentence), `${rel} has no notice under its title saying: ${sentence}`);
        }
    }
});

// A line that makes one of these claims has to say coming soon beside it.
const CLAIM_LINES = [
    ['user-guide/use-cases.md', /poll can be made \*binding\*/],
    ['user-guide/use-cases.md', /result of the vote is executed by the contract/],
    ['concepts/smart-contracts.md', /\*\*Governance \(DAOs\)\*\*/],
    ['concepts/smart-contracts.md', /\*\*Cross-chain orchestration\*\*/],
    ['architecture/data-pipeline.md', /consults the mirror for fee validation/],
    ['architecture/platform-map.json', /A contract on one chain calls a contract on another/],
    ['architecture/platform-map-app.html', /A contract on one chain calls a contract on another/],
    ['components/indexer/architecture.md', /This lets validateNativeCoinFee/],
    ['components/vm/README.md', /emittable action types/],
    ['components/vm/configuration.md', /mainnet contracts receive consensus seconds/],
    ['components/contracts/README.md', /^\| `treasury` \|/],
    ['components/contracts/README.md', /^\| `stableVault` \|/],
    ['components/contracts/README.md', /^\| `priceBet` \|/],
    ['components/contracts/README.md', /^\| `priceBetTimed` \|/],
    ['developer-guide/smart-contract-development.md', /^The templates are escrow/],
    ['developer-guide/solidity-to-xchain.md', /^- Templates: 14 audited/],
    ['developer-guide/solidity-to-xchain.md', /`xchain\.oracle\.getPrice\(coinPair\)`/],
    ['developer-guide/solidity-to-xchain.md', /^\| cross-chain call \|/],
];

test('claims about later contract functions say coming soon on the same line', () => {
    for (const [rel, claim] of CLAIM_LINES) {
        const lines = read(rel).split('\n').filter((line) => claim.test(line));
        assert.ok(lines.length > 0, `${rel} has no line matching ${claim}`);
        for (const line of lines) {
            assert.match(line, /coming soon/i, `${rel}: ${claim} stands without its coming soon`);
        }
    }
});

function markdownPages(directory = ROOT) {
    return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        if (['.git', 'node_modules', 'test', 'tmp', 'CHANGELOG.md'].includes(entry.name)) return [];
        const absolute = path.join(directory, entry.name);
        if (entry.isDirectory()) return markdownPages(absolute);
        return entry.name.endsWith('.md') ? [path.relative(ROOT, absolute)] : [];
    });
}

test('no page brings back an old claim about contract functions', () => {
    const pages = markdownPages();
    assert.ok(pages.length > 100, `only ${pages.length} pages were read`);
    for (const rel of pages) {
        const text = read(rel).replace(/\s+/g, ' ');
        for (const stale of [
            /`llm` requests are not answered on mainnet/i,
            /no `llm` provider set up/i,
            /none has run on mainnet yet/i,
            /web data and AI answers on mainnet (?:in a future release|(?:are |is )?coming soon)/i,
            /(?:in|with) a future release/i,
            /becoming a validator(?: on mainnet)? is coming soon/i,
            /contracts on Litecoin and Dogecoin (?:can|follow)\b/i,
            /validator-attested, built in/i,
            /audited, deploy-ready templates/i,
            /MINTs, ORDERs, and any other ACTION/i,
        ]) {
            assert.doesNotMatch(text, stale, rel);
        }
    }
});
