import { allAvpRows, blockAt, perFile } from './blocks.ts';
import type { DadFile } from './blocks.ts';
import { baseFile, basesHolding, companionsHolding, kinHolding } from './base-rules.ts';
import type { BaseFile, BaseRuleIndex, KinBlocks } from './base-rules.ts';
import { codecs, elementText, filterText, markText, ruleKinds, ruleText, scopeText } from './text/rules.ts';
import { blockRowKey, commandDocument, markSectionLine } from './elements.ts';
import type {
  Block,
  ConstraintIpFilter,
  ConstraintQuote,
  ConstraintReading,
  ConstraintRule,
  ElementRow,
  Line,
  Target,
} from './types.ts';
import { namedValueRow } from './values.ts';
import type { ValueRow, ValueToken } from './values.ts';

/*
 * Interpreted Constraints: what a clause's prose says of an AVP's value or presence, as a reader declared it, pinned to
 * the sentences read. Only a corrected file holds them; the raw file is what the extractor read. Nothing here is what
 * a document prints as structure, and the site says so wherever it shows one.
 */

export const isInterpreted = (block: Pick<Block, 'type' | 'interpreted'>) =>
  block.interpreted === true || block.type === 'Interpreted Constraints';

/** Which messages a block of `; Messages:` holds in: every answer, or every request. */
export type MessageKind = 'answers' | 'requests';

/**
 * Where a block's rules hold: wherever the document reads the AVP, as a member of the grouped AVP `within`, or in
 * command `command`, of application `application` where the block names one, printed at `commandSection` where the
 * document prints it more than once (`; Command-Section:`); or in every answer or request, `messages`, of the
 * document and every document built on it (`; Messages:`). `application` after `; Within:`, or with no scope, is the
 * application whose messages carry the AVP the rules hold on. `requestSection` is where the request its rules read is
 * printed, where the block says (`; Request-Section:`). `commandTarget` is where the command is printed for a block of
 * a procedures document on another document's command, one its Information Elements tables describe (the export's
 * `command_target`): TS 29.228's on TS 29.229's Cx commands, which hold on that print as its document's own do.
 * `withinPath` is a block's on a path within its command (`; Command:` and `; Within: A/B`), the grouped AVPs from the
 * command's top level down, `within` the last of them, where the rules hold on the AVP as its member in that command.
 * `format` is a block marked `; Holds: format`, whose quote says what the AVP holds wherever it goes, held wherever it
 * is carried, an AVP only `* [ AVP ]` admits too.
 */
export interface ConstraintScope {
  within?: string;
  withinPath?: string[];
  command?: string;
  application?: number;
  commandSection?: string;
  requestSection?: string;
  messages?: MessageKind;
  commandTarget?: Target;
  format?: true;
}

/**
 * An Interpreted Constraints block of a file, the AVP its `; AVP:` names and where its rules hold. `home` is the
 * document holding it where it is another than the one it is listed for: a base document's block on every answer or
 * request, as `base-rules.json` holds it.
 */
export interface ConstraintBlock {
  block: Block;
  avp: string;
  scope: ConstraintScope;
  home?: BaseFile;
}

/**
 * Where a name is read: as a member of a grouped AVP, or in a command, of an application where it says, printed at
 * `section` where that is known; `message` whether that is an answer or a request, and `anyAnswer` an
 * `<answer-message>`, an answer with the E bit set to any request.
 */
export interface ReadContext {
  within?: string;
  command?: { name: string; application?: number | null; section?: string | null };
  message?: MessageKind;
  anyAnswer?: boolean;
}

/** A command or grouped AVP spelt in another case is the same: one TS 29.338 table does so. */
const same = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** Where an Interpreted Constraints block's rules hold, as its scope lines say, and its command's print another's. */
export function scopeOf(
  block: Pick<Block, 'fields'> & Partial<Pick<Block, 'command_target' | 'within_path'>>,
): ConstraintScope {
  const { Within: written, Command: command, Messages: messages } = block.fields;
  const commandSection = block.fields['Command-Section'];
  const requestSection = block.fields['Request-Section'];
  const application = Number(block.fields['Application-ID']);
  const commandTarget = block.command_target;
  // A path within the command, `; Within: A/B` after `; Command:`, as the export gives it or as the line prints it.
  const withinPath = command && written ? (block.within_path?.length ? block.within_path : written.split('/')) : [];
  const within = withinPath.length ? withinPath[withinPath.length - 1] : written;
  return {
    ...(within ? { within } : {}),
    ...(withinPath.length ? { withinPath } : {}),
    ...(command ? { command } : {}),
    ...(!messages && block.fields['Application-ID'] && Number.isInteger(application) ? { application } : {}),
    ...(block.fields.Holds === 'format' ? { format: true as const } : {}),
    ...(command && commandSection ? { commandSection } : {}),
    ...(command && requestSection ? { requestSection } : {}),
    ...(!command && !within && (messages === 'answers' || messages === 'requests') ? { messages } : {}),
    ...(command && commandTarget?.document && commandTarget.section ? { commandTarget } : {}),
  };
}

/**
 * Whether a block is a companion's on the command of the document it is listed for, as `base-rules.json` holds it: a
 * procedures document's, TS 29.228's on TS 29.229's Cx commands, which counts as the command's own (constraints.md,
 * "Precedence").
 */
export const isCompanion = (item: Pick<ConstraintBlock, 'home' | 'scope'>) => !!item.home && !!item.scope.command;

/** Which messages a Message block's command is: an answer or a request, where its header says. */
const messageOf = (block: Block | undefined): MessageKind | undefined =>
  block?.command?.request === true ? 'requests' : block?.command?.request === false ? 'answers' : undefined;

/** A file's Interpreted Constraints blocks, in file order. */
export const constraintBlocks = perFile(({ blocks }) =>
  blocks.filter(isInterpreted).flatMap((block): ConstraintBlock[] => {
    const avp = block.name ?? block.fields.AVP;
    return avp ? [{ block, avp, scope: scopeOf(block) }] : [];
  }),
);

/**
 * Whether a block's rules hold where a name is read: one with no scope wherever, one with a scope only there; one on
 * every answer or request in each such message, an `<answer-message>` holding only those reading no request, as it
 * answers any. A grouped AVP's member line names no application, so a block within it for one holds there too, its
 * scope saying which.
 */
export function holdsIn({ scope, block }: Pick<ConstraintBlock, 'scope' | 'block'>, context: ReadContext): boolean {
  if (scope.messages)
    return (
      context.message === scope.messages &&
      !(context.anyAnswer && (block.readings ?? []).some(reading => reading.rules.some(readsRequest)))
    );
  // On a path within a command, the AVP as a member of its last grouped AVP, which a member line reads in no command:
  // there the scope line says which.
  if (scope.within)
    return (
      same(scope.within, context.within) &&
      (!scope.withinPath || !context.command || same(scope.command, context.command.name))
    );
  if (scope.command) {
    const { command } = context;
    if (!command || !same(scope.command, command.name)) return false;
    const section = scope.commandSection ?? scope.commandTarget?.section;
    if (section && command.section && section !== command.section) return false;
    return scope.application === undefined || command.application == null || scope.application === command.application;
  }
  return true;
}

/** Whether a block holds wherever the document reads its AVP. */
export const unscoped = ({ scope }: Pick<ConstraintBlock, 'scope'>) =>
  !scope.within && !scope.command && !scope.messages;

/**
 * Whether a rule's reference `ref` names the AVP `name` read in `context`: a member of the grouped AVP before it in the
 * path, of the request the block's answer answers, of the block's command or grouped AVP, or with no scope of the
 * block's own AVP.
 */
function reaches(
  file: DadFile,
  item: ConstraintBlock,
  { root, path }: ConstraintRef,
  name: string,
  context: ReadContext,
) {
  if (root === '@header' || path[path.length - 1] !== name) return false;
  if (path.length > 1) return same(context.within, path[path.length - 2]);
  // A path from the checked message's top level reads it in any command the block holds in.
  if (root === '@message')
    return !!context.command && !context.within && (!item.scope.command || holdsIn(item, context));
  // A rule on every answer reading the request reads it in every request.
  if (root === 'request' && item.scope.messages) return context.message === 'requests';
  if (root === 'request') {
    const request = requestMessage(file, item.block);
    const { command } = context;
    return (
      !!request &&
      !!command &&
      same(command.name, request.name) &&
      (!command.section || command.section === request.section)
    );
  }
  if (unscoped(item)) return same(context.within, item.avp);
  return holdsIn(item, context);
}

/**
 * The blocks of a file on other AVPs whose rules read `name` where it is read: a condition on it, a value read from
 * it, an `equals` naming it, through a path or from the request an answer answers; and of those of other documents
 * `bases` gives, its companions' on its commands, which count as its own.
 */
export function readersFor(
  file: DadFile,
  name: string,
  context: ReadContext,
  bases: ConstraintBlock[] = [],
): ConstraintBlock[] {
  return [...constraintBlocks(file), ...bases.filter(isCompanion)].filter(item =>
    (item.block.readings ?? []).some(reading =>
      reading.rules.some(rule => ruleReferences(rule).some(ref => reaches(file, item, ref, name, context))),
    ),
  );
}

/**
 * Where a name on an interpreted rule's line is read, by the path to it: a member of the grouped AVP before it, of the
 * request, or of the block's own scope.
 */
export function referenceContext(file: DadFile, block: Block, { root, path }: ConstraintRef): ReadContext {
  if (path.length > 1) return { within: path[path.length - 2] };
  const { within, command, application, commandSection, commandTarget, messages } = scopeOf(block);
  // The checked message's top level: the block's command where it names one, else any.
  if (root === '@message')
    return command
      ? commandContext(file, command, application, commandSection ?? commandTarget?.section ?? undefined)
      : {};
  if (root === 'request' && messages) return { message: 'requests' };
  if (root === 'request') {
    const request = requestMessage(file, block);
    return request?.name
      ? {
          command: { name: request.name, application: request.command?.application_id, section: request.section },
          message: 'requests',
        }
      : {};
  }
  if (within) return { within };
  if (command) return commandContext(file, command, application, commandSection ?? commandTarget?.section ?? undefined);
  if (messages) return { message: messages };
  return { within: block.name ?? block.fields.AVP };
}

/** Where a block scoped to a command reads its names: that command, an answer or a request as the file prints it. */
function commandContext(
  file: DadFile,
  name: string,
  application: number | undefined,
  section: string | undefined,
): ReadContext {
  const message = messageOf(scopeMessage(file, { scope: { command: name, application, commandSection: section } }));
  return { command: { name, application, section }, ...(message ? { message } : {}) };
}

/**
 * Whether a block on every answer or request is set aside where a name is read: the file reads the AVP in a block of
 * its own on the command, or a companion's among `bases` does, which counts as its own (constraints.md, "Precedence").
 */
const setAside = (file: DadFile, item: ConstraintBlock, context: ReadContext, bases: ConstraintBlock[]) =>
  !!item.scope.messages &&
  [...constraintBlocks(file), ...bases.filter(isCompanion)].some(
    own => !!own.scope.command && own.avp === item.avp && holdsIn(own, context),
  );

