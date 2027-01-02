#!/usr/bin/env node
// Copyright (c) 2026 Dankest, LLC
// SPDX-License-Identifier: AGPL-3.0-or-later

'use strict';

const fs = require('node:fs');
const { assertReleaseReady, assertRegistryParity, RULES } = require('../lib/january_release.js');
const { generate, collectJanuaryReleaseHeightGates, INDEXER_SRC, OUTPUT } = require('./generate-flag-days.js');

function checkRelease() {
    assertReleaseReady();
    assertRegistryParity(collectJanuaryReleaseHeightGates(INDEXER_SRC, RULES));
    // Require the committed page to match the source before release publication.
    if (fs.readFileSync(OUTPUT, 'utf8') !== generate()) throw new Error('flag-days.md is stale; regenerate it');
    console.log('January release start blocks, generated pages and indexer parity are ready');
}

try {
    checkRelease();
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
