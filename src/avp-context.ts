import { avpRows, blockAt, byName, cell, perFile } from './blocks.ts';
import type { AvpRow, DadFile } from './blocks.ts';
import { isInterpreted, lineText } from './constraints.ts';
import type { ConstraintRef } from './constraints.ts';
import type { ValueToken } from './values.ts';
import { elementRowAt } from './elements.ts';
import type { Block, ElementRow } from './types.ts';
import type { Member, Presence } from './types.ts';
import { blankCell, columnNotes as notes, countWords, flagText, presenceWords as presence } from './text/popup.ts';

export { avpRows } from './blocks.ts';
export type { AvpRow } from './blocks.ts';
export type { Member, Presence } from './types.ts';

/** A `Message`, `Answer Message` or `Grouped AVP` block's rule. `label` is a command's name and abbreviation. */
export interface Rule {
  kind: string;
  name: string;
  label: string;
  /** Its abbreviation where the block names one, else its name. */
  short: string;
  section: string;
  /** Its `::=` line. */
  line: number;
  members: Member[];
}

/**
 * What one line says of a name on it: a member of a rule, the rule's own head, a table's row, an information element's,
 * or a line of Interpreted Constraints: the AVP they are on (`subject`), the grouped AVP they hold within (`scope`), or
 * a member a `members` rule names (`member`), or a condition of a rule (`condition`), with `ref` the path to it where
 * the rule reads it through grouped AVPs or from the request.
 */
export type Use =
  | { kind: 'member'; rule: Rule; member: Member }
  | { kind: 'head'; rule: Rule }
  | { kind: 'row'; row: AvpRow }
  | { kind: 'element'; block: Block; row: ElementRow }
  | { kind: 'constraint'; block: Block; role: 'subject' | 'scope' | 'member' | 'condition'; ref?: ConstraintRef };

const rulesOf = perFile(
  ({ blocks }) =>
    new Map(
      blocks.flatMap(block => {
        if (!block.rule) return [];
        const { name, line, members } = block.rule;
        const named = block.name ?? name;
        const rule: Rule = {
          kind: block.type,
          name,
          label: block.abbreviation ? `${named} (${block.abbreviation})` : named,
          short: block.abbreviation ?? name,
          section: block.section,
          line,
          members,
        };
        return [[block, rule]];
      }),
    ),
);
const rulesByName = perFile(file => byName([...rulesOf(file).values()].map(rule => [rule.name, rule])));

/** The rule a line is in, if it is in one. */
export const ruleAt = (file: DadFile, index: number): Rule | undefined => {
  const block = blockAt(file, index);
  return block && rulesOf(file).get(block);
};

/** What the line at `index` says of `name`, the token opened on where there is one. */
export function useAt(file: DadFile, index: number, name: string, token?: ValueToken): Use | undefined {
  const block = blockAt(file, index);
  if (!block) return undefined;
  const rule = rulesOf(file).get(block);
  if (rule) {
    if (rule.line === index) return rule.name === name ? { kind: 'head', rule } : undefined;
    const found = rule.members.find(item => item.line === index && item.name === name);
    return found && { kind: 'member', rule, member: found };
  }
  if (isInterpreted(block)) {
    const text = lineText(file, index);
    const role = text.startsWith('; AVP:')
      ? 'subject'
      : text.startsWith('; Within:')
        ? 'scope'
        : /^\s+members\s(?!total\b)/.test(text)
          ? 'member'
          : 'condition';
    const ref = role === 'condition' && token?.avp === name ? token.constraintRef : undefined;
    return { kind: 'constraint', block, role, ...(ref ? { ref } : {}) };
  }
  const element = elementRowAt(block, index);
  if (element) return element.avps?.includes(name) ? { kind: 'element', block, row: element } : undefined;
  const row = avpRows(file, name).find(item => item.line === index);
  return row && { kind: 'row', row };
}

const messagesOf = perFile(({ blocks }) => blocks.filter(block => block.type === 'Message' && block.command));

/**
 * The commands a table's rows are for: the Message blocks of the nearest clause above the table's that holds any,
 * TS 29.273's 5.2.2 for its table 5.2.3.1/1. None where no clause above it holds one.
 */
export function commandsBeside(file: DadFile, section: string): Block[] {
  for (let clause = section; clause.includes('.');) {
    clause = clause.slice(0, clause.lastIndexOf('.'));
    const found = messagesOf(file).filter(block => block.section === clause || block.section.startsWith(`${clause}.`));
    if (found.length) return found;
  }
  return [];
}