/**
 * The blocks of a file scoped to a command that its body's lines cannot show: on an AVP its rule does not print, which
 * only its `* [ AVP ]` admits, or saying an AVP is never sent there (`absent`), the file's own and its companions'
 * among `bases`; then those on every answer or request holding there, the file's own and its bases' (`bases`), but
 * where a block of the file or a companion on the command reads the AVP. `members` are the names its rule prints.
 */
export function commandConstraints(
  file: DadFile,
  context: ReadContext,
  members: Set<string>,
  bases: ConstraintBlock[] = [],
): ConstraintBlock[] {
  const hidden = (item: ConstraintBlock) =>
    !members.has(item.avp) ||
    (item.block.readings ?? []).some(reading => reading.rules.some(rule => rule.kind === 'absent'));
  const own = [...constraintBlocks(file), ...bases.filter(isCompanion)].filter(
    item => !!item.scope.command && holdsIn(item, context) && hidden(item),
  );
  const messages = [...constraintBlocks(file), ...bases].filter(
    item => !!item.scope.messages && holdsIn(item, context) && hidden(item) && !setAside(file, item, context, bases),
  );
  return [...own, ...messages];
}

/**
 * The blocks on an AVP that hold where it is read: those of a file for the place first, then its companions' on the
 * command, which count as its own, then the others of `bases`, its bases' on every answer or request and its kin's
 * within a grouped AVP, then the file's for everywhere. A block of the file or a companion on the command sets aside
 * those on every answer or request.
 */
export function constraintsFor(
  file: DadFile,
  avp: string,
  context: ReadContext,
  bases: ConstraintBlock[] = [],
): ConstraintBlock[] {
  const found = [...constraintBlocks(file), ...bases].filter(
    item => item.avp === avp && holdsIn(item, context) && !setAside(file, item, context, bases),
  );
  const own = found.filter(item => !item.home);
  const companions = found.filter(isCompanion);
  return [
    ...own.filter(item => !unscoped(item)),
    ...companions,
    ...found.filter(item => item.home && !companions.includes(item)),
    ...own.filter(unscoped),
  ];
}

const baseItems = new WeakMap<BaseRuleIndex, Map<string, ConstraintBlock[]>>();

/** The blocks a grouped AVP's kin documents hold within it, nearest first, as `held` finds each document's. */
const kinItems = (
  kin: KinBlocks[],
  held: (id: string, holds: (item: ConstraintBlock) => boolean) => ConstraintBlock[],
) => kin.flatMap(({ document, blocks }) => held(document, item => blocks.includes(item.block.line)));

/**
 * The blocks of other documents holding in a document's lines, each with its `home`, the document holding it as
 * `base-rules.json` gives it, read as any file is: those of its companions on its commands, the procedures documents
 * whose Information Elements tables describe them, TS 29.228's on TS 29.229's Cx commands (`isCompanion`); those on
 * every answer or request of the documents it is built on, nearest first; and those its kin documents write within
 * each grouped AVP it prints, which hold in its print, on the members it reads none of its own within it, RFC 8581's
 * SourceID within RFC 7683's OC-OLR (constraints.md, "Precedence"). None without the index.
 */
export function baseConstraints(index: BaseRuleIndex | undefined, document: string): ConstraintBlock[] {
  if (!index) return [];
  let known = baseItems.get(index);
  if (!known) baseItems.set(index, (known = new Map()));
  let found = known.get(document);
  if (!found) {
    const held = (id: string, holds: (item: ConstraintBlock) => boolean) => {
      const home = baseFile(index, id, markConstraints);
      return home ? constraintBlocks(home).flatMap(item => (holds(item) ? [{ ...item, home }] : [])) : [];
    };
    found = [
      ...kinItems(companionsHolding(index, document), held),
      ...basesHolding(index, document).flatMap(id => held(id, item => !!item.scope.messages)),
      ...Object.values(kinHolding(index, document)).flatMap(kin => kinItems(kin, held)),
    ];
    known.set(document, found);
  }
  return found;
}

/**
 * The blocks a document's kin write within a grouped AVP it prints, which hold in its print, as `baseConstraints`
 * gives them: what a document reading the AVP the other defines reads with the origin's own (`withinOrigin`).
 */
export const kinConstraints = (index: BaseRuleIndex | undefined, document: string, grouped: string) =>
  baseConstraints(index, document).filter(item => !!item.scope.within && same(item.scope.within, grouped));

/** A file's Message blocks of a command, in file order. */
const messagesNamed = (file: DadFile, command: string) =>
  file.blocks.filter(block => block.type === 'Message' && same(block.name, command));

/** The application a command's Message block in a file is of, if the file has one naming it. */
const applicationOf = (file: DadFile, command: string) => messagesNamed(file, command)[0]?.command?.application_id;

/**
 * The Message block a block scoped to a command means: the one at its `; Command-Section:`, else the first of its
 * name and application. None where the file prints no such command.
 */
export function scopeMessage(file: DadFile, { scope }: Pick<ConstraintBlock, 'scope'>): Block | undefined {
  if (!scope.command) return undefined;
  const named = messagesNamed(file, scope.command);
  if (scope.commandSection) return named.find(block => block.section === scope.commandSection);
  return (
    named.find(
      block =>
        scope.application === undefined ||
        block.command?.application_id == null ||
        block.command.application_id === scope.application,
    ) ?? named[0]
  );
}

/**
 * The Message block of the request a block's rules read, which `request_target` names, of the block's application
 * where the clause prints it for several: in this file only, where it is the file's own.
 */
export function requestMessage(file: DadFile, block: Pick<Block, 'request_target' | 'fields'>): Block | undefined {
  const target = block.request_target;
  const own = (file as DadFile & { id?: string }).id;
  if (!target || (own && target.document !== own)) return undefined;
  const printed = file.blocks.filter(
    item => item.type === 'Message' && item.section === target.section && item.command?.request === true,
  );
  // A clause printing it for two applications, as TS 29.272's 7.2.9 does IDR: the block's application's.
  const application = Number(block.fields?.['Application-ID']);
  return printed.find(item => item.command?.application_id === application) ?? printed[0];
}

/** A command's short name as a file prints it, its abbreviation where its Message block has one. */
export const commandShort = (file: DadFile, command: string) =>
  messagesNamed(file, command).find(block => block.abbreviation)?.abbreviation ?? command;

/**
 * Where a block's members are read: a command's Message block or Information Elements table in the command, a
 * grouped AVP's rule within it. Nothing for any other block: a name there is read wherever.
 */
export function blockContext(file: DadFile, block: Block | undefined): ReadContext {
  if (!block) return {};
  if (block.type === 'Message' && block.name) {
    const message = messageOf(block);
    return {
      command: { name: block.name, application: block.command?.application_id, section: block.section },
      ...(message ? { message } : {}),
    };
  }
  if (block.type === 'Information Elements' && block.name) {
    const printed =
      block.fields['Command-Section'] ?? (block.described?.length === 1 ? block.described[0].section : null);
    const message = messageOf(messagesNamed(file, block.name)[0]);
    return {
      command: { name: block.name, application: applicationOf(file, block.name), section: printed },
      ...(message ? { message } : {}),
    };
  }
  if (block.type === 'Answer Message') return { message: 'answers', anyAnswer: true };
  if (block.type === 'Grouped AVP' && block.rule) return { within: block.rule.name };
  if (isInterpreted(block)) {
    const { within, command, application, commandSection, commandTarget, messages } = scopeOf(block);
    if (within) return { within };
    if (command)
      return commandContext(file, command, application, commandSection ?? commandTarget?.section ?? undefined);
    if (messages) return { message: messages };
  }
  return {};
}

/** Where an Information Elements row reads its AVP: within the grouped AVP it is set off under, or else the block's command. */
export function elementRowContext(block: Block, row: ElementRow, context: ReadContext): ReadContext {
  const parents = blockRowKey(block, row).parents;
  return parents.length ? { within: parents[parents.length - 1] } : context;
}

export { codecs, ruleKinds };

const KNOWN_KINDS = new Set<string>(Object.keys(ruleKinds));

/** A reading's rules are all `text-only`: the quote is the whole of it. */
export const textOnly = (rules: Pick<ConstraintRule, 'kind'>[]) =>
  rules.length > 0 && rules.every(rule => rule.kind === 'text-only');

/** "3 octets", "14 to 15 digits", "at least 1 character": a length's or a range's bounds, with a unit if it has one. */
function boundsWords(low: number | null | undefined, high: number | null | undefined, unit = ''): string {
  const counted = (count: number) => (unit ? ruleText.counted(count, ruleText.unit(count, unit)) : String(count));
  if (low != null && high != null)
    return low === high ? (unit ? counted(low) : ruleText.always(low)) : ruleText.between(low, counted(high));
  if (low != null) return ruleText.atLeast(counted(low));
  if (high != null) return ruleText.atMost(counted(high));
  return unit ? ruleText.anyNumberOf(unit) : ruleText.anyValue;
}

/**
 * A value as a rule names it: a number as it is, a name as its table spells it, one the rule's line quotes quoted: one
 * of digits only, which would read as a number, “16”, Report-Amount's value 4, and one of spaces or brackets, “TEMPORARILY
 * INACTIVE”, “EUTRAN-NB-IoT(LEO)”.
 */
const valueWords = (value: number | string) =>
  typeof value === 'string' && (/^\d+$/.test(value) || !BARE_VALUE.test(value))
    ? ruleText.namedValue(value)
    : String(value);

/** A bit as a rule names it: its number, or its bit table's name. */
const bitWords = (bit: number | string) => (typeof bit === 'number' ? String(bit) : ruleText.namedBit(bit));

/**
 * A `bits` rule in words by its relation, `said` its bits as "bit 1" or "bits 4, 5, 6, 7" and `list` them alone; none
 * for a relation the site does not know.
 */
const bitsRelations: Record<string, (said: string, list: string) => string> = {
  'at-most-one': said => ruleText.bitsAtMostOne(said),
  'at-least-one': said => ruleText.bitsAtLeastOne(said),
  set: said => ruleText.bitsSet(said),
  clear: said => ruleText.bitsClear(said),
  only: (_, list) => ruleText.bitsOnly(list),
};

/**
 * A rule's conditions where it may hold only where one of them holds, as a `members` or an `occurs` rule may: none
 * where it always holds, `null` where they are of a shape the site does not know.
 */
function conditionsIf(rule: Pick<ConstraintRule, 'conditions'>): Condition[][] | undefined | null {
  const raw = rule.conditions as unknown;
  if (raw == null || (Array.isArray(raw) && !raw.length)) return undefined;
  return alternativesOf(rule) ?? null;
}

/**
 * "if" and a rule's conditions in words, a list of values a piece of its own; none where it always holds. `counted`
 * is the AVP an `occurs` rule counts, whose conditions on it read every instance of it.
 */
const ifPieces = (alternatives: Condition[][] | undefined, counted?: string): WordPiece[] =>
  alternatives ? [ruleText.ifConditions, ...alternativesPieces(alternatives, counted)] : [];

/**
 * A `members` rule's words around the names it lists, which a popup links as AVP names: "at least one of", the names,
 * "present"; one name "present" alone; `only` "no members present except" them; `at-most-one` "at most one of" them
 * "present", `exactly-one` "exactly one of"; and `conditions`, "if" and where it holds, where it holds only there.
 * Nothing for a relation or conditions the site does not know.
 */
