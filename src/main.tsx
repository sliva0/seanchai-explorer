import { App } from './app.tsx';
import { linePosition } from './avp-places.ts';
import type { AppProps, Page } from './app.tsx';
import { docVersioned, openSite, paneKind, siteURL } from './data.ts';
import type { Site } from './data.ts';
import type { DocumentView, ViewServices } from './document-view.tsx';
import { DataError, describeFailure, reportError } from './errors.ts';
import type { FailureContext } from './errors.ts';
import { createHighlighter } from './highlight.ts';
import type { Grammar, HighlightedLine } from './highlight.ts';
import { jumpTargets } from './jump-controls.tsx';
import type { JumpTargets } from './jump-controls.tsx';
import { createJumpList } from './jump-list.ts';
import type { JumpEntry, JumpWalk } from './jump-list.ts';
import { createChords, keyWalk, takesTyping } from './keys.ts';
import { indexTabs, selectTab, tabHref, tabTitle } from './index-tabs.ts';
import { WIRESHARK, isIndex, namesDocument, pageOf, parseRoute, routeFor } from './navigation.ts';
import type { Route, RouteOptions } from './navigation.ts';
import { clearNotices, noticeRegion, notifyFailure } from './notice.ts';
import { createPositionStore } from './positions.ts';
import { createPopups } from './popup/index.tsx';
import { mount } from './render.ts';
import { createSourcePane } from './source-pane.tsx';
import type { SourcePane } from './source-pane.tsx';
import { readStored, session, writeStored } from './storage.ts';
import { initTheme } from './theme.ts';
import type { Theme } from './theme.ts';
import type { Line } from './types.ts';
import { failure as failureWords, header, jumpPlaces, pageMessages, site as siteText } from './text/site.ts';

// The router: it works out from the route what the page shows and where, draws it with <App>, and keeps the jump list,
// the browser's history and each document's position. Drawing is synchronous (see render.ts), so what it reads of the
// page after a draw, as a document's view to position, is there.

const root = document.querySelector<HTMLElement>('#app')!;
let state: AppProps = {
  site: undefined,
  page: { kind: 'start' },
  theme: 'light',
  toggleTheme: () => theme.toggle(),
  jumps: {},
  walk: () => {},
  indexHref: '#',
};
/** The first failure a page's boundary caught as it was drawn: a document's page that is not there failed so. */
let renderFailure: { error: unknown } | undefined;
/** Set once the site's own frame failed to draw, past what a page's boundary holds: nothing is drawn over it again. */
let broken = false;

/**
 * Draws the site again with `next` changed. A failure of the frame itself, the header, where no page's boundary holds
 * it, leaves the page to a plain message drawn without Preact, which the half-drawn tree cannot be trusted to draw.
 */
function draw(next: Partial<AppProps>) {
  state = { ...state, ...next };
  if (broken) return;
  try {
    mount(<App {...state} onRenderError={error => (renderFailure ??= { error })} />, root);
  } catch (error) {
    broken = true;
    reportError(error);
    drawBroken(error);
  }
}

/** The failure page, in plain DOM: where the site's own frame failed to draw. */
function drawBroken(error: unknown) {
  const failure = describeFailure(error);
  setTitle(failure.heading);
  const main = document.createElement('main');
  main.id = 'content';
  main.className = 'failure-view';
  const panel = document.createElement('div');
  panel.className = 'failure';
  const heading = document.createElement('h1');
  heading.textContent = failure.heading;
  const summary = document.createElement('p');
  summary.textContent = `${failure.summary} ${failureWords.error} ${failure.message}`;
  const back = document.createElement('a');
  back.href = '#';
  back.textContent = failureWords.toIndex;
  back.addEventListener('click', () => location.reload());
  const details = document.createElement('details');
  const fold = document.createElement('summary');
  fold.textContent = failureWords.details;
  const stack = document.createElement('pre');
  stack.textContent = failure.stack;
  details.append(fold, stack);
  panel.append(heading, summary, back, details);
  main.append(panel);
  root.replaceChildren(main);
}
// The page's main element, which every draw keeps: read through the root, as `document` may be another by the time a
// load finishes in a test.
const content = () => root.querySelector<HTMLElement>('#content')!;

