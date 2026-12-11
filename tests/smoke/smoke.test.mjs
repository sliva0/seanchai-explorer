// Drives a build of the fixture export in headless Chromium: CHROMIUM=/path/to/chromium npm run test:smoke
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { standIn, standInSummary } from '../fixtures/stand-in-29336.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
/** TS 29.061 V19.1.0 and TS 29.212 V19.1.0, stand-ins the fixture lacks: tests/fixtures/stand-in-pcc. */
const PCC = ['29061-j10', '29212-j10'];
const pcc = async id => JSON.parse(await readFile(path.join(root, `tests/fixtures/stand-in-pcc/${id}.json`), 'utf8'));
const dist = path.join(root, '.smoke-dist');
const executablePath = process.env.CHROMIUM ?? '/usr/bin/chromium';
const skip = !existsSync(executablePath) && `no browser at ${executablePath}`;
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
};

let browser;
let server;
let base;
/** The addresses the build counts as its own, the first its plugin's. */
let own;

before(async () => {
  if (skip) return;
  // The server first, so that the build knows its port: it counts two addresses its own, the first written into the
  // plugin, the second this server by the name localhost, where the Wireshark page offers the plugin as served; the
  // tests at 127.0.0.1 are at neither, as a copy hosted elsewhere is.
  server = http
    .createServer(async (request, response) => {
      const { pathname } = new URL(request.url, 'http://localhost');
      const file = path.join(dist, decodeURIComponent(pathname === '/' ? '/index.html' : pathname));
      try {
        const body = await readFile(file);
        response.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
        response.end(body);
      } catch {
        response.writeHead(404);
        response.end();
      }
    })
    .listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/`;
  own = ['http://smoke.invalid/', `http://localhost:${server.address().port}/`];
  const env = {
    ...process.env,
    SEANCHAI_EXPORT: path.join(root, 'tests/fixtures/export'),
    SEANCHAI_PLUGIN: path.join(root, 'tests/fixtures/plugin/seanchai_diameter.lua'),
    SEANCHAI_EXPLORER_URLS: JSON.stringify(own),
  };
  for (const [command, args] of [
    ['node', ['scripts/prepare.mjs']],
    ['npx', ['vite', 'build', '--outDir', dist, '--logLevel', 'error']],
  ]) {
    const result = spawnSync(command, args, { cwd: root, env, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  }
  browser = await chromium.launch({ executablePath });
});

after(async () => {
  await browser?.close();
  server?.close();
  await rm(dist, { recursive: true, force: true });
});

async function open(hash, options = {}, prepare = async () => {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await prepare(page);
  await page.goto(base + hash);
  await page.waitForSelector('main h1, main #document, main.index-view');
  return {
    page,
    context,
    errors,
    /** Closes the page, which must have logged no error but those `expected` match, each logged at least once. */
    done: async (expected = []) => {
      await context.close();
      for (const pattern of expected)
        assert.ok(
          errors.some(error => pattern.test(error)),
          `logged ${pattern}`,
        );
      assert.deepEqual(
        errors.filter(error => !expected.some(pattern => pattern.test(error))),
        [],
      );
    },
  };
}

test(
  'public, desktop: a value row: search groups it, its link marks the row, its name keeps a popup of the row',
  { skip },
  async () => {
    const { page, done } = await open('#search?q=DIAMETER_ERROR_SERVICE_AREA');
    await page.locator('.search-result-codes .entry-document a').click();
    await page.waitForSelector('.target-line');
    assert.match(await page.locator('.target-line').textContent(), /^DIAMETER_ERROR_SERVICE_AREA\s+= 5123 ; 17\.8\.2/);
    const inView = await page.locator('.target-line').evaluate(line => {
      const pane = document.querySelector('#document').getBoundingClientRect();
      const box = line.getBoundingClientRect();
      return box.top >= pane.top && box.bottom <= pane.bottom;
    });
    assert.ok(inView);
    assert.equal(
      await page.locator('.target-line .variable\\.other\\.enum\\.dad').count(),
      1,
      'its name is coloured as an enum value',
    );
    await page.locator('.target-line .value-name').click({ button: 'right' });
    assert.match(await page.locator('.avp-popup').textContent(), /Result code 5123 of Experimental-Result-Code/);
    assert.equal(await page.locator('.avp-popup .popup-actions, .avp-popup .usage-list').count(), 0, 'no table');
    assert.equal(
      await page.locator('.avp-current').evaluate(node => getComputedStyle(node).backgroundColor),
      'rgb(213, 227, 248)',
      "the row shows over its token's tint",
    );
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.avp-popup').count(), 0);
    await done();
  },
);

test(
  'public, desktop: a result code another document defines links to its row there, and its popup and search say so',
  { skip },
  async () => {
    const { page, done } = await open('#29283-j00');
    const line = page.locator('.dad-line', {
      hasText: /^DIAMETER_ERROR_USER_DATA_NOT_RECOGNIZED\s+= 5100 ; 7\.4\.3\.3\s+from TS29\.329/,
    });
    const origin = line.locator('a', { hasText: 'TS29.329' });
    assert.equal(await origin.getAttribute('href'), '#29329-j10/6.2.2.1?name=DIAMETER_ERROR_USER_DATA_NOT_RECOGNIZED');
    const looks = await line.evaluate(node => {
      const from = [...node.querySelectorAll('span')].find(span => span.textContent === 'from');
      const link = [...node.querySelectorAll('a')].find(anchor => anchor.textContent === 'TS29.329');
      return { from: from && getComputedStyle(from).fontWeight, linked: link.className };
    });
    assert.equal(looks.from, '700', "the grammar's keyword");
    assert.match(looks.linked, /spec-ref/, 'and its reference');
    await line.locator('.value-name').click({ button: 'right' });
    const row = page.locator('.avp-popup .place-origin');
    assert.equal(await row.locator('.place-where').textContent(), 'TS 29.329 · 6.2.2.1');
    assert.equal(await row.locator('.pane-action').count(), 0, "a PDF's pane is an inspector, so only the text's way");
    const box = await page.locator('.avp-popup').evaluate(popup => ({
      width: popup.getBoundingClientRect().width,
      scrolls: popup.scrollHeight > popup.clientHeight,
    }));
    assert.ok(box.width <= 80 * 8 && !box.scrolls, JSON.stringify(box));
    await page.keyboard.press('Escape');
    await origin.click();
    await page.waitForSelector('.target-line');
    assert.match(
      await page.locator('.target-line').textContent(),
      /^DIAMETER_ERROR_USER_DATA_NOT_RECOGNIZED\s+= 5100 ; 6\.2\.2\.1/,
    );
    await page.goto(`${base}#search?q=DIAMETER_ERROR_USER_DATA_NOT_RECOGNIZED`);
    const facts = page.locator('.search-result-codes .entry-facts').first();
    await facts.waitFor();
    assert.match(await facts.textContent(), /· defined in TS 29\.329$/);
    assert.equal(
      await facts.locator('a').getAttribute('href'),
      '#29329-j10/6.2.2.1?name=DIAMETER_ERROR_USER_DATA_NOT_RECOGNIZED',
    );
    await done();
  },
);

test(
  "public, desktop: a clause's stated origin is a block of its own, its row the clause's, and the wildcard's note no row",
  { skip },
  async () => {
    const { page, done } = await open('#29329-j10/6.3.9');
    const lines = await page
      .locator('.dad-line[data-section="6.3.9"]')
      .evaluateAll(nodes => nodes.map(node => [node.textContent.trimEnd(), node.classList.contains('table-row')]));
    assert.deepEqual(lines.slice(0, 5), [
      ['; Type: Reused AVPs', false],
      ['; Section: 6.3.9', false],
      ['; Page: 21', false],
      ['; Columns: Name   From', false],
      ['Server-Name       TS29.229', true],
    ]);
    assert.match(await page.locator('.section-crumb').textContent(), /^6\.3\.9 · Reused AVPs Server-Name$/);
    await done();
  },
);

test(
  'after a reload the uses control is off, only a right-click lists a name, and alt goes to its definition',
  { skip },
  async () => {
    const { page, done } = await open('#29061-6f0');
    const control = page.locator('.uses-toggle input');
    await control.check();
    await page.reload();
    await page.waitForSelector('pre .value-name');
    assert.equal(await control.isChecked(), false);
    await page.locator('pre .value-name').first().click();
    await page.waitForTimeout(50);
    assert.equal(await page.locator('.avp-popup').count(), 0, 'a value name is followed');
    await page.locator('pre .value-name').first().click({ button: 'right' });
    await page.waitForSelector('.avp-popup');
    await page.keyboard.press('Escape');
    await page.locator('pre a[data-avp]').first().click({ button: 'right' });
    await page.waitForSelector('.avp-popup');
    assert.match(await page.locator('.avp-popup .popup-title strong').textContent(), /^[A-Za-z0-9][A-Za-z0-9_-]*$/);
    await page.keyboard.press('Escape');
    await page
      .locator('pre a[data-avp]')
      .first()
      .click({ modifiers: ['Alt'] });
    await page.waitForTimeout(50);
    assert.equal(await page.locator('.avp-popup').count(), 0, 'alt lists nothing');
    // Its definition is RFC 6733's, which the fixture does not hold: the page says so, and logs it.
    assert.equal(await page.locator('main h1').textContent(), 'Document not found');
    await page.goto(`${base}#29061-6f0`);
    await page.waitForSelector('pre a[data-avp]');
    await page.locator('pre a[data-avp]').first().click();
    await page.waitForTimeout(50);
    assert.equal(await page.locator('.avp-popup').count(), 0, 'a name is followed');
    await done([/^DataError: Document not found: rfc6733/]);
  },
);

test(
  'an Interpreted Constraints block reads as the text: one font, its quote over its `> ` lines, each wrapped at the pane under its first letter, a long rule four characters in past its indent, one rule left of it',
  { skip },
  async () => {
    const { page, done } = await open('#29272-j60/5.2.2.2.1');
    // TS 29.272's lines, as the fixture holds them: a block's Type line, a quote over two `> ` lines and the rule read
    // from it.
    const [type, quote, rule] = [1684, 1692, 1694].map(line => page.locator(`.dad-line[data-line="${line}"]`));
    await quote.waitFor();
    await quote.scrollIntoViewIfNeeded();
    const laid = await page.evaluate(() => {
      const line = n => document.querySelector(`.dad-line[data-line="${n}"]`);
      const font = node => {
        const style = getComputedStyle(node);
        return [style.fontFamily, style.fontSize, style.lineHeight, style.fontStyle].join(' ');
      };
      const pane = document.querySelector('#document');
      const content =
        pane.getBoundingClientRect().left + pane.clientLeft + parseFloat(getComputedStyle(pane).paddingLeft);
      const probe = document.createElement('span');
      probe.textContent = 'x';
      line(1692).append(probe);
      const char = probe.getBoundingClientRect().width;
      probe.remove();
      // Each of the quote's lines: its `>` and its text in the quote's hue, the same font as the text's.
      const quoteLines = [1692, 1693].map(n => {
        const at = line(n);
        const mark = at.querySelector('[class*="punctuation.definition.quote"]');
        const string = at.querySelector('[class*="string.unquoted.quote"]');
        return {
          quote: at.classList.contains('interpreted-quote'),
          mark: mark.textContent,
          hue: getComputedStyle(mark).color === getComputedStyle(string).color,
          sameFont: [font(at), font(string)].every(f => f === font(line(1663))),
        };
      });
      // A pane narrower than the line wraps it under the first letter after its `> `: squeezed as a narrow pane would.
      const quote = line(1692);
      quote.style.maxWidth = '30ch';
      const mark = quote.querySelector('[class*="punctuation.definition.quote"]').getBoundingClientRect();
      const parts = [...quote.querySelector('[class*="string.unquoted.quote"]').getClientRects()];
      const wrapped = {
        lines: parts.length,
        firstAtLine: Math.round(mark.left - content),
        hanging: Math.abs(parts[1].left - mark.left - 2 * char) < 1,
        withinLine: Math.max(...parts.map(part => part.right)) <= quote.getBoundingClientRect().right + 1,
      };
      quote.style.maxWidth = '';
      const gutter = getComputedStyle(line(1684), '::before');
      // The rule read from the quote is longer than the pane: its lines after the first start 8 characters in.
      const rule = line(1694);
      const range = document.createRange();
      range.selectNodeContents(rule);
      const boxes = [...range.getClientRects()].filter(box => box.width > 0);
      const top = Math.min(...boxes.map(box => box.top));
      const later = boxes.filter(box => box.top > top + char / 2);
      const ruleFirst = Math.min(...boxes.filter(box => box.top <= top + char / 2).map(box => box.left));
      const ruleLater = Math.min(...later.map(box => box.left));
      rule.style.whiteSpace = 'pre';
      const ruleUnwrapped = rule.scrollWidth;
      rule.style.whiteSpace = '';
      return {
        quoteLines,
        wrapped,
        gutter: [gutter.content, gutter.width, gutter.backgroundColor !== 'rgba(0, 0, 0, 0)'],
        typeTint: getComputedStyle(line(1684)).backgroundColor,
        rule: {
          wraps: later.length > 0,
          firstAtLine: Math.round(ruleFirst - content),
          hanging: Math.abs(ruleLater - ruleFirst - 8 * char) < 1,
          withinPane: Math.max(...boxes.map(box => box.right)) <= pane.getBoundingClientRect().right,
          // Unwrapped it ran off the pane, though the text others scroll in may be wider still.
          offPaneUnwrapped: ruleUnwrapped > pane.clientWidth,
          sameFont: font(rule) === font(line(1663)),
        },
      };
    });
    const each = { quote: true, mark: '>', hue: true, sameFont: true };
    assert.deepEqual(laid, {
      quoteLines: [each, each],
      wrapped: { lines: 3, firstAtLine: 0, hanging: true, withinLine: true },
      gutter: ['""', '2px', true],
      typeTint: 'rgba(0, 0, 0, 0)',
      rule: { wraps: true, firstAtLine: 0, hanging: true, withinPane: true, offPaneUnwrapped: true, sameFont: true },
    });
    assert.match(await quote.textContent(), /^> This element shall be present only if the "PDN subscription contexts/);
    assert.match(await rule.textContent(), /^ {4}requires DSR-Flags bit/);
    // Its note's record would repeat the block: plain text, what it cites its tooltip.
    assert.equal(await type.locator('.correction-toggle').count(), 0);
    assert.equal(await type.locator('.plain-note').textContent(), ';; interpreted');
    assert.match(await type.locator('.plain-note').getAttribute('title'), /^Written in \(TS29\.272\.dadx#[\w-]+\)$/);
    await done();
  },
);

test(
  'public, desktop: a reading whose quote says more than its rules check is tagged so, in the ¶ and the inspector',
  { skip },
  async () => {
    const { page, done } = await open('#29272-j60/5.2.2.1.1');
    const mark = page.locator('.constraint-mark[title*="Partly read"]').first();
    await mark.scrollIntoViewIfNeeded();
    assert.match(await mark.getAttribute('title'), /\n {2}Partly read: the quote says more(\n|$)/);
    await mark.click();
    const tag = page.locator('.inspector-entry .constraint-partial .constraint-partly-read .constraint-tag').first();
    await tag.waitFor();
    assert.ok(await tag.isVisible(), 'the section opened at it');
    assert.equal(await tag.textContent(), 'partly read');
    assert.match(await tag.getAttribute('title'), /^The quote says more than these rules check/);
    await done();
  },
);

test('public, desktop: ; Reprints: links to the document a reprint comes from', { skip }, async () => {
  const { page, context, done } = await open('#29109-j00');
  const pages = [];
  context.on('page', opened => pages.push(opened));
  const from = page
    .locator('.dad-line', { hasText: /^; Reprints: RFC6733/ })
    .first()
    .locator('a');
  assert.equal(await from.getAttribute('href'), '#rfc6733');
  await from.click();
  await page.waitForFunction(() => location.hash === '#rfc6733');
  assert.deepEqual(pages, []);
  // The fixture holds no RFC 6733: the page says so, and logs it.
  await page.waitForSelector('main .failure');
  await done([/^DataError: Document not found: rfc6733/]);
});

test(
  "public, desktop: a C member's category lies after its line moving no column, and its row and member lead to each other",
  { skip },
  async () => {
    const { page, done } = await open('#29329-j10/6.1.1');
    const line = page.locator('.dad-line[data-line="27"]');
    const mark = line.locator('.element-mark');
    await mark.waitFor();
    const laid = await line.evaluate(node => {
      const mark = node.querySelector('.element-mark');
      const text = document.createRange();
      text.selectNodeContents(node);
      mark.hidden = true;
      const without = { width: node.getBoundingClientRect().width, height: node.getBoundingClientRect().height };
      mark.hidden = false;
      const box = mark.getBoundingClientRect();
      const name = node.querySelector('[data-avp]').getBoundingClientRect();
      const line = node.getBoundingClientRect();
      return {
        same: without.width === line.width && without.height === line.height,
        after: box.left > name.right,
        within: box.top >= line.top - 1 && box.bottom <= line.bottom + 1,
        letter: getComputedStyle(mark, '::before').content,
        copied: (() => {
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(text);
          const copied = selection.toString();
          selection.removeAllRanges();
          return copied.trimEnd();
        })(),
      };
    });
    assert.deepEqual(laid, {
      same: true,
      after: true,
      within: true,
      letter: '"C"',
      copied: '        [ Server-Name ]                    ; bold',
    });
    assert.equal(await page.locator('.dad-line[data-line="24"] .element-mark').count(), 0, '{ } says M already');
    await line.locator('[data-avp="Server-Name"]').click();
    const entry = page.locator('#source-pane .inspector-entry');
    await entry.waitFor();
    assert.match(await entry.textContent(), /Element: Application Server Name \(See 7\.10\) · C, conditional/);
    // The claim's own line goes to the row stating it, in another document, loaded as the view goes there.
    await entry.locator('.popup-claim a.claim-where').click();
    await page.waitForSelector('.document-header h1:has-text("29.328")');
    assert.equal(await page.locator('.target-line').getAttribute('data-line'), '27');
    await page.locator('.dad-line[data-line="27"] [data-avp="Server-Name"]').click({ button: 'right' });
    const popup = page.locator('.avp-popup');
    await popup.waitFor();
    await popup.locator('.place-member .view-action').click();
    await page.waitForSelector('.document-header h1:has-text("29.329")');
    assert.equal(await page.locator('.target-line').getAttribute('data-line'), '27');
    await done();
  },
);

test(
  "public, desktop: a click on a member's category opens the inspector at the row stating it, flashing, whose link goes there and Back returns",
  { skip },
  async () => {
    const { page, done } = await open('#29329-j10/6.1.1');
    const mark = page.locator('.dad-line[data-line="27"] button.element-mark');
    await mark.waitFor();
    assert.match(
      await mark.getAttribute('title'),
      /^C, conditional, in TS 29\.328 table 6\.1\.1\.1: Application Server Name/,
    );
    await mark.click();
    const claim = page.locator('#source-pane .inspector-entry .popup-claim');
    await claim.waitFor();
    assert.ok(await claim.evaluate(node => node.classList.contains('landing')), 'flashing');
    await page.waitForTimeout(1000);
    assert.ok(await claim.evaluate(node => node.classList.contains('landing')), 'held a second on');
    assert.equal(await claim.locator('.claim-where').textContent(), 'TS 29.328 · 6.1.1 · table 6.1.1.1');
    await claim.locator('a.claim-where').click();
    await page.waitForSelector('.document-header h1:has-text("29.328")');
    assert.equal(await page.locator('.target-line').getAttribute('data-line'), '27');
    await page.goBack();
    await page.waitForSelector('.document-header h1:has-text("29.329")');
    await page.waitForFunction(() => !document.querySelector('#source-pane .popup-claim.landing'), null, {
      timeout: 6000,
    });
    await done();
  },
);

test(
  "a note's record, and a line pointed at, cross no character: the line's bar and an interpreted block's rule are in the gutter",
  { skip },
  async () => {
    for (const width of [1280, 520]) {
      const { page, done } = await open('#29272-j60');
      await page.setViewportSize({ width, height: 800 });
      const line = await page.evaluate(() =>
        Number(document.querySelector('.correction-toggle').closest('.dad-line').dataset.line),
      );
      await page.goto(page.url().replace(/#.*/, `#29272-j60?line=${line}`));
      const row = page.locator(`.dad-line[data-line="${line}"]`);
      await row.locator('.correction-toggle').click();
      const laid = await row.evaluate(node => {
        const detail = node.querySelector('.correction-detail');
        const text = document.createRange();
        text.selectNodeContents(detail);
        const glyphs = Math.min(...[...text.getClientRects()].map(rect => rect.left));
        const left = node.getBoundingClientRect().left;
        return {
          target: node.classList.contains('target-line'),
          bar: getComputedStyle(node).boxShadow,
          clear: glyphs - left,
          interpretedRule: parseFloat(
            getComputedStyle(document.querySelector('.dad-line.interpreted'), '::before').left,
          ),
        };
      });
      assert.ok(laid.target, JSON.stringify(laid));
      assert.match(laid.bar, /^rgb\([^)]*\) -3px 0px/, 'the bar left of the line, not over it');
      assert.ok(laid.clear >= 4, `the record a character in: ${JSON.stringify(laid)}`);
      assert.ok(laid.interpretedRule <= -6, 'the rule further out than the bar');
      await done();
    }
  },
);

test(
  "public, desktop: a PDF's pane is an inspector, a name in an RFC takes the pane alone, and one in a PDF shows in it at its page",
  { skip },
  async () => {
    const { page, context, done } = await open('#29153-j00');
    const pages = [];
    context.on('page', opened => pages.push(opened));
    const inspector = page.locator('#source-pane .inspector');
    await inspector.waitFor();
    assert.equal(await page.locator('iframe').count(), 0);
    assert.equal(await page.locator('.source-toggle').isVisible(), true);
    assert.match(await inspector.textContent(), /^Click a name to view it in the source pane/);
    assert.match(await inspector.textContent(), /This public build does not embed the PDF for TS 29\.153 V19\.0\.0/);
    const fit = await inspector.evaluate(node => {
      const pane = node.parentElement.getBoundingClientRect();
      const box = node.getBoundingClientRect();
      const note = node.querySelector('.inspector-note').getBoundingClientRect();
      return {
        filled: box.width === pane.width && box.height === pane.height,
        noteAtFoot: Math.abs(note.bottom - box.bottom) < 24,
        overflows: node.scrollHeight > node.clientHeight,
      };
    });
    assert.deepEqual(fit, { filled: true, noteAtFoot: true, overflows: false });
    assert.equal(await page.locator('.publisher-link:visible').count(), 1, "the publisher's copy is linked once");
    await scrollPane(page, 1237);
    const left = await scrollOf(page);
    await page
      .locator('pre a[data-avp][href^="#rfc7944"]')
      .first()
      .evaluate(node => node.click());
    await page.frameLocator('iframe').locator('.rfc-line', { hasText: 'DRMP AVP' }).last().waitFor();
    await page.waitForSelector('.source-header h2:has-text("RFC 7944")');
    assert.equal(await inspector.count(), 0);
    assert.equal(await page.title(), 'TS 29.153 — Seanchaí');
    assert.ok(
      await page.evaluate(() => location.hash.startsWith('#29153-j00?') && location.hash.includes('source=rfc7944')),
    );
    near(await scrollOf(page), left, 'the text stays');
    const elsewhere = page.locator('pre a[data-avp][href^="#29217-j00"]').first();
    const avp = await elsewhere.getAttribute('data-avp');
    await elsewhere.evaluate(node => node.click());
    const entry = page.locator('#source-pane .inspector-entry');
    await entry.waitFor();
    assert.equal(await entry.getAttribute('data-avp'), avp);
    assert.equal(await page.locator('.avp-popup').count(), 0, 'no popup');
    await page.waitForSelector('.source-header h2:has-text("29.217")');
    assert.match(
      await page.locator('.source-header .publisher-link').getAttribute('href'),
      /ts_129217v190000p\.pdf#page=\d+$/,
    );
    assert.ok(await page.evaluate(() => location.hash.startsWith('#29153-j00?')), 'the text stays');
    near(await scrollOf(page), left, 'to the pixel');
    await elsewhere.evaluate(node =>
      node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, altKey: true })),
    );
    await page.waitForSelector('.document-header h1:has-text("29.217")');
    assert.ok(await page.evaluate(() => location.hash.startsWith('#29217-j00/')), 'an alt-click moves the text');
    await inspector.waitFor();
    assert.equal(await page.locator('iframe').count(), 0);
    assert.equal(pages.length, 0);
    await done();
  },
);

test(
  "public, desktop: the popup has only the text's way to a place the pane cannot read, and with the pane off it stays off",
  { skip },
  async () => {
    const { page, context, done } = await open('#29153-j00?pane=0');
    const pages = [];
    context.on('page', opened => pages.push(opened));
    const name = page.locator('pre a[data-avp][href^="#29217-j00"]').first();
    await name.click({ button: 'right' });
    const row = page.locator('.avp-popup .place-definition');
    assert.match(await row.locator('.place-where').textContent(), /^TS 29\.217 · /);
    assert.equal(await row.locator('.pane-action').count(), 0);
    const edges = await page
      .locator('.avp-popup')
      .evaluate(popup => [
        popup.querySelector('.view-action').getBoundingClientRect().right,
        popup.querySelector('.popup-title button').getBoundingClientRect().right,
      ]);
    assert.equal(edges[0], edges[1], 'no room kept for the action that is not there');
    await row.locator('.view-action').click();
    await page.waitForSelector('.document-header h1:has-text("29.217")');
    assert.equal(await page.locator('.avp-popup').count(), 0);
    assert.match(await page.evaluate(() => location.hash), /pane=0/);
    assert.equal(pages.length, 0);
    assert.equal(await page.title(), 'TS 29.217 — Seanchaí');
    await page.goBack();
    await page.waitForSelector('.document-header h1:has-text("29.153")');
    await done();
  },
);

test('desktop: the click options show in the strip, with no toggle for them', { skip }, async () => {
  const { page, done } = await open('#rfc7944');
  assert.equal(await page.locator('.options-toggle').isVisible(), false);
  assert.equal(await page.locator('.uses-toggle').isVisible(), true);
  assert.equal(await page.locator('.click-target').isVisible(), true);
  const tops = await page.evaluate(() =>
    [...document.querySelectorAll('#controls > *')]
      .filter(node => node.checkVisibility())
      .map(node => Math.round(node.getBoundingClientRect().top)),
  );
  assert.equal(new Set(tops).size, 1, 'one row');
  await done();
});

test('mobile: no pane is loaded, names navigate, nothing scrolls sideways', { skip }, async () => {
  const { page, context, done } = await open('#rfc7944', { viewport: { width: 390, height: 800 } });
  const pages = [];
  context.on('page', opened => pages.push(opened));
  assert.equal(await page.locator('iframe').getAttribute('src'), null);
  assert.equal(await page.locator('#source-pane').isVisible(), false);
  assert.equal(await page.locator('.source-toggle').isVisible(), false);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(
    await page.evaluate(() => document.querySelector('header').getBoundingClientRect().top),
    0,
    'the skip link stays out of the layout',
  );
  assert.ok(await page.evaluate(() => document.querySelector('.skip-link').getBoundingClientRect().bottom <= 0));
  await page.locator('pre a[data-avp]').first().click();
  await page.waitForFunction(() => location.hash.startsWith('#rfc7944/'));
  assert.equal(pages.length, 0);
  // The click's options are folded under their toggle; the controls are one row, with no rule starting a row.
  assert.equal(await page.locator('.uses-toggle').isVisible(), false);
  assert.equal(await page.locator('.click-target').isVisible(), false);
  const strip = () =>
    page.evaluate(() => {
      const controls = [...document.querySelectorAll('#controls > *')].filter(node => node.checkVisibility());
      return {
        rows: new Set(controls.map(node => Math.round(node.getBoundingClientRect().top))).size,
        rules: controls.filter(node => getComputedStyle(node).borderLeftWidth !== '0px').length,
        rawAtLeft:
          Math.abs(
            document.querySelector('#controls > a').getBoundingClientRect().left -
              document.querySelector('#controls').getBoundingClientRect().left,
          ) < 1,
      };
    });
  assert.deepEqual(await strip(), { rows: 1, rules: 0, rawAtLeft: true });
  await page.locator('.options-toggle').click();
  assert.equal(await page.locator('.options-toggle').getAttribute('aria-expanded'), 'true');
  assert.equal((await strip()).rules, 0);
  await page.locator('.uses-toggle').click();
  await page.locator('pre a[data-avp]').first().click();
  await page.waitForSelector('.avp-popup');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.avp-popup').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.avp !== undefined), true);
  await done();
});

test(
  "the strip's section panel is bounded, one column, and moves the text below only by its own height",
  { skip },
  async () => {
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 390, height: 780 },
    ]) {
      const { page, done } = await open('#29217-j00', { viewport });
      const geometry = () =>
        page.evaluate(() => ({
          toggle: document.querySelector('.section-control .disclosure').getBoundingClientRect().toJSON(),
          strip: document.querySelector('#document-tools').getBoundingClientRect().height,
          text: document.querySelector('#document').getBoundingClientRect().top,
          width: document.querySelector('#document').getBoundingClientRect().width,
          scrollTop: document.querySelector('#document').scrollTop,
        }));
      const before = await geometry();
      await page.locator('.section-control .disclosure').click();
      const after = await geometry();
      const panel = await page.locator('.diagnostic-panel:not([hidden])').evaluate(node => {
        const items = [...node.querySelectorAll('li')].map(item => item.getBoundingClientRect());
        const links = [...node.querySelectorAll('li a')].map(a => a.getBoundingClientRect().left);
        return {
          height: node.getBoundingClientRect().height,
          rowsStacked: items.every((item, index) => !index || item.top >= items[index - 1].bottom - 0.5),
          sameLeft: new Set(links).size,
          overflowsSideways: node.scrollWidth > node.clientWidth,
        };
      });
      assert.deepEqual(after.toggle, before.toggle, 'the toggle stays put');
      assert.ok(panel.height <= Math.min(viewport.height * 0.4, 18 * 16) + 1, JSON.stringify(panel));
      assert.ok(panel.rowsStacked);
      assert.equal(panel.sameLeft, 1, 'entries align');
      assert.equal(panel.overflowsSideways, false);
      assert.ok(
        Math.abs(after.text - before.text - (after.strip - before.strip)) < 1,
        'the text moves by the panel alone',
      );
      assert.equal(after.width, before.width);
      assert.equal(after.scrollTop, before.scrollTop);
      await page.locator('.section-control .disclosure').click();
      assert.deepEqual(await geometry(), before, 'closing restores it');
      await done();
    }
  },
);

test('the header stays put, and neither theme label nor text length moves what is beside it', { skip }, async () => {
  const { page, done } = await open('#rfc7944/9.1');
  const top = selector => page.locator(selector).evaluate(node => node.getBoundingClientRect().top);
  await page.evaluate(() => {
    for (const node of [
      document.scrollingElement,
      document.body,
      document.querySelector('#app'),
      document.querySelector('#content'),
      document.querySelector('#workspace'),
    ])
      node.scrollTop = 200;
    window.scrollTo(0, 200);
  });
  assert.equal(await top('header'), 0);
  await page
    .locator('pre [data-avp]')
    .last()
    .evaluate(node => node.scrollIntoView());
  assert.equal(await top('header'), 0);
  const theme = page.locator('.theme-toggle');
  const box = await theme.boundingBox();
  await theme.click();
  assert.equal(await theme.textContent(), 'Light');
  assert.deepEqual(await theme.boundingBox(), box, 'the toggle keeps its size for either label');
  const headerTop = await top('#workspace');
  const header = await page.locator('.source-header').boundingBox();
  await page.locator('.uses-toggle input').check();
  assert.equal(await top('#workspace'), headerTop);
  assert.deepEqual(await page.locator('.source-header').boundingBox(), header);
  await done();
});

test('the splitter follows the pointer from where it was grabbed, without jumping', { skip }, async () => {
  const { page, done } = await open('#rfc7944');
  const divider = page.locator('#divider');
  const start = await divider.boundingBox();
  const rows = await page.locator('.document-header').boundingBox();
  const grabbed = start.x + 2;
  await page.mouse.move(grabbed, 400);
  await page.mouse.down();
  assert.ok(await page.locator('#workspace.resizing').count());
  await page.mouse.move(grabbed, 400);
  await page.waitForTimeout(50);
  assert.ok(Math.abs((await divider.boundingBox()).x - start.x) <= 1, 'no jump on the first move');
  await page.mouse.move(grabbed + 120, 300);
  await page.waitForTimeout(50);
  assert.ok(Math.abs((await divider.boundingBox()).x - (start.x + 120)) <= 1);
  await page.mouse.up();
  assert.equal(await page.locator('#workspace.resizing').count(), 0);
  assert.equal((await page.locator('.document-header').boundingBox()).height, rows.height);
  await page.locator('.source-toggle input').uncheck();
  const widths = await page.locator('#document').boundingBox();
  assert.equal(widths.width, 1280, 'with no source the text has the whole width');
  await page.locator('.source-toggle input').check();
  assert.ok(Math.abs((await divider.boundingBox()).x - (start.x + 120)) <= 1, 'the split is kept');
  await done();
});

test(
  'a quick document load keeps the old page until the new one, a slow one says it is loading',
  { skip },
  async () => {
    const { page, done } = await open('#rfc7944', {}, async opened => {
      await opened.route('**/data/documents/29153-j00.json', async route => {
        await new Promise(resolve => setTimeout(resolve, 600));
        await route.continue();
      });
    });
    await page.evaluate(() => {
      location.hash = '#29153-j00';
    });
    await page.waitForTimeout(60);
    assert.ok(await page.locator('main #document').count(), 'the old page stays at first');
    await page.waitForSelector('main [role="status"]');
    await page.waitForSelector('.document-header h1:has-text("29.153")');
    assert.equal(await page.locator('main [role="status"]').count(), 0);
    await done();
  },
);

/** Two frames: a popup moved in the next one has been drawn there. */
const frames = page =>
  page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const boxOf = (page, selector) =>
  page.locator(selector).evaluate(node => {
    const { top, bottom, left, right } = node.getBoundingClientRect();
    return { top, bottom, left, right };
  });

test(
  "a name's popup moves with its name as the text scrolls, waits at the text's edge when it has left, and Next takes it to the next use",
  { skip },
  async () => {
    // Tall enough for the popup, its interpreted constraints among it, to sit below its name with room to move.
    const { page, done } = await open('#29329-j10', { viewport: { width: 1280, height: 1200 } });
    const name = page.locator('pre .dad-line[data-line="24"] [data-avp="User-Identity"]');
    await name.click({ button: 'right' });
    await page.waitForSelector('.avp-popup');
    await frames(page);
    const popup = await boxOf(page, '.avp-popup');
    const at = await name.evaluate(node => node.getBoundingClientRect().top);
    await page.locator('#document').evaluate(node => {
      node.scrollTop += 60;
    });
    await frames(page);
    const moved = await boxOf(page, '.avp-popup');
    near((await name.evaluate(node => node.getBoundingClientRect().top)) - at, -60, 'the name moved');
    near(moved.top - popup.top, -60, 'the popup with it');
    near(moved.left, popup.left, 'not sideways');
    await page.locator('#document').evaluate(node => {
      node.scrollTop = node.scrollHeight;
    });
    await frames(page);
    const text = await boxOf(page, '#document');
    const away = await boxOf(page, '.avp-popup');
    assert.ok(
      away.top >= text.top && away.bottom <= 1200 && away.left >= 0 && away.right <= 1280,
      JSON.stringify(away),
    );
    near(away.top, text.top + 8, 'at the top of the text');
    assert.equal(await page.locator('.avp-popup').getAttribute('data-detached'), 'up');
    await page.locator('#document').evaluate(node => {
      node.scrollTop = 0;
    });
    await frames(page);
    assert.equal(await page.locator('.avp-popup').getAttribute('data-detached'), null, 'by its name again');
    await page.locator('.avp-popup .popup-actions button', { hasText: 'Next' }).click();
    assert.match(
      await page.locator('.avp-popup .popup-context p').first().textContent(),
      /^Here: in command Profile-Update-Request/,
    );
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Next', 'the focus stays on Next');
    // The text's eased move to the use, which the popup follows.
    await page.waitForTimeout(400);
    await frames(page);
    const use = await boxOf(page, 'pre .avp-current');
    const beside = await boxOf(page, '.avp-popup');
    assert.equal(await page.locator('pre .avp-current').evaluate(node => node.closest('.dad-line').dataset.line), '88');
    assert.ok(
      Math.abs(beside.top - use.bottom - 8) <= 1 || Math.abs(beside.bottom - use.top + 8) <= 1,
      `${JSON.stringify(beside)} beside ${JSON.stringify(use)}`,
    );
    await page.keyboard.press('Escape');
    assert.equal(await name.evaluate(node => node === document.activeElement), true, 'the focus back on the name');
    await done();
  },
);

test('the uses popup is compact, monospace, sized to content, and has one scrollbar', { skip }, async () => {
  const { page, done } = await open('#29153-j00');
  await page.locator('.uses-toggle input').check();
  await page.locator('pre a[data-avp]').first().click();
  const popup = await page.locator('.avp-popup').evaluate(node => {
    const list = node.querySelector('.usage-list');
    const style = getComputedStyle(node);
    const box = node.getBoundingClientRect();
    return {
      font: style.fontFamily,
      width: box.width,
      height: box.height,
      bottom: box.bottom,
      selfScrolls: node.scrollHeight > node.clientHeight,
      listOverflow: getComputedStyle(list).overflowY,
    };
  });
  assert.match(popup.font, /monospace/);
  assert.ok(popup.width <= 80 * 8, JSON.stringify(popup));
  assert.ok(popup.height <= 22 * 16 + 1, JSON.stringify(popup));
  assert.ok(popup.bottom <= 800);
  assert.equal(popup.selfScrolls, false, 'only its list scrolls');
  await page.keyboard.press('Escape');
  await done();
});

test('lines are blocks reaching the pane edge, at the spacing of one text line', { skip }, async () => {
  const { page, done } = await open('#29153-j00', { viewport: { width: 1280, height: 800 } });
  const sizes = await page.evaluate(() => {
    const pane = document.querySelector('#document');
    const row = pane.querySelector('.dad-line.striped');
    const blank = [...pane.querySelectorAll('.dad-line')].find(line => line.textContent === '\n');
    const pre = pane.querySelector('pre');
    return {
      display: getComputedStyle(row).display,
      rowWidth: row.getBoundingClientRect().width,
      preWidth: pre.getBoundingClientRect().width,
      paneWidth: pane.clientWidth - 24,
      rowHeight: row.getBoundingClientRect().height,
      blankHeight: blank.getBoundingClientRect().height,
      lineHeight: parseFloat(getComputedStyle(pre).lineHeight),
    };
  });
  assert.equal(sizes.display, 'block');
  await page.goto(`${base}#29153-j00?raw=1`);
  await page.waitForSelector('.raw-warning');
  assert.equal(
    await page
      .locator('.raw-warning')
      .first()
      .evaluate(row => getComputedStyle(row).backgroundColor),
    'rgb(253, 232, 212)',
  );
  assert.equal(sizes.rowWidth, sizes.preWidth);
  assert.ok(sizes.rowWidth >= sizes.paneWidth);
  assert.ok(Math.abs(sizes.rowHeight - sizes.lineHeight) < 1, JSON.stringify(sizes));
  assert.ok(Math.abs(sizes.blankHeight - sizes.lineHeight) < 1, JSON.stringify(sizes));
  await done();
});

test(
  'an RFC shows in the pane from shipped text or rfc-editor.org, and the page indicator follows',
  { skip },
  async () => {
    const shipped = await open('#rfc7944/9.1');
    const inner = shipped.page.frameLocator('iframe');
    await inner.locator('.rfc-line', { hasText: 'DRMP AVP' }).last().waitFor();
    assert.notEqual(await shipped.page.locator('.source-header .source-page').textContent(), '');
    await shipped.done();
    let fetched = 0;
    const text = await readFile(path.join(root, 'tests/fixtures/export/sources/rfc7944.txt'));
    const fetchedRfc = await open('#rfc7944/9.1', {}, async page => {
      const withoutText = async (route, change) => {
        const response = await route.fetch();
        await route.fulfill({ response, json: change(await response.json()) });
      };
      const clear = doc => (doc.source.kind === 'rfc-text' ? { ...doc, source: { ...doc.source, text: null } } : doc);
      await page.route('**/data/index.json', route =>
        withoutText(route, data => ({ ...data, documents: data.documents.map(clear) })),
      );
      await page.route('**/data/documents/rfc7944.json', route => withoutText(route, clear));
      await page.route('https://www.rfc-editor.org/**', route => {
        fetched++;
        return route.fulfill({
          body: text,
          contentType: 'text/plain',
          headers: { 'access-control-allow-origin': '*' },
        });
      });
    });
    const frame = fetchedRfc.page.frameLocator('iframe');
    await frame.locator('.rfc-line', { hasText: 'DRMP AVP' }).last().waitFor();
    assert.ok(fetched >= 1);
    assert.match(await fetchedRfc.page.locator('.source-header .source-page').textContent(), /^p\. \d+$/);
    await frame.locator('#rfc').evaluate(node => {
      node.scrollTop = node.scrollHeight;
    });
    await fetchedRfc.page.waitForFunction(() => /page=\d+/.test(location.hash) && /exact=1/.test(location.hash));
    await fetchedRfc.done();
  },
);

test(
  'light applies under a dark OS, the reader in the pane follows the toggle, and the choice survives a reload',
  { skip },
  async () => {
    const { page, done } = await open('#rfc7944', { colorScheme: 'dark' });
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
    const inner = page.frames().find(frame => frame.url().includes('rfc.html'));
    await inner.waitForSelector('.rfc-line', { state: 'attached' });
    assert.equal(await inner.evaluate(() => document.documentElement.dataset.theme), 'light');
    await page.locator('.theme-toggle').click();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await inner.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.reload();
    await page.waitForSelector('main #document');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await done();
  },
);

test("alt on a publisher's link opens its new tab and downloads nothing", { skip }, async () => {
  const { page, done } = await open('#29153-j00');
  const context = page.context();
  await context.route(/etsi\.org/, route => route.fulfill({ contentType: 'text/plain', body: '' }));
  let downloads = 0;
  page.on('download', () => {
    downloads++;
  });
  const popup = context.waitForEvent('page');
  await page
    .locator('pre a[target="_blank"][data-token]')
    .first()
    .click({ modifiers: ['Alt'] });
  assert.match((await popup).url(), /etsi\.org/);
  assert.equal(downloads, 0);
  await done();
});

test(
  'search: a typo finds a labelled name, mentions group by document, and the keyboard opens a result',
  { skip },
  async () => {
    const { page, done } = await open('#search?q=DRMPP');
    await page.waitForSelector('.search-avp .approximate strong:has-text("DRMP")');
    assert.equal(await page.locator('.search-avp .approximate em').first().textContent(), 'approximate');
    assert.equal(await page.locator('#search-results details').count(), 0);
    await page.locator('.search-form input').fill('DRMP');
    await page.keyboard.press('Enter');
    await page.waitForSelector('.search-mentions .mention-document h3 a');
    const headings = await page.locator('.mention-document h3 a').allTextContents();
    assert.equal(new Set(headings).size, headings.length, 'one heading per document');
    assert.ok(
      await page
        .locator('.mention-document li .mention-link')
        .first()
        .textContent()
        .then(text => text.startsWith('· ')),
    );
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    const focused = () =>
      page.evaluate(() => {
        const node = document.activeElement;
        const entry = node.closest('.search-entry');
        return {
          name: node.matches('strong a'),
          entry: entry && [...document.querySelectorAll('.search-entry')].indexOf(entry),
        };
      });
    await page.keyboard.press('ArrowDown');
    const first = await focused();
    assert.equal(first.name, true, "down lands on an entry's name");
    await page.keyboard.press('ArrowRight');
    const within = await focused();
    assert.equal(within.name, false, 'right walks its documents');
    assert.equal(within.entry, first.entry);
    await page.keyboard.press('ArrowLeft');
    assert.equal((await focused()).name, true);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowDown');
    const second = await focused();
    assert.equal(second.name, true, 'down leaves from any of its links');
    assert.equal(second.entry, first.entry + 1);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !location.hash.startsWith('#search'));
    await done();
  },
);

