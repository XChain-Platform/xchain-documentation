/*********************************************************************
 *
 * Copyright © 2025-2026 Dankest, LLC
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * January mainnet contract and cross-chain availability claims.
 *
 ********************************************************************/

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const DOCUMENTATION_EXTENSIONS = new Set(['.html', '.json', '.md']);
const DOCUMENTATION_EXCLUDES = new Set(['.git', 'node_modules', 'test', 'tmp']);

function documentationFiles(directory = ROOT) {
    const files = [];
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
        if (entry.isDirectory() && DOCUMENTATION_EXCLUDES.has(entry.name))
            continue;
        const absolute = path.join(directory, entry.name);
        if (entry.isDirectory()) {
            files.push(...documentationFiles(absolute));
        } else if (DOCUMENTATION_EXTENSIONS.has(path.extname(entry.name))) {
            files.push(path.relative(ROOT, absolute));
        }
    }
    return files;
}
const RELEASE_PAGES = [
    'components/sdk/actions.md',
    'components/sdk/crosschain.md',
    'components/wallet/features.md',
    'concepts/cross-chain.md',
    'concepts/gas.md',
    'concepts/smart-contracts.md',
    'developer-guide/cross-chain-swap.md',
    'developer-guide/smart-contract-development.md',
    'protocol/actions/deploy.md',
    'protocol/actions/execute.md',
    'protocol/actions/vote.md',
    'protocol/actions/xcall.md',
    'protocol/activation-catalogue.md',
    'protocol/controller-bound-tokens.md',
    'protocol/cross-chain-calls.md',
    'protocol/cross-chain-dex.md',
    'user-guide/cross-chain.md',
    'user-guide/faq.md',
];

test('January release pages contain no unfinished release markers', () => {
    for (const rel of RELEASE_PAGES) {
        const text = read(rel);
        assert.doesNotMatch(text, /TODO \(release code not finished\)/, rel);
        assert.doesNotMatch(text, /not landed/i, rel);
    }
});

test('developer contract pages explain January mainnet admission and retry', () => {
    const guide = read('developer-guide/smart-contract-development.md');
    const execute = read('protocol/actions/execute.md');
    const gas = read('concepts/gas.md');

    assert.match(guide, /contracts are open on mainnet/i);
    assert.match(execute, /invalid: BLOCK_LIMIT/);
    assert.match(execute, /BTC[^\n]*100,000,000[^\n]*LTC[^\n]*25,000,000[^\n]*DOGE[^\n]*10,000,000/);
    assert.doesNotMatch(execute, /150,000,000|35,000,000|15,000,000/);
    assert.match(execute, /retry[\s\S]{0,30}later block/i);
    assert.match(execute, /no XCHAIN[^\n]*(?:charged|debited)/i);
    assert.match(execute, /native-coin[\s\S]{0,120}(?:cannot|not)[\s\S]{0,30}refund/i);
    assert.match(gas, /60,000[^\n]*gas[^\n]*40,000[^\n]*accepted emission/i);
});

test('emitted ORDER work charges only fills after the first', () => {
    for (const rel of ['concepts/gas.md', 'protocol/actions/execute.md']) {
        const text = read(rel);
        assert.match(text, /first\s+(?:settled\s+)?fill[\s\S]{0,80}covered[\s\S]{0,80}emission base/i, rel);
        assert.match(text, /each\s+(?:further|additional)\s+(?:settled\s+)?fill[\s\S]{0,80}15,000/i, rel);
        assert.doesNotMatch(text, /15,000[^\n]*each settled match|15,000 units per settled match/i, rel);
    }
});

test('contract dispenser candidates consume work without limiting user payments', () => {
    for (const rel of [
        'concepts/gas.md',
        'developer-guide/smart-contract-development.md',
        'protocol/actions/execute.md',
    ]) {
        const text = read(rel);
        assert.match(text, /contract payment[^\n]*6,600 units[^\n]*every dispenser that could serve it/i, rel);
        assert.match(text, /user payments have no such limit/i, rel);
    }
});

