import { perFile } from './blocks.ts';
import type { DadFile } from './blocks.ts';
import type { Block, Document, Line } from './types.ts';

// Rules from other documents that hold in a document's lines. An Interpreted Constraints block of `; Messages: answers`
// (or `requests`) holds in every answer (or request) of every application whose document is built on the reading one,
// through its `; Bases:` header, as RFC 6733's "The Destination-Realm AVP MUST NOT be present in answer messages"
// (section 6.6) holds in TS 29.272's ULA; and a block within a grouped AVP holds in the AVP of its code and vendor as
// its kin print it again, RFC 8581's SourceID within OC-OLR in RFC 7683's OC-OLR (Seanchaí's constraints.md,
// "Precedence"). A document's lines are drawn before any other document is loaded, so `base-rules.json`, which prepare
// derives from the export's documents, holds those blocks with their lines, which documents each document is built on,
// which kin blocks hold in each grouped AVP it prints, and which blocks of its companions hold on its commands, a
// procedures document's whose Information Elements tables describe them (TS 29.228's on TS 29.229's Cx commands), for
// its ¶ marks and popups to say them.

/** A document's blocks holding in other documents, with the lines they are printed on, by line index. */
export interface BaseRuleDocument {
  blocks: Block[];
  lines: Record<string, Line>;
}

/**
 * A kin document's blocks within a grouped AVP that hold in another document's print of it, or a companion's blocks on
 * another document's commands, by their first lines.
 */
export interface KinBlocks {
  document: string;
  blocks: number[];
}

/**
 * `base-rules.json`: the documents holding blocks on every answer or request, within a grouped AVP another prints or
 * on another's commands, each with those blocks; every document built on one holding blocks on every answer or
 * request, directly or through another, with those it is built on, nearest first; `within`, by document and grouped
 * AVP it prints, the kin blocks within it holding there, nearest first; and `companions`, by document, the blocks of
 * other documents holding on its commands, as its Message blocks' `constrained_by` lists them.
 */
export interface BaseRuleIndex {
  schema_version: number;
  bases: Record<string, string[]>;
  within: Record<string, Record<string, KinBlocks[]>>;
  companions: Record<string, KinBlocks[]>;
  documents: Record<string, BaseRuleDocument>;
}

export const emptyBaseRules = (schemaVersion: number): BaseRuleIndex => ({
  schema_version: schemaVersion,
  bases: {},
  within: {},
  companions: {},
  documents: {},
});

/** Whether a block holds in every answer or request of the documents built on its own. */
export const holdsInMessages = (block: Pick<Block, 'fields'>) =>
  block.fields.Messages === 'answers' || block.fields.Messages === 'requests';

/**
 * A document as the index reads it: its id, lines and blocks, and `bases`, the documents its header's `; Bases:` line
 * names, in the line's order, as the export gives them.
 */
export type IndexedDocument = DadFile & Partial<Pick<Document, 'bases'>> & { id: string };

/**
 * A file's own print of each grouped AVP, its first Grouped AVP block of the name that reprints no other document's
 * (`; Reprints:`), by name.
 */
const groupedPrints = perFile(({ blocks }) => {
  const found = new Map<string, Block>();
  for (const block of blocks)
    if (block.type === 'Grouped AVP' && block.rule && !block.fields.Reprints && !found.has(block.rule.name))
      found.set(block.rule.name, block);
  return found;
});

/**
 * The document a file's `Reused AVPs` rows name each AVP's origin by, its cell's link, the first row's, by name: TS
 * 32.299's OC-OLR RFC 7683's.
 */
const reusedOrigins = perFile(({ lines, blocks }) => {
  const found = new Map<string, string>();
  for (const block of blocks) {
    if (block.type !== 'Reused AVPs') continue;
    for (const row of block.rows ?? []) {
      if (found.has(row.name)) continue;
      const cell = (lines[row.line]?.tokens ?? []).find(
        token => !token.avp && token.target?.document && token.target.name === row.name,
      );
      if (cell?.target) found.set(row.name, cell.target.document);
    }
  }
  return found;
});

/** The AVP an Interpreted Constraints block is on. */
const blockAvp = (block: Block) => block.name ?? block.fields.AVP;