test(
  'search: a family and its documents are two columns, a document a line, at the size of the name',
  { skip },
  async () => {
    const { page, done } = await open('#search?q=Session-Id');
    await page.waitForSelector('.search-avp .entry-families');
    const layout = await page.evaluate(() => {
      const documents = [...document.querySelectorAll('.search-avp .family-documents')].find(
        node => node.querySelectorAll('.entry-document').length > 1,
      );
      const family = documents.closest('li').querySelector('.family');
      const lines = [...documents.querySelectorAll('.entry-document')].map(node => node.getBoundingClientRect());
      const size = node => getComputedStyle(node).fontSize;
      return {
        lines,
        familyBox: family.getBoundingClientRect(),
        sizes: [size(family), size(documents.querySelector('a')), size(documents.querySelector('.entry-document'))],
        name: size(documents.closest('.search-entry').querySelector('.entry-line strong')),
        scrolls: document.documentElement.scrollWidth > innerWidth,
      };
    });
    assert.ok(layout.lines.length > 1);
    assert.ok(
      layout.lines.every(line => line.left === layout.lines[0].left),
      'one column',
    );
    assert.ok(
      layout.lines.every((line, index) => !index || line.top >= layout.lines[index - 1].bottom),
      'one a line',
    );
    assert.ok(layout.lines[0].left >= layout.familyBox.right, 'beside the family');
    assert.ok(Math.abs(layout.lines[0].top - layout.familyBox.top) < 2, "the first on the family's line");
    assert.deepEqual(layout.sizes, [layout.name, layout.name, layout.name]);
    assert.equal(layout.scrolls, false);
    await done();
  },
);

