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
const SKIP = new Set(['node_modules', 'test']);

function markdownFiles(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (SKIP.has(entry.name) || entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) markdownFiles(full, out);
        else if (entry.name.endsWith('.md')) out.push(full);
    }
    return out;
}

function jsFences(file) {
    const text = fs.readFileSync(file, 'utf8');
    return [...text.matchAll(/```(?:js|javascript)\s*\n([\s\S]*?)```/g)].map((match) => ({
        file: path.relative(ROOT, file),
        code: match[1]
    }));
}

function methodBody(code, name) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const match = new RegExp('(?:' + escaped + '\\s*:\\s*function|' + escaped +
        ')\\s*\\(\\s*xchain\\s*\\)\\s*\\{').exec(code);
    if (!match) return null;
    const start = match.index + match[0].length;
    let depth = 1;
    for (let i = start; i < code.length; i++) {
        if (code[i] === '{') depth++;
        if (code[i] === '}' && --depth === 0) return code.slice(start, i);
    }
    return null;
}

test('documented callbacks verify the framework source', () => {
    const fences = markdownFiles(ROOT).flatMap(jsFences);
    const names = new Set();
    for (const { code } of fences) {
        for (const match of code.matchAll(/callbackMethod\s*:\s*['"]([A-Za-z0-9_$]+)['"]/g))
            names.add(match[1]);
        for (const match of code.matchAll(/attestation\.request\s*\([^,]+,[^,]+,\s*['"]([A-Za-z0-9_$]+)['"]/g))
            names.add(match[1]);
        for (const match of code.matchAll(/attestation\.request[\s\S]*?['"]([A-Za-z0-9_$]+)['"]\s*,\s*\[/g))
            names.add(match[1]);
    }
    const offenders = [];
    for (const fence of fences) for (const name of names) {
        const body = methodBody(fence.code, name);
        if (body === null) continue;
        const guarded = /getSourceAddress\(\)\s*===\s*xchain\.getContractAddress\(\)|getContractAddress\(\)\s*===\s*xchain\.getSourceAddress\(\)/.test(body);
        if (!guarded) offenders.push(fence.file + ' ' + name);
    }
    assert.deepEqual(offenders, [], 'unguarded documented callbacks:\n' + offenders.join('\n'));
});

test('callback pages say a callback method stays callable by any user EXECUTE', () => {
    const pages = [
        'protocol/actions/attest.md',
        'protocol/actions/execute.md',
        'protocol/actions/xcall.md',
        'protocol/actions/vote.md',
        'concepts/smart-contracts.md',
        'developer-guide/smart-contract-development.md'
    ];
    const missing = [];
    for (const page of pages) {
        const text = fs.readFileSync(path.join(ROOT, page), 'utf8');
        const callable = /user EXECUTE/.test(text);
        const check = /self-source|getSourceAddress\(\)\s*===\s*xchain\.getContractAddress\(\)/.test(text);
        if (!callable || !check) missing.push(page);
    }
    assert.deepEqual(missing, [], 'pages without the user-callable callback warning:\n' + missing.join('\n'));
});
