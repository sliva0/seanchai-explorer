import { perFile } from './blocks.ts';
import type { DadFile } from './blocks.ts';
import type { Block, Line } from './types.ts';

// Rules on every answer or request: an Interpreted Constraints block of `; Messages: answers` (or `requests`) holds in
// every answer (or request) of every application whose document is built on the reading one, through its `; Bases:`
// header, as RFC 6733's "The Destination-Realm AVP MUST NOT be present in answer messages" (section 6.6) holds in
// TS 29.272's ULA (Seanchaí's constraints.md, "Precedence"). A document's lines are drawn before any other document is
// loaded, so `base-rules.json`, which prepare derives from the export's documents, holds those blocks with their lines,
// and which documents each document is built on, for its ¶ marks and popups to say them.

/** A document's blocks holding in every answer or request, with the lines they are printed on, by line index. */
export interface BaseRuleDocument {
  blocks: Block[];
  lines: Record<string, Line>;
}

/**
 * `base-rules.json`: the documents holding blocks on every answer or request, each with those blocks, and every
 * document built on one of them, directly or through another, with those it is built on, nearest first.
 */
export interface BaseRuleIndex {
  schema_version: number;
  bases: Record<string, string[]>;
  documents: Record<string, BaseRuleDocument>;
}

export const emptyBaseRules = (schemaVersion: number): BaseRuleIndex => ({
  schema_version: schemaVersion,
  bases: {},
  documents: {},
});

/** Whether a block holds in every answer or request of the documents built on its own. */
export const holdsInMessages = (block: Pick<Block, 'fields'>) =>
  block.fields.Messages === 'answers' || block.fields.Messages === 'requests';

/**
 * The documents a file's header names on its `; Bases:` line, by the links the export gives the names there, in the
 * order printed: what the file's applications are built on. The export gives the line no field of its own.
 */
export const basesOf = perFile(({ lines, blocks }): string[] => {
  const end = blocks.length ? Math.min(...blocks.map(block => block.line)) : lines.length;
  for (let index = 0; index < end; index++) {
    const tokens = lines[index]?.tokens ?? [];
    if (!tokens[0]?.text.startsWith('; Bases:')) continue;
    return [...new Set(tokens.flatMap(token => (token.target?.document ? [token.target.document] : [])))];
  }
  return [];
});

/** What `base-rules.json` says of a set of documents. */
export function baseRuleIndex(documents: (DadFile & { id: string })[], schemaVersion: number): BaseRuleIndex {
  const holding: Record<string, BaseRuleDocument> = {};
  for (const doc of documents) {
    const blocks = doc.blocks.filter(block => block.interpreted === true && holdsInMessages(block));
    if (!blocks.length) continue;
    const lines: Record<string, Line> = {};
    for (const block of blocks) for (let line = block.line; line <= block.last; line++) lines[line] = doc.lines[line];
    holding[doc.id] = { blocks, lines };
  }
  const direct = new Map(documents.map(doc => [doc.id, basesOf(doc)]));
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
      if (id in holding) reached.push(id);
      queue.push(...(direct.get(id) ?? []));
    }
    if (reached.length) bases[doc.id] = reached;
  }
  return { schema_version: schemaVersion, bases, documents: holding };
}

/** A base document as the index holds it: its id, its blocks on every answer or request, and their lines alone. */
export type BaseFile = DadFile & { id: string };

const standIns = new WeakMap<BaseRuleIndex, Map<string, BaseFile>>();

/**
 * A base document of the index as a file of its blocks on every answer or request and their lines, at their own
 * indexes, every other line empty, read as any file is (`markConstraints` among the readers). The same object for one index and document, so
 * that what a file's readers make of it is made once. None where the index holds no such document.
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
