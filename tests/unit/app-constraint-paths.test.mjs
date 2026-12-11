// What an interpreted rule reads beside its AVP, in the site: a name of a path through grouped AVPs, a member of the
// request an answer answers, an AVP a command's body admits only through * [ AVP ], and the clauses a block's
// ; Command-Section: and ; Request-Section: name. TS 29.272 and TS 29.273 are the fixture's longest texts, so the checks
// of one view share its page.
import assert from 'node:assert/strict';
import test from 'node:test';
import { absent, boot, click, popupOf, present, settle } from './helpers.mjs';

const nameOn = (document, name, line) =>
  [...document.querySelectorAll('pre [data-avp]')].find(
    node => node.dataset.avp === name && node.closest('.dad-line').dataset.line === String(line),
  );
const lineAt = (document, line) => document.querySelector(`.dad-line[data-line="${line}"]`);
const texts = (node, selector) => [...node.querySelectorAll(selector)].map(item => item.textContent);
const routeOf = href => new URLSearchParams(href.split('?')[1]);
const closePopup = async page => {
  page.document.querySelector('.avp-popup .popup-title button')?.click();
  await settle();
};

// TS 29.272's lines, as the fixture holds them: the IDA's EPS-User-State block and its rule reading the IDR's
// IDR-Flags, the S6a IDR's IDR-Flags and the IDA's EPS-User-State, and NOR's Visited-Network-Identifier rule.
const IDA_RULE = 1503;
const IDR_FLAGS_MEMBER = 190;
const IDA_EPS_USER_STATE = 237;
const NOR_VNI_RULE = 2104;