/** A file's Interpreted Constraints blocks within each grouped AVP, by its name, in file order. */
const withinBlocks = perFile(({ blocks }) => {
  const found = new Map<string, Block[]>();
  for (const block of blocks) {
    const within = block.fields.Within;
    if (block.interpreted !== true || !within || !blockAvp(block)) continue;
    found.set(within, [...(found.get(within) ?? []), block]);
  }
  return found;
});

/** A grouped AVP's code and vendor, as one key; none where its block names no code. */
const identity = (block: Block | undefined) =>
  block?.avp?.code == null ? undefined : `${block.avp.code}:${block.avp.vendor_id ?? 0}`;

/**
 * The blocks within each grouped AVP a document prints that other documents printing the AVP of its code and vendor
 * write, which hold in its print too (constraints.md, "Precedence"): those of the document its `Reused AVPs` row names
 * the origin and of each it is built on, in that order, then of each document built on it, or naming it the origin,
 * that defines no command, an extension of its AVPs, one hop and no further. A member a nearer document reads within
 * the AVP, the document's own first, sets the others' blocks on it aside. By document and grouped AVP, each kin
 * document's blocks by their first lines, nearest first: RFC 7683's OC-OLR holds RFC 8581's SourceID, and TS 32.299's
 * Multiple-Services-Credit-Control RFC 4006's Tariff-Change-Usage. A block within the AVP for one application
 * (`; Application-ID:`) holds in that application's messages alone, so not in the print of a document printing commands
 * of none of that application's, where it sets nothing aside either: TS 29.229's SIP-Authenticate within Cx's
 * SIP-Auth-Data-Item holds in no SWx message of TS 29.273's.
 */
export function kinWithin(documents: IndexedDocument[]): BaseRuleIndex['within'] {
  const byId = new Map(documents.map(doc => [doc.id, doc]));
  const definesCommands = (doc: IndexedDocument) => doc.blocks.some(block => block.type === 'Message');
  const found: BaseRuleIndex['within'] = {};
  for (const doc of documents) {
    const applications = new Set(
      doc.blocks.flatMap(block =>
        block.type === 'Message' && block.command?.application_id != null ? [block.command.application_id] : [],
      ),
    );
    const holdsHere = (block: Block) => {
      const application = block.fields['Application-ID'];
      return !application || !applications.size || applications.has(Number(application));
    };
    for (const [name, printed] of groupedPrints(doc)) {
      const key = identity(printed);
      if (!key) continue;
      const prints = (other: IndexedDocument | undefined): other is IndexedDocument =>
        !!other && other !== doc && identity(groupedPrints(other).get(name)) === key;
      const origin = reusedOrigins(doc).get(name);
      const kin = [...new Set([...(origin ? [origin] : []), ...(doc.bases ?? [])])]
        .map(id => byId.get(id))
        .filter(prints);
      for (const other of documents)
        if (
          !kin.includes(other) &&
          prints(other) &&
          ((other.bases ?? []).includes(doc.id) || reusedOrigins(other).get(name) === doc.id) &&
          !definesCommands(other)
        )
          kin.push(other);
      const read = new Set((withinBlocks(doc).get(name) ?? []).map(blockAvp));
      const held: KinBlocks[] = [];
      for (const other of kin) {
        const theirs = (withinBlocks(other).get(name) ?? []).filter(holdsHere);
        const holding = theirs.filter(block => !read.has(blockAvp(block)));
        for (const block of theirs) read.add(blockAvp(block));
        if (holding.length) held.push({ document: other.id, blocks: holding.map(block => block.line) });
      }
      if (held.length) (found[doc.id] ??= {})[name] = held;
    }
  }
  return found;
}

