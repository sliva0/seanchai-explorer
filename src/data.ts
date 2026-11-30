import type { DadFile } from './blocks.ts';
import { emptyBaseRules } from './base-rules.ts';
import type { BaseRuleIndex } from './base-rules.ts';
import { commandFacts, emptyIndex } from './commands.ts';
import type { CommandIndex } from './commands.ts';
import { markConstraints } from './constraints.ts';
import { emptyElements, markElements } from './elements.ts';
import type { ElementIndex } from './elements.ts';
import { DataError } from './errors.ts';
import type { DataProblem } from './errors.ts';
import { notifyFailure } from './notice.ts';
import { SCHEMA_VERSION } from './types.ts';
import type { Document, DocumentSummary, Index, RawDocument, Search } from './types.ts';
import type { SourcePosition } from './navigation.ts';
import { emptyTables, markTables } from './tables.ts';
import type { TableIndex } from './tables.ts';
import { resultCodeTables } from './result-codes.ts';
import { valueTables } from './values.ts';
import { failure, indexPage, pageMessages } from './text/site.ts';

export type Mode = Index['mode'];
export type PaneKind = 'pdf' | 'rfc' | 'placeholder';

export const siteURL = (path: string) => new URL(path, new URL('.', location.href));
export const dataURL = (path: string) => siteURL(`data/${path}`);

/** The parts every file of a kind has, and what each is: what tells a file of the right schema from a misshapen one. */
export type Shape = Record<string, 'list' | 'record' | 'text'>;

const isKind = (value: unknown, kind: Shape[string]) =>
  kind === 'list'
    ? Array.isArray(value)
    : kind === 'text'
      ? typeof value === 'string'
      : typeof value === 'object' && value !== null && !Array.isArray(value);

/** An HTTP status as a browser's response says it: "404 Not Found", or the number alone. */
const statusOf = (response: Response) => `${response.status}${response.statusText ? ` ${response.statusText}` : ''}`;

/**
 * Fetches a data file and checks it is what the site reads: there, JSON, of the export schema the site reads, and with
 * the parts `shape` names. Each failure is a `DataError` saying which; a web page sent in a file's place, as
 * `vite preview` sends index.html for a file it does not have, is the file missing.
 */
export async function loadJSON<T>(path: string, shape: Shape = {}): Promise<T> {
  const file = `data/${path}`;
  let response: Response;
  try {
    response = await fetch(dataURL(path));
  } catch (error) {
    throw new DataError({ kind: 'unreachable', file }, pageMessages.unreachable(file, String(error)), { cause: error });
  }
  if (!response.ok) {
    const status = statusOf(response);
    const problem: DataProblem =
      response.status === 404 || response.status === 410
        ? { kind: 'missing', file, status, page: false }
        : { kind: 'http', file, status };
    throw new DataError(problem, pageMessages.httpFailed(file, status));
  }
  const page = response.headers?.get('content-type')?.includes('text/html') ?? false;
  if (page)
    throw new DataError(
      { kind: 'missing', file, status: statusOf(response), page: true },
      pageMessages.servedPage(file),
    );
  let data: T & { schema_version?: unknown };
  try {
    data = (await response.json()) as T & { schema_version?: unknown };
  } catch (error) {
    throw new DataError({ kind: 'not-json', file }, pageMessages.notJson(file, String(error)), { cause: error });
  }
  const version = typeof data === 'object' && data !== null ? data.schema_version : undefined;
  if (version !== SCHEMA_VERSION) {
    const found = version === undefined ? '?' : String(version);
    throw new DataError(
      { kind: 'schema', file, found, reads: SCHEMA_VERSION },
      pageMessages.unsupportedSchema(version as number, path, SCHEMA_VERSION),
    );
  }
  for (const [field, kind] of Object.entries(shape)) {
    if (isKind((data as Record<string, unknown>)[field], kind)) continue;
    throw new DataError(
      { kind: 'shape', file, reads: SCHEMA_VERSION },
      pageMessages.badShape(file, field, pageMessages[kind]),
    );
  }
  return data;
}

/** The parts of each kind of data file the site reads. */
const shapes = {
  index: { mode: 'text', documents: 'list' },
  document: { id: 'text', lines: 'list', blocks: 'list', sections: 'list' },
  raw: { lines: 'list', blocks: 'list' },
  search: { entries: 'list', mentions: 'list' },
  commands: { commands: 'list' },
  elements: { tables: 'list' },
  tables: { tables: 'record' },
  baseRules: { bases: 'record', within: 'record', companions: 'record', documents: 'record' },
} satisfies Record<string, Shape>;

