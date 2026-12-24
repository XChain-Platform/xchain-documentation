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

const HEADING = '## VM native-depth height gate';
const sectionOf = (page, heading = HEADING) => page.split(heading)[1].split('\n## ')[0];

test('the VM native-depth gate row is generated from the registry', function () {
    assert.deepStrictEqual(generator.collectVmNativeDepthGate(), {
        key: 'vm_native_depth_activation.VM_NATIVE_DEPTH_ACTIVATION',
        mainnet: { BTC: 982200, LTC: 3238700, DOGE: 6519700 },
        testnet: { BTC: 168720, LTC: 5175540, DOGE: 68215100 },
        regtest: 0,
    });
    assert.match(sectionOf(generator.generate()), /VM_NATIVE_DEPTH_ACTIVATION` \| BTC `982200`<br>LTC `3238700`<br>DOGE `6519700` \| BTC `168720`<br>LTC `5175540`<br>DOGE `68215100` \| `0` \|/);
});

test('the VM native-depth section names each limit and the fault', function () {
    const section = sectionOf(generator.generate());
    for (const text of ['may nest 256 levels', 'budget of 528 levels', 'Each running thing takes one level', 'at most 64 times', 'in the right side of `*` or `-=`', 'a level for each link plus one', 'with a 64 MB stack, of which the engine may use 56 MB', 'host fault and gives no result', 'ends in an error the VM wrapper builds',
        'native-stack, host-call bound and',
        '`out_of_stack: maximum call depth exceeded`', 'start together, at one height', 'starts at that height or earlier, on purpose', 'refuses to load', 'runs\n  the parameter list once'])
        assert.ok(section.includes(text), 'the section no longer says: ' + text);
});

test('the metered size limit has its row, its limits and its error on the page', function () {
    const HEAD = '## VM metered-size height gate';
    assert.deepStrictEqual(generator.collectVmMeteredSizeLimitGate(), {
        key: 'metered_size_limit_heights.METERED_SIZE_LIMIT_ACTIVATION',
        mainnet: { BTC: 982200, LTC: 3238700, DOGE: 6519700 },
        testnet: { BTC: 168720, LTC: 5175540, DOGE: 68215100 }, regtest: 0 });
    const section = sectionOf(generator.generate(), HEAD);
    for (const text of ['`error: contract too large to run once metered`', '1,048,576 characters', '1,048,527 at 8 MB',
        'before it compiles anything', 'earlier than the allocation-meter and native-depth gates, on purpose, and never later', 'METERED_SIZE_LIMIT_ACTIVATION` | BTC `982200`<br>LTC `3238700`<br>DOGE `6519700` | BTC `168720`<br>LTC `5175540`<br>DOGE `68215100` | `0` |'])
        assert.ok(section.includes(text), 'the section no longer says: ' + text);
    const page = fs.readFileSync(path.join(__dirname, '..', 'protocol', 'flag-days.md'), 'utf8');
    assert.strictEqual(sectionOf(page, HEAD), section);
});

test('the generated page carries the native-depth section as committed', function () {
    const page = fs.readFileSync(path.join(__dirname, '..', 'protocol', 'flag-days.md'), 'utf8');
    assert.strictEqual(sectionOf(page), sectionOf(generator.generate()));
});