/** What `base-rules.json` says of a set of documents. */
export function baseRuleIndex(documents: IndexedDocument[], schemaVersion: number): BaseRuleIndex {
  const holding: Record<string, BaseRuleDocument> = {};
  const hold = (doc: IndexedDocument, blocks: Block[]) => {
    const held = (holding[doc.id] ??= { blocks: [], lines: {} });
    for (const block of blocks) {
      if (held.blocks.includes(block)) continue;
      held.blocks.push(block);
      for (let line = block.line; line <= block.last; line++) held.lines[line] = doc.lines[line];
    }
    held.blocks.sort((a, b) => a.line - b.line);
  };
  for (const doc of documents) {
    const blocks = doc.blocks.filter(block => block.interpreted === true && holdsInMessages(block));
    if (blocks.length) hold(doc, blocks);
  }
  const messages = new Set(Object.keys(holding));
  const direct = new Map(documents.map(doc => [doc.id, doc.bases ?? []]));
  const bases: Record<string, string[]> = {};
  for (const doc of documents) {
    // Nearest first: the bases the header names, then theirs.
    const seen = new Set<string>([doc.id]);
    const queue = [...(direct.get(doc.id) ?? [])];
    const reached: string[] = [];
    while (queue.length) {
      const id = queue.shift()!;
      if (seen.has(id)) continue;
      seen.add(id);
      if (messages.has(id)) reached.push(id);
      queue.push(...(direct.get(id) ?? []));
    }
    if (reached.length) bases[doc.id] = reached;
  }
  const within = kinWithin(documents);
  const companions = companionBlocks(documents);
  const byId = new Map(documents.map(doc => [doc.id, doc]));
  for (const held of [...Object.values(within).flatMap(avps => Object.values(avps)), ...Object.values(companions)])
    for (const { document, blocks } of held) {
      const doc = byId.get(document)!;
      hold(
        doc,
        doc.blocks.filter(block => blocks.includes(block.line)),
      );
    }
  return { schema_version: schemaVersion, bases, within, companions, documents: holding };
}

/**
 * The blocks of other documents holding on each document's commands, by the document holding them, in the order its
 * Message blocks' `constrained_by` first names them: a procedures document's blocks on the protocol document's
 * commands its Information Elements tables describe, TS 29.228's on TS 29.229's Cx commands, which count as the
 * command's own (constraints.md, "Precedence"). A block the export names whose document the set lacks is left out.
 */
export function companionBlocks(documents: IndexedDocument[]): BaseRuleIndex['companions'] {
  const byId = new Map(documents.map(doc => [doc.id, doc]));
  const found: BaseRuleIndex['companions'] = {};
  for (const doc of documents) {
    const held = new Map<string, number[]>();
    for (const block of doc.blocks)
      for (const ref of block.constrained_by ?? []) {
        const lines = held.get(ref.document) ?? [];
        const other = byId.get(ref.document);
        if (!other || lines.includes(ref.line)) continue;
        if (!other.blocks.some(each => each.line === ref.line && each.interpreted === true)) continue;
        held.set(ref.document, [...lines, ref.line]);
      }
    if (held.size) found[doc.id] = [...held].map(([document, blocks]) => ({ document, blocks }));
  }
  return found;
}

/** A document of the index as it holds it: its id, its blocks holding in other documents, and their lines alone. */
export type BaseFile = DadFile & { id: string };

const standIns = new WeakMap<BaseRuleIndex, Map<string, BaseFile>>();

/**
 * A document of the index as a file of its blocks holding in others and their lines, at their own indexes, every other
 * line empty, read as any file is (`markConstraints` among the readers). The same object for one index and document,
 * so that what a file's readers make of it is made once. None where the index holds no such document.
 */
export function baseFile(
  index: BaseRuleIndex,
  id: string,
  read: (file: BaseFile) => void = () => {},
): BaseFile | undefined {
  const held = index.documents[id];
  if (!held) return undefined;
  let files = standIns.get(index);
  if (!files) standIns.set(index, (files = new Map()));
  let file = files.get(id);
  if (!file) {
    // Every other line is empty, as the readers walk a file's lines in order.
    const at = Object.keys(held.lines).map(Number);
    const lines: Line[] = Array.from({ length: at.length ? Math.max(...at) + 1 : 0 }, () => ({ tokens: [] }) as Line);
    for (const line of at) lines[line] = held.lines[line];
    file = { id, lines, blocks: held.blocks };
    files.set(id, file);
    read(file);
  }
  return file;
}

/** The base documents a document is built on that hold rules on every answer or request, nearest first. */
export const basesHolding = (index: BaseRuleIndex | undefined, id: string): string[] => index?.bases[id] ?? [];

/** The kin blocks within each grouped AVP a document prints that hold there, by the AVP's name, nearest first. */
export const kinHolding = (index: BaseRuleIndex | undefined, id: string): Record<string, KinBlocks[]> =>
  index?.within?.[id] ?? {};

/** The blocks of a document's companions holding on its commands, by the document holding them. */
export const companionsHolding = (index: BaseRuleIndex | undefined, id: string): KinBlocks[] =>
  index?.companions?.[id] ?? [];