export function docLabel(doc: Pick<DocumentSummary, 'specification' | 'version'>): string {
  return `${doc.specification}${doc.version ? ` V${doc.version}` : ''}`;
}

type Named = Pick<DocumentSummary, 'publisher' | 'specification'>;

/** The name where any publisher's may be beside it: a bare TS number is 3GPP's, and the others keep their prefix. */
export function docName(doc: Named): string {
  return doc.publisher === '3GPP' ? doc.specification.replace(/^3GPP /, '') : doc.specification;
}

/** The name under a heading that says the publisher. 3GPP2, oneM2M and OMA keep their prefix, which carries meaning; a private document's `Private NAME` is its NAME. */
export function docNumber(doc: Named): string {
  if (doc.publisher === '3GPP') return docName(doc).replace(/^TS /, '');
  return doc.publisher === 'ETSI' || doc.publisher === 'Private'
    ? doc.specification.replace(new RegExp(`^${doc.publisher} `), '')
    : doc.specification;
}

/** The name beside its publisher's: OMA's `DDS-Charging_Data` reads as its publisher prints it, `DDS Charging_Data`. */
export function docInFamily(name: string, doc: Pick<DocumentSummary, 'publisher'>): string {
  const bare = name.replace(new RegExp(`^${doc.publisher}[ -]`), '');
  return doc.publisher === 'OMA' ? bare.replace(/^DDS-/, 'DDS ') : bare;
}

/** The name and version, for a pane showing the text itself. */
export function docVersioned(doc: Named & Pick<DocumentSummary, 'version'>): string {
  return `${docName(doc)}${doc.version ? ` V${doc.version}` : ''}`;
}

const compact = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

type Titled = Pick<DocumentSummary, 'id' | 'specification' | 'version' | 'reference' | 'title' | 'interfaces'>;

/** The Diameter interfaces or reference points a document specifies, or an RFC's application: blank where it has none or the corpus does not say. */
export const interfacesOf = (doc: Pick<DocumentSummary, 'interfaces'>): string => (doc.interfaces ?? []).join(', ');

/** The title, unless it only says the specification's name again. */
export function docSubject(doc: Titled): string {
  const title = compact(doc.title);
  return !title || [doc.specification, doc.reference, docLabel(doc)].some(name => compact(name) === title)
    ? ''
    : doc.title;
}

/** The interfaces, unless the title names them all, and the title. */
export function docAbout(doc: Titled): { interfaces: string; subject: string } {
  const subject = docSubject(doc);
  const interfaces = interfacesOf(doc);
  const words = new Set(subject.split(/[\s;:,()]+/));
  return { interfaces: interfaces.split(', ').every(name => words.has(name)) ? '' : interfaces, subject };
}

/** A label with what its document is about. */
export function docHeading(label: string, doc: Titled): string {
  const { interfaces, subject } = docAbout(doc);
  return `${label}${interfaces ? ` · ${interfaces}` : ''}${subject ? ` — ${subject}` : ''}`;
}

/** The full heading of a document's own page. */
export function docTitle(doc: Titled): string {
  return docHeading(docLabel(doc), doc);
}

/** A private document, a vendor's or one's own, comes after every publisher's. */
const PUBLISHER_ORDER = ['3GPP', 'IETF', 'ETSI', '3GPP2', 'oneM2M', 'OMA', 'Private'];

/** Where a publisher's documents go in any list by publisher, one not named last. */
export function publisherRank(publisher: string): number {
  const rank = PUBLISHER_ORDER.indexOf(publisher);
  return rank === -1 ? PUBLISHER_ORDER.length : rank;
}

type Edition = Pick<DocumentSummary, 'id' | 'specification' | 'release' | 'version'>;

const compareEditions = (a: Edition, b: Edition) =>
  (a.release ?? -1) - (b.release ?? -1) ||
  (a.version ?? '').localeCompare(b.version ?? '', undefined, { numeric: true });

/** The corpus's newest edition of the document a reference names, `TS29.272` or `RFC6733`, if it holds one. */
export const newestOf = <T extends Edition & Pick<DocumentSummary, 'reference'>>(documents: T[], reference: string) =>
  documents
    .filter(doc => doc.reference === reference)
    .reduce<T | undefined>((held, doc) => (!held || compareEditions(doc, held) > 0 ? doc : held), undefined);

/** What tells each edition from a newer one of its specification in the corpus. The newest has nothing to say. */
function olderEditions(documents: Edition[]): Map<string, string> {
  const newest = new Map<string, Edition>();
  for (const doc of documents) {
    const held = newest.get(doc.specification);
    if (!held || compareEditions(doc, held) > 0) newest.set(doc.specification, doc);
  }
  const older = documents.filter(doc => newest.get(doc.specification) !== doc);
  return new Map(
    older.map(doc => [doc.id, doc.release ? indexPage.edition(doc.release) : doc.version ? `V${doc.version}` : '']),
  );
}