/** The Grouped AVP rules a file gives a name, reprinted ones too (`; Reprints:`). */
export const groupedRules = (file: DadFile, name: string): Rule[] =>
  (rulesByName(file).get(name) ?? []).filter(rule => rule.kind === 'Grouped AVP');

const presenceWords: Record<Presence, { label: string; brackets: string; meaning: string }> = {
  fixed: { ...presence.fixed, brackets: '< >' },
  required: { ...presence.required, brackets: '{ }' },
  optional: { ...presence.optional, brackets: '[ ]' },
};

export function countText({ min, max }: Pick<Member, 'min' | 'max'>): string {
  if (max === null)
    return min === 0 ? countWords.anyNumber : min === 1 ? countWords.onceOrMore : countWords.orMore(min);
  if (min === max) return min === 1 ? countWords.exactlyOnce : countWords.exactly(min);
  if (min === 0) return max === 1 ? countWords.atMostOnce : countWords.atMost(max);
  return countWords.between(min, max);
}

/** A member as the rule prints it, `* [ Subscription-Id ]`. */
export function printed({ name, presence, qualifier }: Member): string {
  const [open, close] = presenceWords[presence].brackets.split(' ');
  return `${qualifier ? `${qualifier} ` : ''}${open} ${name} ${close}`;
}

/** "Optional [ ] · may be present, in any position · any number of times". */
export function presenceText(item: Member): string {
  const { label, brackets, meaning } = presenceWords[item.presence];
  // `0*1 < ICV >`: a fixed member a qualifier lets be absent keeps only its position.
  if (item.presence === 'fixed' && item.min === 0)
    return [`${label} ${brackets}`, presence.fixedOptional, countText(item)].join(' · ');
  return [`${label} ${brackets}`, meaning, countText(item)].join(' · ');
}

/** "Required, exactly once": a member's line in a rule's contents. */
export const presenceShort = (item: Member) =>
  `${presenceWords[item.presence].label.toLowerCase()}, ${countText(item)}`;

export type FlagRule = 'must' | 'may' | 'should not' | 'must not';
const flagColumns: [string, FlagRule][] = [
  ['Must', 'must'],
  ['May', 'may'],
  ['S.not', 'should not'],
  ['M.not', 'must not'],
];
/** What each bit means, said once for every AVP; P is left out, RFC 6733 deprecates it. */
export const bitMeaning: Record<string, string> = flagText.meaning;
/** Columns the popup does not show: the identity line says them, the flags table says them, or nothing uses them. */
const hiddenColumns = new Set([
  'Name',
  'Code',
  'Section',
  'Type',
  'Vendor-ID',
  'Encrypt',
  ...flagColumns.map(([column]) => column),
]);
/** A Reused AVPs table's M-bit cell, `MUST` or `Must not`, as a flag rule. */
const mBit = (row: AvpRow): FlagRule | undefined => {
  const value = cell(row, 'M-bit')
    ?.replace(/^"(.*)"$/, '$1')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  return value === 'must' || value === 'must not' ? value : undefined;
};

/** The rules a row's columns give its M and V bits, as the table prints them less its empty columns: `[['must', ['V']], ['must not', ['M']]]`. */
export function flagTable(row: AvpRow): [FlagRule, string[]][] {
  const rules = flagRules(row);
  return flagColumns
    .map(([, rule]): [FlagRule, string[]] => [rule, rules.filter(item => item.rule === rule).map(item => item.bit)])
    .filter(([, bits]) => bits.length);
}

/** The rule a row's flag columns give one bit, the P bit the table shows nowhere else among them. */
export function bitRule(row: AvpRow, bit: string): FlagRule | undefined {
  return flagColumns.find(([column]) => cell(row, column)?.split(',').includes(bit))?.[1];
}

/** A row's Encrypt cell as words, `Y`, `No` or `-`, if its table has the column. */
export function encryptOf(row: AvpRow): string | undefined {
  const value = cell(row, 'Encrypt');
  return value === undefined ? undefined : cellText(value);
}

/** A row's M and V bits in that order, each with the rule its columns give it and what the bit means. */
export function flagRules(row: AvpRow): { bit: string; rule: FlagRule; meaning: string }[] {
  const found = new Map<string, FlagRule>();
  for (const [column, rule] of flagColumns) {
    for (const bit of cell(row, column)?.split(',') ?? [])
      if (bit in bitMeaning && !found.has(bit)) found.set(bit, rule);
  }
  const fromColumn = mBit(row);
  if (fromColumn && !found.has('M')) found.set('M', fromColumn);
  return Object.keys(bitMeaning)
    .filter(bit => found.has(bit))
    .map(bit => ({ bit, rule: found.get(bit)!, meaning: bitMeaning[bit] }));
}

