// The values an interpreted rule names, linked to their rows; a block's ; Command: to its print; the newer codecs.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  constraintBlocks,
  filterParts,
  markConstraints,
  namedValues,
  ruleNote,
  ruleWords,
} from '../../src/constraints.ts';
import { codecs } from '../../src/text/rules.ts';
import { tableIndex } from '../../src/tables.ts';
import { enumeratedTables, namedValueRow, valueRowAt } from '../../src/values.ts';
import { readFixture } from './helpers.mjs';

const words = (rule, printed = '') => ruleWords({ line: 0, ...rule }, printed);
const line = text => ({ tokens: [{ text: `${text}\n` }] });
const lineText = ({ tokens }) => tokens.map(token => token.text).join('');

/**
 * A file printing CC-Request for two applications, as TS 29.212 does for Gx and Gxx, an Enumerated AVP with names
 * beginning with a digit, holding parentheses or of digits only, a bit table, and blocks whose rules name them.
 */
function fixture() {
  const lines = [
    '; Type: Message',
    'CC-Request ::= < Diameter Header: 272, REQ, PXY >',
    '; Type: Message',
    'CC-Request ::= < Diameter Header: 272, REQ, PXY >',
    '; Type: Enumerated AVP',
    '        SGSN_CHANGE                       = 0',
    '        "H(E)NB_LOCAL_IP_ADDRESS_CHANGE"  = 44',
    '        3GPP_PS_DATA_OFF_CHANGE           = 55',
    '        "16"                              = 4',
    '; Type: Value Table',
    '0      "Alpha"',
    '; Type: Interpreted Constraints',
    '; Command: CC-Request',
    '    present-if Event-Trigger = "H(E)NB_LOCAL_IP_ADDRESS_CHANGE" and not Other',
    '    present-if Event-Trigger = 3GPP_PS_DATA_OFF_CHANGE or Event-Trigger = "16" or Event-Trigger = 16 or Result-Code = DIAMETER_SUCCESS or Flags bit "Alpha"',
    '; Type: Interpreted Constraints',
    '    default SGSN_CHANGE',
    '    present-if Unread = SGSN_CHANGE',
  ].map(line);
  const message = (at, section, application) => ({
    type: 'Message',
    name: 'CC-Request',
    line: at,
    last: at + 1,
    section,
    page: 1,
    fields: {},
    command: { application_id: application, request: true },
  });
  const condition = (path, value) => ({ path: [path], value });
  return {
    id: 'x',
    lines,
    blocks: [
      message(0, '5.6.2', 1),
      message(2, '5a.6.2', 2),
      {
        type: 'Enumerated AVP',
        name: 'Event-Trigger',
        avp: { code: 1006, vendor_id: 10415 },
        line: 4,
        last: 8,
        section: '5.3.7',
        page: 131,
        fields: {},
        values: [
          { kind: 'value', first: 0, last: 0, line: 5, name: 'SGSN_CHANGE' },
          { kind: 'value', first: 44, last: 44, line: 6, name: 'H(E)NB_LOCAL_IP_ADDRESS_CHANGE' },
          { kind: 'value', first: 55, last: 55, line: 7, name: '3GPP_PS_DATA_OFF_CHANGE' },
          { kind: 'value', first: 4, last: 4, line: 8, name: '16' },
          { kind: 'reserved', first: 5, last: 9, line: 8 },
        ],
      },
      {
        type: 'Value Table',
        name: 'Flags',
        value_kind: 'bits',
        line: 9,
        last: 10,
        section: '5.3.9',
        page: 132,
        fields: {},
        value_rows: [{ name: 'Alpha', value: 0, line: 10 }],
      },
      {
        type: 'Interpreted Constraints',
        interpreted: true,
        name: 'UDP-Source-Port',
        line: 11,
        last: 14,
        section: '5.3.7',
        page: 131,
        fields: { AVP: 'UDP-Source-Port', Command: 'CC-Request', 'Application-ID': '2' },
        readings: [
          {
            quotes: [],
            rules: [
              {
                kind: 'present-if',
                line: 13,
                conditions: [
                  [condition('Event-Trigger', 'H(E)NB_LOCAL_IP_ADDRESS_CHANGE'), { path: ['Other'], negated: true }],
                ],
              },
              {
                kind: 'present-if',
                line: 14,
                conditions: [
                  [condition('Event-Trigger', '3GPP_PS_DATA_OFF_CHANGE')],
                  [condition('Event-Trigger', '16')],
                  [condition('Event-Trigger', 16)],
                  [condition('Result-Code', 'DIAMETER_SUCCESS')],
                  [{ path: ['Flags'], bit: 'Alpha' }],
                ],
              },
            ],
          },
        ],
      },
      {
        type: 'Interpreted Constraints',
        interpreted: true,
        name: 'Event-Trigger',
        line: 15,
        last: 17,
        section: '5.3.7',
        page: 131,
        fields: { AVP: 'Event-Trigger' },
        readings: [
          {
            quotes: [],
            rules: [
              { kind: 'default', line: 16, value: 'SGSN_CHANGE' },
              { kind: 'present-if', line: 17, conditions: [[condition('Unread', 'SGSN_CHANGE')]] },
            ],
          },
        ],
      },
    ],
  };
}

