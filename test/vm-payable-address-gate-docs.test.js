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

test('the VM payable-address gate row is generated from the registry', function () {
    const gate = generator.collectVmPayableAddressGate();
    assert.deepStrictEqual(gate, {
        key: 'vm_payable_address_heights.VM_PAYABLE_ADDRESS_ACTIVATION',
        mainnet: { BTC: 982200, LTC: 3238700, DOGE: 6519700 },
        testnet: { BTC: 168720, LTC: 5175540, DOGE: 68215100 },
        regtest: 0,
    });
    const page = generator.generate();
    assert.match(page, /## VM payable-address height gate/);
    assert.match(page, /legacy address-shape validation while the method is absent/);
    assert.match(page, /VM_PAYABLE_ADDRESS_ACTIVATION` \| BTC `982200`<br>LTC `3238700`<br>DOGE `6519700` \| BTC `168720`<br>LTC `5175540`<br>DOGE `68215100` \| `0` \|/);
});