test('the header link opens search with its input focused, and search data loads only there', { skip }, async () => {
  const requests = [];
  const { page, done } = await open('', {}, async opened => {
    opened.on('request', request => requests.push(request.url()));
  });
  assert.ok(!requests.some(url => url.endsWith('/data/search.json')));
  await page.locator('header nav a', { hasText: 'Search' }).click();
  await page.waitForSelector('.search-form input:focus');
  await page.keyboard.type('DRMP');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.search-avp strong:has-text("DRMP")');
  assert.ok(requests.some(url => url.endsWith('/data/search.json')));
  assert.equal(await page.evaluate(() => document.activeElement?.closest('.search-form') !== null), true);
  await page.locator('.mention-link').first().click();
  await page.waitForSelector('.target-line');
  await done();
});

const scrollOf = page => page.locator('#document').evaluate(node => node.scrollTop);
// A number no line's height divides, so that it falls inside a line.
const scrollPane = async (page, to) => {
  await page.locator('#document').evaluate((node, value) => {
    node.scrollTop = value;
  }, to);
  await page.waitForFunction(() => /[?&]top=\d+/.test(location.hash));
};
const near = (actual, expected, label) =>
  assert.ok(Math.abs(actual - expected) <= 1, `${label}: ${actual} is not ${expected}`);

