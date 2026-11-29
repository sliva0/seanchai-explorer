// What the site says of rules holding beyond a command's own: RFC 6733's on every answer in the answers of TS 29.272,
// built on it, from the cut of base-rules.json the fixture holds; a block within a grouped AVP for one application,
// TS 29.329's on Sh's Supported-Features; and an element rule naming its own document's layout. TS 29.272 is seconds
// to draw, so its checks share one page.
import assert from 'node:assert/strict';
import test from 'node:test';
import { boot, popupOf, present, readFixture, settle } from './helpers.mjs';

const nameOn = (document, name, line) =>
  [...document.querySelectorAll('pre [data-avp]')].find(
    node => node.dataset.avp === name && node.closest('.dad-line').dataset.line === String(line),
  );
const lineAt = (document, line) => document.querySelector(`.dad-line[data-line="${line}"]`);
const texts = (node, selector) => [...node.querySelectorAll(selector)].map(item => item.textContent);
const closePopup = async page => {
  page.document.querySelector('.avp-popup .popup-title button')?.click();
  await settle();
};

// TS 29.272's lines, as the fixture holds them: ULA (7.2.4), its Session-Id, Result-Code and * [ AVP ]; ULR's
// Session-Id; RAND's block.
const ULA = 54;
const ULA_SESSION_ID = 59;
const ULA_RESULT_CODE = 62;
const ULA_WILDCARD = 75;
const ULR_SESSION_ID = 20;
const RAND_BLOCK = 4232;

/** RFC 6733 as the index lists it, which the fixture does not hold. */
const RFC6733 = {
  id: 'rfc6733',
  path: 'documents/rfc6733.json',
  raw: null,
  publisher: 'IETF',
  reference: 'RFC6733',
  specification: 'RFC 6733',
  title: 'Diameter Base Protocol',
  version: null,
  release: null,
  interfaces: ['Base'],
  pinned: null,
  source: { kind: 'rfc-text', local: null, text: null, url: 'https://www.rfc-editor.org/rfc/rfc6733.txt' },
};

/** RFC 6733 standing in for its document: its blocks on every answer and their lines, as the cut index holds them. */
async function standIn() {
  const { documents, schema_version } = await readFixture('../base-rules.json');
  const { blocks, lines: held } = documents.rfc6733;
  const at = Object.keys(held).map(Number);
  const lines = Array.from({ length: Math.max(...at) + 1 }, (_, line) => held[line] ?? { tokens: [{ text: '\n' }] });
  return { ...RFC6733, schema_version, lines, blocks, sections: [], corrections: {}, findings: [], holes: [] };
}

/**
 * RAND's element rule, of TS 33.401, as though it named a layout of TS 29.272's own, clause 7.3.53; and RFC 6733 in
 * the index.
 */
function ownElement(path, data) {
  if (path === 'data/index.json') return { ...data, documents: [...data.documents, RFC6733] };
  if (path !== 'data/documents/29272-j60.json') return data;
  for (const block of data.blocks)
    if (block.name === 'RAND' && block.readings)
      for (const reading of block.readings)
        for (const rule of reading.rules)
          if (rule.codec === 'element') Object.assign(rule, { document: 'TS29.272', clause: '7.3.53' });
  return data;
}