export function membersParts(rule: Pick<ConstraintRule, 'relation' | 'members' | 'conditions'>) {
  const names = rule.members ?? [];
  const alternatives = conditionsIf(rule);
  if (alternatives === null) return undefined;
  const conditions = ifPieces(alternatives);
  const several = names.length > 1;
  if (rule.relation === 'at-least-one')
    return { before: several ? ruleText.membersAtLeastOneOf : '', names, after: ruleText.membersPresent, conditions };
  if (rule.relation === 'only') return { before: ruleText.membersOnly, names, after: '', conditions };
  if (rule.relation === 'at-most-one')
    return {
      before: several ? ruleText.membersAtMostOneOf : ruleText.membersAtMostOne,
      names,
      after: ruleText.membersPresent,
      conditions,
    };
  if (rule.relation === 'exactly-one')
    return {
      before: several ? ruleText.membersExactlyOneOf : ruleText.membersExactlyOne,
      names,
      after: ruleText.membersPresent,
      conditions,
    };
  return undefined;
}

/**
 * An `occurs` rule in words: how many instances of its AVP each instance of its scope holds, "at most 2", "exactly
 * one", "1 to 3", "at least one", then "if" and its conditions where it holds only there, a condition on the AVP it
 * counts, `counted`, one any instance meets: "at most one if any Specific-Action is INDICATION_OF_LOSS_OF_BEARER and
 * any Specific-Action is INDICATION_OF_RECOVERY_OF_BEARER" (constraints.md, "The block"). None for bounds or conditions
 * the site does not know.
 */
function occursPieces(
  rule: Pick<ConstraintRule, 'low' | 'high' | 'conditions'>,
  counted?: string,
): WordPiece[] | undefined {
  const alternatives = conditionsIf(rule);
  const count = countWords(rule.low, rule.high);
  if (alternatives === null || count === undefined) return undefined;
  return [count, ...ifPieces(alternatives, counted)];
}

/**
 * Where a path starts: `request` the request an answer answers, `@message` the checked message's top level, `@header`
 * a field of its header, which `path` names alone (`R`, `P`, `E`, `T`, `Application-ID`, `Command-Code`); null the
 * block's scope.
 */
export type ConstraintRoot = 'request' | '@message' | '@header';

/** The header fields `@header/` names: its flags, a condition on one taking no test, and its two numbers. */
export const HEADER_FLAGS = ['R', 'P', 'E', 'T'];
const HEADER_NUMBERS = ['Application-ID', 'Command-Code'];

/**
 * An AVP a rule reads beside its own: `path` the names from the block's scope down to it, through the grouped AVPs it
 * names, `root` where it starts, else null; `count` where it is `count(PATH)`, how many AVPs the path names, and
 * `where` its steps' instance selectors, `step` an index into `path`, the instances kept where each of `tests`, a
 * condition on a member of that instance, holds.
 */
export interface ConstraintRef {
  root: ConstraintRoot | null;
  path: string[];
  count?: boolean;
  where?: { step: number; tests: Condition[] }[];
}

/**
 * An octet string a rule compares a payload with: `text`, the UTF-8 octets of its characters, or `hex`, its octets;
 * with `starts`, a payload beginning with those octets meets it.
 */
export interface Literal {
  text?: string;
  hex?: string;
  starts: boolean;
}

/** A value a list holds: a number, a name, a range of numbers, both ends included, `high` null for no bound, or octets. */
export type ListedValue = number | string | { low: number; high: number | null } | Literal;

/**
 * A condition of a rule as the site reads it: the AVP its reference names present, holding `value`, holding one of
 * `values` (an `in` list), or with `bit`; a header flag set.
 */
export interface Condition extends ConstraintRef {
  value?: number | string | ConstraintRef | Literal;
  values?: ListedValue[];
  bit?: number | string;
  negated: boolean;
}

const isLiteral = (value: unknown): value is Literal => isObject(value) && ('text' in value || 'hex' in value);
const isRange = (value: unknown): value is { low: number; high: number | null } => isObject(value) && 'low' in value;
const isReference = (value: unknown): value is ConstraintRef => isObject(value) && 'path' in value;

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const isScalar = (value: unknown): value is number | string => typeof value === 'number' || typeof value === 'string';

/**
 * A reference as the export gives one, `{root, path, count, where}`; none for a shape the site does not know. A header
 * field is one name of those the grammar has, and is no count; a selector's step is one of the path's, its tests
 * conditions on a member of it, with no root.
 */
export function referenceOf(value: unknown): ConstraintRef | undefined {
  if (!isObject(value)) return undefined;
  const root = value.root ?? null;
  const { path, count, where } = value;
  if (root !== null && root !== 'request' && root !== '@message' && root !== '@header') return undefined;
  if (!Array.isArray(path) || !path.length || !path.every(name => typeof name === 'string' && name)) return undefined;
  if (count != null && typeof count !== 'boolean') return undefined;
  if (
    root === '@header' &&
    (path.length !== 1 || count || where != null || ![...HEADER_FLAGS, ...HEADER_NUMBERS].includes(path[0]))
  )
    return undefined;
  const selectors: NonNullable<ConstraintRef['where']> = [];
  if (where != null) {
    if (!Array.isArray(where)) return undefined;
    for (const selector of where as unknown[]) {
      if (!isObject(selector) || !Number.isInteger(selector.step) || !Array.isArray(selector.tests)) return undefined;
      const step = selector.step as number;
      const tests = (selector.tests as unknown[]).map(conditionOf);
      if (step < 0 || step >= path.length || !tests.length || tests.some(test => !test || test.root)) return undefined;
      selectors.push({ step, tests: tests as Condition[] });
    }
  }
  return {
    root: root as ConstraintRoot | null,
    path: path as string[],
    ...(count ? { count: true } : {}),
    ...(selectors.length ? { where: selectors } : {}),
  };
}

/** An octet literal as the export gives one, `{text}` or `{hex}` and `starts`; none for another shape. */
function literalOf(value: unknown): Literal | undefined {
  if (!isObject(value) || Object.keys(value).some(key => !['text', 'hex', 'starts'].includes(key))) return undefined;
  const text = value.text ?? undefined;
  const hex = value.hex ?? undefined;
  if ((text === undefined) === (hex === undefined)) return undefined;
  if ((text !== undefined && typeof text !== 'string') || (hex !== undefined && typeof hex !== 'string'))
    return undefined;
  if (value.starts != null && typeof value.starts !== 'boolean') return undefined;
  return {
    ...(text === undefined ? {} : { text }),
    ...(hex === undefined ? {} : { hex }),
    starts: value.starts === true,
  };
}

/** A list's value as the export gives one: a number, a name, a range, `high` none for an open one, or octets. */
function listedOf(value: unknown): ListedValue | undefined {
  if (isScalar(value)) return value;
  if (isLiteral(value)) return literalOf(value);
  if (!isObject(value) || Object.keys(value).some(key => key !== 'low' && key !== 'high')) return undefined;
  const { low, high } = value;
  if (!Number.isInteger(low) || (high != null && !Number.isInteger(high))) return undefined;
  return { low: low as number, high: (high ?? null) as number | null };
}

/** A rule's list, of `values` or `exclude`, as the site reads it; none where an item is of a shape it does not know. */
export function itemsOf(rule: Pick<ConstraintRule, 'values'>): ListedValue[] | undefined {
  const raw = (rule.values ?? []) as unknown[];
  if (!Array.isArray(raw)) return undefined;
  const items = raw.map(listedOf);
  return items.some(item => item === undefined) ? undefined : (items as ListedValue[]);
}

/**
 * A condition as the export gives one, an older export's `avp` read as a path of one, `values` empty for a test of
 * another kind; none for any other shape.
 */
function conditionOf(raw: unknown): Condition | undefined {
  if (!isObject(raw)) return undefined;
  const ref =
    referenceOf(raw) ??
    (raw.path === undefined && raw.root == null && typeof raw.avp === 'string' && raw.avp
      ? { root: null, path: [raw.avp] }
      : undefined);
  if (!ref || (raw.negated != null && typeof raw.negated !== 'boolean')) return undefined;
  const { value, bit } = raw;
  if (raw.values != null && !Array.isArray(raw.values)) return undefined;
  const values = ((raw.values ?? []) as unknown[]).map(listedOf);
  if (values.some(item => item === undefined)) return undefined;
  if ([value != null, bit != null, values.length > 0].filter(Boolean).length > 1) return undefined;
  const read =
    value == null ? undefined : isScalar(value) ? value : isLiteral(value) ? literalOf(value) : referenceOf(value);
  if (value != null && read === undefined) return undefined;
  if (bit != null && !isScalar(bit)) return undefined;
  // A header flag takes no test; a header number, a count, an integer or integers and ranges.
  if (ref.root === '@header' && HEADER_FLAGS.includes(ref.path[0]) && (value != null || bit != null || values.length))
    return undefined;
  return {
    ...ref,
    ...(read === undefined ? {} : { value: read }),
    ...(values.length ? { values: values as ListedValue[] } : {}),
    ...(bit == null ? {} : { bit }),
    negated: raw.negated === true,
  };
}

/**
 * A rule's conditions as alternatives, any of which holding is enough, each conditions that must all hold; an older
 * export's flat list as alternatives of one. None where a shape is not one the site knows, or there are none.
 */
export function alternativesOf(rule: Pick<ConstraintRule, 'conditions'>): Condition[][] | undefined {
  const raw = rule.conditions as unknown;
  if (!Array.isArray(raw) || !raw.length) return undefined;
  const alternatives = raw.map(alternative =>
    Array.isArray(alternative) ? alternative.map(conditionOf) : [conditionOf(alternative)],
  );
  if (alternatives.some(alternative => !alternative.length || alternative.some(item => !item))) return undefined;
  return alternatives as Condition[][];
}

/** The kinds comparing the AVP's value with another's their `reference` names. */
const RELATIONS = new Set(['equals', 'differs', 'at-most', 'at-least', 'below']);

/**
 * Every path a rule reads beside its own AVP, in the order its line prints them: an `equals`'s or another relation's
 * target, then its conditions and the values they read, a header field among them. A selector's tests are on members
 * of its step's AVP: `selectorReferences` gives those.
 */
export function rulePaths(rule: ConstraintRule): ConstraintRef[] {
  const found: ConstraintRef[] = [];
  if (RELATIONS.has(rule.kind)) {
    const reference = referenceOf(rule.reference);
    if (reference) found.push(reference);
  }
  for (const alternative of alternativesOf(rule) ?? [])
    for (const condition of alternative) {
      const { root, path, count, where, value } = condition;
      found.push({ root, path, ...(count ? { count } : {}), ...(where ? { where } : {}) });
      if (isReference(value)) found.push(value);
    }
  return found;
}

/** The members a path's selectors test, each a path of its own through the step it selects on. */
export const selectorReferences = ({ root, path, where }: ConstraintRef): ConstraintRef[] =>
  (where ?? []).flatMap(({ step, tests }) =>
    tests.map(test => ({ root, path: [...path.slice(0, step + 1), ...test.path] })),
  );

/**
 * Every AVP a rule reads beside its own: its paths' as `rulePaths` gives them, a header field none, and the members
 * their selectors test.
 */
