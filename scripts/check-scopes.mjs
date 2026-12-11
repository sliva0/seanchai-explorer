// Fails a build whose ¶ marks put an interpreted rule on a row where it does not hold, or leave one off a row where it
// does: node scripts/check-scopes.mjs [data dir] [base-rules.json, the data dir's by default]. See README.md,
// "Interpreted constraints".
//
// For every corrected document of the export, every row the site reads an AVP on (a command's or grouped AVP's member,
// an Information Elements row, an AVP table's row, a `* [ AVP ]` line) gets the blocks the site's own code marks it
// with (`constraintLines`, which the ¶ marks and the popups read through the same contexts), and those this script
// reads from the export's scope data alone, by Seanchaí's constraints.md ("Precedence"): a block's `; Command:`,
// `; Application-ID:`, `; Command-Section:`, `; Within:`, `within_path`, `; Messages:`, `command_target` and a
// Message's `constrained_by`, an Information Elements table's `described` and `; Application-ID:`, a row's `depth`,
// and the documents' `; Bases:`. Every pair the site shows must be one the export says holds, and none it says holds
// may be missing. A kin document's block within a grouped AVP, which prepare's base-rules.json places, is held only to
// be within the row's grouped AVP on the row's AVP.
//
// It fails too on a rule the site would say as its line prints it, of a kind or form it has no words for, or naming a
// codec it has none for (`ruleWords`, `codecs`): every rule of the export but `text-only` is said in words.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { baseConstraints, codecs, constraintLines, ruleWords } from '../src/constraints.ts';

const data = path.resolve(process.argv[2] ?? 'public/data');
const read = async file => JSON.parse(await readFile(path.join(data, file), 'utf8'));
const index = await read('index.json');
const baseRules = await (process.argv[3]
  ? readFile(process.argv[3], 'utf8').then(JSON.parse)
  : read('base-rules.json').catch(() => undefined));

const lower = name => (name ?? '').toLowerCase();
const same = (a, b) => !!a && !!b && lower(a) === lower(b);
const samePath = (a = [], b = []) => a.length === b.length && a.every((name, at) => same(name, b[at]));
const avpOf = block => block.name ?? block.fields.AVP;
const integer = text => (text != null && /^\d+$/.test(text) ? Number(text) : null);

/** Whether a rule reads the request its answer answers anywhere: a path, a value, a selector's test. */
const readsRequest = value =>
  Array.isArray(value)
    ? value.some(readsRequest)
    : !!value && typeof value === 'object' && (value.root === 'request' || Object.values(value).some(readsRequest));

/** Two prints are one where their clause and application agree wherever both are known, one of them at least. */
const samePrint = (a, b) =>
  !!a &&
  !!b &&
  same(a.name, b.name) &&
  ((a.section != null && b.section != null) || (a.application != null && b.application != null)) &&
  (a.section == null || b.section == null || a.section === b.section) &&
  (a.application == null || b.application == null || a.application === b.application) &&
  (!a.document || !b.document || a.document === b.document);

/** The one print a block on a command holds on: its `command_target`, else its document's Message its scope names. */
function blockPrint(doc, block) {
  const name = block.fields.Command;
  const application = integer(block.fields['Application-ID']);
  if (block.command_target?.section)
    return { name, section: block.command_target.section, application, document: block.command_target.document };
  const section = block.fields['Command-Section'];
  const found = doc.blocks.filter(
    other =>
      other.type === 'Message' &&
      same(other.name, name) &&
      (!section || other.section === section) &&
      (application == null || other.command?.application_id == null || other.command.application_id === application),
  );
  if (found.length !== 1) throw new Error(`${doc.id}:${block.line + 1}: ${found.length} prints of ${name}`);
  return {
    name,
    section: found[0].section,
    application: application ?? found[0].command?.application_id ?? null,
    document: doc.id,
  };
}

/** The documents a document is built on, through their `; Bases:`, nearest first, itself first. */
async function basesOf(id, seen = new Set()) {
  if (seen.has(id) || !(documents.has(id) || cut(id))) return [];
  seen.add(id);
  const found = [id];
  for (const base of (await fileOf(id)).bases ?? []) found.push(...(await basesOf(base, seen)));
  return found;
}