/** Every scroll the RFC pane comes to for `ms`, sampled in the page, as `act` runs. */
async function rfcScrolls(page, ms, act) {
  const watching = page.evaluate(async ms => {
    const began = performance.now();
    const tops = [];
    while (performance.now() - began < ms) {
      const rfc = document.querySelector('#source-pane iframe')?.contentDocument?.querySelector('#rfc');
      const top = rfc?.querySelector('section') ? Math.round(rfc.scrollTop) : null;
      if (top !== null && top !== tops.at(-1)) tops.push(top);
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    return tops;
  }, ms);
  await act();
  return watching;
}

/**
 * Where the text and the RFC pane are: whether RFC 7944's DRMP block is in view, and the page the pane's reader is on,
 * as it reports it, and the one the route keeps.
 */
const panesAt = page =>
  page.evaluate(() => {
    const text = document.querySelector('#document');
    const view = text.getBoundingClientRect();
    const definition = text.querySelector('.dad-line[data-section="9.1"]').getBoundingClientRect();
    const rfc = document.querySelector('#source-pane iframe').contentDocument.querySelector('#rfc');
    const edge = rfc.getBoundingClientRect().top;
    const heading = rfc.querySelector('[id="section-9.1"]');
    return {
      text: text.scrollTop,
      definition: definition.top >= view.top && definition.bottom <= view.bottom,
      pane: rfc.scrollTop,
      page: [...rfc.querySelectorAll('section')].find(node => node.getBoundingClientRect().bottom > edge + 13)?.dataset
        .page,
      heading: heading.getBoundingClientRect().top - edge,
      headingPage: heading.closest('section').dataset.page,
      route: new URLSearchParams(location.hash.split('?')[1]).get('page'),
    };
  });

test(
  'public, desktop: a name followed to an RFC puts the text and the pane there once, and a scroll of the pane stays',
  { skip },
  async () => {
    // As RFC 6733's export does for Origin-Host's 6.3, the clause's page is not the one the text prints it on: the pane
    // went there, reported its page, was sent to the top of it, reported the page above, and so on to the first.
    const { page, done } = await open('#29272-j60/7.2.3', {}, page =>
      page.route('**/data/documents/rfc7944.json', async route => {
        const doc = await (await route.fetch()).json();
        const sections = doc.sections.map(section => (section.section === '9.1' ? { ...section, page: 5 } : section));
        await route.fulfill({ json: { ...doc, sections } });
      }),
    );
    const name = page.locator('#document a[data-avp="DRMP"][href^="#rfc7944/"]').first();
    const moves = await rfcScrolls(page, 2500, () => name.click({ modifiers: ['Alt'] }));
    await page.waitForFunction(() => location.hash.startsWith('#rfc7944/9.1?'));
    const landed = await panesAt(page);
    assert.equal(moves.length, 1, `the pane moves once: ${moves}`);
    assert.ok(landed.definition, 'the text is at the definition');
    near(landed.heading, 12, 'the pane at its clause');
    assert.equal(landed.headingPage, '12');
    assert.equal(landed.page, '12', 'on its page');
    assert.equal(landed.route, '12', 'which the route keeps');
    await page.waitForTimeout(2000);
    assert.deepEqual(await panesAt(page), landed, 'and both stay there');

    // A scroll of the pane by hand into the next page is where the reader is, not a place to send it to.
    const box = await page.locator('#source-pane iframe').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const scrolled = await rfcScrolls(page, 2500, () => page.mouse.wheel(0, 1000));
    const after = await panesAt(page);
    assert.ok(after.pane > landed.pane && after.page === '13', JSON.stringify({ landed, after }));
    assert.ok(
      scrolled.every((top, index) => !index || top >= scrolled[index - 1]),
      `the pane only goes down: ${scrolled}`,
    );
    assert.equal(after.route, '13');
    assert.equal(after.text, landed.text, 'the text stays');

    // And the route left there comes back to that page, not the one above it.
    await page.reload();
    await page.frameLocator('#source-pane iframe').locator('#rfc section').first().waitFor({ state: 'attached' });
    const reloaded = await rfcScrolls(page, 2000, async () => {});
    const back = await panesAt(page);
    assert.equal(reloaded.length, 1, `it stays: ${reloaded}`);
    assert.equal(back.page, '13');
    assert.equal(back.route, '13');
    assert.ok(back.definition);
    await done();
  },
);

test(
  'a jump in a document eases there, keeps the URL still until it ends, and flashes where it lands',
  { skip },
  async () => {
    const { page, done } = await open('#29217-j00?pane=0');
    await page.locator('.section-control .disclosure').click();
    const moves = await page.evaluate(async () => {
      const pane = document.querySelector('#document');
      const links = document.querySelectorAll('.section-list a');
      const link = links[links.length - 2];
      const section = link.textContent;
      link.click();
      const began = performance.now();
      const samples = [];
      while (performance.now() - began < 350) {
        samples.push({ at: performance.now() - began, top: pane.scrollTop, hash: location.hash });
        await new Promise(requestAnimationFrame);
      }
      const row = document.getElementById(`section-${section}`);
      return {
        samples,
        gap: row.getBoundingClientRect().top - pane.getBoundingClientRect().top,
        flashing: row.classList.contains('landing'),
        section,
      };
    });
    const tops = moves.samples.map(sample => sample.top);
    const final = tops.at(-1);
    assert.ok(final > 500, JSON.stringify(tops));
    assert.ok(new Set(tops.filter(top => top > 0 && top < final)).size >= 3, `in steps: ${tops}`);
    assert.ok(
      tops.every((top, index) => !index || top >= tops[index - 1]),
      `one way: ${tops}`,
    );
    assert.ok(moves.samples.find(sample => sample.top === final).at < 320, 'about 200 ms');
    near(moves.gap, 12, 'just under the top edge');
    assert.ok(moves.flashing);
    const moving = moves.samples.filter(sample => sample.top !== final);
    assert.ok(
      moving.every(sample => !sample.hash.includes('top=')),
      'no position in the URL on the way',
    );
    await page.waitForFunction(() => /top=\d+/.test(location.hash));
    await page.waitForFunction(() => !document.querySelector('.landing'));
    await done();
  },
);

test('with reduced motion a jump is instant, and the landing still shows', { skip }, async () => {
  const { page, done } = await open('#29217-j00?pane=0', { reducedMotion: 'reduce' });
  const landed = await page.evaluate(() => {
    const links = document.querySelectorAll('.section-list a');
    const link = links[links.length - 2];
    link.click();
    const row = document.getElementById(`section-${link.textContent}`);
    return { top: document.querySelector('#document').scrollTop, flashing: row.classList.contains('landing') };
  });
  assert.ok(landed.top > 500, JSON.stringify(landed));
  assert.ok(landed.flashing);
  await done();
});

test(
  'a landing holds a pale tint and an outline half a second, fades out over more and goes after about two seconds; with reduced motion it holds still as long',
  { skip },
  async () => {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const { page, done } = await open('#29217-j00?pane=0', { reducedMotion });
      const { flash, edge, samples } = await page.evaluate(async () => {
        const probe = document.createElement('div');
        probe.style.backgroundColor = 'var(--target-flash)';
        document.body.append(probe);
        probe.style.outlineColor = 'var(--target-edge)';
        document.body.append(probe);
        const flash = getComputedStyle(probe).backgroundColor;
        const edge = getComputedStyle(probe).outlineColor;
        probe.remove();
        const links = document.querySelectorAll('.section-list a');
        const link = links[links.length - 2];
        link.click();
        const row = document.getElementById(`section-${link.textContent}`);
        // From when the line comes to rest and lands, after any scroll there.
        while (!row.classList.contains('landing')) await new Promise(requestAnimationFrame);
        const began = performance.now();
        const samples = [];
        for (const at of [400, 1300, 2600]) {
          await new Promise(resolve => setTimeout(resolve, at - (performance.now() - began)));
          const style = getComputedStyle(row);
          samples.push({
            at,
            on: row.classList.contains('landing'),
            background: style.backgroundColor,
            outline: `${style.outlineStyle} ${style.outlineColor}`,
          });
        }
        return { flash, edge, samples };
      });
      const [held, late, gone] = samples;
      const said = `${reducedMotion}: ${JSON.stringify(samples)}`;
      assert.ok(held.on && held.background === flash, `held at 0.4 s: ${said}`);
      assert.equal(held.outline, `solid ${edge}`, `outlined: ${said}`);
      assert.ok(late.on, `still on at 1.3 s: ${said}`);
      if (reducedMotion === 'reduce') assert.equal(late.background, flash, `no fade: ${said}`);
      else assert.notEqual(late.background, flash, `fading: ${said}`);
      assert.ok(!gone.on && gone.background !== flash, `gone: ${said}`);
      await done();
    }
  },
);

test(
  'a document comes back to the pixel, through the index, history, a reload and the jump list',
  { skip },
  async () => {
    const { page, done } = await open('#29217-j00');
    await scrollPane(page, 1237);
    const left = await scrollOf(page);
    near(left, 1237, 'set');
    const hash = await page.evaluate(() => location.hash);
    assert.match(hash, /^#29217-j00\?top=\d+$/);
    await page.reload();
    await page.waitForSelector('main #document');
    near(await scrollOf(page), left, 'after a reload');
    await page.waitForTimeout(300);
    near(await scrollOf(page), left, 'and it stays');
    assert.equal(await page.evaluate(() => location.hash), hash);
    await page.locator('header nav a', { hasText: 'Index' }).click();
    await page.waitForSelector('main.index-view');
    await page.locator('main.index-view a[href="#29217-j00"]').first().click();
    await page.waitForSelector('main #document');
    near(await scrollOf(page), left, 'through the index');
    await page.locator('main #document pre').waitFor();
    await page.locator('#document').evaluate(node => {
      node.scrollTop = 3111;
    });
    await page.waitForTimeout(250);
    const again = await scrollOf(page);
    await page.evaluate(() => {
      location.hash = '#rfc7944';
    });
    await page.waitForSelector('.document-header h1:has-text("RFC 7944")');
    await page.goBack();
    await page.waitForSelector('.document-header h1:has-text("29.217")');
    near(await scrollOf(page), again, 'through history');
    const historyLength = await page.evaluate(() => history.length);
    await page.keyboard.press('Control+o');
    await page.waitForSelector('.document-header h1:has-text("RFC 7944")');
    await page.keyboard.press('Control+o');
    await page.waitForSelector('.document-header h1:has-text("29.217")');
    near(await scrollOf(page), again, 'through the jump list');
    assert.ok((await page.evaluate(() => history.length)) >= historyLength);
    assert.equal(await page.locator('.jump-button[data-walk="back"]').getAttribute('aria-disabled'), 'false');
    await page.reload();
    await page.waitForSelector('main #document');
    await page.keyboard.press('Control+i');
    await page.waitForSelector('.document-header h1:has-text("RFC 7944")');
    await done();
  },
);

test(
  'going back in a document restores its exact offset without easing, and the browser steps by document',
  { skip },
  async () => {
    const { page, done } = await open('#29217-j00?pane=0');
    await scrollPane(page, 1237);
    const left = await scrollOf(page);
    const before = await page.evaluate(() => history.length);
    await page.evaluate(() => {
      const links = document.querySelectorAll('.section-list a');
      links[links.length - 2].click();
    });
    await page.waitForTimeout(300);
    assert.notEqual(await scrollOf(page), left);
    assert.equal(await page.evaluate(() => history.length), before, 'a move in the page is no history entry');
    const instant = await page.evaluate(() => {
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'o', ctrlKey: true, bubbles: true, cancelable: true }),
      );
      return new Promise(resolve => setTimeout(() => resolve(document.querySelector('#document').scrollTop), 0));
    });
    near(instant, left, 'at once');
    await page.locator('.jump-button[data-walk="forward"]').click();
    await page.waitForTimeout(50);
    assert.notEqual(await scrollOf(page), left);
    await page.locator('header nav a', { hasText: 'Index' }).click();
    await page.waitForSelector('main.index-view');
    assert.equal(await page.evaluate(() => history.length), before + 1, 'a new page is one');
    await page.goBack();
    await page.waitForSelector('.document-header h1:has-text("29.217")');
    await done();
  },
);