test('cross-chain trading pages say the feature is not open on mainnet', () => {
    for (const rel of [
        'protocol/cross-chain-dex.md',
        'concepts/cross-chain.md',
        'user-guide/cross-chain.md',
        'developer-guide/cross-chain-swap.md',
        'components/wallet/features.md',
        'components/sdk/crosschain.md',
    ]) {
        const text = read(rel);
        assert.match(text, /cross-chain orders and swaps are not open on mainnet yet/i,
            `${rel} does not state the January mainnet boundary`);
    }
});

test('XCALL pages refuse only new requests and drain accepted requests', () => {
    for (const rel of [
        'concepts/cross-chain.md',
        'concepts/smart-contracts.md',
        'developer-guide/smart-contract-development.md',
        'protocol/actions/xcall.md',
        'protocol/cross-chain-calls.md',
        'user-guide/cross-chain.md',
        'user-guide/faq.md',
    ]) {
        const text = read(rel);
        assert.match(text, /new\s+requests\s+to\s+call\s+a\s+contract\s+on\s+another\s+chain\s+are\s+refused/i, rel);
        assert.match(text, /mainnet\s+and\s+testnet\s+at\s+their\s+release\s+heights\s+and\s+regtest\s+from\s+genesis/i, rel);
        assert.match(text, /previously\s+accepted\s+requests\s+still\s+receive\s+a\s+result\s+or\s+expire/i, rel);
    }
    const paper = read('whitepaper.md');
    const bullet = paper.split('\n').find((line) => line.startsWith('- **XCALL**')) || '';
    assert.match(bullet, /New requests to call a contract on another chain are refused for now\./);
    assert.match(paper, /### 9\.4 Contract calls between chains\n\n[^\n]*coming soon\. New requests are refused today\./);
});

test('binding-poll pages refuse new polls and suppress legacy callbacks', () => {
    for (const rel of [
        'components/sdk/actions.md',
        'components/wallet/features.md',
        'concepts/cross-chain.md',
        'developer-guide/smart-contract-development.md',
        'protocol/actions/vote.md',
        'user-guide/faq.md',
    ]) {
        const text = read(rel);
        assert.match(text, /new\s+binding\s+polls\s+are\s+refused\s+wherever\s+the\s+work-limit\s+rule\s+is\s+active/i, rel);
        assert.match(text, /mainnet\s+and\s+testnet\s+at\s+their\s+release\s+heights\s+and\s+regtest\s+from\s+genesis/i, rel);
        assert.match(text,
            /binding\s+poll\s+that\s+was\s+already\s+open\s+still\s+finalizes,\s+but\s+its\s+contract\s+callback\s+does\s+not\s+run/i,
            rel);
        assert.match(text, /advisory polls[\s\S]{0,80}remain available/i, rel);
    }
});

test('BLOCK_LIMIT preserves DEPLOY load and manifest probes', () => {
    const deploy = read('protocol/actions/deploy.md');
    const execute = read('protocol/actions/execute.md');

    assert.match(deploy, /load\s+and\s+manifest\s+(?:VM\s+)?probes\s+run\s+before\s+constructor\s+admission/i);
    assert.match(deploy, /BLOCK_LIMIT[\s\S]{0,160}constructor does not run[\s\S]{0,80}no usable contract is\s+published/i);
    assert.doesNotMatch(deploy, /refused before VM entry|pre-VM refusal/i);
    assert.match(execute, /For\s+a\s+`DEPLOY`[\s\S]{0,120}load\s+and\s+manifest\s+(?:VM\s+)?probes[\s\S]{0,120}constructor/i);
    assert.doesNotMatch(execute, /no VM code runs/i);
});

test('attestation pages separate request admission from Dogecoin answer records', () => {
    for (const rel of [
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
        'protocol/x402-payments.md',
        'user-guide/faq.md',
        'user-guide/use-cases.md',
    ]) {
        const text = read(rel);
        assert.match(text, /invalid: ATTEST contract requests are unavailable on this chain/, rel);
        assert.match(text,
            /(?:(?:record|land)[\s\S]{0,80}Dogecoin|Dogecoin[\s\S]{0,80}(?:record|land))[\s\S]{0,80}never[\s\S]{0,40}Bitcoin/i,
            `${rel}: Dogecoin answer record, not Bitcoin`);
    }
    const paper = read('whitepaper.md');
    assert.match(paper, /A request from a contract on Litecoin or Dogecoin is refused at once\./);
    assert.match(paper, /The signed answers are later recorded on Dogecoin, never on Bitcoin\./);
});

test('the documentation corpus contains none of the reviewed stale availability claims', () => {
    for (const rel of documentationFiles()) {
        const text = read(rel);
        for (const stale of [
            /contract calls to another chain are not open (?:on mainnet|there)/i,
            /(?:XCALL|cross-chain contract calls?).{0,160}(?:can be exercised on regtest|coverage on regtest|use regtest)/i,
            /XCALL relay federation \(BTC regtest\)|XCALL_STAKE_PUBKEYS/i,
            /polls that call a contract are not open on mainnet/i,
            /binding polls?.{0,100}not open on mainnet/i,
            /Litecoin (?:and|or) Dogecoin (?:contract )?requests? are accepted/i,
            /(?:a )?Litecoin or Dogecoin contract request is accepted/i,
            /Litecoin (?:and|or) Dogecoin (?:contract )?requests? expire/i,
        ]) {
            assert.doesNotMatch(text, stale, rel);
        }
    }
});

test('publication and controller binding state their load budgets and fee result', () => {
    const deploy = read('protocol/actions/deploy.md');
    const controller = read('protocol/controller-bound-tokens.md');
    assert.match(deploy, /load within 250,000 gas/);
    assert.match(deploy, /costs no\s+XCHAIN/i);
    assert.match(deploy, /carrier[\s\S]{0,100}published before[\s\S]{0,100}fees they already paid/i);
    assert.match(controller, /load within the 200,000 gas guard ceiling/);
    assert.match(controller, /invalid: CONTROLLER \(format\)/);
});

test('contract bulk emissions and waiting-price settlement are explicit', () => {
    const guide = read('developer-guide/smart-contract-development.md');
    const order = read('protocol/actions/order.md');
    assert.match(guide, /cannot emit AIRDROP, DIVIDEND, CALLBACK, or SWEEP/);
    assert.match(order, /price of the offer[\s\S]{0,30}already waiting/i);
    assert.match(order, /never transfers more than[\s\S]{0,80}GIVE_AMOUNT/);
    assert.match(order, /never credits more than[\s\S]{0,80}GET_AMOUNT/);
    assert.match(order, /unused escrow is returned/i);
});

test('release activation modules, encoder refusal and maintenance lock are catalogued', () => {
    const catalogue = read('protocol/activation-catalogue.md');
    const flagDays = read('protocol/flag-days.md');
    for (const prefix of [
        'attest_contract_request_refusal_activation',
        'contract_bulk_emission_refusal_activation',
        'contract_work_limit_activation',
        'cross_chain_offers_closed_activation',
        'order_match_waiting_price_activation',
    ]) {
        assert.match(catalogue, new RegExp('`' + prefix + '`'));
        assert.match(flagDays, new RegExp('`' + prefix + '\\.[A-Z_]+`'));
    }
    assert.match(flagDays, /BTC `982272`[\s\S]{0,40}LTC `3238988`[\s\S]{0,40}DOGE `6520420`/);
    assert.match(flagDays, /BTC `169121`[\s\S]{0,40}LTC `5206175`[\s\S]{0,40}DOGE `68219171`/);
    assert.match(read('protocol/error-codes.md'), /`MAINNET_CROSS_CHAIN_OFFERS_CLOSED`/);
    assert.match(read('components/node/configuration.md'),
        /`XCHAIN_DATABASE_MAINTENANCE_LOCK_WAIT_SECONDS`/);
});
