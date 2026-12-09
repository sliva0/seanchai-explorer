// scripts/check-scopes.mjs: every interpreted rule the site marks a row with is one the export says holds there, and
// none it says holds is missing. The build runs it over the whole export; here, over the fixture's.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const fixture = 'tests/fixtures/export';
const baseRules = 'tests/fixtures/base-rules.json';
const check = (data, ...more) => spawnSync('node', ['scripts/check-scopes.mjs', data, ...more], { encoding: 'utf8' });

test("the fixture's rows hold the rules the export places on them, RFC 6733's from its cut in base-rules.json", () => {
  const run = check(fixture, baseRules);
  assert.equal(run.status, 0, run.stderr);
  assert.match(
    run.stdout,
    /^check-scopes: \d+ rule blocks on \d+ rows of 10 documents, each where the export says it holds\n$/,
  );
});

test('a rule shown where the export does not place it fails the check, naming the row and the block', async () => {
  // TS 29.329's UDR no longer says TS 29.328's blocks are on it, while base-rules.json still places them there.
  const data = await mkdtemp(path.join(tmpdir(), 'check-scopes-'));
  try {
    await cp(fixture, data, { recursive: true });
    const file = path.join(data, 'documents/29329-j10.json');
    const doc = JSON.parse(await readFile(file, 'utf8'));
    const udr = doc.blocks.find(block => block.type === 'Message' && block.abbreviation === 'UDR');
    assert.ok(udr.constrained_by?.length);
    udr.constrained_by = [];
    await writeFile(file, JSON.stringify(doc));
    const run = check(data, baseRules);
    assert.equal(run.status, 1);
    assert.match(run.stderr, /^\d+ rows whose interpreted rules are not where the export says they hold:\n/);
    assert.match(run.stderr, /\n {2}29329-j10:\d+ shows 29328-j20:\d+ \([\w-]+\), which does not hold there\n/);
  } finally {
    await rm(data, { recursive: true, force: true });
  }
});