/** Whether a block's rules hold at a place, as constraints.md says. `own` are the blocks setting a Messages one aside. */
function holds(doc, block, place, own) {
  const avp = avpOf(block);
  if (avp !== place.avp) return false;
  const { fields } = block;
  if (fields.Messages) {
    if (place.answerMessage) return fields.Messages === 'answers' && !readsRequest(block.readings);
    if (!place.print || place.path.length || place.message !== fields.Messages) return false;
    return !own.some(
      other =>
        other.fields.Command &&
        !other.within_path?.length &&
        avpOf(other) === avp &&
        samePrint(other.print, place.print),
    );
  }
  if (fields.Command) {
    if (!place.print || !samePrint(block.print, place.print)) return false;
    return samePath(block.within_path ?? [], place.path);
  }
  const application = integer(fields['Application-ID']);
  if (application != null && place.print?.application != null && place.print.application !== application) return false;
  if (fields.Within) return same(fields.Within, place.within);
  return true;
}

const documents = new Map(index.documents.map(doc => [doc.id, doc]));
const files = new Map();
/**
 * A base the export does not hold, as base-rules.json cuts it, its blocks and their lines alone: the test fixture's
 * RFC 6733. The build's export holds every base.
 */
const cut = id =>
  baseRules?.documents?.[id] && { id, blocks: baseRules.documents[id].blocks, bases: baseRules.bases?.[id] ?? [] };
const fileOf = async id => {
  if (!files.has(id)) files.set(id, documents.has(id) ? { ...(await read(documents.get(id).path)), id } : cut(id));
  return files.get(id);
};

