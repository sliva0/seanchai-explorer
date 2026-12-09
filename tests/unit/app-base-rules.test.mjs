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
const RAND_BLOCK = 4643;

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

/** Where RFC 6733's blocks on every answer hold, as their headings and scope lines say. */
const every =
  'in every answer of RFC 6733 and of the documents built on it, where its ABNF can carry what the rules read, ' +
  "unless the command's own document has rules on the AVP there";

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
          `From RFC 6733 section 6.2, ${every}, not in an E-bit answer:`,
          '• present if Session-Id in the request is present; holds the same value as each Session-Id in the request (holds where there is none)',
          '  Partly read: the quote says more',
          'Click for the rules and their quotes.',
        ]);
        assert.equal(lineAt(document, ULR_SESSION_ID).querySelector('.constraint-mark'), null, "a request's none");
        const result = lineAt(document, ULA_RESULT_CODE).querySelector('.constraint-mark');
        assert.doesNotMatch(result.title, /section 7\.6/, "TS 29.272's own blocks on Result-Code in ULA set 7.6 aside");
        const wildcard = lineAt(document, ULA_WILDCARD).querySelector('.constraint-mark');
        assert.match(
          wildcard.title,
          /\nFrom RFC 6733 section 6\.6, in every answer of RFC 6733 and of the documents built on it, [^\n]*:\n• Destination-Realm: never sent in these answers\n/,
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
        assert.deepEqual(texts(section, '.constraint-scope'), [`${every}, not in an E-bit answer · RFC 6733 · 6.2`]);
        assert.deepEqual(texts(section, '.constraint-words'), [
          'present if Session-Id in the request is present',
          'holds the same value as each Session-Id in the request (holds where there is none)',
        ]);
        assert.equal(section.querySelector('.constraint-words').title, 'As written: present-if request/Session-Id');
        assert.match(
          section.querySelector('.constraint-quote').textContent,
          /^If the Session-Id is present in the request/,
        );
        const from = section.querySelector('.place-constraint .view-action');
        assert.match(from.getAttribute('href'), /^#rfc6733\/6\.2\?.*line=502/, 'its block in RFC 6733');
        assert.deepEqual(
          texts(section, '.constraint-tag'),
          ['needs request', 'needs request', 'partly read'],
          'both read the request, and the quote says more than they check',
        );
        const partly = section.querySelector('.constraint-partial .constraint-partly-read .constraint-tag');
        assert.equal(partly.textContent, 'partly read', "after the reading's rules, before its quote");
        assert.equal(partly.title, 'The quote says more than these rules check');
        assert.equal(partly.parentNode.nextElementSibling.className, 'constraint-quote-line');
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
      assert.ok(scopes.includes(`Destination-Realm · ${every} · RFC 6733 · 6.6`), scopes.join('\n'));
      assert.ok(scopes.includes(`Redirect-Host · ${every} · RFC 6733 · 6.12`), scopes.join('\n'));
      assert.ok(texts(popup, '.command-constraints .constraint-words').includes('never sent in these answers'));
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
      'Here: condition AVP in an interpreted rule on Feature-List · within Supported-Features, in 3GPP Sh/Ph messages, where it and every step down to it are listed, not where only * [ AVP ] admits one · 7.1',
    );
    await closePopup(page);
  } finally {
    await page.close();
  }
});

/** RFC 5447 and TS 29.336 as the index lists them, which the fixture does not hold: their kin blocks name them. */
const KIN = [
  {
    id: '29336-j10',
    interfaces: ['S6m', 'S6n', 'S6t'],
    path: 'documents/29336-j10.json',
    pinned: null,
    publisher: '3GPP',
    raw: 'documents/29336-j10.raw.json',
    reference: 'TS29.336',
    release: 19,
    source: { kind: 'etsi-pdf', local: null, text: null, url: 'https://www.etsi.org/deliver/ts_129336v190100p.pdf' },
    specification: '3GPP TS 29.336',
    title: 'HSS Diameter interfaces for packet data networks/applications',
    version: '19.1.0',
  },
  { ...RFC6733, id: 'rfc5447', path: 'documents/rfc5447.json', reference: 'RFC5447', specification: 'RFC 5447' },
];
const withKin = (path, data) =>
  path === 'data/index.json' ? { ...data, documents: [...data.documents, ...KIN] } : data;

// TS 29.283's User-Identifier (7.3.8), its head and * [ AVP ]; TS 29.273's MIP6-Agent-Info's MIP-Home-Agent-Address.
const USER_IDENTIFIER = 273;
const USER_IDENTIFIER_WILDCARD = 277;
const AGENT_ADDRESS = 7384;