test('an Enumerated AVP block gives its names as rows a rule links to, a range of numbers none', () => {
  const file = fixture();
  const [table] = enumeratedTables(file);
  assert.deepEqual(table.avp, { name: 'Event-Trigger', target: { document: 'x', section: '5.3.7' } });
  assert.deepEqual(
    table.rows.map(row => [row.name, row.value, row.line]),
    [
      ['SGSN_CHANGE', 0, 5],
      ['H(E)NB_LOCAL_IP_ADDRESS_CHANGE', 44, 6],
      ['3GPP_PS_DATA_OFF_CHANGE', 55, 7],
      ['16', 4, 8],
    ],
  );
  assert.deepEqual(table.rows[1].position, {
    section: '5.3.7',
    page: 131,
    name: 'H(E)NB_LOCAL_IP_ADDRESS_CHANGE',
    row: true,
    value: 44,
  });
  assert.equal(valueRowAt(file, '5.3.7', 'H(E)NB_LOCAL_IP_ADDRESS_CHANGE')?.line, 6, 'a link finds it');
  assert.equal(valueRowAt(file, '5.3.9', 'Alpha')?.line, 10, "a value table's row as before");
  assert.equal(namedValueRow(file, 'Event-Trigger', '16', false)?.value, 4);
  assert.equal(namedValueRow(file, 'Event-Trigger', '16', true), undefined, 'no bit of that name');
  assert.equal(namedValueRow(file, 'Flags', 'Alpha', true)?.value, 0);
  assert.equal(namedValueRow(file, 'Result-Code', 'DIAMETER_SUCCESS', false), undefined, "another document's");
});

test("a rule's values link to their rows, quoted, bare, beginning with a digit or of digits only; a number is none", () => {
  const file = fixture();
  markConstraints(file);
  const before = fixture().lines.map(lineText);
  assert.deepEqual(file.lines.map(lineText), before, 'the text as it was');
  const valued = at => file.lines[at].tokens.filter(token => token.valueRow);
  assert.deepEqual(
    valued(13).map(token => [token.text, token.valueRow.value, token.target]),
    [
      [
        'H(E)NB_LOCAL_IP_ADDRESS_CHANGE',
        44,
        { document: 'x', section: '5.3.7', name: 'H(E)NB_LOCAL_IP_ADDRESS_CHANGE' },
      ],
    ],
    'the name inside its quotes',
  );
  assert.equal(valued(13)[0].source.value, 44, 'found in the source as its row is');
  assert.deepEqual(
    valued(14).map(token => [token.text, token.valueRow.value, token.valueRow.table.kind]),
    [
      ['3GPP_PS_DATA_OFF_CHANGE', 55, 'values'],
      ['16', 4, 'values'],
      ['Alpha', 0, 'bits'],
    ],
    'the number 16 and the result code the file does not define left as text',
  );
  assert.ok(
    file.lines[14].tokens.some(token => token.text.includes(' = 16 or ')),
    'the number stays in its text',
  );
  assert.deepEqual(
    valued(16).map(token => token.valueRow.name),
    ['SGSN_CHANGE'],
    "a default's value, of the block's own AVP",
  );
  assert.deepEqual(valued(17), [], 'a value of an AVP the file gives no values');
  markConstraints(file);
  assert.equal(valued(14).length, 3, 'marked once');
});