test(
  'the strip names the section at the top of the view without moving, and opens its entry in the panel',
  { skip },
  async () => {
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 390, height: 780 },
    ]) {
      const { page, done } = await open('#29217-j00', { viewport });
      const crumb = page.locator('.section-crumb');
      const geometry = () =>
        page.evaluate(() => ({
          strip: document.querySelector('#document-tools').getBoundingClientRect().toJSON(),
          header: document.querySelector('.document-header').getBoundingClientRect().toJSON(),
          text: document.querySelector('#document').getBoundingClientRect().toJSON(),
        }));
      const first = await crumb.textContent();
      assert.match(first, / · /);
      const before = await geometry();
      const target = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('.dad-line[data-section]')];
        const row = rows[Math.floor(rows.length / 2)];
        const pane = document.querySelector('#document');
        const section = row.dataset.section;
        const heading = rows.find(node => node.dataset.section === section);
        pane.scrollTop += heading.getBoundingClientRect().top - pane.getBoundingClientRect().top - 12;
        return section;
      });
      await page.waitForFunction(
        section => document.querySelector('.section-crumb').textContent.startsWith(`${section} · `),
        target,
      );
      assert.notEqual(await crumb.textContent(), first);
      assert.deepEqual(await geometry(), before, 'the strip, header and text stay put');
      const overflow = await crumb.evaluate(node => ({
        overflow: getComputedStyle(node).textOverflow,
        wide: node.getBoundingClientRect().right <= document.querySelector('#controls').getBoundingClientRect().right,
      }));
      assert.equal(overflow.overflow, 'ellipsis');
      await crumb.click();
      const panel = page.locator('#diagnostic-sections');
      await panel.waitFor();
      assert.equal(await page.locator('.section-control .disclosure').getAttribute('aria-expanded'), 'true');
      const entry = panel.locator('li[aria-current]');
      assert.equal(await entry.count(), 1);
      assert.equal(await entry.getAttribute('data-section'), target);
      assert.ok(
        await entry.evaluate(node => {
          const box = node.getBoundingClientRect();
          const bounds = node.closest('.diagnostic-panel').getBoundingClientRect();
          return box.top >= bounds.top && box.bottom <= bounds.bottom;
        }),
        'in view in the panel',
      );
      assert.notEqual(await entry.evaluate(node => getComputedStyle(node).backgroundColor), 'rgba(0, 0, 0, 0)');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await done();
    }
  },
);

test(
  'Sections and its crumb are one control after Findings and Holes: the toggle opens and closes, the crumb opens at the current section',
  { skip },
  async () => {
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 390, height: 780 },
    ]) {
      const { page, done } = await open('#29217-j00', { viewport });
      const toggle = page.locator('.section-control .disclosure');
      const crumb = page.locator('.section-crumb');
      const panel = page.locator('#diagnostic-sections');
      const layout = await page.evaluate(() => {
        const [findings, holes, sections, crumbBox] = [...document.querySelectorAll('#diagnostics button')].map(node =>
          node.getBoundingClientRect(),
        );
        return {
          order: findings.right <= holes.left && holes.right <= sections.left && sections.right <= crumbBox.left,
          sameRow: Math.abs(sections.top - crumbBox.top) < 1,
          strip: document.querySelector('#document-tools').getBoundingClientRect().height,
          sideways: document.documentElement.scrollWidth > innerWidth,
        };
      });
      assert.equal(layout.order, true);
      assert.equal(layout.sameRow, true);
      assert.equal(layout.sideways, false);
      if (viewport.width === 1280) assert.equal(layout.strip, 35);
      assert.equal(
        await page.getByRole('button', { name: await crumb.textContent(), exact: true }).count(),
        1,
        'the dot before it is not read out',
      );
      await toggle.click();
      assert.equal(await panel.isVisible(), true);
      assert.equal(await panel.locator('li[aria-current]').count(), 0, 'the toggle marks no entry');
      await toggle.click();
      assert.equal(await panel.isVisible(), false);
      const section = await page.evaluate(() => {
        const pane = document.querySelector('#document');
        const rows = [...document.querySelectorAll('.dad-line[data-section]')];
        const { section } = rows[Math.floor(rows.length / 2)].dataset;
        const heading = rows.find(node => node.dataset.section === section);
        pane.scrollTop += heading.getBoundingClientRect().top - pane.getBoundingClientRect().top - 12;
        return section;
      });
      await page.waitForFunction(value => document.querySelector('.section-crumb').dataset.section === value, section);
      await crumb.focus();
      await page.keyboard.press('Enter');
      assert.equal(await panel.isVisible(), true);
      assert.equal(await panel.locator('li[aria-current]').getAttribute('data-section'), section);
      assert.ok(
        await panel.locator('li[aria-current]').evaluate(node => {
          const box = node.getBoundingClientRect();
          const bounds = node.closest('.diagnostic-panel').getBoundingClientRect();
          return box.top >= bounds.top && box.bottom <= bounds.bottom;
        }),
        'in view in the panel',
      );
      await toggle.focus();
      await page.keyboard.press('Enter');
      assert.equal(await panel.isVisible(), false);
      await done();
    }
  },
);

test(
  "a rule of the theme's border stands between the strip's right-hand controls, and none is left by a hidden one",
  { skip },
  async () => {
    const { page, done } = await open('#29153-j00');
    const rules = () =>
      page.evaluate(() => {
        const strong = getComputedStyle(document.documentElement).getPropertyValue('--ui-border-strong').trim();
        const probe = document.createElement('i');
        probe.style.color = strong;
        document.body.append(probe);
        const colour = getComputedStyle(probe).color;
        probe.remove();
        const controls = [...document.querySelectorAll('#controls > *')]
          .filter(node => node.checkVisibility())
          .map(node => {
            const style = getComputedStyle(node);
            return {
              width: style.borderLeftWidth,
              colour: style.borderLeftColor,
              height: node.getBoundingClientRect().height,
            };
          });
        return { colour, controls, strip: document.querySelector('#document-tools').getBoundingClientRect().height };
      });
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') await page.locator('.theme-toggle').click();
      const { colour, controls, strip } = await rules();
      assert.equal(controls.length, 4);
      assert.equal(controls[0].width, '0px');
      for (const control of controls.slice(1)) assert.deepEqual([control.width, control.colour], ['1px', colour]);
      assert.equal(new Set(controls.map(control => control.height)).size, 1, 'rules of one height');
      assert.equal(strip, 35);
    }
    await done();
    const narrow = await open('#29153-j00', { viewport: { width: 390, height: 780 } });
    const shown = await narrow.page.evaluate(() =>
      [...document.querySelectorAll('#controls > *')]
        .filter(node => node.checkVisibility())
        .map(node => [node.textContent.trim(), getComputedStyle(node).borderLeftWidth]),
    );
    assert.deepEqual(
      shown,
      [
        ['Raw', '0px'],
        ['Click options', '0px'],
      ],
      'Source is hidden and the click controls folded, and a wrapped row starts with no rule',
    );
    await narrow.done();
  },
);

const paneHash = page =>
  page.locator('iframe').evaluate(frame => Object.fromEntries(new URLSearchParams(new URL(frame.src).hash.slice(1))));

test(
  'a plain click on a name moves the pane and leaves the text, an alt-click moves both and is a jump',
  { skip },
  async () => {
    const { page, done } = await open('#29153-j00');
    await scrollPane(page, 1237);
    const left = await scrollOf(page);
    const back = page.locator('.jump-button[data-walk="back"]');
    const name = page.locator('pre a[data-avp][href^="#rfc7944"]').first();
    const avp = await name.getAttribute('data-avp');
    await name.evaluate(node => node.click());
    await page.waitForSelector('.source-header h2:has-text("RFC 7944")');
    await page.waitForTimeout(350);
    near(await scrollOf(page), left, 'the text stays');
    assert.equal((await paneHash(page)).query, avp);
    assert.equal(await back.getAttribute('aria-disabled'), 'true', 'nothing moved to go back from');
    await name.evaluate(node =>
      node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, altKey: true })),
    );
    await page.waitForSelector('.document-header h1:has-text("RFC 7944")');
    assert.ok(await page.evaluate(() => location.hash.startsWith('#rfc7944/')));
    await page.frameLocator('iframe').locator('.rfc-line', { hasText: 'DRMP AVP' }).last().waitFor();
    assert.equal((await paneHash(page)).query, avp, 'the pane with it');
    await back.click();
    await page.waitForSelector('.document-header h1:has-text("29.153")');
    near(await scrollOf(page), left, 'the jump list goes back to the pixel');
    await done();
  },
);

test(
  "the popup's two ways to a target are two like buttons side by side, in both themes, and stay compact",
  { skip },
  async () => {
    const { page, done } = await open('#rfc7944');
    // Where the text reads it, as its own row opened on says no Definition.
    const mention = page.locator('pre .dad-line:not(.table-row) a[data-avp]', { hasText: 'DRMP' }).first();
    await mention.click({ button: 'right' });
    const row = page.locator('.avp-popup .popup-place:has(.pane-action)').first();
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') {
        await page.keyboard.press('Escape');
        await page.locator('.theme-toggle').click();
        await mention.click({ button: 'right' });
      }
      assert.deepEqual(
        [await row.locator('a').textContent(), await row.locator('button').textContent()],
        ['Jump to', 'Show in source'],
      );
      const look = await page.locator('.avp-popup').evaluate(popup => {
        const place = popup.querySelector('.popup-place:has(.pane-action)');
        const jump = place.querySelector('.view-action');
        const show = place.querySelector('.pane-action');
        const looks = node => {
          const style = getComputedStyle(node);
          return [
            style.borderTopWidth,
            style.borderTopColor,
            style.borderTopStyle,
            style.borderRadius,
            style.color,
            style.backgroundColor,
            style.fontFamily,
            style.fontSize,
            style.fontWeight,
            style.textDecorationLine,
            node.getBoundingClientRect().height,
          ];
        };
        const box = popup.getBoundingClientRect();
        return {
          jump: looks(jump),
          show: looks(show),
          first: jump.getBoundingClientRect().right <= show.getBoundingClientRect().left,
          sameLine: jump.getBoundingClientRect().top === show.getBoundingClientRect().top,
          width: box.width,
          selfScrolls: popup.scrollHeight > popup.clientHeight,
        };
      });
      assert.deepEqual(look.jump, look.show);
      assert.equal(look.first, true);
      assert.equal(look.sameLine, true);
      assert.ok(look.width <= 80 * 8, JSON.stringify(look));
      assert.equal(look.selfScrolls, false);
      await row.locator('a').hover();
      const hovered = await row.locator('a').evaluate(node => getComputedStyle(node).textDecorationLine);
      assert.equal(hovered, 'none', 'no underline the button has not');
    }
    const before = await scrollOf(page);
    await row.locator('button').click();
    await page.waitForFunction(() => /row=1/.test(document.querySelector('iframe').src));
    assert.equal(await scrollOf(page), before);
    assert.ok(await page.locator('.avp-popup').count(), 'still open, to walk on');
    assert.equal(await page.locator('.jump-button[data-walk="back"]').getAttribute('aria-disabled'), 'true');
    await row.locator('a').click();
    await page.waitForFunction(() => !document.querySelector('.avp-popup'));
    assert.equal(await page.locator('.jump-button[data-walk="back"]').getAttribute('aria-disabled'), 'false');
    await done();
  },
);

test('the arrows sit left of the title, in one row', { skip }, async () => {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 780 },
  ]) {
    const { page, done } = await open('#29153-j00', { viewport });
    const layout = await page.evaluate(() => {
      const box = node => node.getBoundingClientRect();
      const header = document.querySelector('.document-header');
      const buttons = [...header.querySelectorAll('.jump-button')].map(box);
      return {
        buttons,
        title: box(header.querySelector('h1')),
        header: box(header),
        sideways: document.documentElement.scrollWidth > innerWidth,
      };
    });
    assert.equal(layout.buttons.length, 4);
    assert.ok(
      layout.buttons.every(button => button.top === layout.buttons[0].top && button.height <= 22 && button.width <= 22),
      JSON.stringify(layout.buttons),
    );
    assert.ok(layout.buttons.at(-1).right <= layout.title.left, 'left of the title');
    assert.equal(layout.sideways, false);
    await done();
  }
});

test(
  "a command's abbreviation is a name: its popup is compact, in the targets' grid, a click shows it, and an alt-click goes to its block",
  { skip },
  async () => {
    const fetched = [];
    const { page, done } = await open('#29061-6f0', {}, async page => {
      page.on('request', request => fetched.push(new URL(request.url()).pathname));
      // TS 29.273 prints AA-Answer for applications of its own, which this popup's compactness does not count on.
      await page.route('**/data/commands.json', async route => {
        const response = await route.fetch();
        const data = await response.json();
        const commands = data.commands.filter(command => command.document !== '29273-j20');
        await route.fulfill({ response, json: { ...data, commands } });
      });
    });
    assert.ok(fetched.includes('/data/commands.json'), 'the index comes with the document');
    assert.ok(!fetched.includes('/data/search.json'), 'search data does not');
    const abbreviation = page.locator('pre button[data-command="265 answer"]', { hasText: 'AAA' });
    await abbreviation.click({ button: 'right' });
    const popup = page.locator('.avp-popup');
    assert.equal(await popup.locator('.popup-title strong').textContent(), 'AA-Answer (AAA)');
    assert.deepEqual(await popup.locator('.popup-identity p').allTextContents(), [
      'Code 265 · Answer · PXY',
      'Application-ID 16777223 · Gmb · from section 17 (not in header)',
    ]);
    const look = await popup.evaluate(node => {
      const box = node.getBoundingClientRect();
      const jumps = [...node.querySelectorAll('.view-action')].map(jump => jump.getBoundingClientRect().left);
      const labels = [...node.querySelectorAll('.popup-place > span:first-child')].map(label => label.textContent);
      return {
        width: box.width,
        height: box.height,
        inside: box.top >= 0 && box.bottom <= innerHeight,
        jumps,
        labels,
        selfScrolls: node.scrollHeight > node.clientHeight,
      };
    });
    // Opened in its own block, which is its Definition.
    assert.deepEqual(look.labels, ['Request:']);
    assert.equal(new Set(look.jumps).size, 1, `one column of Jump to: ${look.jumps}`);
    assert.ok(look.width <= 80 * 8 && look.height <= 22 * 16, JSON.stringify(look));
    assert.equal(look.inside, true);
    assert.equal(look.selfScrolls, false);
    await page.keyboard.press('Escape');
    await abbreviation.click();
    const entry = page.locator('#source-pane .inspector-entry');
    await entry.waitFor();
    assert.equal(await entry.getAttribute('data-command'), '265 answer', 'the public pane shows it instead of the PDF');
    assert.equal(await popup.count(), 0);
    await abbreviation.click({ modifiers: ['Alt'] });
    await page.waitForSelector('.target-line');
    assert.equal(await page.locator('.target-line').getAttribute('data-line'), '43', 'an alt-click goes to the block');
    await done();
  },
);

/** Where a shell is, or null: each install shell is run where it is installed, and skipped where not. */
function shellAt(name) {
  const found = spawnSync('sh', ['-c', `command -v ${name}`], { encoding: 'utf8' });
  return found.status === 0 ? found.stdout.trim() : null;
}

/** The shells a script is written for: the POSIX one runs in each of sh, dash, bash and zsh, fish's in fish. */
const VARIANTS = { sh: 'posix', dash: 'posix', bash: 'posix', zsh: 'posix', fish: 'fish' };

/** The install shells there are, each found once with the script it runs, and a line saying so for each one missing. */
function installShells() {
  const shells = [];
  for (const [shell, variant] of Object.entries(VARIANTS)) {
    const at = shellAt(shell);
    if (at) shells.push([shell, at, variant]);
    else console.log(`# no ${shell}: its install run is skipped`);
  }
  return shells;
}

const installed = home => path.join(home, '.local/lib/wireshark/plugins/seanchai_diameter.lua');

