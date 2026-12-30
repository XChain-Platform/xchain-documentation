// Copyright © 2026 Dankest, LLC
// SPDX-License-Identifier: AGPL-3.0-or-later

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const rules = require('./helpers/wallet-request-field-rules.json');

const ROOT = path.resolve(__dirname, '..');
const reference = JSON.parse(fs.readFileSync(path.join(ROOT, 'protocol/json/wallet-requests.json'), 'utf8'));
const page = fs.readFileSync(path.join(ROOT, 'protocol/xchain-uri-scheme.md'), 'utf8');
const NOW = 1800000000000;
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const normalize = (field) => field.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase();

// Snapshot sources are recorded in the fixture. These checks cover request
// fields; wallet ownership, funding and PSBT signing require a wallet session.
function checkSchema(value, schema, label) {
    if (schema.type === 'object') assert.ok(record(value), `${label} must be an object`);
    if (schema.type === 'array') assert.ok(Array.isArray(value), `${label} must be an array`);
    if (schema.type === 'string') assert.equal(typeof value, 'string', `${label} must be a string`);
    if (schema.type === 'integer') assert.ok(Number.isSafeInteger(value), `${label} must be an integer`);
    if (schema.minimum !== undefined) assert.ok(value >= schema.minimum, `${label} is below minimum`);
    if (schema.maximum !== undefined) assert.ok(value <= schema.maximum, `${label} is above maximum`);
    if (schema.required) {
        for (const field of schema.required) assert.ok(Object.hasOwn(value, field), `${label}.${field} is required`);
    }
    if (schema.anyOf) {
        assert.ok(schema.anyOf.some((branch) => branch.required.every((field) => Object.hasOwn(value, field))),
            `${label} is missing a signing locator`);
    }
    if (schema.type === 'object') {
        for (const [field, item] of Object.entries(value)) {
            if (schema.additionalProperties === false) {
                assert.ok(Object.hasOwn(schema.properties, field), `${label}.${field} is unknown`);
            }
            if (Object.hasOwn(schema.properties || {}, field)) checkSchema(item, schema.properties[field], `${label}.${field}`);
        }
    }
    if (schema.type === 'array') {
        if (schema.minItems !== undefined) assert.ok(value.length >= schema.minItems, `${label} is empty`);
        value.forEach((item, index) => checkSchema(item, schema.items, `${label}[${index}]`));
    }
}

function checkRequest(request, now = NOW) {
    assert.ok(record(request), 'request must be an object');
    for (const key of Object.keys(request)) assert.ok(rules.envelopeKeys.includes(key), `unknown envelope key ${key}`);
    assert.equal(request.v, 1);
    assert.match(request.id, /^[A-Za-z0-9_-]{22}$/);
    assert.ok(Object.hasOwn(rules.methods, request.method), 'unknown method');
    assert.ok(Number.isSafeInteger(request.exp), 'exp must be epoch milliseconds');
    assert.ok(request.exp > now && request.exp <= now + rules.caps.expMaxMs, 'exp must be within ten minutes');
    const targets = ['return', 'callback'].filter((key) => Object.hasOwn(request, key)).map((key) => {
        const value = request[key];
        assert.equal(typeof value, 'string');
        assert.ok(value.length > 0 && value.length <= rules.caps.targetMaxChars);
        const target = new URL(value);
        assert.equal(target.protocol, 'https:');
        assert.ok(!target.username && !target.password && !value.includes('#'));
        return target;
    });
    assert.ok(targets.length > 0, 'a delivery target is required');
    assert.ok(targets.every((target) => target.origin === targets[0].origin), 'targets must share one origin');
    if (Object.hasOwn(request, 'state')) assert.equal(typeof request.state, 'string');
    if (Object.hasOwn(request, 'browser')) assert.ok(rules.browserValues.includes(request.browser));
    if (Object.hasOwn(request, 'app')) {
        assert.ok(record(request.app));
        assert.deepEqual(Object.keys(request.app), ['name']);
        assert.ok(typeof request.app.name === 'string' && request.app.name.length > 0);
    }
    checkSchema(request.params, rules.methods[request.method], request.method);
    if (request.method === 'login') {
        for (const field of ['appId', 'nonce']) {
            assert.ok(request.params[field].length > 0 && !request.params[field].includes('|'), `invalid ${field}`);
        }
    }
    if (request.method === 'signPsbt') {
        for (const entry of request.params.signingPaths) {
            const present = ['address', 'derivationPath'].filter((key) => typeof entry[key] === 'string' && entry[key].length > 0);
            assert.equal(present.length, 1, 'exactly one signing locator is required');
        }
    }
    if (request.method === 'signAction') {
        assert.equal(request.params.action, 'SEND', 'add field rules for any new sample action');
        const fields = Object.create(null);
        for (const [key, value] of Object.entries(request.params.params)) {
            const field = normalize(key);
            assert.ok(rules.send.fields.includes(field), `unknown SEND field ${key}`);
            assert.ok(!Object.hasOwn(fields, field), `duplicate SEND field ${field}`);
            fields[field] = value;
        }
        for (const field of rules.send.required) assert.ok(Object.hasOwn(fields, field), `SEND ${field} is required`);
        assert.ok(typeof fields.TICK === 'string' && fields.TICK.length > 0);
        assert.ok(typeof fields.DESTINATION === 'string' && fields.DESTINATION.length > 0);
        assert.match(String(fields.AMOUNT), /^\d+(?:\.\d+)?$/);
        assert.ok(Number(fields.AMOUNT) > 0);
        if (Object.hasOwn(fields, 'MEMO')) assert.doesNotMatch(fields.MEMO, /[|;]/);
    }
    const link = 'xchain:request?v=1&req=' + Buffer.from(JSON.stringify(request)).toString('base64url');
    const prefix = reference.link.webLinkPrefixes[1] + '?uri=';
    assert.ok(prefix.length + encodeURIComponent(link).length <= rules.caps.linkMaxChars);
}

