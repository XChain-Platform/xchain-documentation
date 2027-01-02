/*********************************************************************
 *
 * Copyright © 2025–2026 Dankest, LLC
 * Based on XChain Platform by Dankest, LLC – https://dankest.llc
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * This file is part of XChain Platform. Licensed under the GNU Affero
 * General Public License v3.0 or later; see LICENSE.md. A commercial
 * license (without AGPL source-disclosure terms) is available -
 * contact legal@dankest.llc.
 *
 **********************************************************************
 *
 * Hold the reserved names on the tokens page equal to the canonical list
 *
 ********************************************************************/

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { RESERVED_FUTURE_ROOTS } = require('../protocol/constants.js');

test('the tokens page lists every reserved chain name and no other', () => {
    const page = fs.readFileSync(path.join(__dirname, '../concepts/tokens.md'), 'utf8');
    const part = page.split('### Names held for other blockchains')[1].split('### Other names that are refused')[0];
    const listed = part.split('\n').filter(line => line.startsWith('| `')).join('').match(/`[A-Z]+`/g).map(name => name.slice(1, -1));
    assert.deepStrictEqual(listed, [...RESERVED_FUTURE_ROOTS].sort());
});