/**
 * Runs `script` in the shell at `at` with HOME in a new directory, after putting `old` there as the installed plugin
 * where it is given, and gives what it exited with, printed, with HOME as `~`, and left installed. `how` is `-c`, the
 * script as one argument, or `stdin`, read line by line as a paste is.
 */
async function runInstall(at, script, old, how) {
  const home = await mkdtemp(path.join(tmpdir(), 'seanchai-home-'));
  try {
    if (old !== undefined) {
      await mkdir(path.dirname(installed(home)), { recursive: true });
      await writeFile(installed(home), old);
    }
    // Not spawnSync: the servers it downloads from answer in this process.
    const run = await new Promise(resolve => {
      const child = execFile(
        at,
        how === '-c' ? ['-c', script] : [],
        { env: { PATH: process.env.PATH, HOME: home }, timeout: 30_000 },
        (error, stdout) => resolve({ code: error ? error.code : 0, stdout: stdout.replaceAll(home, '~') }),
      );
      child.stdin.end(how === '-c' ? '' : script);
    });
    return { ...run, file: await readFile(installed(home)).catch(() => null) };
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}

/** The page's script for each shell, as its block shows it once that shell is chosen. */
async function installScripts(page) {
  const scripts = {};
  for (const [variant, label] of [
    ['fish', 'fish'],
    ['posix', 'bash / zsh / sh'],
  ]) {
    await page.getByRole('radio', { name: label }).check();
    scripts[variant] = await page.locator('.plugin-command code').textContent();
  }
  return scripts;
}

test(
  "the plugin page's download and its install scripts both give the served plugin with this server's address",
  { skip },
  async () => {
    const { page, done } = await open('#wireshark');
    const served = await readFile(path.join(dist, 'plugin/seanchai_diameter.lua'), 'utf8');
    const marked = /^local EXPLORER = "[^"\\]*" -- seanchai:explorer$/gm;
    assert.equal(served.match(marked)?.length, 1);
    const expected = served.replace(marked, `local EXPLORER = "${base}" -- seanchai:explorer`);

    await openFolds(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('.plugin-download > button').click(),
    ]);
    assert.equal(download.suggestedFilename(), 'seanchai_diameter.lua');
    const saved = await readFile(await download.path(), 'utf8');
    assert.equal(saved, expected);
    assert.equal(await page.locator('.plugin-status').textContent(), 'Saved');

    const scripts = await installScripts(page);
    for (const script of Object.values(scripts)) {
      assert.ok(script.includes(`'local EXPLORER = "${base}" -- seanchai:explorer'`));
      assert.ok(script.endsWith('\n'));
    }
    const ran = [];
    for (const [shell, at, variant] of installShells()) {
      for (const how of ['-c', 'stdin']) {
        for (const old of [undefined, '-- an older plugin\n']) {
          const run = await runInstall(at, scripts[variant], old, how);
          const what = `${shell} ${how}`;
          assert.equal(run.code, 0, what);
          assert.equal(run.stdout, 'Installed ~/.local/lib/wireshark/plugins/seanchai_diameter.lua\n', what);
          assert.equal(run.file?.toString('utf8'), saved, what);
        }
        ran.push(`${shell} ${how}`);
      }
    }
    console.log(`# install scripts ran in: ${ran.join(', ')}`);
    await done();
  },
);

test(
  'the install scripts leave the installed plugin as it was where the download fails or its address cannot be set',
  { skip },
  async () => {
    const { page, done } = await open('#wireshark');
    const scripts = await installScripts(page);
    await done();
    const served = await readFile(path.join(dist, 'plugin/seanchai_diameter.lua'));
    const bodies = {
      '/unmarked.lua': served.toString('utf8').replace(/^local EXPLORER = .*\n/m, ''),
      '/crlf.lua': served.toString('utf8').replaceAll('\n', '\r\n'),
    };
    assert.notEqual(bodies['/unmarked.lua'], served.toString('utf8'));
    const failing = http
      .createServer((request, response) => {
        if (request.url === '/cut.lua') {
          // Headers and half the body, then the connection goes.
          response.writeHead(200, { 'content-length': served.length });
          response.write(served.subarray(0, served.length >> 1), () => response.socket.destroy());
        } else if (request.url in bodies) {
          response.writeHead(200);
          response.end(bodies[request.url]);
        } else {
          response.writeHead(404);
          response.end();
        }
      })
      .listen(0, '127.0.0.1');
    await new Promise(resolve => failing.once('listening', resolve));
    const from = `http://127.0.0.1:${failing.address().port}`;
    const plugin = `'${base}plugin/seanchai_diameter.lua'`;
    for (const script of Object.values(scripts)) assert.ok(script.includes(plugin));
    const old = Buffer.from('-- an older plugin, which a failed update keeps\n');
    try {
      for (const [shell, at, variant] of installShells()) {
        for (const how of ['-c', 'stdin']) {
          for (const name of ['/cut.lua', '/missing.lua', '/unmarked.lua', '/crlf.lua']) {
            const run = await runInstall(at, scripts[variant].replace(plugin, `'${from}${name}'`), old, how);
            const what = `${shell} ${how} ${name}`;
            assert.notEqual(run.code, 0, what);
            assert.doesNotMatch(run.stdout, /Installed/, what);
            assert.ok(run.file?.equals(old), what);
          }
        }
      }
    } finally {
      failing.closeAllConnections();
      failing.close();
    }
  },
);

test(
  'a copy of the install commands is said once where seen, on the button, and in a status line unseen',
  { skip },
  async () => {
    const { page, done } = await open('#wireshark', { permissions: ['clipboard-read', 'clipboard-write'] });
    const bar = page.locator('.plugin-command-bar');
    await bar.getByRole('button', { name: 'Copy commands' }).click();
    await page.waitForFunction(() => document.querySelector('.copy-status').textContent !== '');
    const said = await bar.evaluate(element => {
      const status = element.querySelector('.copy-status');
      const { width, height } = status.getBoundingClientRect();
      return {
        status: status.textContent,
        button: element.querySelector('button').textContent,
        unseen: width <= 1 && height <= 1,
      };
    });
    assert.equal(said.status, 'Copied');
    assert.equal(said.button, 'Copied');
    assert.ok(said.unseen, 'the status line is not seen');
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      await page.locator('.plugin-command code').textContent(),
    );
    await done();
  },
);

/** Opens the Wireshark page's folded manual install with a click on its heading. */
async function openFolds(page) {
  for (const summary of await page.locator('details.plugin-more > summary').all()) await summary.click();
}

test(
  "the Wireshark page's findings table is in view under the install, and its manual install folded, opened and closed by click, Enter and Space on its heading",
  { skip },
  async () => {
    const { page, done } = await open('#wireshark', { viewport: { width: 1366, height: 768 } });
    await page.waitForSelector('table.plugin-folders', { state: 'attached' });
    const folds = page.locator('details.plugin-more');
    assert.deepEqual(
      await folds.evaluateAll(nodes => nodes.map(node => [node.querySelector('summary h2').textContent, node.open])),
      [['Manual install (any system)', false]],
    );
    assert.deepEqual(
      await page.locator('main h2').allTextContents(),
      ['Findings and filters', 'Install from a terminal (Linux and macOS)', 'Manual install (any system)'],
      'the findings, the install, then the manual install',
    );
    for (const hidden of ['.plugin-download', 'table.plugin-folders'])
      assert.equal(await page.locator(hidden).isVisible(), false, `${hidden} out of view`);
    for (const shown of ['pre.plugin-command', '.plugin-then', 'table.plugin-findings'])
      assert.ok(await page.locator(shown).isVisible(), `${shown} in view`);

    // By keyboard: Tab reaches its heading after the install's Copy, Enter and Space open and close it.
    const manual = folds.nth(0);
    const summary = manual.locator('summary');
    await page.locator('.plugin-command-bar button').focus();
    await page.keyboard.press('Tab');
    assert.ok(await summary.evaluate(node => node === document.activeElement), 'its heading next');
    await page.keyboard.press('Enter');
    assert.equal(await manual.evaluate(node => node.open), true, 'Enter opens it');
    assert.ok(await page.locator('.plugin-download').isVisible());
    assert.ok(await page.locator('table.plugin-folders').isVisible());
    await page.keyboard.press('Tab');
    assert.ok(
      await page.locator('.plugin-download button').evaluate(node => node === document.activeElement),
      'its download next',
    );
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    assert.equal(await manual.evaluate(node => node.open), false, 'and closes it');
    assert.equal(await page.locator('.plugin-download').isVisible(), false);
    await page.keyboard.press('Space');
    assert.equal(await manual.evaluate(node => node.open), true, 'Space opens it');
    await page.keyboard.press('Space');
    assert.equal(await manual.evaluate(node => node.open), false, 'and closes it');

    // By click on the heading, which toggles it.
    await summary.click();
    assert.equal(await manual.evaluate(node => node.open), true, 'a click opens it');
    await summary.click();
    assert.equal(await manual.evaluate(node => node.open), false, 'and closes it');
    await summary.locator('h2').click();
    assert.equal(await manual.evaluate(node => node.open), true, "a click on its heading's words too");
    // Nothing kept: a new visit has it folded again.
    await page.reload();
    await page.waitForSelector('table.plugin-folders', { state: 'attached' });
    assert.deepEqual(await folds.evaluateAll(nodes => nodes.map(node => node.open)), [false]);
    await done();
  },
);

/**
 * The page's column, the content box of #content, and how each of `selectors`' first match sits in it, as
 * [left, width] rounded, beside the column's, and what scrolls: #content's box in the window, the page and #content
 * sideways, and each `.plugin-table` box sideways.
 */
async function pageColumn(page, selectors) {
  return page.evaluate(selectors => {
    const content = document.querySelector('#content');
    const style = getComputedStyle(content);
    const box = content.getBoundingClientRect();
    const left = box.left + parseFloat(style.paddingLeft);
    const width = content.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const blocks = Object.fromEntries(
      selectors.map(selector => {
        const block = document.querySelector(selector).getBoundingClientRect();
        return [selector, [Math.round(block.left), Math.round(block.width)]];
      }),
    );
    return {
      column: [Math.round(left), Math.round(width)],
      blocks,
      content: [box.left, box.right, innerWidth],
      scrolls: content.scrollHeight > content.clientHeight,
      pageWider: document.documentElement.scrollWidth - innerWidth,
      contentWider: content.scrollWidth - content.clientWidth,
      tablesWider: [...document.querySelectorAll('.plugin-table')].map(table => table.scrollWidth - table.clientWidth),
    };
  }, selectors);
}

test(
  "a page of its own is one centred column: the scrollbar at the window's edge, every table and code block as wide as the column, nothing wider than the window",
  { skip },
  async () => {
    const wireshark = [
      'main h1',
      'details.plugin-more',
      'table.plugin-findings',
      '.plugin-ways h2',
      '.plugin-command-bar',
      'pre.plugin-command',
      '.plugin-download',
      'table.plugin-folders',
    ];
    const index = ['form.search-form', '.index-intro', 'nav.index-tabs', 'table.document-table'];
    const pages = [
      ['#wireshark', wireshark],
      ['', index],
      ['#search?q=Session-Id', ['form.search-form', '.search-section']],
    ];
    for (const viewport of [
      { width: 1920, height: 1080 },
      { width: 1366, height: 768 },
      { width: 390, height: 844 },
    ]) {
      for (const [hash, selectors] of pages) {
        const { page, done } = await open(hash, { viewport });
        await page.waitForSelector(selectors.at(-1), { state: 'attached' });
        if (hash === '#wireshark') await openFolds(page);
        const layout = await pageColumn(page, selectors);
        const what = `${hash || '#'} at ${viewport.width}`;
        // The scroll container spans the window, so its scrollbar is at the window's right edge.
        assert.deepEqual(layout.content, [0, viewport.width, viewport.width], what);
        assert.equal(layout.pageWider, 0, what);
        assert.equal(layout.contentWider, 0, what);
        // At most 64rem, centred in the window, or the whole width but a 1rem gutter.
        const [left, width] = layout.column;
        if (viewport.width > 1100) {
          assert.ok(width <= 1024 && width >= 1000, `${what}: ${width}`);
          assert.equal(left, Math.round((viewport.width - 1024) / 2), what);
        } else assert.equal(left, 16, what);
        for (const selector of selectors)
          assert.deepEqual(layout.blocks[selector], layout.column, `${what}: ${selector}`);
        if (hash === '#wireshark') {
          // On a phone the page is taller than the window, and it is #content that scrolls.
          if (viewport.width < 760)
            assert.ok(layout.scrolls, `${what}: the page is taller than the window, scrolled by #content`);
          assert.deepEqual(layout.tablesWider, [0, 0], `${what}: no table scrolls sideways`);
        }
        await done();
      }
    }
  },
);

/** Each heading of the table's head: its box, its text's box and its padding's right edge, and whether it overflows. */
async function tableHeadings(page, selector) {
  return page.locator(selector).evaluate(table =>
    [...table.querySelectorAll('thead th')].map(th => {
      const box = th.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(th);
      const text = range.getBoundingClientRect();
      return {
        name: th.textContent,
        left: box.left,
        right: box.right,
        contentRight: box.right - parseFloat(getComputedStyle(th).paddingRight),
        textLeft: text.left,
        textRight: text.right,
        overflows: th.scrollWidth > th.clientWidth,
      };
    }),
  );
}

/** Each heading's text inside its own cell, short of its padding, and no two headings' cells or texts overlapping. */
function assertHeadingsApart(headings, what) {
  assert.ok(headings.length > 1, what);
  headings.forEach((heading, i) => {
    assert.ok(!heading.overflows, `${what}: ${heading.name} overflows its cell`);
    assert.ok(heading.textRight <= heading.contentRight + 0.5, `${what}: ${heading.name} ${JSON.stringify(heading)}`);
    const next = headings[i + 1];
    if (!next) return;
    assert.ok(heading.right <= next.left + 0.5, `${what}: ${heading.name}'s cell reaches over ${next.name}'s`);
    assert.ok(heading.textRight < next.textLeft, `${what}: ${heading.name} runs into ${next.name}`);
  });
}

