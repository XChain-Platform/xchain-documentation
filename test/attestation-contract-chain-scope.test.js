/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Copyright 2025-2026 Dankest, LLC */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');

const SCOPE_PAGES = [
    'ai-agents/README.md',
    'architecture/data-pipeline.md',
    'architecture/platform-map-app.html',
    'architecture/platform-map.json',
    'architecture/platform-map.md',
    'components/explorer/websocket.md',
    'components/hub/architecture.md',
    'components/hub/configuration.md',
    'components/hub/database.md',
    'components/hub/decentralization.md',
    'components/indexer/actions.md',
    'components/vm/README.md',
    'concepts/actions.md',
    'concepts/smart-contracts.md',
    'developer-guide/smart-contract-development.md',
    'developer-guide/solidity-to-xchain.md',
    'getting-started/key-terms.md',
    'getting-started/overview.md',
    'getting-started/what-is-xchain.md',
    'protocol/actions/README.md',
    'protocol/actions/attest.md',
    'protocol/actions/execute.md',
    'protocol/providers/README.md',
    'protocol/providers/llm.md',
    'user-guide/faq.md',
    'user-guide/use-cases.md',
    'whitepaper.md',
];

test('attestation feature pages state the Bitcoin-only service boundary', () => {
    for (const relative of SCOPE_PAGES) {
        const page = read(relative);
        assert.match(page, /Bitcoin contract/i, `${relative}: Bitcoin contract scope`);
        assert.match(page, /Litecoin[\s\S]{0,160}Dogecoin/i, `${relative}: other contract chains`);
        assert.match(page, /accept(?:ed|s)[\s\S]{0,100}expir/i, `${relative}: accepted then expires`);
        assert.match(page, /request fee|optional fee/i, `${relative}: request-fee outcome`);
        assert.match(page, /(?:(?:spent )?gas[\s\S]{0,60}(?:does not|not)(?: (?:return|refunded))?|do not return[\s\S]{0,30}(?:spent )?gas)/i,
            `${relative}: gas is not returned`);
        assert.match(page, /(?:(?:record|land)[\s\S]{0,80}Dogecoin|Dogecoin[\s\S]{0,80}(?:record|land))[\s\S]{0,80}never[\s\S]{0,40}Bitcoin/i,
            `${relative}: Dogecoin-only answer record`);
        assert.match(page, /(?:(?:v3\/v4|versions? 3 and 4)[\s\S]{0,100}(?:not in use|unused)|(?:not in use|unused)[\s\S]{0,40}v3\/v4)/i,
            `${relative}: inactive relay`);
    }
});

test('active cross-chain attestation relay claims stay out of published pages', () => {
    const corpus = SCOPE_PAGES.map(read).join('\n');
    for (const stale of [
        /v3\/v4 relay a request emitted on LTC or DOGE/i,
        /carries an LTC- or DOGE-emitted request to BTC/i,
        /request made on an origin chain \(LTC, DOGE\) is relayed to BTC/i,
        /relay materializes it on BTC/i,
        /v4 carries the outcome back/i,
        /relay legs .* arrive as the request or response/i,
    ]) {
        assert.doesNotMatch(corpus, stale);
    }
});

const LLM_MAINNET_NOTE_PAGES = [
    'ai-agents/README.md',
    'developer-guide/smart-contract-development.md',
    'protocol/actions/attest.md',
    'protocol/providers/llm.md',
];

const LLM_MAINNET_NOTE = '`llm` requests are not answered on mainnet yet, because the mainnet validators have no `llm` provider set up: such a request is accepted, expires and returns its request fee but not its gas, while `http_get` requests for Bitcoin contracts are expected to be answered; none has run on mainnet yet.';

test('llm feature pages say mainnet does not answer llm requests yet', () => {
    for (const relative of LLM_MAINNET_NOTE_PAGES) {
        const notes = read(relative).split('\n').filter((line) => line === LLM_MAINNET_NOTE);
        assert.equal(notes.length, 1, `${relative}: mainnet llm note on one line of its own`);
    }
});

test('the unused v3 and v4 wire formats remain in the protocol reference', () => {
    const attest = read('protocol/actions/attest.md');
    assert.match(attest, /ATTEST\|3\|REQUEST_ID\|ORIGIN_CHAIN\|ORIGIN_ACTION_INDEX/);
    assert.match(attest, /ATTEST\|4\|REQUEST_ID\|HOME_RESPONSE_ACTION_INDEX/);
    assert.match(attest, /Version `3` - Relay request \(wire reference only; not in use\)/);
    assert.match(attest, /Version `4` - Relay response \(wire reference only; not in use\)/);
});