export const ruleReferences = (rule: ConstraintRule): ConstraintRef[] =>
  rulePaths(rule).flatMap(ref => (ref.root === '@header' ? [] : [ref, ...selectorReferences(ref)]));

/** Whether a rule reads the request its answer answers, which the Wireshark plugin checks only with that request. */
export const readsRequest = (rule: ConstraintRule) => ruleReferences(rule).some(ref => ref.root === 'request');

/**
 * An AVP a rule reads, in words: "Result-Code", "the request's IDR-Flags", "MIP-Home-Agent-Host in MIP6-Agent-Info",
 * "Monitoring-Event-Configuration in the request's Subscription-Data".
 */
export function referenceWords({ root, path, count, where }: ConstraintRef): string {
  if (root === '@header') return ruleText.headerField[path[0]] ?? path[0];
  const steps = path.map((name, index) => {
    const tests = (where ?? []).filter(selector => selector.step === index).flatMap(selector => selector.tests);
    return tests.length ? ruleText.selected(name, tests.map(test => conditionWords(test)).join(ruleText.and)) : name;
  });
  const rooted = root === 'request' ? ruleText.requests : root === '@message' ? ruleText.messages : String;
  const name = steps[steps.length - 1];
  const parents = steps.slice(0, -1).join(ruleText.pathJoin);
  const said = parents ? ruleText.memberIn(name, rooted(parents)) : rooted(name);
  return count ? ruleText.countOf(said) : said;
}

/**
 * Words with the lists of values a condition holds one of left apart, `{ values }` each value in words, which a popup
 * folds after the first few and a title cuts after the first (`piecesText`).
 */
export type WordPiece = string | { values: string[] };

/** Where a template's words put what is filled in: they are split around it, so a list goes there as a piece. */
const SLOT = '\u0000';

/** A template's words around a piece put in its slot: "Result-Code is one of ", the list, "". */
const around = (template: (slot: string) => string, piece: WordPiece | WordPiece[]): WordPiece[] => {
  const [before, after = ''] = template(SLOT).split(SLOT);
  return [before, ...(Array.isArray(piece) ? piece : [piece]), after].filter(part => part !== '');
};

/** How many of a list's values a popup shows before its "and 11 more". */
export const LIST_SHOWN = 3;

/** A list in a title: whole where short, else its first value and how many there are, "A, … (14 values)". */
export const listWords = (values: string[]) =>
  values.length > LIST_SHOWN + 1 ? ruleText.listCut(values[0], values.length) : values.join(ruleText.listJoin);

/** Pieces as one string, each list as `listWords` says it. */
export const piecesText = (pieces: WordPiece[]) =>
  pieces.map(piece => (typeof piece === 'string' ? piece : listWords(piece.values))).join('');

/**
 * Octets as the text they spell, where they are UTF-8 of printable characters and line ends, a line end as `\n` or
 * `\r`: "uplink\ndescription\n" for TS 29.214's Codec-Data lines. None for any other.
 */
function hexText(hex: string): string | undefined {
  if (!/^(?:[0-9a-f]{2})+$/.test(hex)) return undefined;
  const octets = new Uint8Array(hex.match(/../g)!.map(pair => Number.parseInt(pair, 16)));
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(octets);
  } catch {
    return undefined;
  }
  const control = (code: number) => (code < 0x20 && code !== 0x0a && code !== 0x0d) || (code >= 0x7f && code <= 0x9f);
  if ([...text].some(char => control(char.codePointAt(0)!))) return undefined;
  return text.replace(/\r/g, '\\r').replace(/\n/g, '\\n');
}

/** An octet literal in words: “EAP-AKA”, 0x0001, "text starting with “flus”". */
export function literalWords({ text, hex, starts }: Literal): string {
  const read = hex === undefined ? undefined : hexText(hex);
  const said =
    text !== undefined
      ? ruleText.text(text)
      : read === undefined
        ? ruleText.hex(hex ?? '')
        : ruleText.hexReading(ruleText.hex(hex ?? ''), read);
  if (!starts) return said;
  return text !== undefined ? ruleText.textStarting(said) : ruleText.octetsStarting(said);
}

/** A value of a list in words: a number or a name as a rule names it, a range "5000 to 5999", "5000 or more", octets. */
const listedWords = (value: ListedValue): string =>
  isLiteral(value)
    ? literalWords(value)
    : isRange(value)
      ? value.high == null
        ? ruleText.orMore(value.low)
        : ruleText.between(value.low, String(value.high))
      : valueWords(value as number | string);

/**
 * A condition in words: "DSR-Flags has bit “Trace Data Withdrawal” set", "Result-Code is DIAMETER_SUCCESS", "the
 * request's ULR-Flags does not have bit “Skip Subscriber Data” set", "MIP-Home-Agent-Host in MIP6-Agent-Info is
 * absent", "Result-Code equals the request's Result-Code", "Result-Code is one of A, B, 5000 to 5999", the list a
 * piece of its own.
 */
export function conditionPieces(condition: Condition, counted?: string): WordPiece[] {
  const { values, negated } = condition;
  if (!values?.length) return [conditionWords(condition, counted)];
  const avp = subjectWords(condition, counted);
  const said = values.map(listedWords);
  if (said.length === 1) return [negated ? ruleText.isNot(avp, said[0]) : ruleText.is(avp, said[0])];
  return around(slot => (negated ? ruleText.isNoneOf(avp, slot) : ruleText.isOneOf(avp, slot)), { values: said });
}

/**
 * The AVP a condition is on, in words: as `referenceWords` says it, but where it is `counted`, the AVP an `occurs` rule
 * counts, in its own scope, tested for a value or bit, which any of its instances may meet, "any Specific-Action".
 */
function subjectWords(condition: Condition, counted?: string): string {
  const { root, path, value, values, bit, negated } = condition;
  const anyInstance =
    !!counted &&
    !root &&
    path.length === 1 &&
    path[0] === counted &&
    !negated &&
    (value != null || !!values?.length || bit != null);
  return anyInstance ? ruleText.anyInstance(counted!) : referenceWords(condition);
}

/** A condition in words, a list of values as a title says it: "Result-Code is one of A, … (14 values)". */
export function conditionWords(condition: Condition, counted?: string): string {
  const { bit, value, values, negated } = condition;
  if (values?.length) return piecesText(conditionPieces(condition, counted));
  const avp = subjectWords(condition, counted);
  // A header flag, which a condition reads set.
  if (condition.root === '@header' && HEADER_FLAGS.includes(condition.path[0]) && value == null)
    return negated ? ruleText.flagIsClear(avp) : ruleText.flagIsSet(avp);
  if (isLiteral(value))
    return negated ? ruleText.isNot(avp, literalWords(value)) : ruleText.is(avp, literalWords(value));
  // A Feature-List's bit named by its features table: a feature.
  if (typeof bit === 'string' && condition.path[condition.path.length - 1] === 'Feature-List')
    return negated ? ruleText.lacksFeature(avp, bitWords(bit)) : ruleText.hasFeature(avp, bitWords(bit));
  if (bit != null) return negated ? ruleText.lacksBit(avp, bitWords(bit)) : ruleText.hasBit(avp, bitWords(bit));
  if (isReference(value)) {
    const other = referenceWords(value);
    return negated ? ruleText.differsFrom(avp, other) : ruleText.equalsOther(avp, other);
  }
  if (value != null)
    return negated
      ? ruleText.isNot(avp, valueWords(value as number | string))
      : ruleText.is(avp, valueWords(value as number | string));
  return negated ? ruleText.isAbsent(avp) : ruleText.isPresent(avp);
}

/**
 * Alternatives in words, the conditions of each joined by "and" and the alternatives by "or", after a comma where one
 * of them joins several, as "and" binds tighter; `counted` an `occurs` rule's AVP, as `subjectWords` says it.
 */
export function alternativesPieces(alternatives: Condition[][], counted?: string): WordPiece[] {
  const or = alternatives.some(alternative => alternative.length > 1) ? ruleText.orAfterAnd : ruleText.or;
  return alternatives.flatMap((alternative, index) => [
    ...(index ? [or] : []),
    ...alternative.flatMap((condition, at) => [...(at ? [ruleText.and] : []), ...conditionPieces(condition, counted)]),
  ]);
}

/** Alternatives in words, as `alternativesPieces` says them, each list cut as a title cuts it. */
export const alternativesWords = (alternatives: Condition[][]) => piecesText(alternativesPieces(alternatives));

const predicateWords: Record<string, string> = {
  'present-if': ruleText.presentIf,
  'absent-if': ruleText.absentIf,
  requires: ruleText.requires,
  excludes: ruleText.excludes,
};

/**
 * A document's reference as a reader writes it, where the corpus holds no edition to name it by: `TS23.003` is
 * "TS 23.003" and `RFC6733` "RFC 6733"; any other, as `3GPP2-A.S0022`, as the export gives it.
 */
export const referenceText = (reference: string) => reference.replace(/^(TS|TR|RFC)(?=\d)/, '$1 ');

/**
 * An element rule's words around its document, which a popup links where the corpus holds it: "encoded as", the
 * document as a reader writes it, and "section 4.4 “Zone Code”".
 */
export function elementParts(rule: Pick<ConstraintRule, 'document' | 'clause' | 'element'>) {
  const after = [rule.clause && ruleText.clause(rule.clause), rule.element && ruleText.element(rule.element)]
    .filter(Boolean)
    .join(' ');
  return { before: ruleText.encodedAs, document: rule.document ? referenceText(rule.document) : null, after };
}

/** An element rule's entry in the corpus's element registry, what the element is and how far it is checked. */
export const elementEntry = (rule: ConstraintRule) =>
  rule.kind === 'encoding' && rule.codec === 'element' ? (rule.element_entry ?? undefined) : undefined;

/** The keywords an `ip-filter` end's address may be where a clause names none, and its ports' form. */
const FILTER_KEYWORDS = ['any', 'assigned'];
const FILTER_PORTS = 'ports';

/**
 * How a clause restricts an `ip-filter` further, in words, each restriction a part: "out only", "source an address or
 * “any”, ports: a single port or range". An end left as an unnamed end is, both keywords and a list of ports, says
 * nothing. None where a part is of a shape the site does not know.
 */
export function filterParts(filter: ConstraintIpFilter): string[] | undefined {
  const parts: string[] = [];
  const { direction } = filter;
  if (direction != null) {
    if (direction !== 'in' && direction !== 'out') return undefined;
    parts.push(filterText.direction(direction));
  }
  for (const [end, said] of [
    ['source', filterText.source],
    ['destination', filterText.destination],
  ] as const) {
    const given = filter[end];
    if (given == null) continue;
    const keywords = (given.keywords ?? FILTER_KEYWORDS) as unknown[];
    const ports = (given.ports ?? FILTER_PORTS) as string;
    if (!Array.isArray(keywords) || keywords.some(word => !FILTER_KEYWORDS.includes(word as string))) return undefined;
    if (!(ports in filterText.ports)) return undefined;
    const keywordsSaid = FILTER_KEYWORDS.filter(word => keywords.includes(word));
    if (keywordsSaid.length === FILTER_KEYWORDS.length && ports === FILTER_PORTS) continue;
    parts.push(
      said(
        filterText.address(keywordsSaid.map(ruleText.namedValue)),
        ports === FILTER_PORTS ? undefined : filterText.ports[ports as keyof typeof filterText.ports],
      ),
    );
  }
  return parts;
}

