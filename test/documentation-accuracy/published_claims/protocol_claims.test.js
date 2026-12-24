/* SPDX-License-Identifier: AGPL-3.0-or-later */
/* Copyright 2025-2026 Dankest, LLC */

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const ROOT = path.resolve(__dirname, '../../..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');

test('contract staking examples supply key proofs through proof-aware helpers', () => {
    const guide = read('developer-guide/build-a-stakeable-contract.md');
    const sessions = read('components/sdk/sessions.md');

    assert.match(guide, /stakeToContract\([\s\S]*?STAKER_SIGNING_SEED_HEX\);/);
    assert.match(guide, /delegateForContract\([\s\S]*?NEW_STAKER_SIGNING_SEED_HEX\);/);
    assert.match(guide, /STAKE_KEY_PROOF_ACTIVATION/);
    assert.doesNotMatch(guide, /\.add\('STAKE'/,
        'raw batch staking signs before ticker resolution and is not proof-safe');
    assert.match(sessions, /session\.stakeToContract\(params, enc, opts, signingKey\)/);
    assert.match(sessions, /session\.delegateForContract\(params, enc, opts, signingKey\)/);
    assert.match(sessions, /`NEW_SIGNING_PUBKEY`/);
});

test('attestation overviews describe mirror delivery as the current path', () => {
    const pages = [
        'developer-guide/smart-contract-development.md',
        'concepts/smart-contracts.md',
        'whitepaper.md',
        'components/indexer/README.md',
        'components/hub/architecture.md',
        'components/hub/database.md',
        'components/hub/decentralization.md',
        'getting-started/what-is-xchain.md',
        'protocol/providers/README.md',
        'protocol/providers/llm.md',
        'protocol/actions/execute.md',
    ].map(read);

    for (const page of pages) assert.match(page, /hub mirror|response mirror/i);
    assert.match(pages.join('\n'), /signed effective time/i);
    assert.match(pages.join('\n'), /first block/i);
    assert.doesNotMatch(pages.join('\n'), /currently unpinned BTC mainnet/i);

    const map = JSON.parse(read('architecture/platform-map.json'));
    const flow = map.flows.find((candidate) => candidate.id === 'f5');
    assert.ok(flow, 'external attestation flow is missing');
    const actions = flow.steps.map((step) => step.action).join('\n');
    assert.match(actions, /mirror/i);
    assert.match(actions, /Dogecoin.*v5\/v6/i);
    assert.doesNotMatch(actions, /submits ATTEST v1.*on-chain/i);
});

test('raw file examples include the explorer coin segment', () => {
    for (const relative of ['user-guide/faq.md', 'components/wallet/features.md']) {
        const page = read(relative);
        assert.match(page, /\/\{COIN\}\/api\/file\/<manifest action index>\/raw/);
        assert.doesNotMatch(page, /(?:^|[^}])\/api\/file\/<manifest action index>\/raw/);
    }
});

test('token search claims list only the implemented types', () => {
    const quickstart = read('ai-agents/mcp-quickstart.md');
    const explorer = read('components/explorer/api.md');

    assert.match(quickstart, /token`, `subtoken`, `address`, and `block`/);
    assert.doesNotMatch(quickstart, /search_tokens[^\n]*nft/i);
    assert.doesNotMatch(explorer, /tokens\/{query}\/\{type}[^\n]*additional type value `nft`/i);
});

test('carrier activation claims follow the canonical per-chain map', () => {
    const vector = read('protocol/test-vectors/taproot_envelope.json');
    const activation = read('protocol/protocol-activation.md');
    const spec = read('protocol/taproot-envelope.md');

    for (const page of [vector, activation, spec]) {
        assert.match(page, /BTC and LTC.*genesis-active|BTC\/LTC.*genesis-active/i);
        assert.match(page, /DOGE.*(?:unarmed|`null`)/i);
    }
    assert.doesNotMatch(vector, /unpinned on every mainnet/i);
    assert.doesNotMatch(activation, /forks, once pinned/i);
});

test('gated handoff docs preserve raw destination comparison', () => {
    const overview = read('protocol/token-gated-content.md');
    const send = read('protocol/actions/send.md');

    for (const page of [overview, send]) {
        assert.match(page, /DESTINATION.*(?:as written|without whitespace trimming)/i);
        assert.match(page, /leading.*caret|first byte.*caret/i);
    }
    assert.doesNotMatch(overview, /only `VERSION` is compared as written/);
});

test('mainnet supersession vector publishes its canonical bytes', () => {
    const vectors = JSON.parse(read('protocol/test-vectors/checkpoint_canonical.json'));
    const vector = vectors.cases.find((candidate) =>
        candidate.checkpoint.network === 'mainnet'
        && candidate.checkpoint.snapshot_block === 961000
        && candidate.checkpoint.supersedes_from === '400');

    assert.ok(vector, 'mainnet supersession vector is missing');
    assert.equal(vector.name, 'mainnet supersession fields are canonical');
    assert.equal(Object.hasOwn(vector, 'throws'), false);
    assert.match(vector.expected, /\|SUPERSEDE\|400\|abababababababababababababababab/);
});