test('the values a rule names are listed in the order its line prints them, and a shape the site does not know is none', () => {
  assert.deepEqual(
    namedValues(
      {
        kind: 'values',
        values: [1, 'A'],
        conditions: [
          [
            { path: ['G', 'M'], value: 'B' },
            { path: ['F'], bit: 'C' },
            { path: ['N'], value: 3 },
          ],
        ],
      },
      'Own',
    ),
    [
      { avp: 'Own', name: 'A', bit: false },
      { avp: 'M', name: 'B', bit: false },
      { avp: 'F', name: 'C', bit: true },
    ],
  );
  assert.deepEqual(namedValues({ kind: 'bits', bits: [1, 'Two'], relation: 'set' }, 'Own'), [
    { avp: 'Own', name: 'Two', bit: true },
  ]);
  for (const rule of [
    { kind: 'values', values: [{}], conditions: 'x' },
    { kind: 'bits', bits: null },
    { kind: 'default', value: { name: 'x' } },
    { kind: 'present-if', conditions: [[{ path: ['A'], value: { root: 'request', path: ['A'] } }]] },
    { kind: 'future', values: 'A' },
  ])
    assert.deepEqual(namedValues(rule, 'Own'), [], JSON.stringify(rule));
});

test("a block's ; Command: links to the print its application scopes it to, where the export gave it no link", () => {
  const file = fixture();
  markConstraints(file);
  assert.deepEqual(file.lines[12].tokens, [
    { text: '; Command: ' },
    { text: 'CC-Request', target: { document: 'x', section: '5a.6.2' } },
    { text: '\n' },
  ]);
  const scoped = constraintBlocks(file)[0];
  assert.equal(scoped.scope.application, 2);
});

test("a block's ; Command: the export links to another print of the command goes to the print it is scoped to", async () => {
  const doc = { ...(await readFixture('documents/29273-j20.json')), id: '29273-j20' };
  markConstraints(doc);
  for (const item of constraintBlocks(doc).filter(item => item.scope.command)) {
    const linked = doc.lines
      .slice(item.block.line, item.block.last + 1)
      .flatMap(line => line.tokens)
      .filter(token => token.target && token.text === item.scope.command);
    assert.equal(linked.length, 1, `${item.avp} at ${item.block.line}`);
    const print = doc.blocks.find(
      block =>
        block.type === 'Message' && block.section === linked[0].target.section && block.name === item.scope.command,
    );
    assert.ok(print, `${item.avp} at ${item.block.line} links a print of its command`);
    if (item.scope.application !== undefined) assert.equal(print.command.application_id, item.scope.application);
    if (item.scope.commandSection) assert.equal(print.section, item.scope.commandSection);
  }
});

test('a value of digits only is quoted in words, as it would read as a number, and one the line quotes; a number is not', () => {
  const said = value => words({ kind: 'present-if', conditions: [[{ path: ['Report-Amount'], value }]] });
  assert.equal(said('16'), 'present if any Report-Amount is “16”');
  assert.equal(said(16), 'present if any Report-Amount is 16');
  assert.equal(said('3GPP_PS_DATA_OFF_CHANGE'), 'present if any Report-Amount is 3GPP_PS_DATA_OFF_CHANGE');
  // A name the line prints in quotes, of brackets or spaces, as TS 29.212's RAT-Type "EUTRAN-NB-IoT(LEO)".
  assert.equal(
    said('H(E)NB_LOCAL_IP_ADDRESS_CHANGE'),
    'present if any Report-Amount is “H(E)NB_LOCAL_IP_ADDRESS_CHANGE”',
  );
  assert.equal(said('TEMPORARILY INACTIVE'), 'present if any Report-Amount is “TEMPORARILY INACTIVE”');
  assert.equal(words({ kind: 'default', value: '16' }), 'defaults to “16” when absent');
  assert.equal(words({ kind: 'default', value: 0 }), 'defaults to 0 when absent');
  assert.equal(
    words({ kind: 'values', values: ['16', 2], conditions: [[{ path: ['A'], value: '7' }]] }),
    'is one of “16”, 2 if any A is “7”',
  );
});