test(
  "every tab of the index: no column narrower than its heading, which neither overflows its cell nor reaches the next, and a narrow window's rows stack under no headings",
  { skip },
  async () => {
    // oneM2M's one document, as the corpus lists it: its one interface, "Mch", is narrower than "Interfaces".
    const oneM2M = {
      id: 'ts-0004-v2_35_0',
      interfaces: ['Mch'],
      path: 'documents/ts-0004-v2_35_0.json',
      pinned: null,
      publisher: 'oneM2M',
      raw: null,
      reference: 'oneM2M-TS-0004',
      release: null,
      source: { kind: 'other', local: null, text: null, url: 'https://onem2m.invalid/ts-0004' },
      specification: 'oneM2M TS-0004',
      title: 'Service Layer Core Protocol',
      version: '2.35.0',
    };
    const withOneM2M = async page =>
      page.route('**/data/index.json', async route => {
        const response = await route.fetch();
        const index = await response.json();
        await route.fulfill({ response, json: { ...index, documents: [...index.documents, oneM2M] } });
      });
    for (const viewport of [
      { width: 1920, height: 1080 },
      { width: 1366, height: 768 },
      { width: 761, height: 800 },
      { width: 600, height: 800 },
      { width: 390, height: 844 },
    ]) {
      const { page, done } = await open('', { viewport }, withOneM2M);
      await page.waitForSelector('table.document-table');
      const publishers = await page
        .locator('nav.index-tabs:not(.release-tabs) a')
        .evaluateAll(links => links.map(link => link.getAttribute('href')));
      assert.deepEqual(publishers, ['#', '#index/ietf', '#index/onem2m']);
      const tabs = [];
      for (const publisher of publishers) {
        await page.goto(base + publisher);
        await page.waitForSelector('table.document-table');
        const releases = await page
          .locator('nav.release-tabs a')
          .evaluateAll(links => links.map(link => link.getAttribute('href')));
        tabs.push(...(releases.length ? releases : [publisher]));
      }
      assert.ok(tabs.length > publishers.length, `${tabs}: 3GPP's releases among them`);
      for (const tab of tabs) {
        await page.goto(base + tab);
        await page.waitForSelector('table.document-table tbody tr');
        const what = `${tab} at ${viewport.width}`;
        const stacked = await page
          .locator('.document-table thead')
          .evaluate(head => getComputedStyle(head).position === 'absolute');
        assert.equal(stacked, viewport.width <= 760, what);
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
          0,
          `${what}: nothing wider than the window`,
        );
        if (stacked) continue;
        const headings = await tableHeadings(page, 'table.document-table');
        assertHeadingsApart(headings, what);
        if (tab === '#index/onem2m') {
          const interfaces = headings.find(heading => heading.name === 'Interfaces');
          const mch = await page.locator('.document-table .doc-interfaces').boundingBox();
          assert.equal(Math.round(mch.width), Math.round(interfaces.right - interfaces.left), what);
        }
      }
      await done();
    }
  },
);

test("the Wireshark page's tables: no column narrower than its heading", { skip }, async () => {
  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 761, height: 800 },
    { width: 390, height: 844 },
  ]) {
    const { page, done } = await open('#wireshark', { viewport });
    await page.waitForSelector('table.plugin-folders', { state: 'attached' });
    await openFolds(page);
    const tables = ['table.plugin-folders'];
    // Under 760 pixels the findings' rows stack under no headings.
    if (viewport.width > 760) tables.push('table.plugin-findings');
    for (const table of tables) assertHeadingsApart(await tableHeadings(page, table), `${table} at ${viewport.width}`);
    await done();
  }
});

test('the shell is chosen by keyboard, and its script keeps its lines inside a narrow page', { skip }, async () => {
  const { page, done } = await open('#wireshark', { viewport: { width: 360, height: 800 } });
  const posix = page.getByRole('radio', { name: 'bash / zsh / sh' });
  await posix.focus();
  assert.ok(await posix.isChecked());
  for (const [key, label] of [
    ['ArrowRight', 'fish'],
    ['ArrowLeft', 'bash / zsh / sh'],
  ]) {
    await page.keyboard.press(key);
    assert.ok(await page.getByRole('radio', { name: label }).isChecked(), key);
    const layout = await page.evaluate(() => {
      const pre = document.querySelector('.plugin-command');
      return {
        wider: document.documentElement.scrollWidth - innerWidth,
        scrolls: pre.scrollWidth > pre.clientWidth,
        whiteSpace: getComputedStyle(pre).whiteSpace,
      };
    });
    assert.deepEqual(layout, { wider: 0, scrolls: true, whiteSpace: 'pre' }, label);
  }
  await done();
});

test(
  "the index's tabs: a row opens its document from any cell, a drag in it selects, and a release keeps the columns",
  { skip },
  async () => {
    const { page, context, done } = await open('');
    assert.deepEqual(
      await page.locator('.index-tabs a').evaluateAll(links => links.map(a => [a.getAttribute('href'), a.ariaCurrent])),
      [
        ['#', 'true'],
        ['#index/ietf', null],
        ['#', 'page'],
        ['#index/3gpp/older', null],
      ],
    );
    const row = page.locator('main tbody tr:has(a.row-link[href="#29217-j00"])');
    assert.equal(await row.locator('a').count(), 1, "one link and one stop for the keyboard, the number's");
    const background = () => row.evaluate(node => getComputedStyle(node).backgroundColor);
    const resting = await background();
    // The gap after the interfaces, which no cell's text reaches.
    const interfaces = await row.locator('.doc-interfaces').boundingBox();
    const gap = [interfaces.x + interfaces.width - 4, interfaces.y + interfaces.height / 2];
    await page.mouse.move(...gap);
    assert.notEqual(await background(), resting, 'a row under the pointer is marked');
    assert.equal(
      await page.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('a')?.getAttribute('href'), gap),
      '#29217-j00',
      "the number's link reaches there, a link the browser's own menu and keys act on",
    );
    const columns = async () =>
      page
        .locator('main thead th')
        .evaluateAll(cells => cells.map(cell => Math.round(cell.getBoundingClientRect().left)));
    const before = await columns();

    // A drag over the title selects its text and opens nothing.
    const title = await row.locator('.doc-title .cell-text').boundingBox();
    await page.mouse.move(title.x + 1, title.y + title.height / 2);
    await page.mouse.down();
    await page.mouse.move(title.x + title.width - 1, title.y + title.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => location.hash), '');
    assert.ok((await page.evaluate(() => getSelection().toString())).length > 10, 'the title is selected');

    // A cell's text opens the document: in a new tab with Ctrl or the middle button, and in this one plainly.
    for (const [cell, options] of [
      ['.doc-version', { modifiers: ['Control'] }],
      ['.doc-title', { button: 'middle' }],
    ]) {
      const [opened] = await Promise.all([
        context.waitForEvent('page'),
        row.locator(`${cell} .cell-text`).click(options),
      ]);
      await opened.waitForLoadState();
      assert.match(opened.url(), /#29217-j00$/, cell);
      await opened.close();
      assert.equal(await page.evaluate(() => location.hash), '', 'this tab stays');
    }
    await row.locator('.doc-interfaces .cell-text').click();
    await page.waitForSelector('.document-header h1:has-text("29.217")');
    await page.goBack();
    await page.waitForSelector('main.index-view');
    await page.mouse.click(...gap);
    await page.waitForSelector('.document-header h1:has-text("29.217")');
    await page.goBack();
    await page.waitForSelector('main.index-view');

    await page.locator('.release-tabs a', { hasText: 'Older copies' }).click();
    await page.waitForFunction(() => location.hash === '#index/3gpp/older');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Older copies1', 'the focus stays');
    assert.deepEqual(await columns(), before, 'the columns stay where they were');
    assert.match(await page.locator('main tbody .doc-reason').first().textContent(), /^Release 6 · /);
    await page.locator('.index-tabs a', { hasText: 'IETF' }).click();
    await page.waitForFunction(() => location.hash === '#index/ietf');
    await page.goBack();
    await page.waitForFunction(() => location.hash === '#index/3gpp/older');
    assert.match(
      await page.locator('main tbody .doc-reason').first().textContent(),
      /^Release 6 · /,
      'Back is the tab left',
    );
    await page.goto(base + '#29217-j00');
    await page.waitForSelector('main #document');
    await page.locator('header nav a', { hasText: 'Index' }).click();
    await page.waitForFunction(() => location.hash === '#index/3gpp/older', null, { timeout: 2000 });

    await page.setViewportSize({ width: 420, height: 800 });
    assert.equal(
      await page.evaluate(
        () => document.querySelector('#content').scrollWidth - document.querySelector('#content').clientWidth,
      ),
      0,
      'a narrow window wraps the tabs and rows, and scrolls nothing sideways',
    );
    await done();
  },
);