/** Whether a URL is a publisher's PDF, which a source kind may not say. */
export function isPdfURL(url: URL): boolean {
  return url.pathname.toLowerCase().endsWith('.pdf');
}

/**
 * What the side pane can show of a document. A public build holds no PDFs, so
 * it shows a `placeholder` for them; null is a document with no pane at all.
 */
export function paneKind(doc: Pick<DocumentSummary, 'source'>, mode: Mode): PaneKind | null {
  const { kind, local, url } = doc.source;
  if (kind === 'rfc-text') return 'rfc';
  if (mode === 'self-hosted') return local ? 'pdf' : null;
  return local || (url && (kind === 'etsi-pdf' || isPdfURL(new URL(url)))) ? 'placeholder' : null;
}

/** The file the pane's reader loads and names in its messages. */
export function paneFile(doc: Pick<DocumentSummary, 'source'>, mode: Mode): string | null {
  const kind = paneKind(doc, mode);
  if (kind === 'pdf') return dataURL(doc.source.local!).href;
  if (kind === 'rfc') return doc.source.text ? dataURL(doc.source.text).href : doc.source.url;
  return null;
}

export function paneURL(doc: Pick<DocumentSummary, 'source'>, position: SourcePosition, mode: Mode): URL | null {
  const kind = paneKind(doc, mode);
  const file = paneFile(doc, mode);
  if (!kind || !file) return null;
  const url = siteURL(kind === 'pdf' ? 'viewer.html' : 'rfc.html');
  url.searchParams.set('file', file);
  const hash = new URLSearchParams();
  hash.set('page', String(position.page ?? 1));
  if (kind === 'pdf') {
    hash.set('search', position.section);
    if (position.name != null) hash.set('name', position.name);
    if (position.occurrence) hash.set('match', '1');
  } else {
    hash.set('section', position.section);
    hash.set('query', position.name ?? '');
  }
  if (position.row) hash.set('row', '1');
  if (position.titled) hash.set('titled', '1');
  if (position.value !== undefined) hash.set('value', String(position.value));
  if (position.printed) hash.set('printed', position.printed);
  if (position.exact) hash.set('exact', '1');
  if (position.table) hash.set('table', position.table);
  if (position.quote) hash.set('quote', position.quote);
  if (position.quote && position.quoteEnd) hash.set('quoteEnd', position.quoteEnd);
  url.hash = hash.toString();
  return url;
}

/** The publisher's own copy, at the position where its format can say so. */
export function publisherURL(
  doc: Pick<DocumentSummary, 'source'>,
  position: Pick<SourcePosition, 'section' | 'page' | 'exact'>,
): URL | null {
  if (!doc.source.url) return null;
  if (doc.source.kind === 'rfc-text') {
    const url = new URL(doc.source.url.replace(/\.txt$/, '.html'));
    if (position.exact && position.page) url.hash = `page-${position.page}`;
    else if (position.section) url.hash = `section-${position.section}`;
    return url;
  }
  const url = new URL(doc.source.url);
  if (position.page) url.hash = `page=${position.page}`;
  return url;
}

/** Where a `; Section:` or `; Page:` link goes without a pane: always a new tab. */
export function sourceHref(doc: Pick<DocumentSummary, 'source'>, position: SourcePosition, mode: Mode): URL | null {
  return paneKind(doc, mode) === 'pdf' ? paneURL(doc, position, mode) : publisherURL(doc, position);
}

export interface Site {
  index: Index;
  mode: Mode;
  summary(id: string): DocumentSummary | undefined;
  /** The edition, only if the corpus holds a newer one of the specification: `Rel-11`, or a version with no release. */
  edition(doc: DocumentSummary): string;
  /** The name in a list of any publishers' documents, with the edition if it has to say. */
  label(doc: DocumentSummary): string;
  loadDocument(id: string): Promise<Document>;
  /** A document already loaded, for what can be shown of it without waiting. */
  held(id: string): Document | undefined;
  loadRaw(id: string): Promise<RawDocument>;
  loadSearch(): Promise<Search>;
  /** The corpus's commands, an empty index where the build derived none. */
  loadCommands(): Promise<CommandIndex>;
  /** That index once loaded, which a document's view waits for. */
  commands(): CommandIndex | undefined;
  /** The corpus's Information Elements tables by the commands they describe, an empty index where the build derived none. */
  loadElements(): Promise<ElementIndex>;
  /** That index once loaded, which a document's view waits for too. */
  elements(): ElementIndex | undefined;
  /** Every document's tables by number, for a table named in a popup to link to its block; empty where the build derived none. */
  loadTables(): Promise<TableIndex>;
  /** That index once loaded. */
  tables(): TableIndex | undefined;
  /**
   * The blocks on every answer or request of the documents others are built on, and which each is built on, for a
   * document's ¶ marks and popups to say them; empty where the build derived none.
   */
  loadBaseRules(): Promise<BaseRuleIndex>;
  /** That index once loaded, which a document's view waits for too. */
  baseRules(): BaseRuleIndex | undefined;
}

