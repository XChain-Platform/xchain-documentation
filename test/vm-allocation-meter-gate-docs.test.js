/*********************************************************************
 *
 * Copyright © 2025–2026 Dankest, LLC
 * Based on XChain Platform by Dankest, LLC – https://dankest.llc
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 ********************************************************************/

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const generator = require('../bin/generate-flag-days.js');

test('the VM allocation-meter gate row is generated from the registry', function () {
    const gate = generator.collectVmAllocationMeterGate();
    assert.deepStrictEqual(gate, {
        key: 'vm_allocation_meter_activation.VM_ALLOCATION_METER_ACTIVATION',
        mainnet: { BTC: 982200, LTC: 3238700, DOGE: 6519700 },
        testnet: { BTC: 168720, LTC: 5175540, DOGE: 68215100 },
        regtest: 0,
    });
    const section = generator.generate().split('## VM allocation-meter height gate')[1].split('\n## ')[0];
    assert.match(section, /pays for the\nmemory a value can take before the value is made/);
    assert.match(section, /heap limit is fixed at 512 MB under the gate/);
    assert.match(section, /past the first 65,536 characters \| 1 for each 4 characters/);
    assert.match(section, /together with the \[native-depth gate\][^;]*at the same height, and with the \[metered-size gate\][^;]*at that height or earlier/);
    assert.match(section, /\| `delete` \| 128 \|/);
    assert.match(section, /\| `new` \| 64, plus 1 for each argument/);
    assert.match(section, /uses `arguments` \| room for the arguments, plus 8, plus 1 for each parameter/);
    assert.match(section, /past the first 500 in one contract source \| 16 for each/);
    assert.match(section, /`globalThis\['__gas'\]` is `undefined`/);
    assert.match(section, /1 for each 4 characters, each joined part counting as 8 more/);
    assert.match(section, /VM_ALLOCATION_METER_ACTIVATION` \| BTC `982200`<br>LTC `3238700`<br>DOGE `6519700` \| BTC `168720`<br>LTC `5175540`<br>DOGE `68215100` \| `0` \|/);
});

test('the VM allocation-meter section prices the work of built-in steps and makes the wall clock a host fault', function () {
    const section = generator.generate().split('## VM allocation-meter height gate')[1].split('\n## ')[0];
    for (const text of ['1 for each 4,096 characters they can share', 'a quarter, plus 1 for each 1,024 entries', '300 / 400 / 900 more',
        'each group `Map.groupBy` looks up or adds included', '| Up to 6,144 | 1 for each 16, and at least 1 |', '| Each one past 6,144 | 14 more |',
        'source can pay is 835,584', 'at most 32 objects long', 'at most 64 links in all', 'still going after 120 seconds is a host fault'])
        assert.ok(section.includes(text), 'the section no longer says: ' + text);
});

test('the SDK pages name the calls that warn of the source price', function () {
    const read = (page) => fs.readFileSync(path.join(__dirname, '..', page), 'utf8');
    const checks = read('components/sdk/contracts.md').split('### `sdk.contracts.validate(sourceCode)`')[1].split('\n### ')[0];
    assert.ok(!/^- .*source-price/m.test(checks), 'validate() does not check the source price');
    assert.match(checks, /`sdk\.validateContract\(code, \{ allocationMeter: true \}\)`[^\n]*`sdk\.deploy`[^\n]*`source-price`/);
    assert.match(checks, /`allocation-syntax`/);
    const guide = read('developer-guide/smart-contract-development.md');
    assert.match(guide, /`sdk\.validateContract\(source, \{ allocationMeter: true \}\)`[^\n]*`source-price`/);
});

test('the contract pages publish the armed v1.0.13 heights and median gas change', function () {
    const read = (page) => fs.readFileSync(path.join(__dirname, '..', page), 'utf8');
    const heights = 'BTC mainnet 982200, LTC mainnet 3238700, DOGE mainnet 6519700, '
        + 'BTC testnet 168720, LTC testnet 5175540 and DOGE testnet 68215100';
    const activation = read('protocol/protocol-activation.md');
    for (const gate of ['RETURN_OVERSIZE_ACTIVATION', 'MATH_EXACT_ARITH_ACTIVATION']) {
        const start = activation.indexOf(`\`${gate}\``);
        assert.notStrictEqual(start, -1, `${gate} is missing from protocol activation`);
        assert.ok(activation.slice(start, start + 1200).includes(heights), `${gate} omits the public heights`);
    }
    const contracts = read('concepts/smart-contracts.md');
    assert.match(contracts, /mainnet at BTC 982200, LTC 3238700 and DOGE 6519700/);
    assert.match(contracts, /testnet at BTC 168720, LTC 5175540 and DOGE 68215100/);
    assert.ok(contracts.includes('contract calls cost about 1.5 times more gas at the median'));
});

test('the VM allocation-meter section names the syntax a contract may not use under the gate', function () {
    const section = generator.generate().split('## VM allocation-meter height gate')[1].split('\n## ')[0];
    assert.match(section, /default deny/);
    for (const form of ['super.x = v', 'super[expr]', '({ x: o.a } = s)', 'for (o.k in s)', 'new.target'])
        assert.ok(section.includes('`' + form + '`'), 'the section no longer names ' + form);
    assert.ok(section.includes('invalid: CODE_ENCODING (unsupported syntax under the allocation meter)'));
    assert.ok(section.includes('error: banned syntax: unsupported syntax under the allocation meter'));
    assert.match(section, /ends as `failed`/);
});

test('the generated page carries the allocation-meter section as committed', function () {
    const fs = require('node:fs');
    const path = require('node:path');
    const page = fs.readFileSync(path.join(__dirname, '..', 'protocol', 'flag-days.md'), 'utf8');
    const generated = generator.generate().split('## VM allocation-meter height gate')[1].split('\n## ')[0];
    const committed = page.split('## VM allocation-meter height gate')[1].split('\n## ')[0];
    assert.strictEqual(committed, generated);
});