let pairs = 0;
let rows = 0;
const problems = [];
/** What `ruleWords` is given as a rule's printed line, which it says the rule as where it has no words for it. */
const AS_PRINTED = '\u0000as printed';
let said = 0;
const unsaid = [];
for (const summary of index.documents) {
  const doc = await fileOf(summary.id);
  for (const block of doc.blocks)
    for (const reading of block.readings ?? [])
      for (const rule of reading.rules) {
        if (rule.kind === 'text-only') continue;
        said++;
        const codec = rule.kind === 'encoding' && rule.codec !== 'element' ? rule.codec : undefined;
        if (ruleWords(rule, AS_PRINTED) === AS_PRINTED || (codec !== undefined && !codecs[codec]?.words))
          unsaid.push(`${summary.id}:${rule.line + 1} (${rule.kind}${codec ? ` ${codec}` : ''})`);
      }
  const interpreted = doc => doc.blocks.filter(block => block.interpreted === true && avpOf(block));
  const ownBlocks = interpreted(doc).map(block => ({ doc, block }));
  for (const { block } of ownBlocks) if (block.fields.Command) block.print = blockPrint(doc, block);
  // Companions' blocks on this document's commands, as its Message blocks list them.
  const companions = [];
  for (const message of doc.blocks)
    for (const ref of message.constrained_by ?? []) {
      const home = await fileOf(ref.document);
      const block = home.blocks.find(other => other.line === ref.line);
      if (!block) throw new Error(`${doc.id}: no block at ${ref.document}:${ref.line + 1}`);
      block.print = blockPrint(home, block);
      if (!companions.some(item => item.block === block)) companions.push({ doc: home, block });
    }
  const bases = [];
  for (const id of (await basesOf(summary.id)).slice(1))
    bases.push(
      ...interpreted(await fileOf(id))
        .filter(block => block.fields.Messages)
        .map(block => ({ doc: files.get(id), block })),
    );
  const expected = [...ownBlocks, ...companions, ...bases];
  const setting = [...ownBlocks, ...companions].map(item => item.block);
  const key = item => `${item.doc.id}:${item.block.line}`;

  // Every place the document reads an AVP, by line.
  const places = new Map();
  const add = (line, place) => places.set(line, [...(places.get(line) ?? []), place]);
  for (const block of doc.blocks) {
    const members = block.rule?.members ?? [];
    if (block.type === 'Message' && block.rule) {
      const print = {
        name: block.name,
        section: block.section,
        application: block.command?.application_id ?? null,
        document: doc.id,
      };
      const message = block.command?.request ? 'requests' : 'answers';
      for (const member of members) add(member.line, { avp: member.name, print, path: [], message });
      const wildcard = members.find(member => member.name === 'AVP');
      const listed = new Set(members.map(member => member.name));
      add(wildcard?.line ?? block.rule.line, { wildcard: true, listed, print, path: [], message });
    }
    if (block.type === 'Answer Message' && block.rule)
      for (const member of members) add(member.line, { avp: member.name, answerMessage: true, path: [] });
    if (block.type === 'Grouped AVP' && block.rule) {
      for (const member of members) add(member.line, { avp: member.name, within: block.rule.name, path: [] });
      const wildcard = members.find(member => member.name === 'AVP');
      add(wildcard?.line ?? block.rule.line, {
        wildcard: true,
        grouped: true,
        listed: new Set(members.map(member => member.name)),
        within: block.rule.name,
        path: [],
      });
    }
    if (block.type === 'Information Elements' && block.name) {
      const described = block.described?.length === 1 ? block.described[0] : null;
      const section = described?.section ?? block.fields['Command-Section'] ?? null;
      const stated = integer(block.fields['Application-ID']);
      const printed =
        described?.document === doc.id
          ? doc.blocks.filter(
              other =>
                other.type === 'Message' &&
                same(other.name, block.name) &&
                other.section === section &&
                (stated == null || other.command?.application_id === stated),
            )
          : [];
      const print = {
        name: block.name,
        section,
        application: stated ?? (printed.length === 1 ? (printed[0].command?.application_id ?? null) : null),
        document: described?.document ?? null,
      };
      const open = [];
      for (const row of block.element_rows ?? []) {
        const depth = row.depth ?? 0;
        while (open.length && open[open.length - 1].depth >= depth) open.pop();
        const parents = open.map(item => item.avp);
        open.push({ depth, avp: row.avps?.[0] ?? row.printed ?? row.cells?.[1] ?? '' });
        for (const avp of row.avps ?? [])
          add(row.line, {
            avp,
            print,
            path: parents,
            within: parents[parents.length - 1],
            message: printed[0]?.command?.request ? 'requests' : printed.length ? 'answers' : undefined,
          });
      }
    }
    if (block.type === 'AVP Table' || block.type === 'Reused AVPs')
      for (const row of block.rows ?? []) add(row.line, { avp: row.name, anywhere: true, path: [] });
  }

  const shown = constraintLines(doc, doc, baseConstraints(baseRules, summary.id));
  for (const [line, found] of places) {
    rows++;
    const want = new Set();
    for (const place of found) {
      if (place.wildcard) {
        for (const item of expected) {
          const avp = avpOf(item.block);
          if (avp === 'AVP' || place.listed.has(avp)) continue;
          const { fields } = item.block;
          const at = { ...place, avp };
          if (
            place.grouped
              ? fields.Within && !fields.Command && same(fields.Within, place.within)
              : (fields.Command && !item.block.within_path?.length) || fields.Messages
          )
            if (place.grouped || holds(item.doc, item.block, at, setting)) want.add(key(item));
        }
        continue;
      }
      if (place.anywhere) {
        for (const item of ownBlocks)
          if (
            avpOf(item.block) === place.avp &&
            !item.block.fields.Within &&
            !item.block.fields.Command &&
            !item.block.fields.Messages
          )
            want.add(key(item));
        continue;
      }
      for (const item of expected) if (holds(item.doc, item.block, place, setting)) want.add(key(item));
    }
    const got = shown.get(line) ?? [];
    const gotKeys = new Set();
    for (const item of got) {
      const id = item.home?.id ?? summary.id;
      const at = `${id}:${item.block.line}`;
      gotKeys.add(at);
      if (want.has(at)) continue;
      // A kin document's block within a grouped AVP: within the row's grouped AVP, on its AVP.
      const kin =
        item.home &&
        !item.scope.command &&
        !item.scope.messages &&
        found.some(place => same(item.scope.within, place.within) && (place.wildcard || place.avp === item.avp));
      if (!kin)
        problems.push(
          `${summary.id}:${line + 1} shows ${id}:${item.block.line + 1} (${item.avp}), which does not hold there`,
        );
    }
    for (const at of want)
      if (!gotKeys.has(at))
        problems.push(
          `${summary.id}:${line + 1} lacks ${at.replace(/:(\d+)$/, (_, n) => `:${Number(n) + 1}`)}, which holds there`,
        );
    pairs += got.length;
  }
}

if (unsaid.length) {
  console.error(`${unsaid.length} rules said as printed, the site having no words for their kind, form or codec:`);
  for (const rule of unsaid.slice(0, 50)) console.error(`  ${rule}`);
  process.exit(1);
}
if (problems.length) {
  console.error(`${problems.length} rows whose interpreted rules are not where the export says they hold:`);
  for (const problem of problems.slice(0, 50)) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(
  `check-scopes: ${pairs} rule blocks on ${rows} rows of ${index.documents.length} documents, each where the export says it holds; ${said} rules, each said in words`,
);