/** What a row's other columns mean. Encrypt is not shown: RFC 6733 dropped the end-to-end security it is for. */
export const columnNotes: Record<string, string> = notes;

/** A cell as words: its quotes gone, a dash kept, a blank said. */
const cellText = (value: string) =>
  value === '""'
    ? blankCell
    : value
        .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
        .map(part => part.replace(/^"(.*)"$/, '$1').replace(/\\(.)/g, '$1'))
        .join(', ');

/** The row's cells besides its identity, its flags and Encrypt: From, an M-bit not read as a flag, its marks, as `[column, text]`. */
export const otherCells = (row: AvpRow): [string, string][] =>
  row.cells
    .filter(([column]) => !hiddenColumns.has(column) && !(column === 'M-bit' && mBit(row)))
    .map(([column, value]) => [column, cellText(value)]);

/** The columns naming the document a row's AVP is defined in: what a row reusing it says of the way there. */
const originColumns = new Set(['Name', 'From', 'Defined-In']);

/**
 * A row as a popup shows it on the way from where a name is read to its definition, away from that place's own
 * table: a row giving the AVP its code with what defines it alone, its identity and flags, its marks for one
 * interface's use left out; a row reusing it with where from alone. The rows of the place's own table keep all.
 */
export function pathRow(row: AvpRow): AvpRow {
  const keep = row.code !== null ? hiddenColumns : originColumns;
  return { ...row, cells: row.cells.filter(([column]) => keep.has(column)) };
}

/** Whether a row says anything the popup shows beyond the identity line. */
export const rowSaysMore = (row: AvpRow) => flagRules(row).length > 0 || otherCells(row).length > 0;

/**
 * What `sayOnce` makes of a row: `also`, rows of other tables saying all it says, which are not shown; `sameFlagsIn`,
 * rows of other tables giving its flags, shown apart for their other cells where they have any; `flagsShown`, its
 * flags those of a row above, which leave them out; and `differs`, where its flags are not those of the first row
 * giving flags, `from`, each bit that differs with what this row and that one say of it.
 */
export type Said<T extends { row: AvpRow }> = T & {
  also: Said<T>[];
  sameFlagsIn: Said<T>[];
  flagsShown: boolean;
  differs?: { from: Said<T>; bits: [bit: string, ours?: FlagRule, theirs?: FlagRule][] };
};

/** What a row's flag columns say, bit by bit, to compare one row's with another's. */
const flagsKey = (row: AvpRow) => JSON.stringify(flagRules(row).map(({ bit, rule }) => [bit, rule]));

/** The bits two rows' flags differ in, with what each says of them. */
function flagDifferences(ours: AvpRow, theirs: AvpRow): [string, FlagRule?, FlagRule?][] {
  const of = (row: AvpRow) => new Map(flagRules(row).map(({ bit, rule }) => [bit, rule]));
  const [mine, other] = [of(ours), of(theirs)];
  return Object.keys(bitMeaning)
    .filter(bit => mine.get(bit) !== other.get(bit))
    .map(bit => [bit, mine.get(bit), other.get(bit)]);
}

/**
 * Rows of several tables, in the order they are shown, the one that applies where the name is read first, each said
 * once: a row saying nothing beyond the identity is left out; one saying all a row before it says is left out and named
 * under that one, "Also in"; one whose flags are those of the first row giving flags has them left out, named under
 * that one, "Same flags in", and is shown for its other cells alone, where it has any; one whose flags are not those
 * says how they differ, bit by bit.
 */
export function sayOnce<T extends { row: AvpRow }>(items: T[]): Said<T>[] {
  const shown: { said: Said<T>; flags: string; cells: string }[] = [];
  let leader: (typeof shown)[number] | undefined;
  for (const item of items) {
    if (!rowSaysMore(item.row)) continue;
    const flags = flagRules(item.row).length ? flagsKey(item.row) : '';
    const cells = JSON.stringify(otherCells(item.row));
    const said: Said<T> = { ...item, also: [], sameFlagsIn: [], flagsShown: false };
    const same = shown.find(other => other.flags === flags && other.cells === cells);
    if (same) same.said.also.push(said);
    else if (flags && leader?.flags === flags) {
      leader.said.sameFlagsIn.push(said);
      if (otherCells(item.row).length) shown.push({ said: { ...said, flagsShown: true }, flags, cells });
    } else {
      if (flags && leader) said.differs = { from: leader.said, bits: flagDifferences(item.row, leader.said.row) };
      shown.push({ said, flags, cells });
      if (flags && !leader) leader = shown[shown.length - 1];
    }
  }
  return shown.map(({ said }) => said);
}