test('an IP filter is said in words with the restrictions its clause adds, and its layout for a title', () => {
  const filter = (restrictions, printed = 'encoding ip-filter …') =>
    ruleWords({ kind: 'encoding', codec: 'ip-filter', filter: restrictions, line: 0 }, printed);
  assert.equal(words({ kind: 'encoding', codec: 'ip-filter' }), 'IP filter rule (permit, no options)');
  // TS 29.212 clause 5.3.72's Flow-Description within Routing-Filter: encoding ip-filter out
  assert.equal(filter({ direction: 'out' }), 'IP filter rule (permit, no options): out only');
  // TS 29.212 clause 5.4.2's: encoding ip-filter out from any port-or-range to assigned port-or-range
  assert.equal(
    filter({
      direction: 'out',
      source: { keywords: ['any'], ports: 'port-or-range' },
      destination: { keywords: ['assigned'], ports: 'port-or-range' },
    }),
    'IP filter rule (permit, no options): out only; source an address or “any”, ports: a single port or range; ' +
      'destination an address or “assigned”, ports: a single port or range',
  );
  // TS 29.214 clause 5.3.8's: encoding ip-filter from any port to any
  assert.equal(
    filter({ source: { keywords: ['any'], ports: 'port' }, destination: { keywords: ['any'] } }),
    'IP filter rule (permit, no options): source an address or “any”, ports: a single port; ' +
      'destination an address or “any”',
  );
  // TS 29.212 clause 5.3.34's Tunnel-Header-Filter: both keywords, one port
  assert.equal(
    filter({ source: { ports: 'port' }, destination: { ports: 'port' } }),
    'IP filter rule (permit, no options): source an address, “any” or “assigned”, ports: a single port; ' +
      'destination an address, “any” or “assigned”, ports: a single port',
  );
  assert.equal(filter({ source: { keywords: [] } }), 'IP filter rule (permit, no options): source an address only');
  assert.equal(
    filter({ source: {}, destination: { keywords: ['assigned', 'any'], ports: 'ports' } }),
    codecs['ip-filter'].words,
    'an end as an unnamed one restricts nothing',
  );
  assert.deepEqual(filterParts({ direction: 'out', source: { keywords: ['any'] } }), [
    'out only',
    'source an address or “any”',
  ]);
  assert.equal(
    filter({ direction: 'sideways' }, '    encoding ip-filter sideways'),
    'encoding ip-filter sideways',
    'a direction not known: as printed',
  );
  assert.equal(filter({ source: { ports: 'many' } }, 'encoding ip-filter from many'), 'encoding ip-filter from many');
  assert.equal(
    filter({ source: { keywords: ['nowhere'] } }, 'encoding ip-filter from nowhere'),
    'encoding ip-filter from nowhere',
  );
  assert.match(ruleNote({ kind: 'encoding', codec: 'ip-filter', line: 0 }), /a clause may restrict it further/);
  for (const gone of ['ip-filter-out', 'ip-filter-flow'])
    assert.equal(words({ kind: 'encoding', codec: gone }), `encoded as ${gone}`, 'gone from the codecs: said by name');
  assert.equal(words({ kind: 'encoding', codec: 'ip-filter-next' }), 'encoded as ip-filter-next', 'one to come');
});

test('base64 and a session id are said in words, their layouts for a title', () => {
  assert.equal(words({ kind: 'encoding', codec: 'base64' }), 'base64 text');
  assert.match(ruleNote({ kind: 'encoding', codec: 'base64', line: 0 }), /padded with "=" \(RFC 4648 section 4\)/);
  assert.match(ruleNote({ kind: 'encoding', codec: 'session-id', line: 0 }), /then ";" and more text/);
  assert.match(ruleNote({ kind: 'encoding', codec: 'time-zone', line: 0 }), /15-minute units, as "\+8"/);
});

test('the index of tables holds the tables alone, no count of interpreted blocks', async () => {
  const { documents, schema_version } = await readFixture('index.json');
  const docs = await Promise.all(documents.map(async doc => ({ ...(await readFixture(doc.path)), id: doc.id })));
  assert.deepEqual(Object.keys(tableIndex(docs, schema_version)), ['schema_version', 'tables']);
});