/**
 * The readers of the block types that mark tokens as names on their first reading of a file: a value table's rows, a
 * command's names, an element's AVPs, the names an interpreted rule reads. A new block type whose lines name something adds its reader here.
 */
const readers: ((file: DadFile) => unknown)[] = [
  markTables,
  valueTables,
  resultCodeTables,
  commandFacts,
  markElements,
  markConstraints,
];

/** A file whose names link as other names do from the moment it is read. */
function marked<T extends DadFile>(file: T): T {
  for (const read of readers) read(file);
  return file;
}

/**
 * What an index the pages can go on without becomes where it fails: empty, the failure said in a notice and logged, as
 * every build writes the four indexes and one missing is a broken build. The pages show the text without what it gives.
 */
const partFailed =
  <T>(path: string, empty: (schemaVersion: number) => T) =>
  (error: unknown): T => {
    notifyFailure(failure.partFailed(`data/${path}`), error);
    return empty(SCHEMA_VERSION);
  };

export function createSite(index: Index): Site {
  const summaries = new Map(index.documents.map(doc => [doc.id, doc]));
  const editions = olderEditions(index.documents);
  const cache = new Map<string, Promise<unknown>>();
  const held = new Map<string, Document>();
  let commands: CommandIndex | undefined;
  let commandsLoading: Promise<CommandIndex> | undefined;
  let elements: ElementIndex | undefined;
  let elementsLoading: Promise<ElementIndex> | undefined;
  let tables: TableIndex | undefined;
  let tablesLoading: Promise<TableIndex> | undefined;
  let baseRules: BaseRuleIndex | undefined;
  let baseRulesLoading: Promise<BaseRuleIndex> | undefined;
  function cached<T>(path: string, shape: Shape): Promise<T> {
    let result = cache.get(path) as Promise<T> | undefined;
    if (!result) {
      result = loadJSON<T>(path, shape);
      cache.set(path, result);
      result.catch(() => cache.delete(path));
    }
    return result;
  }
  const known = (id: string) => {
    const summary = summaries.get(id);
    if (!summary) throw new DataError({ kind: 'no-document', id }, pageMessages.noSuchDocument(id));
    return summary;
  };
  return {
    index,
    mode: index.mode,
    summary: id => summaries.get(id),
    edition: doc => editions.get(doc.id) ?? '',
    label: doc => [docName(doc), editions.get(doc.id)].filter(Boolean).join(' '),
    loadDocument: id =>
      cached<Document>(known(id).path, shapes.document)
        .then(marked)
        .then(doc => {
          held.set(id, doc);
          return doc;
        }),
    held: id => held.get(id),
    loadRaw: id => cached<RawDocument>(known(id).raw!, shapes.raw).then(marked),
    loadSearch: () => cached<Search>('search.json', shapes.search),
    loadCommands: () =>
      (commandsLoading ??= loadJSON<CommandIndex>('commands.json', shapes.commands)
        .catch(partFailed('commands.json', emptyIndex))
        .then(index => (commands = index))),
    commands: () => commands,
    loadElements: () =>
      (elementsLoading ??= loadJSON<ElementIndex>('elements.json', shapes.elements)
        .catch(partFailed('elements.json', emptyElements))
        .then(index => (elements = index))),
    elements: () => elements,
    loadTables: () =>
      (tablesLoading ??= loadJSON<TableIndex>('tables.json', shapes.tables)
        .catch(partFailed('tables.json', emptyTables))
        .then(index => (tables = index))),
    tables: () => tables,
    loadBaseRules: () =>
      (baseRulesLoading ??= loadJSON<BaseRuleIndex>('base-rules.json', shapes.baseRules)
        .catch(partFailed('base-rules.json', emptyBaseRules))
        .then(index => (baseRules = index))),
    baseRules: () => baseRules,
  };
}

/** Checks the export's schema before anything else is fetched. */
export async function openSite(): Promise<Site> {
  return createSite(await loadJSON<Index>('index.json', shapes.index));
}