test('TS 29.272: rules reading the request, and names on a path', async t => {
  const page = await boot({ hash: '#29272-j60/5.2.2.1.1' });
  const { document } = page;
  try {
    await t.test("a rule's names are its own, request/ and / are scoped apart and are no names", () => {
      const line = lineAt(document, IDA_RULE);
      assert.deepEqual(
        [...line.querySelectorAll('[data-avp]')].map(node => node.dataset.avp),
        ['IDR-Flags', 'Result-Code'],
      );
      assert.equal(line.querySelector('[class*="keyword.other.root.dad"]')?.textContent, 'request');
      assert.equal(line.querySelector('[class*="punctuation.separator.path.dad"]')?.textContent, '/');
      assert.ok(
        texts(line, '[class*="keyword.operator.condition.dad"]').includes('and'),
        texts(line, '[class*="keyword.operator.condition.dad"]').join(','),
      );
      const flags = nameOn(document, 'IDR-Flags', IDA_RULE);
      assert.equal(flags.tagName, 'A', 'a link, as the member it is links');
      assert.match(flags.getAttribute('href'), /^#29272-j60\/7\.3\.103/);
      const path = lineAt(document, NOR_VNI_RULE);
      assert.deepEqual(
        [...path.querySelectorAll('[data-avp]')].map(node => node.dataset.avp),
        ['MIP6-Agent-Info', 'MIP6-Agent-Info', 'MIP-Home-Agent-Host'],
      );
      assert.match(nameOn(document, 'MIP-Home-Agent-Host', NOR_VNI_RULE).getAttribute('href'), /^#rfc4004\/7\.11/);
    });

    await t.test("a request's name says it is the request's, and goes to its member in the request", async () => {
      const popup = await popupOf(page, nameOn(document, 'IDR-Flags', IDA_RULE));
      assert.equal(
        texts(popup, '.popup-context p')[0],
        'Here: member of the request, read by an interpreted rule on EPS-User-State · in Insert-Subscriber-Data-Answer (3GPP S6a, clause 7.2.10) · 5.2.2.1.1',
      );
      const member = popup.querySelector('.place-member .view-action');
      present(member);
      assert.equal(routeOf(member.getAttribute('href')).get('line'), String(IDR_FLAGS_MEMBER), "the S6a IDR's member");
      // Read where it is, in the IDR, its popup lists the IDA's rules reading it.
      const readers = popup.querySelectorAll('.constraint-reader');
      assert.deepEqual(
        texts(popup, '.constraint-reader .constraint-scope').map(scope => scope.split(' · ').slice(0, 2).join(' · ')),
        [
          'rule on EPS-Location-Information · in IDA (3GPP S6a, clause 7.2.10)',
          'rule on Local-Time-Zone · in IDA (3GPP S6a, clause 7.2.10)',
          'rule on Result-Code · in IDA (3GPP S6a, clause 7.2.10)',
        ],
        'the other rules reading it; the one opened on says its words in the text',
      );
      assert.equal(readers.length, 3);
      await closePopup(page);
    });

    await t.test(
      "the request's member lists the answer's rules reading it, saying the plugin needs the request",
      async () => {
        const popup = await popupOf(page, nameOn(document, 'IDR-Flags', IDR_FLAGS_MEMBER));
        const readers = [...popup.querySelectorAll('.constraint-reader')];
        assert.deepEqual(
          readers.map(group => group.querySelector('.constraint-words').textContent),
          [
            'present if any IDR-Flags in the request has bit “EPS User State Request” set and any Result-Code is DIAMETER_SUCCESS',
            'present if any IDR-Flags in the request has bit “EPS Location Information Request” set and any Result-Code is DIAMETER_SUCCESS',
            'present if any IDR-Flags in the request has bit “Local Time Zone Request” set and any Feature-List in Supported-Features (those where any Vendor-Id is 10415 and any Feature-List-ID is 1) has bit 30 set and any Result-Code is DIAMETER_SUCCESS',
            'never present if this Result-Code is DIAMETER_SUCCESS and any IDR-Flags in the request has bit “Current Location Request” set and no IDR-Flags in the request has bit “EPS Location Information Request” set',
          ],
        );
        assert.match(
          readers[0].querySelector('.constraint-scope').textContent,
          /^rule on EPS-User-State · in IDA \(3GPP S6a, clause 7\.2\.10\) · 5\.2\.2\.1\.1/,
        );
        // Folded, its heading says how many are on it and how many on other AVPs reading it.
        assert.equal(popup.querySelector('.constraints-gist').textContent.trim(), '2 on this AVP · 4 reading it');
        const tag = readers[0].querySelector('.constraint-tag');
        assert.equal(tag.textContent, 'needs request', 'a terse tag');
        assert.equal(tag.title, 'Checked only when the capture holds the request');
        await closePopup(page);
      },
    );

    await t.test("an answer's AVP whose rule reads the request goes to the request's block", async () => {
      const popup = await popupOf(page, nameOn(document, 'EPS-User-State', IDA_EPS_USER_STATE));
      const group = [...popup.querySelectorAll('.constraint-group')].find(item =>
        item.querySelector('.constraint-tag'),
      );
      present(group);
      assert.deepEqual(texts(group, '.place-request > span:first-child'), ['Request:']);
      assert.match(group.querySelector('.place-request').textContent, /IDR · 7\.2\.9/);
      const route = routeOf(group.querySelector('.place-request .view-action').getAttribute('href'));
      assert.equal(route.get('line'), '174', "the S6a IDR's block, of the answer's application");
      await closePopup(page);
    });

    await t.test("a member of a path's grouped AVP says so, and goes to its member there", async () => {
      const popup = await popupOf(page, nameOn(document, 'MIP-Home-Agent-Host', NOR_VNI_RULE));
      assert.equal(
        texts(popup, '.popup-context p')[0],
        'Here: member of MIP6-Agent-Info, read by an interpreted rule on Visited-Network-Identifier · in Notify-Request · 5.2.5.1.1',
      );
      await closePopup(page);
    });
  } finally {
    await page.close();
  }
});

// TS 29.273's lines: STa's DEA, its * [ AVP ] line, SWa's DEA's, and the S6b AA-Answer block naming both clauses.
const STA_DEA = 148;
const STA_DEA_WILDCARD = 197;
const SWA_DEA_WILDCARD = 73;
const S6B_BLOCK = 6899;
// STa's STA (5.2.2.2.1), printing Auth-Session-State, which clause 5.2.4 says is never sent in STa's other commands.
const STA_AUTH_SESSION_STATE = 213;
// APN-OI-Replacement's rows in the AA-Answer tables of SWm (7.1.2.2.1) and of STa (5.1.2.3.1).
const SWM_AAA_APN_OI_ROW = 4626;
const STA_AAA_APN_OI_ROW = 2928;

test("TS 29.273: an AVP a command's body admits only through * [ AVP ], and the clauses a block names", async t => {
  const page = await boot({ hash: '#29273-j20/5.2.2.1.2' });
  const { document } = page;
  try {
    await t.test("its ¶ is on the command's * [ AVP ] line, saying which AVP, and opens the command", async () => {
      const mark = lineAt(document, STA_DEA_WILDCARD).querySelector('.constraint-mark');
      present(mark);
      assert.ok(
        mark.title.includes('• Auth-Session-State: never sent in DEA (3GPP STa, clause 5.2.2.1.2)'),
        mark.title,
      );
      assert.match(
        lineAt(document, SWA_DEA_WILDCARD).querySelector('.constraint-mark').title,
        /^From the prose of section 4\.2\.4:\n• Auth-Session-State: never sent in DEA \(3GPP STa, clause 4\.2\.2\.1\.2\)\n/,
        "SWa's DEA's is its own clause's block",
      );
      click(page, mark);
      await settle();
      const entry = document.querySelector('.inspector-entry');
      present(entry);
      const section = entry.querySelector('.popup-constraints');
      present(section);
      assert.ok(section.classList.contains('landing'));
      assert.equal(section.querySelector('.constraints-fold').open, true, 'unfolded at them');
      assert.deepEqual(texts(section, '.constraint-scope'), ['Auth-Session-State · 5.2.4']);
      assert.deepEqual(texts(section, '.constraint-words'), ['never sent in DEA (3GPP STa, clause 5.2.2.1.2)']);
      assert.equal(
        entry.querySelector('.popup-title strong')?.textContent,
        'Diameter-EAP-Answer (DEA)',
        "the command's",
      );
    });

    await t.test("the command's popup lists what its lines cannot show, beside its AVPs", async () => {
      const head = [...lineAt(document, STA_DEA).parentElement.querySelectorAll('.dad-line')]
        .filter(line => Number(line.dataset.line) >= STA_DEA && Number(line.dataset.line) < STA_DEA_WILDCARD)
        .map(line => line.querySelector('[data-command]'))
        .find(Boolean);
      present(head);
      const popup = await popupOf(page, head);
      const section = popup.querySelector('.popup-constraints');
      present(section);
      assert.equal(
        section.querySelector('.constraints-title').textContent,
        'Interpreted 1',
        'no gist: all are its own',
      );
      assert.equal(section.querySelector('.constraints-fold').open, false, 'folded, opened on the name');
      assert.deepEqual(texts(section, '.constraint-words'), ['never sent in DEA (3GPP STa, clause 5.2.2.1.2)']);
      assert.equal(
        section.querySelector('.constraint-words').title,
        'As written: absent',
        'once, as printed its tooltip',
      );
      absent(section.querySelector('.constraint-printed'));
      assert.match(
        section.querySelector('.constraint-quote').textContent,
        /shall not include the Auth-Session-State AVP/,
      );
      await closePopup(page);
    });

    await t.test(
      "read in a command, an AVP's popup leaves out the other commands it is never sent in, which its uses still name",
      async () => {
        const popup = await popupOf(page, nameOn(document, 'Auth-Session-State', STA_AUTH_SESSION_STATE));
        absent(popup.querySelector('.popup-constraints .constraint-command'), "other commands' facts");
        assert.ok(
          texts(popup, '.popup-uses .usage-link').some(text =>
            text.startsWith('5.2.4 · in DER · ; AVP: Auth-Session-State'),
          ),
          texts(popup, '.popup-uses .usage-link').join('\n'),
        );
        await closePopup(page);
      },
    );

    await t.test(
      "an Information Elements row holds its own table's print's blocks, of its application, not another's",
      async () => {
        // APN-OI-Replacement in SWm's AA-Answer table (7.1.2.2.1, application 16777264) and in STa's (5.1.2.3.1,
        // 16777250), each read in a block of its own clause with the same words: each row its own print's.
        const scopes = async line => {
          const popup = await popupOf(page, nameOn(document, 'APN-OI-Replacement', line));
          const said = texts(popup, '.popup-constraints .constraint-scope');
          await closePopup(page);
          return said;
        };
        // TS 29.272 defines the AVP: its rules on the value hold wherever it is carried.
        const format =
          'wherever carried, where only * [ AVP ] admits it too, unless the document reading it has its own rules on ' +
          'it with no scope · TS 29.272 · 7.3.32';
        assert.deepEqual(await scopes(SWM_AAA_APN_OI_ROW), [
          'in AAA (3GPP SWm, clause 7.2.2.1.4) · 7.1.2.2.1 · table 7.1.2.2.1/2',
          format,
        ]);
        assert.deepEqual(await scopes(STA_AAA_APN_OI_ROW), [
          'in AAA (3GPP STa, clause 5.2.2.3.4) · 5.1.2.3.1 · table 5.1.2.3.1/4',
          format,
        ]);
      },
    );

    await t.test('; Command-Section: and ; Request-Section: of a block link to their clauses', () => {
      const link = (line, section) =>
        [...lineAt(document, line).querySelectorAll('a')].find(node => node.textContent === section);
      assert.match(link(S6B_BLOCK + 4, '9.2.2.2.2').getAttribute('href'), /^#29273-j20\/9\.2\.2\.2\.2/);
      assert.match(link(S6B_BLOCK + 5, '9.2.2.2.1').getAttribute('href'), /^#29273-j20\/9\.2\.2\.2\.1/);
    });
  } finally {
    await page.close();
  }
});

/** TS 29.273 with a line of prose naming Auth-Session-State, read in no command, at the end of its text. */
const proseMention = (path, data) => {
  if (path !== 'data/documents/29273-j20.json') return data;
  const name = {
    text: 'Auth-Session-State',
    avp: 'Auth-Session-State',
    target: { document: 'rfc6733', section: '8.11' },
  };
  const line = { section: '11.1.2.1.1', tokens: [{ text: 'The ' }, name, { text: ' AVP.\n' }] };
  return { ...data, lines: [...data.lines, line] };
};

test("read in no command, an AVP's popup says in one line the commands it is never sent in, each named once or with its clause", async () => {
  const page = await boot({ hash: '#29273-j20/5.2.2.1.2', transform: proseMention });
  const { document } = page;
  try {
    const last = [...document.querySelectorAll('.dad-line')].at(-1);
    const popup = await popupOf(page, last.querySelector('[data-avp="Auth-Session-State"]'));
    const links = [...popup.querySelectorAll('.popup-constraints .constraint-command')];
    assert.equal(links.length, 8, 'the first eight, then the rest on a click');
    const more = popup.querySelector('.popup-constraints .constraint-more');
    present(more);
    assert.match(more.textContent, /^and \d+ more$/);
    assert.equal(links[0].textContent, 'DER (4.2.2.1.1)', "DER is never sent in four applications: its print's clause");
    assert.equal(links[0].getAttribute('href'), '#29273-j20/4.2.4?line=1834');
    assert.equal(links[0].title, 'Never sent in DER (4.2.4)');
    assert.match(
      popup.querySelector('.popup-constraints .constraint-words').textContent,
      /^never sent in: DER \(4\.2\.2\.1\.1\), DEA \(4\.2\.2\.1\.2\), .* and \d+ more$/,
    );
    assert.match(popup.querySelector('.constraints-title').textContent, /\d+ never sent$/);
    click(page, more);
    await settle();
    assert.ok(popup.querySelectorAll('.popup-constraints .constraint-command').length > 20);
    assert.ok(
      texts(popup, '.popup-uses .usage-link').some(text =>
        text.startsWith('5.2.4 · in DER · ; AVP: Auth-Session-State'),
      ),
      texts(popup, '.popup-uses .usage-link').join('\n'),
    );
  } finally {
    await page.close();
  }
});

// TS 29.329's Experimental-Result rules, one a command, each excluding Result-Code beside a path into
// Experimental-Result: UDA's at 333, its in list wrapped onto 334 to 343.
const UDA_RESULT_CODE_RULE = 333;

test("TS 29.329: a path's name in one answer's rule lists no other answer's rule reading the same path", async () => {
  const page = await boot({ hash: '#29329-j10/6.2' });
  const { document } = page;
  try {
    const name = [...lineAt(document, UDA_RESULT_CODE_RULE).querySelectorAll('[data-avp="Experimental-Result-Code"]')];
    assert.equal(name.length, 1, 'the in list names it once, its values wrapped onto the lines after it');
    assert.ok(
      name.every(node => node.previousSibling?.textContent === '/'),
      'a name of its own after Experimental-Result/',
    );
    const popup = await popupOf(page, name[0]);
    assert.equal(
      texts(popup, '.popup-context p')[0],
      'Here: member of Experimental-Result, read by an interpreted rule on Experimental-Result · in User-Data-Answer · 6.2',
    );
    assert.equal(popup.querySelectorAll('.constraint-reader').length, 0, "PUA's, SNA's and PNA's rules are not UDA's");
  } finally {
    await page.close();
  }
});

test("TS 29.329: a rule's in list is folded in a popup after its first values, and shown whole on a click", async () => {
  const page = await boot({ hash: '#29329-j10/6.1.2' });
  const { document } = page;
  try {
    // UDA's Result-Code member, which the block on Experimental-Result in UDA reads.
    const popup = await popupOf(page, nameOn(document, 'Result-Code', 56));
    const section = popup.querySelector('.popup-constraints');
    present(section);
    const rule = [...section.querySelectorAll('.constraint-words')].find(node => /is one of/.test(node.textContent));
    present(rule);
    assert.equal(
      rule.textContent,
      'never present if Result-Code is present and any Vendor-Id in this Experimental-Result is 10415 and any ' +
        'Experimental-Result-Code in this Experimental-Result is one of DIAMETER_ERROR_USER_DATA_NOT_RECOGNIZED, ' +
        'DIAMETER_ERROR_OPERATION_NOT_ALLOWED, DIAMETER_ERROR_USER_DATA_CANNOT_BE_READ and 11 more',
    );
    assert.match(
      rule.title,
      /^As written: excludes Result-Code and Experimental-Result\/Vendor-Id = 10415 and Experimental-Result\/Experimental-Result-Code in DIAMETER_ERROR_USER_DATA_NOT_RECOGNIZED, DIAMETER_ERROR_OPERATION_NOT_ALLOWED, .* DIAMETER_PRIOR_UPDATE_IN_PROGRESS$/,
      'the rule as printed, its wrapped lines joined',
    );
    rule.querySelector('.constraint-more').click();
    await settle();
    absent(rule.querySelector('.constraint-more'), 'shown whole');
    assert.equal(rule.textContent.split(', ').length, 14);
    assert.match(rule.textContent, /, “DIAMETER_ERROR_TRANSPARENT_DATA OUT_OF_SYNC”, /);
    assert.match(rule.textContent, /DIAMETER_PRIOR_UPDATE_IN_PROGRESS$/);
  } finally {
    await page.close();
  }
});

/** TS 29.273 with `count` more AVPs never sent in STa's DEA, at the end of its text, of no version as an RFC's are. */
const moreAbsent = count => (path, data) => {
  if (path !== 'data/documents/29273-j20.json') return data;
  const original = data.blocks.find(
    block =>
      block.interpreted &&
      block.name === 'Auth-Session-State' &&
      block.fields.Command === 'Diameter-EAP-Answer' &&
      block.fields['Command-Section'] === '5.2.2.1.2',
  );
  const lines = [...data.lines];
  const blocks = [...data.blocks];
  for (let index = 1; index <= count; index++) {
    const avp = `Example-${index}`;
    const line = lines.length;
    const text = [
      '\n',
      '; Type: Interpreted Constraints\n',
      `; AVP: ${avp}\n`,
      '; Command: Diameter-EAP-Answer\n',
      '; Application-ID: 16777250\n',
      '; Command-Section: 5.2.2.1.2\n',
      '; Section: 5.2.4\n',
      '> The AVP MUST NOT be present in the message.\n',
      '    absent\n',
    ];
    lines.push(...text.map(item => ({ section: '11.1.2.1.1', tokens: [{ text: item }] })));
    const { Versions: _, ...fields } = original.fields;
    blocks.push({
      ...original,
      avp_target: null,
      name: avp,
      fields: { ...fields, AVP: avp },
      line: line + 1,
      last: line + 8,
      readings: [
        {
          quotes: [{ line: line + 7, text: 'The AVP MUST NOT be present in the message.' }],
          rules: [{ kind: 'absent', line: line + 8 }],
        },
      ],
    });
  }
  return { ...data, lines, blocks };
};

test("a command never sending many AVPs says so in one line of its popup, folded after the first few, and of its ¶'s title", async () => {
  const page = await boot({ hash: '#29273-j20/5.2.2.1.2', transform: moreAbsent(10) });
  const { document } = page;
  try {
    const mark = lineAt(document, STA_DEA_WILDCARD).querySelector('.constraint-mark');
    present(mark);
    assert.ok(
      mark.title.includes(
        '• never sent in DEA (3GPP STa, clause 5.2.2.1.2): Auth-Session-State, Example-1, Example-2, Example-3, Example-4, Example-5, Example-6, ' +
          'Example-7, Example-8, Example-9, Example-10',
      ),
      mark.title,
    );
    const head = [...document.querySelectorAll('.dad-line')]
      .filter(line => Number(line.dataset.line) >= STA_DEA && Number(line.dataset.line) < STA_DEA_WILDCARD)
      .map(line => line.querySelector('[data-command]'))
      .find(Boolean);
    const popup = await popupOf(page, head);
    const section = popup.querySelector('.popup-constraints');
    assert.equal(section.querySelector('.constraints-title').textContent, 'Interpreted 11 11 never sent');
    assert.equal(section.querySelectorAll('.constraint-group').length, 1, 'one line for all of them');
    const said = section.querySelector('.constraint-absent .constraint-words');
    assert.equal(
      said.textContent,
      'never sent in DEA (3GPP STa, clause 5.2.2.1.2): Auth-Session-State, Example-1, Example-2, Example-3, Example-4, Example-5, Example-6, ' +
        'Example-7 and 3 more',
    );
    assert.match(
      said.querySelector('a.constraint-avp').getAttribute('href'),
      /^#rfc6733\/8\.11/,
      'a name with a definition links to it',
    );
    said.querySelector('.constraint-more').click();
    await settle();
    assert.match(said.textContent, /Example-7, Example-8, Example-9, Example-10$/);
    assert.deepEqual(
      texts(section, '.constraint-absent .place-constraint .place-where'),
      ['5.2.4'],
      'the way to the first block of each clause they are in, one here',
    );
  } finally {
    await page.close();
  }
});