test("a Feature-List's feature a rule names is its features table's row, of the list the rule holds Feature-List-ID to", async () => {
  const doc = { ...(await readFixture('documents/29329-j10.json')), id: '29329-j10' };
  markConstraints(doc);
  // TS 29.329 clause 7.1's Sh feature list: excludes Vendor-Id = 10415 and Feature-List-ID = 1 and Feature-List bit
  // Update-Eff-Enhance and not Feature-List bit Update-Eff, within Supported-Features for Sh.
  const at = doc.lines.findIndex(item =>
    lineText(item).startsWith(
      '    excludes Vendor-Id = 10415 and Feature-List-ID = 1 and Feature-List bit Update-Eff-Enhance',
    ),
  );
  assert.ok(at > 0);
  const named = doc.lines[at].tokens.filter(token => token.valueRow);
  assert.deepEqual(
    named.map(token => [
      token.text,
      token.valueRow.table.kind,
      token.valueRow.table.featureListId,
      token.valueRow.value,
    ]),
    [
      ['Update-Eff-Enhance', 'features', 1, named[0].valueRow.value],
      ['Update-Eff', 'features', 1, named[1].valueRow.value],
    ],
  );
  assert.notEqual(named[0].valueRow.value, named[1].valueRow.value, 'two bits');
  const item = constraintBlocks(doc).find(found => found.block.readings?.[0]?.rules[0]?.line === at);
  assert.equal(
    ruleWords(item.block.readings[0].rules[0], lineText(doc.lines[at])),
    'never present if any Vendor-Id is 10415 and any Feature-List-ID is 1 and any Feature-List has feature ' +
      '“Update-Eff-Enhance” and no Feature-List has feature “Update-Eff”',
  );
  assert.equal(
    namedValueRow(doc, 'Feature-List', 'Update-Eff', true, 2),
    undefined,
    'a list the document numbers none of it in',
  );
  assert.equal(namedValueRow(doc, 'Feature-List', 'Update-Eff', true)?.table.kind, 'features', 'no list named: any');
  assert.equal(
    words({ kind: 'requires', conditions: [[{ path: ['IDR-Flags'], bit: 'EPS User State Request' }]] }),
    'present only if any IDR-Flags has bit “EPS User State Request” set',
    'a bit table named elsewhere stays a bit',
  );
});

test("a feature's name through a selector is read in the list that selector's Feature-List-ID names", () => {
  // requires Supported-Features[Feature-List-ID = 1]/Feature-List bit A
  //     and Supported-Features[Feature-List-ID = 2 and Feature-List bit C]/Feature-List bit B
  //     and Feature-List-ID = 3 and Feature-List bit D
  const selected = (id, more = []) => [{ step: 0, tests: [{ path: ['Feature-List-ID'], value: id }, ...more] }];
  const rule = {
    kind: 'requires',
    conditions: [
      [
        { path: ['Supported-Features', 'Feature-List'], bit: 'A', where: selected(1) },
        {
          path: ['Supported-Features', 'Feature-List'],
          bit: 'B',
          where: selected(2, [{ path: ['Feature-List'], bit: 'C' }]),
        },
        { path: ['Feature-List-ID'], value: 3 },
        { path: ['Feature-List'], bit: 'D' },
      ],
    ],
  };
  assert.deepEqual(
    namedValues(rule, 'Own').map(({ name, featureListId }) => [name, featureListId]),
    [
      ['A', 1],
      ['C', 2],
      ['B', 2],
      ['D', 3],
    ],
    'each its own list, none the last Feature-List-ID the rule names',
  );
  const negated = {
    ...rule,
    conditions: [[{ path: ['Feature-List-ID'], value: 3, negated: true }, rule.conditions[0][3]]],
  };
  assert.deepEqual(
    namedValues(negated, 'Own').map(({ name, featureListId }) => [name, featureListId]),
    [['D', undefined]],
    'a list it is not in names none',
  );
});

test("a selector's brackets end at the first ] outside quotes, so the names after a quoted one are linked", () => {
  const lines = [
    '; Type: Interpreted Constraints',
    '; AVP: Own',
    '    requires Group[Label = text "x]y"]/Value and Group[Name = "a\\"]b"]/Value',
  ].map(line);
  const file = {
    id: 'x',
    lines,
    blocks: [
      {
        type: 'Interpreted Constraints',
        interpreted: true,
        name: 'Own',
        line: 0,
        last: 2,
        section: '1',
        page: 1,
        fields: { AVP: 'Own' },
        readings: [
          {
            quotes: [],
            rules: [
              {
                kind: 'requires',
                line: 2,
                conditions: [
                  [
                    {
                      path: ['Group', 'Value'],
                      where: [{ step: 0, tests: [{ path: ['Label'], value: { text: 'x]y', starts: false } }] }],
                    },
                    { path: ['Group', 'Value'], where: [{ step: 0, tests: [{ path: ['Name'], value: 'a"]b' }] }] },
                  ],
                ],
              },
            ],
          },
        ],
      },
    ],
  };
  markConstraints(file);
  assert.deepEqual(
    file.lines[2].tokens.filter(token => token.avp).map(token => [token.text, token.constraintRef.path.join('/')]),
    [
      ['Group', 'Group'],
      ['Label', 'Group/Label'],
      ['Value', 'Group/Value'],
      ['Group', 'Group'],
      ['Name', 'Group/Name'],
      ['Value', 'Group/Value'],
    ],
  );
  assert.equal(
    lineText(file.lines[2]),
    '    requires Group[Label = text "x]y"]/Value and Group[Name = "a\\"]b"]/Value\n',
    'the text as it was',
  );
});
