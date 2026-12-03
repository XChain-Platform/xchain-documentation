/*********************************************************************
 *
 * Copyright © 2025–2026 Dankest, LLC
 * Based on XChain Platform by Dankest, LLC – https://dankest.llc
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 ********************************************************************/

const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');

test('documented slash methods authorize their caller', () => {
    const staking = fs.readFileSync(path.join(ROOT, 'protocol', 'contract-staking.md'), 'utf8');
    const method = staking.match(/punishMisbehavior:\s*function\(xchain\)\s*\{([\s\S]*?)\n\s*\}/);
    assert.ok(method, 'worked example must export punishMisbehavior');
    assert.match(method[1], /getSourceAddress\(\)/);
    assert.match(method[1], /state\.get\('owner'\)/);
    assert.ok(method[1].indexOf('getSourceAddress()') < method[1].indexOf('contract.slash('));
    assert.match(staking, /initialize:\s*function\(xchain\)[\s\S]*already initialized/);
    assert.match(staking, /DEPLOY\|1\|<base64_code>\|500000\|<owner_address>\|50\|BURN/);
    assert.doesNotMatch(staking, /only the contract itself can slash/);
});

test('slash documentation distinguishes contract scope from caller authorization', () => {
    const files = [
        'protocol/contract-staking.md',
        'concepts/smart-contracts.md',
        'developer-guide/build-a-stakeable-contract.md',
        'developer-guide/smart-contract-development.md'
    ];
    for (const file of files) {
        const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
        assert.doesNotMatch(text, /Authorization is implicit/, file);
    }
});