/** The codec an encoding rule names, an element with its document, clause and name; none for a filter it cannot say. */
function encodingWords(rule: ConstraintRule): string | undefined {
  if (rule.codec === 'element') {
    const { before, document, after } = elementParts(rule);
    const placeholder = rule.clause ? '' : ruleText.anotherElement;
    return [before, document ?? placeholder, after].filter(Boolean).join(' ');
  }
  const codec = rule.codec ? codecs[rule.codec] : undefined;
  if (!codec) return ruleText.encodedAsCodec(rule.codec ?? ruleText.aCodec);
  if (rule.codec !== 'ip-filter' || rule.filter == null) return codec.words;
  const parts = typeof rule.filter === 'object' ? filterParts(rule.filter) : undefined;
  if (!parts) return undefined;
  return parts.length ? filterText.restricted(codec.words, parts.join(filterText.join)) : codec.words;
}

/**
 * Where a rule is said to hold, for a `unique` or an `absent` rule: the grouped AVP, the command by its short name, or
 * every answer or request.
 */
export interface RuleWhere {
  within?: string;
  command?: string;
  messages?: MessageKind;
  /** The AVP the rule is on, which an `occurs` rule counts. */
  on?: string;
}

/**
 * A rule in plain words: "3 octets", "0 to 255", "not 0", "TBCD-encoded E.164 number", "present only if DSR-Flags
 * has bit “X” set", "read as FALSE when absent", "at most one of bits 3, 6 set", "at least one of A, B present",
 * "unique across APN-Configuration instances" for a `unique` rule `within` it, "is 1 if Monitoring-Type is 1", "holds
 * the same value as the request's User-Name", "never sent in STR" for an `absent` rule in that command. `printed` is
 * the rule's line as the file prints it, which a kind, relation or condition the site does not know is said by.
 */
export const ruleWords = (rule: ConstraintRule, printed: string, where: RuleWhere = {}): string =>
  piecesText(rulePieces(rule, printed, where));

/** A rule in words as `ruleWords` says it, with each list of values a condition holds one of a piece of its own. */
export function rulePieces(rule: ConstraintRule, printed: string, where: RuleWhere = {}): WordPiece[] {
  const said = sayRule(rule, printed, where);
  return Array.isArray(said) ? said : [said];
}

/**
 * Whether a rule holds a number JavaScript cannot hold exactly, beyond 2^53: the export writes every integer exactly, up
 * to 2^64 - 1, which `JSON.parse` rounds, so such a rule is said as its line prints it.
 */
function inexact(value: unknown): boolean {
  if (typeof value === 'number') return Number.isInteger(value) && !Number.isSafeInteger(value);
  if (Array.isArray(value)) return value.some(inexact);
  return isObject(value) && Object.values(value).some(inexact);
}

/**
 * A count in words, as an `occurs` or a `members total` rule bounds one: "exactly one", "at most 2", "1 to 3", "at
 * least one"; none for bounds of a shape the site does not know.
 */
function countWords(low: unknown, high: unknown): string | undefined {
  if (!Number.isInteger(low) || (high != null && !Number.isInteger(high))) return undefined;
  const from = low as number;
  if (high != null && (high as number) < from) return undefined;
  return high === from
    ? ruleText.occursExactly(from)
    : high == null
      ? ruleText.occursAtLeast(from)
      : from === 0
        ? ruleText.occursAtMost(high as number)
        : ruleText.occursBetween(from, high as number);
}

/** A `members total` rule in words: "holds exactly one member in all", "holds no members", then "if" and its conditions. */
function membersTotalPieces(rule: Pick<ConstraintRule, 'low' | 'high' | 'conditions'>): WordPiece[] | undefined {
  const alternatives = conditionsIf(rule);
  const count = countWords(rule.low, rule.high);
  if (alternatives === null || count === undefined) return undefined;
  const said =
    rule.low === 0 && rule.high === 0
      ? ruleText.membersNone
      : ruleText.membersTotal(count, rule.high === 1 || (rule.high == null && rule.low === 1));
  return [said, ...ifPieces(alternatives)];
}

/** What a rule's value is said to be, without its conditions; none where the site cannot say it. */
function valueRuleWords(rule: ConstraintRule, where: RuleWhere): string | WordPiece[] | undefined {
  switch (rule.kind) {
    case 'length':
      return boundsWords(rule.low, rule.high, rule.unit ?? ruleText.octets);
    case 'range':
      return boundsWords(rule.low, rule.high);
    case 'exclude': {
      const items = itemsOf(rule);
      if (!items?.length) return undefined;
      const said = items.map(listedWords);
      return said.length > 1 ? ruleText.noneOf(said.join(ruleText.listJoin)) : ruleText.not(said[0]);
    }
    case 'encoding':
      return encodingWords(rule);
    case 'bits': {
      const bits = (rule.bits ?? []) as (number | string)[];
      const list = bits.map(bitWords).join(', ');
      const say = bitsRelations[rule.relation ?? ''];
      return say ? say(ruleText.bits(bits.length, list), list) : undefined;
    }
    case 'equals':
    case 'differs':
    case 'at-most':
    case 'at-least':
    case 'below': {
      const reference = referenceOf(rule.reference);
      if (!reference) return undefined;
      const other = referenceWords(reference);
      return rule.kind === 'equals' ? ruleText.sameValueAs(other) : ruleText.relations[rule.kind](other);
    }
    case 'flag': {
      if (rule.avp_flag !== 'M' || (rule.relation !== 'set' && rule.relation !== 'clear')) return undefined;
      const said = ruleText.flag(rule.avp_flag, rule.relation === 'set');
      return rule.deep ? ruleText.flagDeep(said) : said;
    }
    case 'values': {
      const items = itemsOf(rule);
      if (!items?.length) return undefined;
      const said = items.map(listedWords);
      return said.length > 1 ? ruleText.oneOf(said.join(ruleText.listJoin)) : said[0];
    }
    default:
      return void where;
  }
}

/** The kinds whose value or relation may hold only where conditions after `if` do. */
const CONDITIONED = new Set([
  'length',
  'range',
  'exclude',
  'encoding',
  'bits',
  'equals',
  'differs',
  'at-most',
  'at-least',
  'below',
  'flag',
]);

function sayRule(rule: ConstraintRule, printed: string, where: RuleWhere): string | WordPiece[] {
  const { within } = where;
  const kind = rule.kind as string;
  if (!KNOWN_KINDS.has(kind) || inexact(rule)) return printed.trim();
  if (CONDITIONED.has(kind)) {
    const said = valueRuleWords(rule, where);
    const alternatives = conditionsIf(rule);
    if (said === undefined || alternatives === null) return printed.trim();
    return [...(Array.isArray(said) ? said : [said]), ...ifPieces(alternatives)];
  }
  switch (rule.kind) {
    case 'default':
      return ruleText.readAs(rule.value == null ? ruleText.aDefault : valueWords(rule.value));
    case 'members': {
      const parts = membersParts(rule);
      return parts
        ? [[parts.before, parts.names.join(', '), parts.after].filter(Boolean).join(' '), ...parts.conditions]
        : printed.trim();
    }
    case 'members-total':
      return membersTotalPieces(rule) ?? printed.trim();
    case 'occurs':
      return occursPieces(rule, where.on) ?? printed.trim();
    case 'present': {
      if (!where.within && !where.command && where.messages) return ruleText.requiredInMessages(where.messages);
      const scope = where.within ?? where.command;
      return scope ? ruleText.requiredIn(scope) : ruleText.required;
    }
    case 'unique':
      return ruleText.differs(within ?? ruleText.groupedAvp);
    case 'values': {
      const said = valueRuleWords(rule, where);
      const alternatives = conditionsIf(rule);
      if (said === undefined || alternatives === null) return printed.trim();
      if (!alternatives) return ruleText.valuesAlways(said as string);
      return around(slot => ruleText.values(said as string, slot), alternativesPieces(alternatives));
    }
    case 'absent': {
      if (!where.within && !where.command && where.messages) return ruleText.neverSentInMessages(where.messages);
      const scope = where.within ?? where.command;
      return scope ? ruleText.neverSentIn(scope) : ruleText.neverSent;
    }
    case 'text-only':
      return ruleText.textOnly;
    default: {
      const alternatives = alternativesOf(rule);
      if (!alternatives || !(kind in predicateWords)) return printed.trim();
      return [`${predicateWords[kind]} `, ...alternativesPieces(alternatives)];
    }
  }
}

/**
 * A codec's layout, for the title of a rule naming it; none for an element its entry says, as the rows under the rule
 * do.
 */
export const ruleNote = (rule: ConstraintRule): string | undefined =>
  rule.kind === 'encoding' && rule.codec && !elementEntry(rule) ? codecs[rule.codec]?.layout : undefined;

/**
 * "within APN-Configuration", "within Supported-Features, in SWm messages", "in DSR", "in every answer", "wherever
 * used": where a block's rules hold, `application` naming an application by its id, as the corpus's registries do.
 */
export function scopeWords(
  { scope }: Pick<ConstraintBlock, 'scope'>,
  short: (command: string) => string = String,
  application: (id: number) => string = String,
) {
  const format = (words: string) => (scope.format ? `${words}, ${scopeText.format}` : words);
  if (scope.withinPath && scope.command)
    return scopeText.withinIn(scope.withinPath.join(ruleText.pathJoin), short(scope.command));
  if (scope.within)
    return format(
      scope.application === undefined
        ? scopeText.within(scope.within)
        : scopeText.withinFor(scope.within, application(scope.application)),
    );
  if (scope.command) return scopeText.in(short(scope.command));
  if (scope.messages) return scopeText.every(scope.messages);
  if (scope.application !== undefined) return format(scopeText.messagesOf(application(scope.application)));
  return scope.format ? scopeText.format : scopeText.wherever;
}

/**
 * What a ¶'s title says beside where a block was read from, where its line alone does not say where it holds: "in every
 * answer", "in SWm messages". Nothing for any other block.
 */
export function scopeQualifier(
  { scope }: Pick<ConstraintBlock, 'scope'>,
  application: (id: number) => string = String,
  short: (command: string) => string = String,
): string | undefined {
  if (scope.messages) return scopeText.every(scope.messages);
  if (scope.withinPath && scope.command) return scopeText.in(short(scope.command));
  const said = [
    !scope.command && scope.application !== undefined && scopeText.messagesOf(application(scope.application)),
    !scope.command && scope.format && scopeText.format,
  ].filter(Boolean);
  return said.length ? said.join(', ') : undefined;
}

/**
 * Where a block's rules are said to hold, for `ruleWords`: its grouped AVP, its command as `short` names it, or every
 * answer or request.
 */
export const ruleWhere = (
  { scope, avp }: Pick<ConstraintBlock, 'scope'> & Partial<Pick<ConstraintBlock, 'avp'>>,
  short: (command: string) => string = String,
): RuleWhere => ({
  ...(scope.within ? { within: scope.within } : {}),
  ...(scope.command ? { command: short(scope.command) } : {}),
  ...(scope.messages ? { messages: scope.messages } : {}),
  ...(avp ? { on: avp } : {}),
});

