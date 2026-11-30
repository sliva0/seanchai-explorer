// Regenerates tests/fixtures/export, tests/fixtures/base-rules.json and the fallback grammar from a real export:
// node scripts/make-fixture.mjs [export-dir]
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { baseRuleIndex } from '../src/base-rules.ts';

const documents = [
  '29061-6f0',
  '29109-j00',
  '29153-j00',
  '29217-j00',
  '29272-j60',
  '29273-j20',
  '29283-j00',
  '29328-j20',
  '29329-j10',
  'rfc7944',
];
const from = path.resolve(process.argv[2] ?? 'public/data');
const to = fileURLToPath(new URL('../tests/fixtures/export/', import.meta.url));
const read = async file => JSON.parse(await readFile(path.join(from, file), 'utf8'));
const write = (file, data) => writeFile(path.join(to, file), `${JSON.stringify(data)}\n`);
const wanted = new Set(documents);

const index = await read('index.json');
const search = await read('search.json');
if (index.mode !== 'public') throw new Error('The fixture is made from a public export');
await rm(to, { recursive: true, force: true });
await mkdir(path.join(to, 'documents'), { recursive: true });
await mkdir(path.join(to, 'sources'), { recursive: true });
await write('index.json', { ...index, documents: index.documents.filter(doc => wanted.has(doc.id)) });
await write('search.json', {
  ...search,
  entries: search.entries.filter(entry => wanted.has(entry.document)),
  mentions: search.mentions.filter(mention => wanted.has(mention.document)),
});
// Every application's name stays: it is what the corpus's registries print, and a popup may name any.
const commands = await read('commands.json');
await write('commands.json', {
  ...commands,
  commands: commands.commands.filter(command => wanted.has(command.document)),
  registry: commands.registry.filter(row => wanted.has(row.document)),
});
await cp(path.join(from, 'schema.json'), path.join(to, 'schema.json'));
await cp(path.join(from, 'syntax'), path.join(to, 'syntax'), { recursive: true });
await cp(
  path.join(from, 'syntax/dad.tmLanguage.json'),
  fileURLToPath(new URL('../syntax/dad.tmLanguage.json', import.meta.url)),
);
// The rules on every answer or request of the documents the fixture's are built on, the blocks their kin write within
// the grouped AVPs they print, and their companions' on their commands, which prepare derives from the whole export:
// the fixture holds few of those documents, so the tests serve this cut of it where they ask for it.
const baseRules = existsSync(path.join(from, 'base-rules.json'))
  ? await read('base-rules.json')
  : baseRuleIndex(
      await Promise.all(index.documents.map(async doc => ({ ...(await read(doc.path)), id: doc.id }))),
      index.schema_version,
    );
const bases = Object.fromEntries(Object.entries(baseRules.bases).filter(([id]) => wanted.has(id)));
const within = Object.fromEntries(Object.entries(baseRules.within).filter(([id]) => wanted.has(id)));
const companions = Object.fromEntries(Object.entries(baseRules.companions).filter(([id]) => wanted.has(id)));
const reached = new Set([
  ...Object.values(bases).flat(),
  ...Object.values(within).flatMap(avps => Object.values(avps).flatMap(kin => kin.map(held => held.document))),
  ...Object.values(companions).flatMap(held => held.map(each => each.document)),
]);
await writeFile(
  fileURLToPath(new URL('../tests/fixtures/base-rules.json', import.meta.url)),
  `${JSON.stringify({
    ...baseRules,
    bases,
    within,
    companions,
    documents: Object.fromEntries(Object.entries(baseRules.documents).filter(([id]) => reached.has(id))),
  })}\n`,
);
for (const doc of index.documents.filter(doc => wanted.has(doc.id))) {
  await cp(path.join(from, doc.path), path.join(to, doc.path));
  await cp(path.join(from, doc.raw), path.join(to, doc.raw));
  if (doc.source.text) await cp(path.join(from, doc.source.text), path.join(to, doc.source.text));
}
