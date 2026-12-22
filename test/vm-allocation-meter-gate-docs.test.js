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
const { test } = require('node:test');
const generator = require('../bin/generate-flag-days.js');

test('the VM allocation-meter gate row is generated from the registry', function () {
    const gate = generator.collectVmAllocationMeterGate();
    assert.deepStrictEqual(gate, {
        key: 'vm_allocation_meter_activation.VM_ALLOCATION_METER_ACTIVATION',
        mainnet: 'UNARMED',
        testnet: 'UNARMED',
        regtest: 0,
    });
    const section = generator.generate().split('## VM allocation-meter height gate')[1].split('\n## ')[0];
    assert.match(section, /pays for the\nmemory a value can take before the value is made/);
    assert.match(section, /heap limit is fixed at 112 MB under the gate/);
    assert.match(section, /VM_ALLOCATION_METER_ACTIVATION` \| UNARMED \| UNARMED \| `0` \|/);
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