/** A line's text as the file prints it, its newline left out. */
export const lineText = (file: DadFile, line: number) =>
  (file.lines[line]?.tokens ?? [])
    .map(token => token.text)
    .join('')
    .replace(/\n$/, '');

/** A line the formatter wrapped a rule onto, after a comma of an `in` list: indented eight spaces. */
const CONTINUED = /^ {8}\S/;
const textOf = (lines: Line[], index: number) => (lines[index]?.tokens ?? []).map(token => token.text).join('');

/**
 * The lines a rule is printed on, first to last: its own, the export's `line`, and those the formatter wrapped it onto
 * after it.
 */
export function ruleLines({ lines }: Pick<DadFile, 'lines'>, rule: Pick<ConstraintRule, 'line'>): number[] {
  let last = rule.line;
  while (CONTINUED.test(textOf(lines, last + 1))) last++;
  return Array.from({ length: last - rule.line + 1 }, (_, index) => rule.line + index);
}

/** A line a quote is wrapped over: `> ` and its text. A bare `>` stands between two quotes of one reading. */
const QUOTED = /^> /;
const BETWEEN_QUOTES = /^>\s*(;;.*)?$/;
/** A reading's last line where its quotes state more than its rules check. */
const PARTIAL = /^ {4}partial\b/;

/**
 * The lines a quote is printed on, first to last: its own, the export's `line`, and the `> ` lines the formatter wrapped
 * it over after it, up to a bare `>`, which opens the reading's next quote, or its first rule.
 */
export function quoteLines({ lines }: Pick<DadFile, 'lines'>, quote: Pick<ConstraintQuote, 'line'>): number[] {
  let last = quote.line;
  while (QUOTED.test(textOf(lines, last + 1))) last++;
  return Array.from({ length: last - quote.line + 1 }, (_, index) => quote.line + index);
}

/** The line a reading ends in `partial` on, after its last rule, where the export marks it so. */
export function partialLine({ lines }: Pick<DadFile, 'lines'>, reading: ConstraintReading): number | undefined {
  if (!reading.partial || !reading.rules.length) return undefined;
  const last = Math.max(...reading.rules.flatMap(rule => ruleLines({ lines }, rule)));
  for (let line = last + 1; line < lines.length; line++) {
    const text = textOf(lines, line);
    if (PARTIAL.test(text)) return line;
    // A comment of a line of its own may stand between; anything else ends the reading.
    if (!/^\s*;;/.test(text)) return undefined;
  }
  return undefined;
}

/** A rule as the file prints it, its wrapped lines joined into one, their indent left out. */
export const ruleLineText = (file: DadFile, rule: Pick<ConstraintRule, 'line'>) =>
  ruleLines(file, rule)
    .map((line, index) => (index ? lineText(file, line).trim() : lineText(file, line)))
    .join(' ');

/** A quote cut at a word near `length` characters, for a title. */
function shortQuote(text: string, length = 100): string {
  if (text.length <= length) return text;
  const cut = text.slice(0, length);
  return markText.cut(cut.slice(0, Math.max(cut.lastIndexOf(' '), length / 2)).replace(/[\s,;:]+$/, ''));
}

/**
 * Where a block was read from, as a mark on line `line` of `file` says it: the description of that line's own row in
 * the block's table, of another row there, as a command member's, or a clause's text.
 */
export function readFrom(file: DadFile, line: number, { block }: Pick<ConstraintBlock, 'block'>): string {
  const table = block.fields.Table;
  if (!table) return markText.fromClause(block.section);
  const here = blockAt(file, line);
  if (here?.fields.Table === table) return markText.fromThisRow;
  if (here?.rule) return markText.fromMemberRow(table);
  return markText.fromRow(table);
}

export const MARK_CLICK = markText.click;

/**
 * How a ¶'s title names what is not the file's own: another document, by `label`, as the site lists it, and an
 * application by its id, as the corpus's registries name it.
 */
export interface MarkNames {
  label(document: string): string;
  application(id: number): string;
}

const plainNames: MarkNames = { label: String, application: String };

/**
 * Where a mark's block was read from, and where it holds where its line alone does not say: "From the prose of section
 * 6.2, in every answer", "From RFC 6733 section 6.6, in every answer" for a base document's.
 */
function markHeading(file: DadFile, line: number, item: ConstraintBlock, names: MarkNames): string {
  const from = item.home
    ? markText.fromDocument(names.label(item.home.id), item.block.section)
    : readFrom(file, line, item);
  const printer = isCompanion(item) ? file : (item.home ?? file);
  const qualifier = scopeQualifier(item, names.application, command => commandShort(printer, command));
  return qualifier ? markText.qualified(from, qualifier) : from;
}

/**
 * A mark's title, in plain words: where its rules were read from, then each in words, a rule no checker can run as
 * its quote, shortened; blocks read from the same place under one heading. `file` is the file whose line `line` the
 * mark is on, `source` the corrected one holding the blocks, but a base document's, which its `home` holds.
 */
export function markTitle(
  file: DadFile,
  source: DadFile,
  line: number,
  blocks: ConstraintBlock[],
  names: MarkNames = plainNames,
): string[] {
  const groups = new Map<string, string[]>();
  // On a command's `* [ AVP ]` line, each rule says which AVP it is on, as the line names none of them.
  const admitted = new Set(admittedBy(file, line, blocks));
  // There, many AVPs never sent in the command are said in one line, as RFC 6733's table 10.1 has dozens of them.
  const absent = new Map<string, ConstraintBlock[]>();
  for (const item of blocks)
    if (admitted.has(item.avp) && groupedAbsent(item)) {
      const heading = markHeading(file, line, item, names);
      absent.set(heading, [...(absent.get(heading) ?? []), item]);
    }
  for (const item of blocks) {
    const heading = markHeading(file, line, item, names);
    const home = item.home ?? source;
    // A companion's block holds on this file's command, which this file names.
    const printer = isCompanion(item) ? source : home;
    const said = groups.get(heading) ?? [];
    const together = absent.get(heading) ?? [];
    if (together.length >= ABSENT_GROUP && together.includes(item)) {
      if (together[0] === item) {
        const words = ruleWords(
          { kind: 'absent', line: item.block.line },
          '',
          ruleWhere(item, command => commandShort(printer, command)),
        );
        said.push(markText.grouped(words, [...new Set(together.map(other => other.avp))].join(ruleText.listJoin)));
      }
      groups.set(heading, said);
      continue;
    }
    for (const reading of item.block.readings ?? []) {
      const words = textOnly(reading.rules)
        ? markText.textOnly(shortQuote(reading.quotes.map(quote => quote.text).join(' ')))
        : [
            reading.rules
              .filter(rule => rule.kind !== 'text-only')
              .map(rule =>
                ruleWords(
                  rule,
                  ruleLineText(home, rule),
                  ruleWhere(item, command => commandShort(printer, command)),
                ),
              )
              .join(markText.joined),
            ...reading.rules.flatMap(rule => {
              const entry = elementEntry(rule);
              return entry ? [elementText.mark(entry.depth)] : [];
            }),
            ...(reading.partial ? [markText.partial] : []),
          ].join('\n');
      const named = admitted.has(item.avp) ? markText.named(item.avp, words) : words;
      if (!said.includes(named)) said.push(named);
    }
    groups.set(heading, said);
  }
  return [
    ...[...groups].flatMap(([heading, said]) => [markText.heading(heading), ...said.map(markText.item)]),
    MARK_CLICK,
  ];
}

/** How many blocks saying only that an AVP is never sent in a command are said together, in a ¶'s title and a popup. */
export const ABSENT_GROUP = 3;

/** Whether all a block says is that its AVP is never sent where it holds. */
export const onlyAbsent = ({ block }: Pick<ConstraintBlock, 'block'>) =>
  !!block.readings?.length &&
  block.readings.every(reading => reading.rules.length > 0 && reading.rules.every(rule => rule.kind === 'absent'));

/** Whether a block has a reading ending in `partial`, whose quotes state more than its rules check. */
export const partlyRead = ({ block }: Pick<ConstraintBlock, 'block'>) =>
  (block.readings ?? []).some(reading => reading.partial === true);

/**
 * A block said with others in one line of AVPs never sent in a command: one saying only that, and no more than its
 * quotes, as a partly read one, which is said on its own line with its flag, does not.
 */
export const groupedAbsent = (item: Pick<ConstraintBlock, 'block'>) => onlyAbsent(item) && !partlyRead(item);

/** A command's `* [ AVP ]` line, and the blocks on AVPs its rule does not print that hold in it, which that line admits. */
function admittedLine(
  block: Block,
  source: DadFile,
  context: ReadContext,
  bases: ConstraintBlock[],
): [number, ConstraintBlock[]] {
  const rule = block.rule!;
  const members = new Set(rule.members.map(member => member.name));
  const wildcard = rule.members.find(member => member.name === 'AVP');
  const found = commandConstraints(source, context, members, bases).filter(item => !members.has(item.avp));
  return [wildcard?.line ?? rule.line, found];
}

/**
 * The blocks within a grouped AVP that its body's lines cannot show: on an AVP its rule does not print, which only its
 * `* [ AVP ]` admits, the file's own and then those of `bases`, its kin's (`baseConstraints`): RFC 8581's SourceID in
 * RFC 7683's OC-OLR. `members` are the names its rule prints.
 */
export function groupedConstraints(
  file: DadFile,
  grouped: string,
  members: Set<string>,
  bases: ConstraintBlock[] = [],
): ConstraintBlock[] {
  return [...constraintBlocks(file), ...bases].filter(
    item => !!item.scope.within && same(item.scope.within, grouped) && !members.has(item.avp),
  );
}

/** A grouped AVP's `* [ AVP ]` line, and the blocks within it on AVPs its rule does not print, which that line admits. */
function admittedGrouped(block: Block, source: DadFile, bases: ConstraintBlock[]): [number, ConstraintBlock[]] {
  const rule = block.rule!;
  const members = new Set(rule.members.map(member => member.name));
  const wildcard = rule.members.find(member => member.name === 'AVP');
  return [wildcard?.line ?? rule.line, groupedConstraints(source, rule.name, members, bases)];
}

/**
 * The AVPs a mark's blocks are on that its line does not print, which only its command's or grouped AVP's
 * `* [ AVP ]` admits.
 */
export function admittedBy(file: DadFile, line: number, found: ConstraintBlock[]): string[] {
  const rule = blockAt(file, line)?.rule;
  if (!rule) return [];
  const members = new Set(rule.members.map(member => member.name));
  return [...new Set(found.filter(item => !members.has(item.avp)).map(item => item.avp))];
}

/**
 * The lines of a file reading an AVP that `source`'s constraints hold for there, and those blocks: a command's or
 * grouped AVP's members, an Information Elements row's AVPs, an AVP table's rows; and those of `bases`, the blocks on
 * every answer or request of the documents it is built on, on an answer's or request's, and those its kin write
 * within a grouped AVP it prints, on its members; a command's or grouped AVP's `* [ AVP ]` line those on AVPs only it
 * admits. An `<answer-message>`'s
 * members have only those on every answer. `source` is the corrected file, which a raw mirror's lines are read
 * against, by its blocks' names.
 */
