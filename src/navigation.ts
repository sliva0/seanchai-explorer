import type { Citation, Target } from './types.ts';

/**
 * A place the source pane shows. `table` is a table's number, whose caption, "Table 5A.2.1.1.1/1: …", the pane finds
 * on or near the page, a clause holding several; `exact` is a page to go to as it is, not a clause to look for;
 * `printed` the source's spelling of a row the corpus renamed, which the raw mirror holds and so the route does not;
 * `titled` a row whose section is its own clause, as a result code's is, so the clause is where to go when no row reads as it;
 * `value` the number a value table's row can print beside its name, which tells apart a page's tables repeating names.
 */
export interface SourcePosition extends Citation {
  exact?: boolean;
  occurrence?: boolean;
  printed?: string;
  titled?: boolean;
  value?: number;
  table?: string;
  /** A sentence an interpreted rule was read from, which the pane finds from its clause on: its first words. */
  quote?: string;
  /** Its last words, where its first do not reach them, which a reader marking its lines marks it through to. */
  quoteEnd?: string;
}
export interface PaneState {
  document: string;
  position: SourcePosition;
}
/** `line` is a line to point at, `top` the line a view was left scrolled to. */
export interface RouteOptions {
  raw?: boolean;
  source?: PaneState;
  line?: number;
  top?: number;
  paneHidden?: boolean;
}
export interface Route extends RouteOptions {
  document: string;
  section: string;
  raw: boolean;
  query: string;
  name?: string;
}

/** The Wireshark plugin's page, a route no document's id can be: ids are an export's file names, specifications and RFCs. */
export const WIRESHARK = 'wireshark';
/** The index's tabs other than its first, `#index/ietf`, whose route keeps the rest of its path as its section. */
export const INDEX = 'index';
const SITE_PAGES = new Set(['search', WIRESHARK, INDEX]);

/** Whether a route is the index, at its first tab or another. */
export const isIndex = (document: string) => !document || document === INDEX;

/** Whether a route's first part names a document, and not the index or one of the site's own pages. */
export function namesDocument(document: string): boolean {
  return Boolean(document) && !SITE_PAGES.has(document);
}

/** What a route shows, apart from where in it: a change of this is a new browser history entry. A document's corrected and raw text have different lines, so they are two pages. */
export function pageOf(route: Pick<Route, 'document' | 'raw'> & { section?: string }): string {
  // Each of the index's tabs is a page, so Back returns to the tab left; `#index` alone is the first, as `#` is.
  if (isIndex(route.document)) return route.section ? `${INDEX}/${route.section}` : '';
  return namesDocument(route.document) && route.raw ? `${route.document}?raw` : route.document;
}

export function routeFor(target: Target, options: RouteOptions = {}): string {
  const params = new URLSearchParams();
  if (options.raw) params.set('raw', '1');
  if (target.name) params.set('name', target.name);
  if (options.source) {
    const { document, position } = options.source;
    params.set('source', document);
    params.set('sourceSection', position.section);
    if (position.page) params.set('page', String(position.page));
    if (position.name) params.set('sourceName', position.name);
    if (position.exact) params.set('exact', '1');
    if (position.occurrence) params.set('occurrence', '1');
    if (position.row) params.set('row', '1');
    if (position.titled) params.set('titled', '1');
    if (position.value !== undefined) params.set('value', String(position.value));
    if (position.table) params.set('sourceTable', position.table);
    if (position.quote) params.set('sourceQuote', position.quote);
    if (position.quote && position.quoteEnd) params.set('sourceQuoteEnd', position.quoteEnd);
  }
  if (options.paneHidden) params.set('pane', '0');
  if (options.line !== undefined) params.set('line', String(options.line));
  if (options.top !== undefined) params.set('top', String(options.top));
  return `#${encodeURIComponent(target.document)}${target.section ? `/${encodeURIComponent(target.section)}` : ''}${params.size ? `?${params}` : ''}`;
}

function parseSource(params: URLSearchParams): PaneState | undefined {
  const document = params.get('source');
  if (!document) return undefined;
  const page = Number(params.get('page'));
  return {
    document,
    position: {
      section: params.get('sourceSection') ?? '',
      page: Number.isInteger(page) && page > 0 ? page : null,
      ...(params.has('sourceName') ? { name: params.get('sourceName') } : {}),
      ...(params.get('exact') === '1' ? { exact: true } : {}),
      ...(params.get('occurrence') === '1' ? { occurrence: true } : {}),
      ...(params.get('row') === '1' ? { row: true } : {}),
      ...(params.get('titled') === '1' ? { titled: true } : {}),
      ...(params.get('sourceTable') ? { table: params.get('sourceTable')! } : {}),
      ...(params.get('sourceQuote') ? { quote: params.get('sourceQuote')! } : {}),
      ...(params.get('sourceQuote') && params.get('sourceQuoteEnd') ? { quoteEnd: params.get('sourceQuoteEnd')! } : {}),
      ...(params.has('value') && Number.isInteger(Number(params.get('value')))
        ? { value: Number(params.get('value')) }
        : {}),
    },
  };
}

export function parseRoute(hash: string): Route {
  const [path, query] = hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(query);
  try {
    const [document = '', ...rest] = path.split('/').map(decodeURIComponent);
    // A document's section is one part, its own slashes escaped; an index tab is a publisher and a release.
    const section = document === INDEX ? rest.join('/') : (rest[0] ?? '');
    const lineNumber = (name: string) => {
      const value = Number(params.get(name));
      return params.has(name) && Number.isInteger(value) && value >= 0 ? { [name]: value } : {};
    };
    const source = parseSource(params);
    return {
      document,
      section,
      raw: params.get('raw') === '1',
      query: params.get('q') ?? '',
      ...(params.has('name') ? { name: params.get('name')! } : {}),
      ...lineNumber('line'),
      ...lineNumber('top'),
      ...(source ? { source } : {}),
      ...(params.get('pane') === '0' ? { paneHidden: true } : {}),
    };
  } catch {
    return { document: '', section: '', raw: false, query: '' };
  }
}