test(
  'an opened note keeps its line as short as shut, and its record starts on the next line with what it cites',
  { skip },
  async () => {
    const { page, done } = await open('#29153-j00');
    const note = page.locator('pre .dad-line:has(.correction-note)').first();
    const toggle = note.locator('.correction-toggle').first();
    const shut = await toggle.textContent();
    const width = (await toggle.boundingBox()).width;
    await toggle.click();
    assert.equal(await toggle.textContent(), shut);
    assert.equal((await toggle.boundingBox()).width, width, 'the line is no longer');
    const [line, citation, reason] = await Promise.all(
      [toggle, note.locator('.correction-citation'), note.locator('.correction-reason')].map(part =>
        part.boundingBox(),
      ),
    );
    assert.match(await note.locator('.correction-citation').textContent(), /^\(TS29\.153\.py#[\w-]+\)$/);
    assert.ok(citation.y >= line.y + line.height - 1, 'what it cites is under the line');
    assert.ok(reason.y >= citation.y + citation.height - 1, 'and why under that');
    const next = await note.locator('xpath=following-sibling::*[1]').boundingBox();
    assert.ok(next.y - (reason.y + reason.height) < 2, 'and the next line straight under it, no empty line between');
    assert.match(await note.locator('.correction-reason').textContent(), /^— /);
    await done();
  },
);

test(
  "public: an interpreted rule's ¶ says where it was read, and a click or Enter opens the inspector, or the popup, at them",
  { skip },
  async () => {
    const { page, done } = await open('#29272-j60/5A.2.1.1.1');
    const row = page.locator('.dad-line[data-section="5A.2.1.1.1"]', { hasText: /^"SGSN number \(See 7\.3\.102\)"/ });
    const mark = row.locator('button.constraint-mark');
    assert.match(await mark.getAttribute('title'), /^From this row's description:\n• not checked: /);
    assert.deepEqual(
      await mark.evaluate(node => [getComputedStyle(node).cursor, getComputedStyle(node, '::after').content]),
      ['pointer', '"¶"'],
    );
    await mark.focus();
    await page.keyboard.press('Enter');
    const section = page.locator('.inspector .popup-constraints');
    await section.waitFor();
    assert.equal(await page.locator('.inspector-entry').getAttribute('aria-label'), 'SGSN-Number');
    assert.ok(await section.evaluate(node => node.classList.contains('landing')), 'flashing');
    assert.ok(await section.locator('.constraints-fold').evaluate(node => node.open), 'unfolded at them');
    const inView = await section.evaluate(node => {
      const box = node.getBoundingClientRect();
      return box.top >= 0 && box.top < innerHeight;
    });
    assert.ok(inView, 'in view');
    assert.equal(await section.locator('.constraint-text-only .constraint-tag').first().textContent(), 'not checked');

    // Too narrow for the pane, the name's popup.
    await page.setViewportSize({ width: 700, height: 800 });
    await mark.click();
    const popup = page.locator('.avp-popup .popup-constraints');
    await popup.waitFor();
    assert.equal(await page.locator('.avp-popup').getAttribute('data-avp'), 'SGSN-Number');
    await page.keyboard.press('Escape');
    await done();
  },
);

test(
  "public: a popup's Interpreted section is folded under a heading saying what it holds, a long quote is a line until clicked, and a ¶ opens the section",
  { skip },
  async () => {
    const { page, done } = await open('#29272-j60/7.3.35', { viewport: { width: 700, height: 900 } });
    const name = page.locator('.dad-line[data-line="4259"] [data-avp="Context-Identifier"]');
    await name.click({ button: 'right' });
    const section = page.locator('.avp-popup .popup-constraints');
    await section.waitFor();
    const fold = section.locator('.constraints-fold');
    assert.equal(await fold.evaluate(node => node.open), false, 'folded');
    assert.equal(await section.locator('.constraints-title').textContent(), 'Interpreted 1 1 on this AVP');
    assert.equal(await section.locator('.constraint-group').first().isVisible(), false, 'its rules out of view');
    const folded = await section.evaluate(node => node.getBoundingClientRect().height);
    assert.ok(folded < 32, `a line high, ${folded}`);
    await section.locator('.constraints-title').click();
    assert.equal(await fold.evaluate(node => node.open), true);

    // A quote longer than its line is a line, ending in an ellipsis, its title the whole; a click opens it whole.
    const quote = section.locator('.constraint-reading:not(.constraint-text-only) q[role="button"]').first();
    await quote.waitFor();
    const line = await quote.evaluate(node => ({
      height: node.getBoundingClientRect().height,
      lineHeight: parseFloat(getComputedStyle(node).lineHeight),
      cut: node.scrollWidth > node.clientWidth,
      ellipsis: getComputedStyle(node).textOverflow,
      title: node.title === node.textContent,
    }));
    assert.ok(line.cut && line.height <= line.lineHeight + 1, JSON.stringify(line));
    assert.equal(line.ellipsis, 'ellipsis');
    assert.ok(line.title, 'the whole quote its title');
    await quote.click();
    assert.equal(await quote.getAttribute('aria-expanded'), 'true');
    const whole = await quote.evaluate(node => node.getBoundingClientRect().height);
    assert.ok(whole > line.height * 1.5, `whole, ${whole}`);
    await quote.press('Enter');
    assert.equal(await quote.getAttribute('aria-expanded'), 'false', 'Enter folds it again');
    near(await quote.evaluate(node => node.getBoundingClientRect().height), line.height, 'a line again');
    await page.keyboard.press('Escape');

    // A popup keeps nothing of the last; a ¶ sends the reader to the section, unfolded, flashing.
    await name.click({ button: 'right' });
    await section.waitFor();
    assert.equal(await fold.evaluate(node => node.open), false, 'folded again');
    await page.keyboard.press('Escape');
    await page.locator('.dad-line[data-line="4259"] button.constraint-mark').click();
    await section.waitFor();
    assert.equal(await fold.evaluate(node => node.open), true, 'the ¶ unfolds it');
    assert.ok(await section.evaluate(node => node.classList.contains('landing')), 'flashing');
    await page.keyboard.press('Escape');
    await done();
  },
);

test(
  'public: a rule reading the request highlights request/, links each name, and says the plugin checks it with the request',
  { skip },
  async () => {
    const { page, done } = await open('#29272-j60/5.2.2.1.1');
    // EPS-User-State in IDA: present-if request/IDR-Flags bit "EPS User State Request" and Result-Code = DIAMETER_SUCCESS
    const rule = page.locator('.dad-line.interpreted-rule', {
      hasText: 'request/IDR-Flags bit "EPS User State Request"',
    });
    await rule.waitFor();
    assert.equal(await rule.locator('[class*="keyword.other.root.dad"]').textContent(), 'request');
    assert.deepEqual(await rule.locator('[data-avp]').evaluateAll(nodes => nodes.map(node => node.dataset.avp)), [
      'IDR-Flags',
      'Result-Code',
    ]);
    const root = await rule
      .locator('[class*="keyword.other.root.dad"]')
      .evaluate(node => getComputedStyle(node).fontWeight);
    assert.ok(Number(root) >= 600, `bold as a keyword, ${root}`);
    await rule.locator('[data-avp="IDR-Flags"]').click({ button: 'right' });
    const popup = page.locator('.avp-popup');
    await popup.waitFor();
    assert.match(
      await popup.locator('.popup-context p').first().textContent(),
      /^Here: member of the request, read by an interpreted rule on EPS-User-State · in Insert-Subscriber-Data-Answer/,
    );
    await popup.locator('.place-member .view-action').click();
    await page.waitForFunction(() => document.querySelector('.target-line')?.textContent.includes('IDR-Flags'));
    assert.match(await page.locator('.target-line').textContent(), /\[ IDR-Flags \]/, "to the IDR's member");
    const member = page.locator('.target-line [data-avp="IDR-Flags"]');
    await member.click({ button: 'right' });
    // Folded, its heading says what it holds; a click opens it.
    const heading = page.locator('.avp-popup .constraints-title');
    assert.equal(await heading.textContent(), 'Interpreted 6 2 on this AVP · 4 reading it');
    await heading.click();
    const readers = page.locator('.avp-popup .constraint-reader');
    await readers.first().waitFor();
    assert.equal(await readers.count(), 4);
    assert.equal(
      await readers.first().locator('.constraint-words').textContent(),
      'present if any IDR-Flags in the request has bit “EPS User State Request” set and any Result-Code is ' +
        'DIAMETER_SUCCESS',
    );
    const tag = readers.first().locator('.constraint-rule .constraint-tag');
    assert.equal(await tag.textContent(), 'needs request');
    assert.equal(await tag.getAttribute('title'), 'Checked only when the capture holds the request');
    // Its quote says more than it checks: a tag of its own after the reading's rules.
    assert.equal(await readers.first().locator('.constraint-partly-read .constraint-tag').textContent(), 'partly read');
    await page.keyboard.press('Escape');
    await done();
  },
);

test(
  "a document's data file the server answers with a web page says so in the page, and logs the error",
  { skip },
  async () => {
    // As vite preview does for a file it does not have: index.html, in the file's place.
    const { page, context, errors } = await open('#29153-j00', {}, async page =>
      page.route('**/data/documents/29153-j00.json', route =>
        route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Seanchaí</title>' }),
      ),
    );
    assert.equal(await page.locator('main h1').textContent(), 'Data file missing');
    assert.match(
      await page.locator('main .failure-summary').textContent(),
      /^data\/documents\/29153-j00\.json is not in this build's data: the server sent a web page in its place/,
    );
    assert.ok(await page.locator('main .failure-actions a', { hasText: 'Back to the index' }).isVisible());
    assert.equal(await page.locator('main .failure-details pre').isVisible(), false, 'the stack is folded');
    assert.equal(await page.title(), 'Data file missing — Seanchaí');
    assert.equal(errors.length, 1, errors.join('\n'));
    assert.match(errors[0], /DataError: data\/documents\/29153-j00\.json: the server sent a web page, not JSON/);
    // The way back works.
    await page.locator('main .failure-actions a').click();
    await page.waitForSelector('main.index-view');
    await context.close();
  },
);

test('a document that fails as it is drawn says which and why in the page, and logs the error', { skip }, async () => {
  const { page, context, errors } = await open('#29153-j00', {}, async page =>
    page.route('**/data/documents/29153-j00.json', async route => {
      const response = await route.fetch();
      const data = await response.json();
      await route.fulfill({ response, json: { ...data, sections: [null, ...data.sections] } });
    }),
  );
  assert.match(await page.locator('main h1').textContent(), /^Could not show TS 29\.153/);
  assert.match(await page.locator('main .failure-message').textContent(), /TypeError: /);
  assert.ok(await page.locator('header nav').isVisible(), 'the header is drawn');
  assert.ok(errors.length >= 1, 'logged');
  assert.ok(
    errors.every(error => /TypeError/.test(error)),
    errors.join('\n'),
  );
  await context.close();
});

test(
  "a reused AVP's popup goes to its definition in the document defining it, and an alt-click on its rule there and Back again",
  { skip },
  async () => {
    // TS 29.272 reuses Communication-Pattern-Set from TS 29.336, which the fixture lacks: a stand-in serves it.
    const { page, done } = await open('#29272-j60/7.3.1', {}, async page => {
      await page.route('**/data/index.json', async route => {
        const response = await route.fetch();
        const index = await response.json();
        await route.fulfill({ response, json: { ...index, documents: [...index.documents, standInSummary(index)] } });
      });
      await page.route('**/data/documents/29336-j10.json', async route => {
        const index = JSON.parse(await readFile(path.join(dist, 'data/index.json'), 'utf8'));
        await route.fulfill({ json: standIn(index) });
      });
    });
    const row = page.locator('.dad-line[data-line="939"] [data-avp="Communication-Pattern-Set"]');
    await row.scrollIntoViewIfNeeded();
    await row.click({ button: 'right' });
    const definition = page.locator('.avp-popup .place-definition');
    await definition.locator('.view-action').waitFor();
    assert.equal(await definition.locator('.place-where').textContent(), 'TS 29.336 · 8.4.26');
    assert.equal(await page.locator('.avp-popup .place-rule .place-where').textContent(), '7.3.194');
    await definition.locator('.view-action').click();
    await page.waitForFunction(() => location.hash.startsWith('#29336-j10/8.4.26'));
    await page.goBack();
    await page.waitForFunction(() => location.hash.startsWith('#29272-j60'));
    const rule = page.locator('.dad-line[data-line="6471"] [data-avp="Communication-Pattern-Set"]');
    await rule.scrollIntoViewIfNeeded();
    await rule.click({ modifiers: ['Alt'] });
    await page.waitForFunction(() => location.hash.startsWith('#29336-j10/8.4.26'));
    await page.goBack();
    await page.waitForFunction(() => location.hash.startsWith('#29272-j60'));
    await page.locator('.dad-line[data-line="6471"]').waitFor();
    await done();
  },
);

test(
  "TS 29.061's SGmb RAR: QoS-Information's popup shows its row and TS 29.212's definition, the other tables apart and closed",
  { skip },
  async () => {
    // Neither is in the fixture: stand-ins cut from a real export serve them.
    const { page, done } = await open('#29061-j10/20.4.1', {}, async page => {
      await page.route('**/data/index.json', async route => {
        const response = await route.fetch();
        const index = await response.json();
        const summaries = await Promise.all(
          PCC.map(async id => {
            const { lines: _lines, blocks: _blocks, sections: _sections, bases: _bases, ...summary } = await pcc(id);
            return { ...summary, path: `documents/${id}.json` };
          }),
        );
        await route.fulfill({ response, json: { ...index, documents: [...index.documents, ...summaries] } });
      });
      for (const id of PCC)
        await page.route(`**/data/documents/${id}.json`, async route => route.fulfill({ json: await pcc(id) }));
    });
    const name = page.locator('.dad-line[data-line="1112"] [data-avp="QoS-Information"]');
    await name.scrollIntoViewIfNeeded();
    await name.click({ button: 'right' });
    const popup = page.locator('.avp-popup');
    // Drawn again once TS 29.212 has loaded, with its row.
    await popup.locator('.popup-row-title', { hasText: 'AVP Table 5.3.0.1' }).waitFor();
    const titles = await popup
      .locator('.popup-row-title')
      .evaluateAll(nodes => nodes.map(node => node.querySelector('a').textContent + node.childNodes[1].textContent));
    assert.deepEqual(titles, ['Reused AVPs 20.5.1 · SGmb', 'AVP Table 5.3.0.1 · Gx · TS 29.212']);
    assert.match(await popup.locator('.popup-row-title').first().textContent(), /· Reused · applies here/);
    assert.equal(await popup.locator('.popup-row').nth(1).locator('.popup-facts').count(), 0, 'no Gx marks');
    assert.equal(await popup.locator('.popup-also').count(), 0);
    const named = popup.locator('.popup-named');
    assert.equal(await named.locator('summary').textContent(), 'Also named in 3');
    assert.equal(await named.locator('.named-link').first().isVisible(), false, 'closed');
    await named.locator('summary').click();
    assert.deepEqual(await named.locator('.named-link').allTextContents(), [
      'Reused AVPs 5a.4.0.1 · Gxx · TS 29.212',
      'Reused AVPs 5b.4.0.1 · Sd · TS 29.212',
      'Reused AVPs E.6.4.1.1 · S15 · TS 29.212',
    ]);
    await named.locator('.named-link').nth(1).click();
    await page.waitForFunction(() => location.hash.startsWith('#29212-j10/5b.4.0'));
    await page.locator('.target-line[data-line="1975"]').waitFor();
    await done();
  },
);

test(
  "an interpreted rule's value goes to its row and has the row's popup, on a line its in list wraps onto",
  { skip },
  async () => {
    const { page, done } = await open('#29329-j10');
    // UDA's Result-Code rule at 333, its in list wrapped onto the ten lines after it.
    const value = page.locator('.dad-line[data-line="339"] a.value-name', {
      hasText: 'DIAMETER_ERROR_TRANSPARENT_DATA OUT_OF_SYNC',
    });
    await value.scrollIntoViewIfNeeded();
    await value.click({ button: 'right' });
    await page.locator('.avp-popup[data-value="DIAMETER_ERROR_TRANSPARENT_DATA OUT_OF_SYNC"]').waitFor();
    assert.match(await page.locator('.avp-popup').textContent(), /Result code \d+ of Experimental-Result-Code/);
    await page.keyboard.press('Escape');
    await value.click({ modifiers: ['Alt'] });
    await page.waitForFunction(() => location.hash.includes('?name=DIAMETER_ERROR_TRANSPARENT_DATA+OUT_OF_SYNC'));
    assert.match(await page.locator('.target-line').textContent(), /^"DIAMETER_ERROR_TRANSPARENT_DATA OUT_OF_SYNC"/);
    await done();
  },
);

test(
  "public: a rule's in list wraps over lines highlighted as the rule, and a popup folds it after its first values",
  { skip },
  async () => {
    const { page, done } = await open('#29329-j10/6.1.2');
    const wrapped = page.locator('.dad-line[data-line="340"]');
    await wrapped.scrollIntoViewIfNeeded();
    assert.ok(await wrapped.evaluate(line => line.classList.contains('interpreted-rule')));
    assert.equal(await wrapped.locator('a.value-name').count(), 2, 'two values, each a link to its row');
    const member = page.locator('.dad-line[data-line="56"] [data-avp="Result-Code"]');
    await member.scrollIntoViewIfNeeded();
    await member.click({ button: 'right' });
    await page.locator('.avp-popup .popup-constraints summary').click();
    const rule = page.locator('.avp-popup .constraint-words', { hasText: 'is one of' });
    assert.match(await rule.textContent(), /CANNOT_BE_READ and 11 more$/);
    await rule.locator('.constraint-more').click();
    assert.equal(await rule.locator('.constraint-more').count(), 0);
    assert.match(await rule.textContent(), /DIAMETER_USER_DATA_NOT_AVAILABLE, DIAMETER_PRIOR_UPDATE_IN_PROGRESS$/);
    await done();
  },
);

test(
  "viewed at one of the build's addresses, the plugin page offers the file as served; elsewhere it sets this one",
  { skip },
  async () => {
    const served = await readFile(path.join(dist, 'plugin/seanchai_diameter.lua'), 'utf8');
    assert.match(served, /^local EXPLORER = "http:\/\/smoke\.invalid\/" -- seanchai:explorer$/m, 'the first address');
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    page.on('console', message => message.type() === 'error' && errors.push(message.text()));
    await page.goto(`${own[1]}#wireshark`);
    const link = page.locator('.plugin-download a[download]');
    await link.waitFor({ state: 'attached' });
    assert.equal(await link.isVisible(), false, 'folded in the manual install');
    await openFolds(page);
    assert.equal(await page.locator('.shell-choice input').count(), 0, 'one command for every shell');
    const command = await page.locator('.plugin-command code').textContent();
    assert.equal(
      command,
      `curl -fsSL --create-dirs \\\n  -o ~/.local/lib/wireshark/plugins/seanchai_diameter.lua.part \\\n  '${own[1]}plugin/seanchai_diameter.lua' && \\\n` +
        'mv ~/.local/lib/wireshark/plugins/seanchai_diameter.lua.part \\\n  ~/.local/lib/wireshark/plugins/seanchai_diameter.lua && \\\n' +
        'echo Installed ~/.local/lib/wireshark/plugins/seanchai_diameter.lua\n',
    );
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
    assert.equal(download.suggestedFilename(), 'seanchai_diameter.lua');
    assert.equal(await readFile(await download.path(), 'utf8'), served, 'as served, its address the first');
    for (const [shell, at] of installShells())
      for (const how of ['-c', 'stdin']) {
        const run = await runInstall(at, command, undefined, how);
        assert.equal(run.code, 0, `${shell} ${how}`);
        assert.equal(run.stdout, 'Installed ~/.local/lib/wireshark/plugins/seanchai_diameter.lua\n', `${shell} ${how}`);
        assert.equal(run.file?.toString('utf8'), served, `${shell} ${how}`);
        // A download that fails, here a file the server does not have, leaves the plugin installed before as it was.
        const missing = command.replace('plugin/seanchai_diameter.lua', 'plugin/missing.lua');
        const failed = await runInstall(at, missing, 'the plugin before', how);
        assert.notEqual(failed.code, 0, `${shell} ${how}: fails`);
        assert.doesNotMatch(failed.stdout, /Installed/, `${shell} ${how}: says nothing installed`);
        assert.equal(failed.file?.toString('utf8'), 'the plugin before', `${shell} ${how}: left as it was`);
      }
    await context.close();
    assert.deepEqual(errors, []);

    const { page: elsewhere, done } = await open('#wireshark');
    await elsewhere.locator('.plugin-download > button').waitFor({ state: 'attached' });
    assert.equal(await elsewhere.locator('.plugin-download a[download]').count(), 0);
    assert.ok(
      (await elsewhere.locator('.plugin-command code').textContent()).includes(
        `'local EXPLORER = "${base}" -- seanchai:explorer'`,
      ),
      'the install sets this site',
    );
    await done();
  },
);

test(
  "public: TS 29.329's UDR holds TS 29.328's blocks on it, its ¶ saying so, and TS 29.328's block names the print it holds on",
  { skip },
  async () => {
    const protocol = await open('#29329-j10/6.1.1');
    const { page } = protocol;
    const mark = page.locator('.dad-line[data-line="27"] button.constraint-mark');
    assert.match(
      await mark.getAttribute('title'),
      /^From TS 29\.328 section 6\.1\.1:\n• absent if no Data-Reference is one of InitialFilterCriteria, DSAI\n/,
    );
    await mark.click();
    const section = page.locator('.inspector .popup-constraints');
    await section.waitFor();
    assert.ok(
      (await section.locator('.constraint-scope').allTextContents()).includes(
        'in UDR · TS 29.328 · 6.1.1 · table 6.1.1.1',
      ),
    );
    await protocol.done();

    const procedures = await open('#29328-j20/7.1');
    const subject = procedures.page
      .locator('.dad-line.interpreted[data-section="7.1"]', { hasText: /^; AVP: Data-Reference\s*$/ })
      .filter({ has: procedures.page.locator('[data-avp="Data-Reference"]') })
      .first();
    await subject.locator('[data-avp="Data-Reference"]').click();
    const claim = procedures.page.locator('.inspector .popup-claim', { hasText: 'Holds on' });
    await claim.waitFor();
    assert.equal(await claim.locator('.claim-where').textContent(), 'TS 29.329 · UDR · 6.1.1');
    assert.match(await claim.locator('a.claim-where').getAttribute('href'), /^#29329-j10\/6\.1\.1\?/);
    await procedures.done();
  },
);