export function constraintLines(
  file: DadFile,
  source: DadFile,
  bases: ConstraintBlock[] = [],
): Map<number, ConstraintBlock[]> {
  const lines = new Map<number, ConstraintBlock[]>();
  if (!constraintBlocks(source).length && !bases.length) return lines;
  const add = (line: number, found: ConstraintBlock[]) => {
    if (!found.length) return;
    const held = lines.get(line) ?? [];
    lines.set(line, [...held, ...found.filter(item => !held.includes(item))]);
  };
  for (const block of file.blocks) {
    const context = blockContext(file, block);
    if (block.rule && block.type === 'Answer Message')
      for (const member of block.rule.members)
        add(
          member.line,
          constraintsFor(source, member.name, context, bases).filter(item => !!item.scope.messages),
        );
    else if (block.rule)
      for (const member of block.rule.members) add(member.line, constraintsFor(source, member.name, context, bases));
    if (block.type === 'Message' && block.rule) add(...admittedLine(block, source, context, bases));
    if (block.type === 'Grouped AVP' && block.rule) add(...admittedGrouped(block, source, bases));
    for (const row of block.element_rows ?? [])
      for (const avp of row.avps ?? [])
        add(row.line, constraintsFor(source, avp, elementRowContext(block, row, context), bases));
  }
  for (const row of allAvpRows(file)) add(row.line, constraintsFor(source, row.name, {}).filter(unscoped));
  return lines;
}

/**
 * The lines of a file's Interpreted Constraints blocks, and of the blank lines before each that part it from the
 * block above: what hiding them leaves out. Each block's own lines are `interpreted`, every line of its quotes and the
 * bare `>` between two `quote`, and its rules, and the `partial` ending a reading, `rule` too.
 */
export const interpretedLines = perFile(({ lines, blocks }) => {
  const kinds = new Map<number, 'interpreted' | 'quote' | 'rule' | 'gap'>();
  for (const block of blocks) {
    if (!isInterpreted(block)) continue;
    for (let line = block.line; line <= block.last; line++) kinds.set(line, 'interpreted');
    for (const reading of block.readings ?? []) {
      for (const quote of reading.quotes) for (const line of quoteLines({ lines }, quote)) kinds.set(line, 'quote');
      for (const rule of reading.rules) for (const line of ruleLines({ lines }, rule)) kinds.set(line, 'rule');
      const partial = partialLine({ lines }, reading);
      if (partial !== undefined) kinds.set(partial, 'rule');
    }
    // The bare `>` between two quotes of one reading is the quotes'.
    for (let line = block.line; line <= block.last; line++)
      if (BETWEEN_QUOTES.test(textOf(lines, line))) kinds.set(line, 'quote');
    for (let line = block.line - 1; line >= 0 && !kinds.has(line); line--) {
      const text = (lines[line]?.tokens ?? []).map(token => token.text).join('');
      if (text.trim()) break;
      kinds.set(line, 'gap');
    }
  }
  return kinds;
});

/** The first link a file gives a name, by name: where a name a rule reads goes where nothing nearer says. */
const firstTargets = perFile(({ lines }) => {
  const found = new Map<string, Target>();
  for (const line of lines)
    for (const token of line.tokens)
      if (token.avp && token.target && !found.has(token.avp)) found.set(token.avp, token.target);
  return found;
});

/** The first link a file gives an AVP's name: where the document reading it says it is defined. */
export const linkOf = (file: DadFile, name: string): Target | undefined => firstTargets(file).get(name);

/**
 * The grouped AVP a name is read within, where another document defines it: its link, whose document's blocks within
 * it hold here too on the members this file has none of its own on (constraints.md, "Precedence").
 */
export function withinOrigin(file: DadFile, context: ReadContext): (Target & { name: string }) | undefined {
  const own = (file as DadFile & { id?: string }).id;
  const grouped = context.within;
  const target = grouped ? linkOf(file, grouped) : undefined;
  return grouped && target && own && target.document !== own ? { ...target, name: target.name ?? grouped } : undefined;
}

/** The link a rule's or block's member line gives a name: the member of that name in `block`'s rule, if it has one. */
function memberTarget(file: DadFile, block: Block | undefined, name: string): Target | undefined {
  const member = block?.rule?.members.find(item => item.name === name);
  return member ? (file.lines[member.line]?.tokens.find(token => token.avp === name)?.target ?? undefined) : undefined;
}

/** A file's Grouped AVP block of a name, the first. */
const groupedBlock = (file: DadFile, name: string) =>
  file.blocks.find(block => block.type === 'Grouped AVP' && block.rule?.name === name);

/**
 * Where a name a rule reads links: the member it is of the grouped AVP before it in the path, of the request, of the
 * block's command or grouped AVP, or of the block's own AVP where it has no scope; else wherever the file first links it.
 */
function referenceTarget(file: DadFile, item: ConstraintBlock, { root, path }: ConstraintRef): Target | undefined {
  const name = path[path.length - 1];
  const parent = path.length > 1 ? path[path.length - 2] : undefined;
  const { scope } = item;
  // The checked message's top level is the block's command's where it names one; a block on a path within it reads
  // its names in the last grouped AVP of the path.
  const holder = parent
    ? groupedBlock(file, parent)
    : root === 'request'
      ? requestMessage(file, item.block)
      : scope.command && (root === '@message' || !scope.withinPath)
        ? scopeMessage(file, item)
        : root === '@message'
          ? undefined
          : groupedBlock(file, scope.within ?? item.avp);
  return memberTarget(file, holder, name) ?? firstTargets(file).get(name);
}

const NAME_CHAR = /[A-Za-z0-9_\-/]/;

/**
 * Marks `start` to `end` of a line as a name a rule reads: the token spelling just that, which the export may have
 * linked already, or a plain token holding it, split around it. A span reaching over a token's edge is left as it is.
 */
function markReference(line: Line, start: number, end: number, name: string, ref: ConstraintRef, target?: Target) {
  let at = 0;
  for (const [index, token] of (line.tokens as ValueToken[]).entries()) {
    const stop = at + token.text.length;
    if (start >= at && end <= stop) {
      if (token.kind || token.correction || token.command || token.source) return;
      if (start === at && end === stop) {
        if (token.avp && token.avp !== name) return;
        token.avp = name;
        token.constraintRef = ref;
        if (!token.target && target) token.target = target;
        return;
      }
      if (token.avp || token.target) return;
      const parts: ValueToken[] = [
        { text: token.text.slice(0, start - at) },
        { text: token.text.slice(start - at, end - at), avp: name, constraintRef: ref, ...(target ? { target } : {}) },
        { text: token.text.slice(end - at) },
      ];
      line.tokens.splice(index, 1, ...parts.filter(part => part.text));
      return;
    }
    at = stop;
  }
}

/**
 * A value a rule names by its name, of the AVP `avp`: a bit where `bit`, else a value; a Feature-List's feature of the
 * list `featureListId` where the same conditions hold Feature-List-ID to one.
 */
interface NamedValue {
  avp: string;
  name: string;
  bit: boolean;
  featureListId?: number;
}

/**
 * The Feature-List-ID conditions that must all hold set beside a feature's, to read the feature in that list: the
 * alternative's, or the test of a selector the feature's path goes through (`Supported-Features[Feature-List-ID =
 * 1]/Feature-List bit X`).
 */
const featureListOf = (alternative: Condition[], condition?: Condition) => {
  const tests = [...alternative, ...(condition?.where ?? []).flatMap(selector => selector.tests)];
  const id = tests.find(test => test.path[test.path.length - 1] === 'Feature-List-ID' && !test.negated)?.value;
  return typeof id === 'number' ? { featureListId: id } : {};
};

/**
 * The values a rule names, in the order its line prints them, each with the AVP it is a value of: a `bits` rule's
 * bits and a `default`'s value on the block's AVP `own`, then each condition's value or bit on the AVP it names. A
 * number is none: it is no name.
 */
export function namedValues(rule: ConstraintRule, own: string): NamedValue[] {
  const found: NamedValue[] = [];
  if (rule.kind === 'bits')
    for (const bit of (rule.bits ?? []) as unknown[])
      if (typeof bit === 'string') found.push({ avp: own, name: bit, bit: true });
  if (rule.kind === 'default' && typeof rule.value === 'string') found.push({ avp: own, name: rule.value, bit: false });
  if (rule.kind === 'values' || rule.kind === 'exclude')
    for (const value of (rule.values ?? []) as unknown[])
      if (typeof value === 'string') found.push({ avp: own, name: value, bit: false });
  const tested = ({ path, value, values }: Condition) => {
    const avp = path[path.length - 1];
    if (typeof value === 'string') found.push({ avp, name: value, bit: false });
    for (const listed of values ?? []) if (typeof listed === 'string') found.push({ avp, name: listed, bit: false });
  };
  for (const alternative of alternativesOf(rule) ?? [])
    for (const condition of alternative) {
      // A selector's tests print inside its path, before the condition's own test.
      for (const selector of condition.where ?? [])
        for (const test of selector.tests) {
          tested(test);
          if (typeof test.bit === 'string')
            found.push({
              avp: test.path[test.path.length - 1],
              name: test.bit,
              bit: true,
              ...featureListOf(selector.tests),
            });
        }
      tested(condition);
      const { path, bit } = condition;
      if (typeof bit === 'string')
        found.push({ avp: path[path.length - 1], name: bit, bit: true, ...featureListOf(alternative, condition) });
    }
  return found;
}

/** A name a rule's line may print bare; any other it quotes, as one of digits only, which would read as a number. */
const BARE_VALUE = /^(?=.*[A-Za-z_])[A-Za-z0-9][A-Za-z0-9_-]*$/;

/**
 * Where a line prints a value's name at or past `from`: the name inside its quotes, `"H(E)NB_LOCAL_IP_ADDRESS_CHANGE"`,
 * `"16"`, or bare, `3GPP_PS_DATA_OFF_CHANGE`, a whole word. The first of either; none where it prints neither.
 */