function uriSamples(text) {
    const section = text.split('\n### request\n')[1]?.split('\n## Compatibility\n')[0];
    assert.ok(section, 'request reference section is missing');
    const decoded = [...section.matchAll(/```json\n([\s\S]*?)\n```/g)].map((match) => JSON.parse(match[1]));
    const links = [...section.matchAll(/`(xchain:request\?v=1&req=([A-Za-z0-9_-]+))`/g)];
    assert.ok(decoded.length > 0 && decoded.length === links.length, 'each link needs decoded JSON');
    links.forEach((match, index) => {
        const bytes = Buffer.from(match[2], 'base64url');
        assert.equal(bytes.toString('base64url'), match[2], 'payload must be canonical base64url');
        assert.deepEqual(JSON.parse(bytes.toString('utf8')), decoded[index], 'link and decoded JSON differ');
        checkRequest(decoded[index]);
    });
    return decoded;
}

test('the request reference covers every supported method', () => {
    assert.deepEqual(Object.keys(reference.methods).sort(), Object.keys(rules.methods).sort());
});

for (const [method, definition] of Object.entries(reference.methods)) {
    test(`${method} sample passes copied wallet field rules`, () => {
        assert.equal(definition.example.method, method);
        checkRequest(definition.example);
    });
}

test('login URI matches its decoded request and passes wallet field rules', () => {
    assert.match(page, new RegExp('`' + NOW + '` Unix epoch milliseconds'));
    uriSamples(page);
});

test('sample checks reject invalid method fields and envelope values', () => {
    const cases = [
        ['login', (r) => { r.params = { scope: 'account' }; }, /appId is required/],
        ['login', (r) => { r.params.scope = 'account'; }, /scope is unknown/],
        ['login', (r) => { r.id = '4f6a3d2c1b0e4978a5c6d7e8f9012345'; }, /match/],
        ['login', (r) => { r.exp = 1795321800; }, /ten minutes/],
        ['login', (r) => { r.exp = NOW + rules.caps.expMaxMs + 1; }, /ten minutes/],
        ['signMessage', (r) => { r.params.message = 42; }, /must be a string/],
        ['signAction', (r) => { r.params.params.quantity = 1250; delete r.params.params.amount; }, /unknown SEND field quantity/],
        ['signAction', (r) => { delete r.params.params.tick; }, /TICK is required/],
        ['signAction', (r) => { r.params.params.AMOUNT = 1; }, /duplicate SEND field/],
        ['signPsbt', (r) => { r.params.signingPaths = []; }, /empty/],
        ['signPsbt', (r) => { r.params.signingPaths[0].derivationPath = 'm/0'; }, /exactly one/],
    ];
    for (const [method, mutate, expected] of cases) {
        const request = structuredClone(reference.methods[method].example);
        mutate(request);
        assert.throws(() => checkRequest(request), expected);
    }
});

test('URI check detects drift between encoded and decoded requests', () => {
    const changed = page.replace('"nonce": "sample-login-nonce"', '"nonce": "different-nonce"');
    assert.notEqual(changed, page);
    assert.throws(() => uriSamples(changed), /link and decoded JSON differ/);
});