let pane: SourcePane | undefined;
const theme = initTheme((value: Theme) => {
  draw({ theme: value });
  pane?.postTheme();
});
noticeRegion();

function setTitle(page?: string) {
  document.title = page ? siteText.pageTitle(page) : siteText.name;
}

function focusHeading() {
  (content().querySelector('h1') ?? content()).focus({ preventScroll: true });
}

/**
 * Shows a failure in the page's place: what failed in plain words, and the way back. It is logged, the error object
 * itself, for its stack; a failure a page's boundary caught already was logged there.
 */
function showError(error: unknown, context: FailureContext = {}) {
  reportError(error);
  const failure = describeFailure(error, { seanchai: state.site?.index.seanchai_version ?? undefined, ...context });
  setTitle(failure.heading);
  draw({ page: { kind: 'failure', failure } });
}

// An error nothing caught, in a handler or a promise no one waits for, is said at the foot of the page, over it, which
// stays as it is: logged with its stack, and not again by the browser.
window.addEventListener('error', event => {
  // A resource that failed to load, as an image, is no error of the site's.
  if (!(event instanceof ErrorEvent)) return;
  event.preventDefault();
  notifyFailure(failureWords.unexpected, event.error ?? event.message);
});
window.addEventListener('unhandledrejection', event => {
  event.preventDefault();
  notifyFailure(failureWords.unexpected, event.reason);
});

try {
  const site = await openSite();
  const grammar = await fetch(siteURL('syntax/dad.tmLanguage.json'));
  if (!grammar.ok) throw new Error(`${grammar.status}: syntax/dad.tmLanguage.json`);
  await start(site, createHighlighter((await grammar.json()) as Grammar));
} catch (error) {
  showError(error);
}