test("TS 29.283's User-Identifier holds TS 29.336's blocks within it, on the members only its * [ AVP ] admits", async t => {
  const page = await boot({ hash: '#29283-j00/7.3.8', baseRules: true, transform: withKin });
  const { document } = page;
  try {
    await t.test("its * [ AVP ] line has a ¶ naming each AVP and TS 29.336's clause", () => {
      const mark = lineAt(document, USER_IDENTIFIER_WILDCARD).querySelector('.constraint-mark');
      present(mark);
      const title = mark.title.split('\n');
      assert.ok(title.includes('From TS 29.336 section 6.4.2:'), mark.title);
      assert.ok(title.includes('• User-Name: decimal digits as text; 6 to 15 digits'), mark.title);
      // TS 29.336's block on Type-Of-External-Identifier within it holds in S6t's messages alone
      // (; Application-ID: 16777345), and TS 29.283 prints no command of S6t.
      assert.ok(!title.includes('From TS 29.336 section 8.4.36:'), mark.title);
      assert.equal(mark.dataset.head, String(USER_IDENTIFIER), "a click opens the grouped AVP's popup");
    });

    await t.test("the grouped AVP's popup, opened on its head, lists them, each by its AVP and TS 29.336", async () => {
      const head = [...lineAt(document, USER_IDENTIFIER).querySelectorAll('[data-avp]')].find(
        node => node.dataset.avp === 'User-Identifier',
      );
      const popup = await popupOf(page, head);
      const section = popup.querySelector('.popup-constraints');
      present(section);
      assert.match(section.querySelector('.constraints-gist').textContent, /1 on its other members/);
      const scopes = texts(section, '.constraint-scope');
      assert.ok(scopes.includes('User-Name · TS 29.336 · 6.4.2'), scopes.join('\n'));
      assert.ok(!scopes.some(scope => scope.startsWith('Type-Of-External-Identifier')), scopes.join('\n'));
      const from = [...section.querySelectorAll('.place-constraint .view-action')].map(node =>
        node.getAttribute('href'),
      );
      assert.ok(
        from.some(href => /^#29336-j10\/6\.4\.2\?.*line=766/.test(href)),
        from.join('\n'),
      );
      await closePopup(page);
    });
  } finally {
    await page.close();
  }
});

test("TS 29.273's MIP6-Agent-Info's member holds RFC 5447's block within it, named as RFC 5447's", async () => {
  const page = await boot({ hash: '#29273-j20/9.2.3.2.2', baseRules: true, transform: withKin });
  const { document } = page;
  try {
    const mark = lineAt(document, AGENT_ADDRESS).querySelector('.constraint-mark');
    present(mark);
    assert.deepEqual(mark.title.split('\n'), [
      'From RFC 5447 section 4.2.2:',
      '• IPv4 or IPv6 address',
      'Click for the rules and their quotes.',
    ]);
    const popup = await popupOf(page, nameOn(document, 'MIP-Home-Agent-Address', AGENT_ADDRESS));
    const section = popup.querySelector('.popup-constraints');
    present(section);
    assert.deepEqual(texts(section, '.constraint-scope'), [
      'within MIP6-Agent-Info, where it and every step down to it are listed, not where only * [ AVP ] admits one · RFC 5447 · 4.2.2',
    ]);
    assert.deepEqual(texts(section, '.constraint-words'), ['IPv4 or IPv6 address']);
    assert.match(
      section.querySelector('.place-constraint .view-action').getAttribute('href'),
      /^#rfc5447\/4\.2\.2\?.*line=35/,
    );
    await closePopup(page);
  } finally {
    await page.close();
  }
});

// TS 29.329's UDR (6.1.1) and its Server-Name member; TS 29.328's block on UDR's Data-Reference (7.1).
const UDR_SERVER_NAME = 27;

test("TS 29.329's commands hold TS 29.328's blocks on them, named as TS 29.328's, and those blocks say the print they hold on", async () => {
  const page = await boot({ hash: '#29329-j10/6.1.1', baseRules: true });
  try {
    const { document } = page;
    const mark = lineAt(document, UDR_SERVER_NAME).querySelector('.constraint-mark');
    present(mark);
    assert.equal(
      mark.title.split('\n').slice(0, 2).join('\n'),
      'From TS 29.328 section 6.1.1:\n• absent if no Data-Reference is one of InitialFilterCriteria, DSAI',
    );
    const popup = await popupOf(page, nameOn(document, 'Server-Name', UDR_SERVER_NAME));
    const scopes = texts(popup, '.constraint-scope');
    assert.ok(scopes.includes('in UDR · TS 29.328 · 6.1.1 · table 6.1.1.1'), scopes.join('\n'));
    const from = [...popup.querySelectorAll('.place-constraint')].map(
      place =>
        `${place.querySelector('.place-where').textContent} ${place.querySelector('.view-action').getAttribute('href').split('?')[0]}`,
    );
    assert.ok(from.includes('TS 29.328 · 6.1.1 #29328-j20/6.1.1'), from.join('\n'));
    assert.equal(popup.querySelector('.place-command'), null, 'the command is the one the popup is in');
    await closePopup(page);
  } finally {
    await page.close();
  }
  const procedures = await boot({ hash: '#29328-j20/7.1', baseRules: true });
  try {
    const { document } = procedures;
    const lines = [...document.querySelectorAll('.dad-line')];
    const subject = lines.find(
      (line, index) =>
        line.textContent.startsWith('; AVP: Data-Reference') &&
        lines[index + 1]?.textContent.startsWith('; Command: User-Data-Request'),
    );
    present(subject);
    const name = subject.querySelector('[data-avp="Data-Reference"]');
    present(name, "the export's plain link marked as the AVP's name");
    const popup = await popupOf(procedures, name);
    assert.equal(
      texts(popup, '.popup-context p')[0],
      'Here: subject of interpreted constraints · in User-Data-Request · 7.1',
    );
    assert.deepEqual(
      texts(popup, '.popup-claim .claim-text, .popup-claim .claim-where'),
      ['Holds on', 'TS 29.329 · UDR · 6.1.1'],
      'the print it holds on',
    );
    assert.match(
      popup.querySelector('.popup-claim a.claim-where').getAttribute('href'),
      /^#29329-j10\/6\.1\.1\?.*line=10/,
      "to its block's line",
    );
    popup.querySelector('.constraints-fold').open = true;
    const commands = texts(popup, '.place-command .place-where');
    assert.ok(commands.length > 0 && commands.every(text => text === 'TS 29.329 · UDR · 6.1.1'), commands.join('\n'));
    await closePopup(procedures);
  } finally {
    await procedures.close();
  }
});
