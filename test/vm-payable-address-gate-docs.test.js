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
        mainnet: { BTC: 982272, LTC: 3238988, DOGE: 6520420 },
        testnet: { BTC: 169121, LTC: 5206175, DOGE: 68219171 },
        regtest: 0,
    });
    const page = generator.generate();
    assert.match(page, /## VM payable-address height gate/);
    assert.match(page, /legacy address-shape validation while the method is absent/);
    assert.match(page, /VM_PAYABLE_ADDRESS_ACTIVATION` \| BTC `982272`<br>LTC `3238988`<br>DOGE `6520420` \| BTC `169121`<br>LTC `5206175`<br>DOGE `68219171` \| `0` \|/);
});