async function start(site: Site, highlighter: ReturnType<typeof createHighlighter>) {
  const highlighted = new WeakMap<Line[], HighlightedLine[]>();
  let view: DocumentView | undefined;
  /** Counts the routes shown: a load finishing after another route was asked for has nothing to show. */
  let request = 0;
  // Focus moves on navigation, not when the site is first opened.
  let arrived = false;
  // The position is put back by the route, not by the browser after it.
  history.scrollRestoration = 'manual';

  const positions = createPositionStore(session);
  const publisherTabs = indexTabs(site.index);
  /** The index's tab a route's path after `index/` names, or the nearest there is. */
  const indexTab = (path: string) => selectTab(publisherTabs, path);
  const jumps = createJumpList(session, document => !namesDocument(document) || Boolean(site.summary(document)));

  const targetOf = (route: Route) => ({ document: route.document, section: route.section || null, name: route.name });

  /**
   * Keeps a view shareable: the pane's state goes into this history entry, so Back returns to it too.
   * `offset` is what `top` cannot say, the pixels of that line above the edge, and is kept beside it to return to exactly.
   */
  function updateRoute(options: RouteOptions, offset?: number) {
    const parsed = parseRoute(location.hash);
    if (parsed.document !== view?.doc.id) return;
    const next = routeFor(targetOf(parsed), { ...parsed, ...options });
    const stale = offset !== undefined && offset !== history.state?.offset;
    if (next !== location.hash || stale)
      history.replaceState(stale ? { ...history.state, offset } : history.state, '', next);
  }

  // A place walked to in a document still loading, which a further walk must not take for the top of that document.
  let arriving: JumpEntry | undefined;

  /** The place being shown, under the route `hash` that shows it. */
  function here(hash = location.hash): JumpEntry {
    const parsed = parseRoute(hash);
    const position = view?.doc.id === parsed.document ? view.position() : undefined;
    if (!view && arriving?.document === parsed.document) return arriving;
    if (!view || !position)
      return { document: parsed.document, top: 0, offset: content().scrollTop, hash: hash || '#' };
    const line = view.pointedLine();
    return {
      document: parsed.document,
      ...position,
      ...(line === undefined ? {} : { line }),
      hash: routeFor(targetOf(parsed), { ...parsed, top: position.top }),
    };
  }

  /** Remembers a document's position, and returns the place being left for a walk or a jump to take from it. */
  function leave(hash?: string): JumpEntry {
    view?.settle();
    const left = here(hash);
    if (view?.doc.id === left.document) positions.set(pageOf({ document: left.document, raw: view.raw }), left);
    return left;
  }

  function jumpLabel({ document, line, top }: JumpEntry): string {
    if (isIndex(document)) return jumpPlaces.index;
    if (document === 'search') return jumpPlaces.search;
    if (document === WIRESHARK) return jumpPlaces.wireshark;
    const summary = site.summary(document);
    return jumpPlaces.line(summary ? site.label(summary) : document, (line ?? top) + 1);
  }

  function showJumps() {
    const current = here();
    const targets: JumpTargets = jumpTargets(walk => jumps.peek(walk, current), jumpLabel);
    if (JSON.stringify(targets) !== JSON.stringify(state.jumps)) draw({ jumps: targets });
  }

  /** Puts the route in the browser's history: a new entry for a new page, so that Back steps between documents, the same one for a move within a page. */
  function setRoute(hash: string, entry: unknown) {
    const samePage = pageOf(parseRoute(hash)) === pageOf(parseRoute(location.hash));
    if (samePage) {
      if ((hash === '#' ? '' : hash) !== location.hash || entry) history.replaceState(entry, '', hash);
    } else history.pushState(entry, '', hash);
  }

  /** Walks the jump list. The pane stays as the reader has it, on or off, whatever it was at the place walked to. */
  function walk(walkTo: JumpWalk) {
    const left = leave();
    const entry = jumps.walk(walkTo, left);
    if (!entry) {
      showJumps();
      return;
    }
    // A walk from the buttons keeps the focus on the same button, which a new document draws afresh.
    const refocus = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('.jump-button')?.dataset.walk;
    const target = parseRoute(entry.hash);
    const inDocument = namesDocument(target.document);
    const hash = inDocument
      ? routeFor(targetOf(target), { ...target, paneHidden: !sourcePane.switchedOn })
      : entry.hash;
    if (pageOf(target) !== pageOf(parseRoute(location.hash))) updateRoute({ top: left.top }, left.offset);
    setRoute(hash, { offset: entry.offset });
    arrived = true;
    void route({ place: entry, refocus });
  }

  const sourcePane = (pane = createSourcePane(
    site,
    () => theme.current,
    () => {
      updateRoute({ source: sourcePane.state, paneHidden: !sourcePane.switchedOn });
    },
  ));
  const popup = createPopups(site, sourcePane);
  const services: ViewServices = {
    site,
    pane: sourcePane,
    popup,
    highlight(lines: Line[]) {
      let decorated = highlighted.get(lines);
      if (!decorated) {
        decorated = highlighter(lines);
        highlighted.set(lines, decorated);
      }
      return decorated;
    },
    navigate(hash: string) {
      const left = leave();
      jumps.push(left);
      if (pageOf(parseRoute(hash)) !== pageOf(parseRoute(location.hash))) updateRoute({ top: left.top }, left.offset);
      setRoute(hash, null);
      arrived = true;
      void route({ smooth: true });
    },
    recordJump() {
      jumps.push(leave());
      showJumps();
    },
    scrolled(moved: DocumentView) {
      if (moved !== view) return;
      const left = leave();
      updateRoute({ top: left.top }, left.offset);
      showJumps();
    },
  };
  draw({ site, walk, indexHref: tabHref(indexTab(readStored('indexTab') ?? '')?.release.path ?? '') });
  // Every route link goes through here, for the history to step by document. A link's route does not say the pane is off, and without that it would switch the pane on.
  document.addEventListener('click', event => {
    const anchor = (event.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
    // A click with another button than the first is one passed on from an index row's text, the middle button's.
    if (
      !anchor ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    const href = anchor.getAttribute('href')!;
    const target = parseRoute(href);
    const keepsPaneOff = !sourcePane.switchedOn && namesDocument(target.document) && !target.paneHidden;
    services.navigate(keepsPaneOff ? routeFor(targetOf(target), { ...target, paneHidden: true }) : href);
  });
  const chords = createChords();
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || takesTyping(document.activeElement)) return;
    const walkTo = keyWalk(event, chords, performance.now());
    if (!walkTo) return;
    event.preventDefault();
    walk(walkTo);
  });
  // A reload soon after a scroll comes before the view has come to rest.
  window.addEventListener('pagehide', () => {
    if (!view) return;
    const left = leave();
    updateRoute({ top: left.top }, left.offset);
  });
  function leaveDocument() {
    view = undefined;
    sourcePane.unmount();
  }

  /** How a route is come to: `smooth` is a jump, which is eased if it stays in the document; `place` a walk back to where a page was left; `refocus` the jump button to focus again. */
  interface Arrival {
    smooth?: boolean;
    place?: JumpEntry;
    refocus?: string;
  }

  async function route(arrival: Arrival = {}) {
    await show(arrival);
    showJumps();
  }

  /** Gives a document's view its position: the place walked to, else what the route names, else where it was left. */
  function position(
    current: DocumentView,
    parsed: Route,
    fresh: boolean,
    value: ReturnType<DocumentView['valueRow']>,
    { smooth, place }: Arrival,
  ) {
    const pointed = current.pointAtLine(parsed.line ?? value?.line);
    const row = pointed ?? (parsed.section ? current.sectionRow(parsed.section) : undefined);
    const saved = positions.get(pageOf({ document: current.doc.id, raw: current.raw }));
    if (place) current.restore(place.top, place.offset);
    else if (parsed.top !== undefined)
      current.restore(parsed.top, history.state?.offset ?? (saved?.top === parsed.top ? saved.offset : undefined));
    else if (row) current.jumpTo(row, { smooth: Boolean(smooth) && !fresh, flash: arrived });
    else if (fresh && saved && !parsed.section) current.restore(saved.top, saved.offset);
  }

  /** Draws a page of the site's own, and puts it where a walk back to it left it. `keepFocus` leaves the focus where it is. */
  function showPage(page: Page, title: string | undefined, place: JumpEntry | undefined, keepFocus = false) {
    leaveDocument();
    setTitle(title);
    draw({ page });
    if (arrived && !keepFocus) focusHeading();
    if (place) content().scrollTop = place.offset;
  }

  let shownPage: string | undefined;

  async function show(arrival: Arrival) {
    const { place } = arrival;
    popup.close();
    const generation = ++request;
    const parsed = parseRoute(location.hash);
    // A failure on a page left behind is no longer the reader's, and its Retry would act on a page not shown.
    const page = pageOf(parsed);
    if (page !== shownPage) clearNotices();
    shownPage = page;
    if (isIndex(parsed.document)) {
      const tab = indexTab(parsed.section);
      const path = tab?.release.path ?? '';
      // The header's Index comes back to this tab, in this browser.
      writeStored('indexTab', path);
      // A tab followed from the tabs keeps the focus, on the link to it that the tab shown draws again.
      const keepFocus = state.page.kind === 'index' && Boolean(document.activeElement?.closest('.index-tabs'));
      draw({ indexHref: tabHref(path) });
      showPage({ kind: 'index', tab }, tab && tabTitle(tab), place, keepFocus);
      return;
    }
    if (parsed.document === 'search') {
      leaveDocument();
      setTitle(header.search);
      draw({
        page: {
          kind: 'search',
          key: generation,
          query: parsed.query,
          returning: Boolean(place),
          onReady: () => {
            if (place && generation === request) content().scrollTop = place.offset;
          },
        },
      });
      if (place) focusHeading();
      return;
    }
    if (parsed.document === WIRESHARK) {
      showPage({ kind: 'wireshark' }, header.wiresharkTitle, place);
      return;
    }
    const meta = site.summary(parsed.document);
    if (!meta) {
      leaveDocument();
      showError(
        new DataError({ kind: 'no-document', id: parsed.document }, pageMessages.noSuchDocument(parsed.document)),
      );
      if (arrived) focusHeading();
      return;
    }
    try {
      const fresh = view?.doc.id !== meta.id || view.raw !== parsed.raw;
      if (fresh) {
        view = undefined;
        arriving = place;
        sourcePane.unmount();
        setTitle(site.label(meta));
        // A quick load goes straight from the old page to the new; only a slow one says so.
        const loading = setTimeout(() => {
          if (generation === request) draw({ page: { kind: 'loading', label: site.label(meta) } });
        }, 150);
        // The command and element indexes come with the first document, for its commands' names to know where they
        // go and its members what tables say of them, and the rules on every answer or request of its bases.
        const [doc, raw] = await Promise.all([
          site.loadDocument(meta.id),
          parsed.raw && meta.raw ? site.loadRaw(meta.id) : undefined,
          site.loadCommands(),
          site.loadElements(),
          site.loadTables(),
          site.loadBaseRules(),
        ]).finally(() => clearTimeout(loading));
        if (generation !== request) return;
        sourcePane.mount(doc);
        renderFailure = undefined;
        draw({
          page: {
            kind: 'document',
            key: generation,
            doc,
            raw,
            services,
            onView: created => {
              view = created;
            },
          },
        });
      }
      // A page that failed as it was drawn made no view: its boundary holds the failure, which the page then says.
      if (!view) throw renderFailure ? renderFailure.error : new Error(failureWords.render(site.label(meta)));
      const current = view;
      sourcePane.setVisible(!parsed.paneHidden);
      const value = parsed.name === undefined ? undefined : current.valueRow(parsed.section, parsed.name);
      // Before anything is waited for, so that a page is never painted at the wrong place first.
      position(current, parsed, fresh, value, arrival);
      arriving = undefined;
      const target = parsed.source && site.summary(parsed.source.document);
      if (parsed.source && target && paneKind(target, site.mode)) {
        const doc = await site.loadDocument(target.id);
        if (generation !== request) return;
        const known = doc.sections.find(section => section.section === parsed.source!.position.section);
        sourcePane.show({ ...known, ...parsed.source.position, page: parsed.source.position.page ?? known?.page }, doc);
      } else if (value) sourcePane.show(value.position, current.doc);
      else if (parsed.line !== undefined && !parsed.raw && linePosition(current.doc, parsed.line, parsed.name))
        // A line gone to, a row or a member of another document's among them: the pane goes to what it prints.
        sourcePane.show(linePosition(current.doc, parsed.line, parsed.name)!, current.doc);
      else {
        const position =
          current.doc.sections.find(section => section.section === parsed.section) ?? current.doc.sections[0];
        if (position) sourcePane.show({ ...position, name: parsed.name }, current.doc);
      }
      if (arrived) {
        const refocus =
          arrival.refocus && content().querySelector<HTMLElement>(`.jump-button[data-walk="${arrival.refocus}"]`);
        if (refocus) refocus.focus({ preventScroll: true });
        else if (fresh) focusHeading();
        else current.focusPosition();
      }
    } catch (error) {
      if (generation !== request) return;
      leaveDocument();
      // A failure drawing the page is the document's; one loading it, its data's.
      const drawing = renderFailure !== undefined && renderFailure.error === error;
      showError(error, drawing ? { document: docVersioned(meta) } : {});
      if (arrived) focusHeading();
    }
  }

  // A route the app did not set itself: the browser's Back and Forward, or an edited address.
  window.addEventListener('hashchange', event => {
    jumps.push(leave(new URL(event.oldURL).hash));
    arrived = true;
    void route({ smooth: true });
  });
  await route();
}
