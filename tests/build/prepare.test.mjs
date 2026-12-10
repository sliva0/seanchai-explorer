// Runs prepare over a copy of the fixture export; overwrites public/data and public/syntax.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { chmod, cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';
import { checkout, downloads, pinText, releaseArgs, seanchaiWays } from '../../scripts/seanchai.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const site = path.join(root, 'public/syntax/dad.tmLanguage.json');
const fallback = path.join(root, 'syntax/dad.tmLanguage.json');
const fixture = fileURLToPath(new URL('../fixtures/export/', import.meta.url));
const standIn = fileURLToPath(new URL('../fixtures/plugin/seanchai_diameter.lua', import.meta.url));
const plugin = path.join(root, 'public/plugin/seanchai_diameter.lua');

function run(env) {
  return spawnSync('node', ['scripts/prepare.mjs'], { cwd: root, encoding: 'utf8', env: { ...process.env, ...env } });
}

function prepare(exported) {
  const result = run({ SEANCHAI_EXPORT: exported, SEANCHAI_PLUGIN: standIn });
  assert.equal(result.status, 0, result.stderr);
}

test("prepare uses the export's grammar, the fallback when it has none, and leaves the fallback alone", async () => {
  const committed = await readFile(fallback);
  const exported = await mkdtemp(path.join(tmpdir(), 'seanchai-export-'));
  const grammar = path.join(exported, 'syntax/dad.tmLanguage.json');
  try {
    await cp(fileURLToPath(new URL('../fixtures/export/', import.meta.url)), exported, { recursive: true });
    await writeFile(grammar, '{"scopeName":"source.exported"}\n');
    prepare(exported);
    assert.equal(await readFile(site, 'utf8'), '{"scopeName":"source.exported"}\n');
    assert.deepEqual(await readFile(fallback), committed);

    await rm(path.dirname(grammar), { recursive: true });
    prepare(exported);
    assert.deepEqual(await readFile(site), committed);
    assert.deepEqual(await readFile(fallback), committed);
  } finally {
    await rm(exported, { recursive: true, force: true });
  }
});

test("prepare keeps the export's command index, and derives the element index from its blocks' described_by, the table index from their ; Table: and the index of rules on every answer or request", async () => {
  const exported = fileURLToPath(new URL('../fixtures/export/', import.meta.url));
  prepare(exported);
  const read = async (directory, file) => JSON.parse(await readFile(path.join(directory, file), 'utf8'));
  assert.deepEqual(await read(path.join(root, 'public/data'), 'commands.json'), await read(exported, 'commands.json'));
  const elements = await read(path.join(root, 'public/data'), 'elements.json');
  assert.equal(elements.schema_version, 3);
  assert.deepEqual(
    elements.tables.find(table => table.document === '29328-j20' && table.command === 'User-Data-Request').message,
    { document: '29329-j10', section: '6.1.1', name: 'User-Data-Request', line: 10, ordinal: 0 },
  );
  const tables = await read(path.join(root, 'public/data'), 'tables.json');
  assert.equal(tables.schema_version, 3);
  assert.deepEqual(tables.tables['29328-j20']['6.1.1.2'], { line: 38, section: '6.1.1' }, "each document's tables");
  const { companions, documents, ...rest } = await read(path.join(root, 'public/data'), 'base-rules.json');
  assert.deepEqual(
    rest,
    { schema_version: 3, bases: {}, within: {} },
    'the rules on every answer of the bases: the fixture holds none of the documents its own are built on',
  );
  const fixture = await read(exported, 'documents/29329-j10.json');
  const named = [...new Set(fixture.blocks.flatMap(block => (block.constrained_by ?? []).map(held => held.line)))];
  assert.equal(named.length, 50);
  assert.deepEqual(
    companions,
    { '29329-j10': [{ document: '29328-j20', blocks: named }] },
    "TS 29.328's blocks on TS 29.329's commands, as its Message blocks' constrained_by first names them",
  );
  assert.deepEqual(Object.keys(documents), ['29328-j20'], 'held with their lines');
  assert.deepEqual(
    documents['29328-j20'].blocks.map(block => block.line),
    named.toSorted((a, b) => a - b),
    'in file order',
  );
});