test("TS 29.272's answers hold RFC 6733's rules on every answer, named as RFC 6733's", async t => {
  const rfc6733 = await standIn();
  const page = await boot({
    hash: '#29272-j60/7.2.4',
    baseRules: true,
    transform: ownElement,
    serve: path =>
      path === 'data/documents/rfc6733.json'
        ? { ok: true, status: 200, statusText: 'OK', headers: new Map(), json: async () => structuredClone(rfc6733) }
        : undefined,
  });
  const { document } = page;
  try {
    assert.ok(page.fetched.includes('data/base-rules.json'), 'fetched with the first document');
    await t.test(
      "an answer's member has a ¶ for them, saying where they were read and that they hold in every answer",
      () => {
        const mark = lineAt(document, ULA_SESSION_ID).querySelector('.constraint-mark');
        present(mark);
        assert.deepEqual(mark.title.split('\n'), [
          'From RFC 6733 section 6.2, in every answer:',
          "• present if the request's Session-Id is present; holds the same value as the request's Session-Id",
          'Click to view each rule, its source quote, and a link to its block.',
        ]);
        assert.equal(lineAt(document, ULR_SESSION_ID).querySelector('.constraint-mark'), null, "a request's none");
        const result = lineAt(document, ULA_RESULT_CODE).querySelector('.constraint-mark');
        assert.doesNotMatch(result.title, /section 7\.6/, "TS 29.272's own blocks on Result-Code in ULA set 7.6 aside");
        const wildcard = lineAt(document, ULA_WILDCARD).querySelector('.constraint-mark');
        assert.match(
          wildcard.title,
          /\nFrom RFC 6733 section 6\.6, in every answer:\n• Destination-Realm: never sent in an answer\n/,
        );
      },
    );

    await t.test(
      "its popup lists them beside the document's own, the base document named, a way to the block",
      async () => {
        const popup = await popupOf(page, nameOn(document, 'Session-Id', ULA_SESSION_ID));
        const section = popup.querySelector('.popup-constraints');
        present(section);
        assert.equal(section.querySelector('.constraints-gist').textContent.trim(), '1 on this AVP');
        assert.deepEqual(texts(section, '.constraint-scope'), ['in every answer · RFC 6733 · 6.2']);
        assert.deepEqual(texts(section, '.constraint-words'), [
          "present if the request's Session-Id is present",
          "holds the same value as the request's Session-Id",
        ]);
        assert.equal(section.querySelector('.constraint-words').title, 'As written: present-if request/Session-Id');
        assert.match(
          section.querySelector('.constraint-quote').textContent,
          /^If the Session-Id is present in the request/,
        );
        const from = section.querySelector('.place-constraint .view-action');
        assert.match(from.getAttribute('href'), /^#rfc6733\/6\.2\?.*line=478/, 'its block in RFC 6733');
        assert.equal(section.querySelectorAll('.constraint-tag').length, 2, 'both read the request');
        await closePopup(page);
      },
    );

    await t.test("the command's popup lists those on the AVPs its body leaves to * [ AVP ]", async () => {
      const head = [...document.querySelectorAll('.dad-line')]
        .filter(line => Number(line.dataset.line) >= ULA && Number(line.dataset.line) < ULA_WILDCARD)
        .map(line => line.querySelector('[data-command]'))
        .find(Boolean);
      const popup = await popupOf(page, head);
      const scopes = texts(popup, '.command-constraints .constraint-scope');
      assert.ok(scopes.includes('Destination-Realm · in every answer · RFC 6733 · 6.6'), scopes.join('\n'));
      assert.ok(scopes.includes('Redirect-Host · in every answer · RFC 6733 · 6.12'), scopes.join('\n'));
      assert.ok(texts(popup, '.command-constraints .constraint-words').includes('never sent in an answer'));
      await closePopup(page);
    });

    await t.test("an element rule naming the document's own layout links to that clause of it", async () => {
      const popup = await popupOf(page, nameOn(document, 'RAND', RAND_BLOCK + 1));
      const link = popup.querySelector('.constraint-document');
      present(link);
      assert.equal(link.getAttribute('href'), '#29272-j60/7.3.53');
      assert.equal(link.closest('.constraint-words').textContent, 'encoded as TS 29.272 section 7.3.53 “RAND”');
      await closePopup(page);
    });
  } finally {
    await page.close();
  }
});

test("without the index, an answer's member has only the document's own", async () => {
  const page = await boot({ hash: '#29272-j60/7.2.4' });
  try {
    assert.equal(lineAt(page.document, ULA_SESSION_ID).querySelector('.constraint-mark'), null);
  } finally {
    await page.close();
  }
});

test("TS 29.329: a block within Supported-Features for Sh says so, and a feature it names is the features table's row", async () => {
  const page = await boot({ hash: '#29329-j10/7.1' });
  const { document } = page;
  try {
    const at = [...document.querySelectorAll('.dad-line')].find(line =>
      line.textContent.startsWith('    excludes Vendor-Id = 10415 and Feature-List-ID = 1 and Feature-List bit'),
    );
    present(at);
    const feature = [...at.querySelectorAll('.value-name')].map(node => node.textContent);
    assert.deepEqual(feature, ['Update-Eff-Enhance', 'Update-Eff'], 'each a link to its row');
    const popup = await popupOf(page, nameOn(document, 'Feature-List-ID', at.dataset.line));
    assert.equal(
      texts(popup, '.popup-context p')[0],
      'Here: condition AVP in an interpreted rule on Feature-List · within Supported-Features, in 3GPP Sh/Ph messages · 7.1',
    );
    await closePopup(page);
  } finally {
    await page.close();
  }
});
