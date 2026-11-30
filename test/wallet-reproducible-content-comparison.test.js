/*********************************************************************
 *
 * Copyright © 2025–2026 Dankest, LLC
 * Based on XChain Platform by Dankest, LLC – https://dankest.llc
 *
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * This file is part of XChain Platform. Licensed under the GNU Affero
 * General Public License v3.0 or later; see LICENSE.md.
 *
 *********************************************************************/

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const childProcess = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const page = fs.readFileSync(path.join(
  __dirname, '..', 'components', 'wallet', 'reproducible-builds.md'
), 'utf8');

function section(start, end) {
  const from = page.indexOf(start);
  const to = page.indexOf(end, from + start.length);
  assert.notEqual(from, -1, `missing section ${start}`);
  assert.notEqual(to, -1, `missing section boundary ${end}`);
  return page.slice(from, to);
}

function hasContentComparison(text, artifact, extractDir) {
  return text.includes(`grep '${artifact}' | sha256sum -c -`)
    && text.includes(`mkdir ${extractDir}`)
    && text.includes(`find ${extractDir} -type f -print0`)
    && text.includes('| LC_ALL=C sort -z | xargs -0 sha256sum')
    && text.includes(`sed 's#  ${extractDir}/#  ./#'`)
    && text.includes('diff official-')
    && !text.includes('Diff it against the official manifest published with the release tag.');
}

test('extension verification checks the zip before comparing unpacked content', () => {
  const text = section('## Extension', '## Web');
  assert.ok(hasContentComparison(text, 'xchain-wallet-extension-', 'official-extension'));
  assert.match(text, /unzip -q xchain-wallet-extension-/);
});

test('web verification checks the tarball before comparing unpacked content', () => {
  const text = section('## Web', '## Comparing against');
  assert.ok(hasContentComparison(text, 'xchain-wallet-web-', 'official-web'));
  assert.match(text, /tar -xzf xchain-wallet-web-/);
});

test('the content-comparison guard rejects the old direct-manifest instruction', () => {
  const text = section('## Web', '## Comparing against');
  const broken = text.replace(
    'diff official-web-files.txt verify-out/RELEASE_HASHES.txt',
    'Diff it against the official manifest published with the release tag.'
  );
  assert.equal(hasContentComparison(broken, 'xchain-wallet-web-', 'official-web'), false);
});

test('the content-comparison guard rejects locale-dependent ordering', () => {
  const text = section('## Web', '## Comparing against');
  const broken = text.replace('LC_ALL=C sort -z', 'sort -z');
  assert.equal(hasContentComparison(broken, 'xchain-wallet-web-', 'official-web'), false);
});

function writeFixture(root, entries) {
  for (const [relative, content] of entries) {
    const target = path.join(root, relative);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
}

function contentManifest(root) {
  const command = 'find "$1" -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum'
    + ' | sed "s#  $1/#  ./#"';
  const result = childProcess.spawnSync('/bin/bash', ['-c', command, 'manifest', root], {
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

test('content recipe compares mixed-case fixture trees in byte order', () => {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'wallet-content-manifest-'));
  const first = path.join(scratch, 'first');
  const second = path.join(scratch, 'second');
  const files = [
    ['.well-known/state.json', '{}'],
    ['assets/Zebra.js', 'upper'],
    ['assets/alpha.js', 'lower'],
    ['sounds/LICENSE.txt', 'license'],
    ['sounds/README.md', 'readme'],
    ['sounds/alert.mp3', 'audio'],
  ];
  writeFixture(first, files);
  writeFixture(second, [...files].reverse());

  const expected = contentManifest(first);
  assert.equal(contentManifest(second), expected);

  fs.writeFileSync(path.join(second, 'sounds', 'alert.mp3'), 'changed');
  assert.notEqual(contentManifest(second), expected);
});