test('prepare refuses an export of another schema than the one the site reads, or one without commands.json', async () => {
  const exported = await mkdtemp(path.join(tmpdir(), 'seanchai-export-'));
  try {
    await cp(fixture, exported, { recursive: true });
    const index = JSON.parse(await readFile(path.join(exported, 'index.json'), 'utf8'));
    await writeFile(path.join(exported, 'index.json'), JSON.stringify({ ...index, schema_version: 2 }));
    const old = run({ SEANCHAI_EXPORT: exported, SEANCHAI_PLUGIN: standIn });
    assert.notEqual(old.status, 0);
    assert.match(old.stderr, /Export schema 2, and the site reads schema 3 only/);
    await writeFile(path.join(exported, 'index.json'), JSON.stringify(index));
    await rm(path.join(exported, 'commands.json'));
    const none = run({ SEANCHAI_EXPORT: exported, SEANCHAI_PLUGIN: standIn });
    assert.notEqual(none.status, 0);
    assert.match(none.stderr, /The export has no commands\.json/);
  } finally {
    await rm(exported, { recursive: true, force: true });
  }
});

/**
 * A `uv` standing in for the checkout's `seanchai`, as old as one without the plugin's command: its export copies the
 * fixture, its help runs, and `wireshark-plugin` is no command of it.
 */
async function oldSeanchai(directory) {
  const bin = path.join(directory, 'bin');
  await mkdir(bin);
  const uv = path.join(bin, 'uv');
  await writeFile(
    uv,
    `#!/bin/sh
case "$5" in
  export) cp -r '${fixture}.' "$7" ;;
  wireshark-plugin) echo "error: No such command 'wireshark-plugin'." >&2; exit 2 ;;
esac
`,
  );
  await chmod(uv, 0o755);
  // Its export, not one the environment names or the pinned release's, and no plugin made already.
  return {
    SEANCHAI_ROOT: directory,
    PATH: `${bin}${path.delimiter}${process.env.PATH}`,
    SEANCHAI_EXPORT: '',
    SEANCHAI_PLUGIN: '',
    SEANCHAI_PINNED: '',
  };
}

test('prepare ships SEANCHAI_PLUGIN as it is', async () => {
  prepare(fixture);
  assert.deepEqual(await readFile(plugin), await readFile(standIn));
});