function printedValue(text: string, name: string, from: number): [number, number] | undefined {
  const quoted = `"${name.replace(/["\\]/g, '\\$&')}"`;
  const inQuotes = text.indexOf(quoted, from);
  let bare = BARE_VALUE.test(name) ? text.indexOf(name, from) : -1;
  while (
    bare >= 0 &&
    (NAME_CHAR.test(text[bare - 1] ?? '') ||
      NAME_CHAR.test(text[bare + name.length] ?? '') ||
      /["(]/.test(text[bare - 1] ?? '') ||
      /[")]/.test(text[bare + name.length] ?? ''))
  )
    bare = text.indexOf(name, bare + 1);
  if (inQuotes >= 0 && (bare < 0 || inQuotes < bare)) return [inQuotes + 1, inQuotes + quoted.length - 1];
  return bare >= 0 ? [bare, bare + name.length] : undefined;
}

/**
 * Marks `start` to `end` of a line as the name of a value row, which links, finds the row in the source and has a
 * popup as the row's own name does: a plain token holding just that, split around it. Anything else is left as it is.
 */
function markValue(line: Line, start: number, end: number, row: ValueRow) {
  let at = 0;
  for (const [index, token] of (line.tokens as ValueToken[]).entries()) {
    const stop = at + token.text.length;
    if (start >= at && end <= stop) {
      if (token.kind || token.correction || token.command || token.source || token.avp || token.target) return;
      const named: ValueToken = {
        text: token.text.slice(start - at, end - at),
        valueRow: row,
        source: row.position as NonNullable<ValueToken['source']>,
        target: { ...(row.target ?? { document: row.table.avp?.target?.document ?? '' }), name: row.name },
      };
      if (!named.target!.section) named.target!.section = row.table.section;
      const parts: ValueToken[] = [
        { text: token.text.slice(0, start - at) },
        named,
        { text: token.text.slice(end - at) },
      ];
      line.tokens.splice(index, 1, ...parts.filter(part => part.text));
      return;
    }
    at = stop;
  }
}

/**
 * A walk through a rule's lines in the order they print it, from after its kind: `find` looks for the next thing it
 * prints from where the last ended, on that line and then on each wrapped line after it, and moves on past it; none,
 * and the walk stays, where no line prints it.
 */
function ruleWalk(file: DadFile, rule: ConstraintRule) {
  const lines = ruleLines(file, rule).map(index => file.lines[index]);
  const texts = lines.map(line => line.tokens.map(token => token.text).join(''));
  let at = 0;
  let from = texts[0].length - texts[0].trimStart().length + rule.kind.length;
  return (look: (text: string, from: number) => [number, number] | undefined) => {
    for (let index = at; index < lines.length; index++) {
      const span = look(texts[index], index === at ? from : 0);
      if (!span) continue;
      at = index;
      from = span[1];
      return { line: lines[index], text: texts[index], span };
    }
    return undefined;
  };
}

/**
 * Marks `start` to `end` of a line as a link to a value's row in the document defining its AVP, `target` that AVP's
 * clause there and the value's name, which the view finds the row by once that document has loaded: a plain token
 * holding just that, split around it. Anything else is left as it is.
 */
function markLinkedValue(line: Line, start: number, end: number, target: Target, avp: string) {
  let at = 0;
  for (const [index, token] of (line.tokens as ValueToken[]).entries()) {
    const stop = at + token.text.length;
    if (start >= at && end <= stop) {
      if (token.kind || token.correction || token.command || token.source || token.avp || token.target) return;
      const parts: ValueToken[] = [
        { text: token.text.slice(0, start - at) },
        { text: token.text.slice(start - at, end - at), target, elsewhereOf: avp },
        { text: token.text.slice(end - at) },
      ];
      line.tokens.splice(index, 1, ...parts.filter(part => part.text));
      return;
    }
    at = stop;
  }
}

/**
 * Where a value of AVP `avp` a block's rule names is defined, where the file gives it no row: the clause of the
 * document its AVP links to, the block's own `; AVP:` line's link or else the file's first, as TS 29.128's rules name
 * TS 29.336's Monitoring-Type values and many documents RFC 6733's DIAMETER_SUCCESS. None where that is this file.
 */
function valueOrigin(file: DadFile, item: ConstraintBlock, avp: string, name: string): Target | undefined {
  const own = (file as DadFile & { id?: string }).id;
  const link = (avp === item.avp ? item.block.avp_target : undefined) ?? linkOf(file, avp);
  if (!link?.section || !own || link.document === own) return undefined;
  return { document: link.document, section: link.section, name };
}

/**
 * Marks the values a rule's lines name, in the order it prints them: those the file gives its AVP's numbers or bits
 * as their rows, and those it does not as links to their rows in the document defining the AVP.
 */
function markValues(file: DadFile, rule: ConstraintRule, item: ConstraintBlock) {
  const find = ruleWalk(file, rule);
  for (const { avp, name, bit, featureListId } of namedValues(rule, item.avp)) {
    const found = find((text, from) => printedValue(text, name, from));
    if (!found) continue;
    const row = namedValueRow(file, avp, name, bit, featureListId);
    if (row) markValue(found.line, found.span[0], found.span[1], row);
    else {
      const origin = valueOrigin(file, item, avp, name);
      if (origin) markLinkedValue(found.line, found.span[0], found.span[1], origin, avp);
    }
  }
}

/** Where a line prints a path, as a whole, at or past `from`. */
function printedPath(text: string, printed: string, from: number): [number, number] | undefined {
  let start = text.indexOf(printed, from);
  while (start >= 0 && (NAME_CHAR.test(text[start - 1] ?? '') || NAME_CHAR.test(text[start + printed.length] ?? '')))
    start = text.indexOf(printed, start + 1);
  return start < 0 ? undefined : [start, start + printed.length];
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A name a line prints on a rule's path, where it starts, and the path to it from the rule's scope or root. */
interface PrintedName {
  name: string;
  start: number;
  ref: ConstraintRef;
}

/**
 * Where a line prints a rule's path at or past `from`, as a whole: its root, each step's name and selector, `count(`
 * around it; and each name it prints there, its steps' and those its selectors' tests read, each with the path to it.
 * None where the line does not print it so.
 */
function printedReference(
  text: string,
  { root, path, count, where }: ConstraintRef,
  from: number,
): { span: [number, number]; names: PrintedName[] } | undefined {
  const selected = (step: number) => (where ?? []).some(selector => selector.step === step);
  const steps = path.map((name, step) => `(${escaped(name)})${selected(step) ? '(\\[[^\\]]*\\])' : '()'}`);
  const body = `${root ? `${escaped(root)}/` : ''}${steps.join('/')}`;
  const pattern = new RegExp(
    count ? `count\\(${body}\\)` : `(?<![A-Za-z0-9_\\-/@])${body}(?![A-Za-z0-9_\\-/\\[])`,
    'dg',
  );
  pattern.lastIndex = from;
  const match = pattern.exec(text);
  if (!match?.indices) return undefined;
  const names: PrintedName[] = [];
  path.forEach((name, step) => {
    const start = match.indices![1 + step * 2]![0];
    names.push({ name, start, ref: { root, path: path.slice(0, step + 1) } });
    const bracket = match.indices![2 + step * 2];
    if (!bracket || bracket[0] === bracket[1]) return;
    // Each test of the selector is on a member of this step's AVP, printed inside its brackets in order.
    let at = bracket[0] + 1;
    for (const test of (where ?? []).filter(selector => selector.step === step).flatMap(selector => selector.tests)) {
      const found = printedPath(text.slice(0, bracket[1] - 1), test.path.join('/'), at);
      if (!found) continue;
      let start = found[0];
      test.path.forEach((member, index) => {
        names.push({
          name: member,
          start,
          ref: { root, path: [...path.slice(0, step + 1), ...test.path.slice(0, index + 1)] },
        });
        start += member.length + 1;
      });
      at = found[1];
    }
  });
  return { span: [match.index, match.index + match[0].length], names };
}

/**
 * Makes a block's `; Command:` name a link to the print of the command it is scoped to: where the export left it text,
 * as where the document prints the command for several applications and only `; Application-ID:` says which (TS
 * 29.212's CC-Request for Gx, Gxx, Sd and S15), and where it links the command's first print in this document though
 * the block is scoped to another (TS 29.273's Diameter-EAP-Request for SWm, first printed for STa).
 */
function markCommandLine(file: DadFile, item: ConstraintBlock) {
  const { block, scope } = item;
  const message = scope.command ? scopeMessage(file, item) : undefined;
  const document = (file as DadFile & { id?: string }).id;
  if (!message || !document) return;
  const prefix = '; Command: ';
  for (let index = block.line; index <= block.last; index++) {
    const tokens = file.lines[index]?.tokens;
    const first = tokens?.[0];
    const linked = tokens?.length && first?.text === prefix ? tokens[1] : undefined;
    if (linked?.target && linked.text === scope.command) {
      if (linked.target.document === document && linked.target.section !== message.section)
        linked.target = { ...linked.target, section: message.section };
      return;
    }
    if (!tokens || tokens.length !== 1 || !first || first.target || first.source || first.kind || first.correction)
      continue;
    if (!first.text.startsWith(prefix + scope.command)) continue;
    const rest = first.text.slice(prefix.length + scope.command!.length);
    if (rest.trim()) return;
    tokens.splice(
      0,
      1,
      { text: prefix },
      { text: scope.command!, target: { document, section: message.section } },
      ...(rest ? [{ text: rest }] : []),
    );
    return;
  }
}

/**
 * Makes a block's `; AVP:` name the AVP's name where the export left it a plain link, as in a procedures document that
 * prints no AVP of its own (TS 29.228, TS 29.328), so that it opens what an AVP's name does.
 */
function markSubjectLine(file: DadFile, { block, avp }: ConstraintBlock) {
  for (let index = block.line; index <= block.last; index++) {
    const tokens = file.lines[index]?.tokens;
    if (tokens?.[0]?.text !== '; AVP: ') continue;
    const name = tokens[1] as ValueToken | undefined;
    if (name && !name.avp && name.target && name.text === avp && !name.kind && !name.command) name.avp = avp;
    return;
  }
}

/**
 * Leaves a quote's lines the sentence they quote: the export links a name a `> ` line prints as it does on any line,
 * but a quote is the specification's words, which the site shows as a string, as it did a quote in double quotes,
 * and its names are no AVP read there. A note's token is kept.
 */
function plainQuote(file: DadFile, quote: ConstraintQuote) {
  for (const index of quoteLines(file, quote)) {
    const line = file.lines[index];
    if (!line) continue;
    line.tokens = line.tokens.map(token =>
      token.kind || token.correction || Object.keys(token).length === 1 ? token : { text: token.text },
    );
  }
}

/**
 * Marks what an Interpreted Constraints block's lines name beyond the export's links: its quotes' names none, as
 * `plainQuote` says; `; AVP:` the AVP's name where
 * the export left it a plain link, `; Command:` a link to the command's print where the export gives none,
 * `; Command-Section:` a link to the command's clause and
 * `; Request-Section:` to the request's, and on a rule's line every name of each path it reads, `request/` left out,
 * each its own name linking to the member it is, with the path to it, so that a popup reads it where the path reaches
 * it; and every value or bit it names that the file has a row of, linking to that
 * row. A path or value the line does not print as the export gives it is left as text.
 */
export const markConstraints = perFile(file => {
  for (const item of constraintBlocks(file)) {
    const { block } = item;
    markSubjectLine(file, item);
    markCommandLine(file, item);
    markSectionLine(file, block, 'Command-Section', commandDocument(file, block));
    markSectionLine(file, block, 'Request-Section', block.request_target?.document ?? undefined);
    for (const reading of block.readings ?? []) for (const quote of reading.quotes) plainQuote(file, quote);
    for (const reading of block.readings ?? [])
      for (const rule of reading.rules) {
        if (!file.lines[rule.line]) continue;
        const find = ruleWalk(file, rule);
        for (const ref of rulePaths(rule)) {
          // A header field is no AVP: the walk goes past it.
          if (ref.root === '@header') {
            find((text, from) => printedPath(text, `${ref.root}/${ref.path[0]}`, from));
            continue;
          }
          const found = find((text, from) => printedReference(text, ref, from)?.span);
          if (!found) continue;
          for (const { name, start, ref: prefix } of printedReference(found.text, ref, found.span[0])?.names ?? [])
            markReference(found.line, start, start + name.length, name, prefix, referenceTarget(file, item, prefix));
        }
        markValues(file, rule, item);
      }
  }
  return true;
});