test('a seanchai too old for the plugin fails a build it exported for, and not one from SEANCHAI_EXPORT', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'seanchai-old-'));
  try {
    const env = await oldSeanchai(directory);
    const failed = run(env);
    assert.notEqual(failed.status, 0);
    assert.match(failed.stderr, /Cannot make the Wireshark plugin: this seanchai has no wireshark-plugin command/);
    assert.ok(!existsSync(plugin));

    const exported = run({ ...env, SEANCHAI_EXPORT: fixture });
    assert.equal(exported.status, 0, exported.stderr);
    assert.match(
      exported.stderr,
      /Building without the Wireshark plugin: this seanchai has no wireshark-plugin command/,
    );
    assert.ok(!existsSync(plugin));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

/**
 * A `uvx` standing in for the pinned release: it says what it was asked on stderr, and exports `exported`, the fixture
 * unless given another.
 */
async function pinnedStandIn(directory, exported = fixture) {
  const bin = path.join(directory, 'bin');
  await mkdir(bin, { recursive: true });
  const uvx = path.join(bin, 'uvx');
  await writeFile(
    uvx,
    `#!/bin/sh
echo "uvx $*" >&2
case "$6" in
  export) cp -r '${path.join(exported, '.')}' "$8" ;;
  wireshark-plugin) cp '${standIn}' "$8" ;;
esac
`,
  );
  await chmod(uvx, 0o755);
  return {
    SEANCHAI_PINNED: '1',
    PATH: `${bin}${path.delimiter}${process.env.PATH}`,
    SEANCHAI_EXPORT: '',
    SEANCHAI_PLUGIN: '',
  };
}

const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('a plain build runs the pin, even inside a checkout; SEANCHAI_ROOT or SEANCHAI_ON_PATH runs another, and SEANCHAI_PINNED the pin over both', () => {
  const ways = env => seanchaiWays(['export'], { env }).map(way => [way.command, way.pinned === true, way.args.at(-1)]);
  const pin = [['uvx', true, 'export']];
  assert.deepEqual(ways({}), pin, 'neither the checkout this repository is in nor a seanchai on PATH');
  const checkout = seanchaiWays(['export'], { env: { SEANCHAI_ROOT: '/work/seanchai' } });
  assert.deepEqual(
    checkout.map(way => [way.command, way.args.slice(0, 3), way.cwd]),
    [['uv', ['run', '--project', '/work/seanchai'], '/work/seanchai']],
  );
  assert.deepEqual(ways({ SEANCHAI_ON_PATH: '1' }), [['seanchai', false, 'export']]);
  assert.deepEqual(ways({ SEANCHAI_ROOT: '/work/seanchai', SEANCHAI_ON_PATH: '1', SEANCHAI_PINNED: '1' }), pin);
});

test(
  "npm run sources downloads into this repository's specifications/, never a checkout's",
  { skip: Boolean(process.env.SEANCHAI_SPECIFICATIONS) },
  () => {
    assert.equal(downloads, path.join(root, 'specifications'));
    if (checkout) assert.ok(!downloads.startsWith(path.join(checkout, 'specifications')));
  },
);

test('a pin of versions runs them from PyPI, and a pin of a commit runs its two packages from the repository', () => {
  const versions = { seanchai: '0.3.0', 'seanchai-corpus': '2027.01.01' };
  assert.deepEqual(releaseArgs('corpus,extract', versions), [
    '--from',
    'seanchai[corpus,extract]==0.3.0',
    '--with',
    'seanchai-corpus==2027.01.01',
    'seanchai',
  ]);
  const commit = { ...versions, repository: 'https://example.org/seanchai', commit: 'abc123' };
  assert.deepEqual(releaseArgs('corpus', commit), [
    '--from',
    'seanchai[corpus] @ git+https://example.org/seanchai@abc123',
    '--with',
    'seanchai-corpus @ git+https://example.org/seanchai@abc123#subdirectory=packages/seanchai-corpus',
    'seanchai',
  ]);
});

test('SEANCHAI_PINNED runs the release seanchai-release.json pins, and a build fails where it exports other versions', async () => {
  const pin = JSON.parse(await readFile(path.join(root, 'seanchai-release.json'), 'utf8'));
  const index = JSON.parse(await readFile(path.join(fixture, 'index.json'), 'utf8'));
  const directory = await mkdtemp(path.join(tmpdir(), 'seanchai-pinned-'));
  try {
    /** The fixture as an export naming `versions`. */
    const exporting = async (name, versions) => {
      const copy = path.join(directory, name);
      await cp(fixture, copy, { recursive: true });
      await writeFile(path.join(copy, 'index.json'), JSON.stringify({ ...index, ...versions }));
      return copy;
    };
    const pinned = await exporting('pinned', {
      seanchai_version: pin.seanchai,
      corpus_version: pin['seanchai-corpus'],
    });
    const result = run(await pinnedStandIn(path.join(directory, 'one'), pinned));
    assert.match(result.stderr, new RegExp(escaped(`uvx ${releaseArgs('corpus', pin).join(' ')} export`)));
    assert.equal(result.status, 0, result.stderr);

    const other = await exporting('other', { seanchai_version: pin.seanchai, corpus_version: '1999.01.01' });
    const failed = run(await pinnedStandIn(path.join(directory, 'two'), other));
    assert.notEqual(failed.status, 0);
    assert.match(
      failed.stderr,
      new RegExp(
        escaped(
          `The release pinned in seanchai-release.json, ${pinText(pin)}, exported seanchai ${pin.seanchai}, corpus 1999.01.01`,
        ),
      ),
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('a build refuses SEANCHAI_PLUGIN made by another seanchai or corpus than the export, or naming none', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'seanchai-plugin-'));
  try {
    const text = await readFile(standIn, 'utf8');
    const other = path.join(directory, 'other.lua');
    await writeFile(other, text.replace(/corpus \S+$/m, 'corpus 1999.01.01'));
    const failed = run({ SEANCHAI_EXPORT: fixture, SEANCHAI_PLUGIN: other });
    assert.notEqual(failed.status, 0);
    assert.match(
      failed.stderr,
      /was made by seanchai \S+, corpus 1999\.01\.01, and the export by seanchai \S+, corpus /,
    );
    const unsaid = path.join(directory, 'unsaid.lua');
    await writeFile(unsaid, text.replace(/^-- seanchai:versions .*\n/m, ''));
    const none = run({ SEANCHAI_EXPORT: fixture, SEANCHAI_PLUGIN: unsaid });
    assert.notEqual(none.status, 0);
    assert.match(none.stderr, /names no versions/);
    prepare(fixture);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('a build refuses SEANCHAI_PLUGIN whose fields, expert info fields or reasons a rule is not checked are not those the page lists', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'seanchai-plugin-'));
  try {
    const text = await readFile(standIn, 'utf8');
    const older = path.join(directory, 'older.lua');
    await writeFile(older, text.replace(/ "codec",/, ''));
    const failed = run({ SEANCHAI_EXPORT: fixture, SEANCHAI_PLUGIN: older });
    assert.notEqual(failed.status, 0);
    assert.match(failed.stderr, /The Wireshark plugin is not the one the Wireshark page describes: its reasons are /);
    const fieldless = path.join(directory, 'fieldless.lua');
    await writeFile(fieldless, text.replace(/^local reason = .*\n/m, ''));
    const none = run({ SEANCHAI_EXPORT: fixture, SEANCHAI_PLUGIN: fieldless });
    assert.notEqual(none.status, 0);
    assert.match(none.stderr, /it has no seanchai\.unchecked\.reason field/);
    // As the plugin of seanchai 984b6f8, before its notes on flag cells held by precedence.
    const unpreferred = path.join(directory, 'unpreferred.lua');
    await writeFile(unpreferred, text.replace(/^ {2}ProtoExpert\.new\("seanchai\.flag_preferred".*\n/m, ''));
    const refused = run({ SEANCHAI_EXPORT: fixture, SEANCHAI_PLUGIN: unpreferred });
    assert.notEqual(refused.status, 0);
    assert.match(refused.stderr, /it has no seanchai\.flag_preferred field/);
    // The fields the findings table's filters read, which the page lists folded as the rest.
    const unfiltered = path.join(directory, 'unfiltered.lua');
    await writeFile(unfiltered, text.replace(/^local other_reading = .*\n/m, ''));
    const unread = run({ SEANCHAI_EXPORT: fixture, SEANCHAI_PLUGIN: unfiltered });
    assert.notEqual(unread.status, 0);
    assert.match(unread.stderr, /it has no seanchai\.other_reading field/);
    prepare(fixture);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

const ALIASES = '["http://abcdef:9001/seanchai", "http://172.28.2.3:9001/seanchai"]';
const markedLine = text => text.match(/^local EXPLORER = "([^"\\]*)" -- seanchai:explorer$/m)?.[1];

test("SEANCHAI_EXPLORER_URLS's first address is the plugin's, in the file the build serves, and all are the site's own", async () => {
  const out = await mkdtemp(path.join(tmpdir(), 'seanchai-explorer-'));
  try {
    const env = {
      SEANCHAI_EXPORT: fixture,
      SEANCHAI_PLUGIN: standIn,
      SEANCHAI_EXPLORER_URLS: ALIASES,
      SEANCHAI_UNLINKED: '',
    };
    const prepared = run(env);
    assert.equal(prepared.status, 0, prepared.stderr);
    assert.equal(markedLine(await readFile(plugin, 'utf8')), 'http://abcdef:9001/seanchai/');
    const built = spawnSync('npx', ['vite', 'build', '--outDir', out, '--logLevel', 'error'], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, ...env },
    });
    assert.equal(built.status, 0, built.stderr);
    assert.equal(
      markedLine(await readFile(path.join(out, 'plugin/seanchai_diameter.lua'), 'utf8')),
      'http://abcdef:9001/seanchai/',
      'the file served',
    );
    const chunks = await Promise.all(
      (await readdir(path.join(out, 'assets')))
        .filter(file => file.endsWith('.js'))
        .map(file => readFile(path.join(out, 'assets', file), 'utf8')),
    );
    assert.ok(
      chunks.some(chunk =>
        /\[(["`])http:\/\/abcdef:9001\/seanchai\/\1,\1http:\/\/172\.28\.2\.3:9001\/seanchai\/\1\]/.test(chunk),
      ),
      "the site's own addresses, for its Wireshark page",
    );
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test('a build passes the first address to seanchai wireshark-plugin, and refuses a value that is no list of addresses', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'seanchai-explorer-'));
  try {
    const pin = JSON.parse(await readFile(path.join(root, 'seanchai-release.json'), 'utf8'));
    const index = JSON.parse(await readFile(path.join(fixture, 'index.json'), 'utf8'));
    const pinned = path.join(directory, 'pinned');
    await cp(fixture, pinned, { recursive: true });
    await writeFile(
      path.join(pinned, 'index.json'),
      JSON.stringify({ ...index, seanchai_version: pin.seanchai, corpus_version: pin['seanchai-corpus'] }),
    );
    const env = await pinnedStandIn(path.join(directory, 'one'), pinned);
    const result = run({ ...env, SEANCHAI_EXPLORER_URLS: ALIASES, SEANCHAI_UNLINKED: '' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stderr, /seanchai wireshark-plugin -o \S+ --explorer http:\/\/abcdef:9001\/seanchai\/\n/);
    const plain = run({ ...env, SEANCHAI_EXPLORER_URLS: '', SEANCHAI_UNLINKED: '1' });
    assert.equal(plain.status, 0, plain.stderr);
    assert.match(
      plain.stderr,
      /seanchai wireshark-plugin -o \S+\n/,
      "none asked for, seanchai's default, unlinked too",
    );
    assert.equal(markedLine(await readFile(plugin, 'utf8')), markedLine(await readFile(standIn, 'utf8')));
    for (const [value, said] of [
      ['ftp://host/', /SEANCHAI_EXPLORER_URLS "ftp:\/\/host\/" cannot be the site's addresses: no http or https URL/],
      ['["https://a.example/", "https://b.example/?x"]', /a query or a fragment.* in "https:\/\/b\.example\/\?x"/],
      ['https://a.example/ https://b.example/', /list them as a JSON array/],
      ['[]', /neither a JSON array of URLs/],
    ]) {
      const refused = run({ SEANCHAI_EXPORT: fixture, SEANCHAI_PLUGIN: standIn, SEANCHAI_EXPLORER_URLS: value });
      assert.notEqual(refused.status, 0, value);
      assert.match(refused.stderr, said, value);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
    prepare(fixture);
  }
});

test("the unlinked check lets the public site stand on the plugin's one marked line, and nowhere else", async () => {
  const dist = await mkdtemp(path.join(tmpdir(), 'seanchai-unlinked-'));
  const check = () =>
    spawnSync('node', ['scripts/check-unlinked.mjs', '--always', dist], { cwd: root, encoding: 'utf8' });
  try {
    const text = await readFile(standIn, 'utf8');
    await mkdir(path.join(dist, 'plugin'), { recursive: true });
    await mkdir(path.join(dist, 'assets'), { recursive: true });
    await writeFile(path.join(dist, 'assets/main.js'), 'console.log("site")\n');
    await writeFile(path.join(dist, 'plugin/seanchai_diameter.lua'), text);
    assert.match(text, /^local EXPLORER = "https:\/\/sliva0\.github\.io\/seanchai-explorer\/" -- seanchai:explorer$/m);
    assert.equal(check().status, 0, check().stderr);
    await writeFile(path.join(dist, 'plugin/seanchai_diameter.lua'), `${text}-- see https://sliva0.github.io/x\n`);
    assert.match(check().stderr, /plugin\/seanchai_diameter\.lua: github\.io/, 'another line of the plugin');
    const line = text.match(/^local EXPLORER = .*$/m)[0];
    await writeFile(path.join(dist, 'plugin/seanchai_diameter.lua'), text.replace(line, `${line}\n${line}`));
    assert.notEqual(check().status, 0, 'a second marked line');
    await writeFile(path.join(dist, 'plugin/seanchai_diameter.lua'), text);
    await writeFile(
      path.join(dist, 'assets/main.js'),
      'const own = ["https://sliva0.github.io/seanchai-explorer/"];\n',
    );
    assert.match(check().stderr, /assets\/main\.js: github\.io/, 'a chunk spelling it');
  } finally {
    await rm(dist, { recursive: true, force: true });
  }
});
