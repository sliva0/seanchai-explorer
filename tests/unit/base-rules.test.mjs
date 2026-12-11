// Rules on every answer or request (`; Messages:`): the index prepare derives of them, where they hold, in the document
// reading them and in those built on it, what sets them aside, and how they are said; the kin blocks within a grouped
// AVP another document prints; and a procedures document's blocks on the protocol document's commands.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  baseFile,
  baseRuleIndex,
  companionBlocks,
  companionsHolding,
  holdsInMessages,
  kinHolding,
  kinWithin,
} from '../../src/base-rules.ts';
import {
  baseConstraints,
  blockContext,
  commandConstraints,
  constraintBlocks,
  constraintLines,
  constraintsFor,
  groupedConstraints,
  holdsIn,
  isCompanion,
  kinConstraints,
  markTitle,
  readersFor,
  referenceContext,
  ruleWhere,
  ruleWords,
  scopeQualifier,
  scopeWords,
  unscoped,
} from '../../src/constraints.ts';
import { readFixture } from './helpers.mjs';

const line = text => ({ tokens: [{ text: `${text}\n` }] });

/** A document of `lines`, its header naming `bases`, which its `bases` gives, and `blocks`, as the export writes them. */
const documentOf = (id, bases, blocks = [], lines = []) => ({
  id,
  bases,
  lines: [
    line(`; Specification: ${id}`),
    ...(bases.length
      ? [
          {
            tokens: [
              { text: '; Bases: ' },
              ...bases.flatMap((base, index) => [
                ...(index ? [{ text: ', ' }] : []),
                { text: base.toUpperCase(), target: { document: base } },
              ]),
              { text: '\n' },
            ],
          },
        ]
      : []),
    ...lines,
  ],
  blocks,
});

/** An Interpreted Constraints block on `avp` at `at`, of `fields` and one rule of `kind`, its lines `at` to `at + 2`. */
const interpreted = (avp, at, fields, rule = { kind: 'absent' }) => ({
  type: 'Interpreted Constraints',
  interpreted: true,
  name: avp,
  section: '6.6',
  page: 82,
  line: at,
  last: at + 2,
  fields: { AVP: avp, Section: '6.6', ...fields },
  readings: [{ quotes: [{ line: at + 1, text: 'It MUST NOT be present.' }], rules: [{ line: at + 2, ...rule }] }],
});

/** A base's heading over its blocks on every answer, `label` its document's. */
const everyAnswer = (label, section, more = '') =>
  `From ${label} section ${section}, in every answer of ${label} and of the documents built on it, where its ABNF ` +
  `can carry what the rules read, unless the command's own document has rules on the AVP there${more}:`;

test("the index holds each document's blocks on every answer or request with their lines, and the documents built on it", () => {
  const holding = [
    line('; Type: Interpreted Constraints'),
    line('> The Destination-Realm AVP MUST NOT be present in answer messages.'),
    line('    absent'),
  ];
  const base = documentOf('rfc6733', [], [interpreted('Destination-Realm', 1, { Messages: 'answers' })], holding);
  const credit = documentOf('rfc4006', ['rfc6733', 'rfc4005']);
  const nasreq = documentOf('rfc4005', ['rfc6733']);
  const charging = documentOf('32299-j40', ['rfc4006']);
  const alone = documentOf('29999-j00', []);
  const index = baseRuleIndex([base, credit, nasreq, charging, alone], 3);
  assert.equal(index.schema_version, 3);
  assert.deepEqual(Object.keys(index.documents), ['rfc6733']);
  assert.deepEqual(index.documents.rfc6733.blocks, base.blocks);
  assert.deepEqual(Object.keys(index.documents.rfc6733.lines), ['1', '2', '3'], "the block's lines alone");
  assert.deepEqual(
    index.bases,
    { rfc4006: ['rfc6733'], rfc4005: ['rfc6733'], '32299-j40': ['rfc6733'] },
    'through a base too',
  );
  assert.equal(index.bases['29999-j00'], undefined, 'built on nothing');
  assert.equal(index.bases.rfc6733, undefined, 'a document is not its own base');
  const unlisted = { ...documentOf('29998-j00', ['rfc6733']), bases: [] };
  assert.equal(
    baseRuleIndex([base, unlisted], 3).bases['29998-j00'],
    undefined,
    "the export's bases, not the links of the header's line",
  );
  assert.deepEqual(index.within, {}, 'no grouped AVP printed again');
  assert.ok(holdsInMessages({ fields: { Messages: 'requests' } }));
  assert.ok(!holdsInMessages({ fields: { Messages: 'sometimes' } }));

  const file = baseFile(index, 'rfc6733');
  assert.equal(file.id, 'rfc6733');
  assert.equal(file.lines.length, 4, 'up to its last line');
  assert.deepEqual(file.lines[0], { tokens: [] }, 'every other line empty');
  assert.equal(file.lines[3].tokens[0].text, '    absent\n');
  assert.equal(baseFile(index, 'rfc6733'), file, 'one file for one index');
  assert.equal(baseFile(index, 'rfc4006'), undefined, 'holding none');
});

test("a block on every answer holds in an answer of its document and of those built on it, and a block of the command's own sets it aside", () => {
  const block = interpreted('Destination-Realm', 0, { Messages: 'answers' });
  const [item] = constraintBlocks({ lines: [line('x'), line('x'), line('x')], blocks: [block] });
  assert.deepEqual(item.scope, { messages: 'answers' });
  assert.ok(!unscoped(item), 'not wherever the document reads the AVP');
  assert.ok(holdsIn(item, { message: 'answers', command: { name: 'ULA' } }));
  assert.ok(!holdsIn(item, { message: 'requests', command: { name: 'ULR' } }));
  assert.ok(!holdsIn(item, {}), 'not where the place read is no message');
  assert.ok(!holdsIn(item, { within: 'Subscription-Data' }), 'nor a member of a grouped AVP');
  const echo = interpreted(
    'Session-Id',
    0,
    { Messages: 'answers' },
    {
      kind: 'equals',
      reference: { root: 'request', path: ['Session-Id'] },
    },
  );
  assert.ok(holdsIn({ scope: { messages: 'answers' }, block: echo }, { message: 'answers' }));
  assert.ok(
    !holdsIn({ scope: { messages: 'answers' }, block: echo }, { message: 'answers', anyAnswer: true }),
    'an <answer-message> answers any request: only those reading none',
  );
  assert.ok(holdsIn(item, { message: 'answers', anyAnswer: true }));
  const every =
    'in every answer of its document and of the documents built on it, where its ABNF can carry what the rules ' +
    "read, unless the command's own document has rules on the AVP there";
  assert.equal(scopeWords(item), every);
  assert.equal(scopeQualifier(item), every);
  assert.deepEqual(ruleWhere(item), { messages: 'answers', on: 'Destination-Realm' });
  assert.equal(ruleWords({ kind: 'absent', line: 0 }, 'absent', ruleWhere(item)), 'never sent in these answers');
  assert.equal(
    ruleWords({ kind: 'absent', line: 0 }, 'absent', { messages: 'requests' }),
    'never sent in these requests',
  );
  assert.equal(scopeWords({ scope: { messages: 'requests' } }), every.replace('every answer', 'every request'));
});

test("RFC 6733's blocks on every answer or request hold in TS 29.272's, nearest first, and its own blocks on the command set them aside", async () => {
  const doc = { ...(await readFixture('documents/29272-j60.json')), id: '29272-j60' };
  const index = await readFixture('../base-rules.json');
  const bases = baseConstraints(index, doc.id);
  const messages = bases.filter(item => !!item.scope.messages);
  assert.ok(messages.length >= 9, 'RFC 6733 section 6 to 8 blocks on every answer or request');
  assert.ok(messages.every(item => item.home.id === 'rfc6733'));
  assert.deepEqual(
    messages.filter(item => item.scope.messages === 'requests').map(item => `${item.avp} ${item.block.section}`),
    ['Auth-Application-Id 6.8', 'Acct-Application-Id 6.9', 'Authorization-Lifetime 8.9'],
    "sections 6.8's and 6.9's application ids, the header's, and 8.9's Authorization-Lifetime against Session-Timeout, on every request as on every answer",
  );
  assert.deepEqual(
    [...new Set(bases.filter(item => !item.scope.messages).map(item => `${item.home.id} ${item.scope.within}`))],
    ['rfc5447 MIP6-Agent-Info', '29336-j10 Communication-Pattern-Set', '29336-j10 Supported-Services'],
    'then its kin blocks within the grouped AVPs it prints, its Reused AVPs rows naming their origins',
  );
  assert.equal(baseConstraints(index, doc.id), bases, 'made once');
  assert.deepEqual(baseConstraints(undefined, doc.id), [], 'no index: none');
  const ula = doc.blocks.find(block => block.type === 'Message' && block.abbreviation === 'ULA');
  const ulr = doc.blocks.find(block => block.type === 'Message' && block.abbreviation === 'ULR');
  const answer = blockContext(doc, ula);
  assert.equal(answer.message, 'answers');
  assert.equal(blockContext(doc, ulr).message, 'requests');
  const sessionId = constraintsFor(doc, 'Session-Id', answer, bases);
  assert.deepEqual(
    sessionId.map(item => [item.home?.id, item.block.section]),
    [['rfc6733', '6.2']],
  );
  assert.deepEqual(constraintsFor(doc, 'Session-Id', blockContext(doc, ulr), bases), [], 'not in a request');
  // TS 29.272 reads Result-Code in ULA in blocks of its own (7.4.3, 7.4.4): RFC 6733's section 7.6 is set aside.
  const resultCode = constraintsFor(doc, 'Result-Code', answer, bases);
  assert.ok(
    resultCode.length > 0 && resultCode.every(item => !item.home),
    resultCode.map(item => item.block.section),
  );
  // Nor the AVPs ULA's body leaves to its * [ AVP ]: never sent in an answer, the application ids the header's, the
  // redirect's, the re-auth's.
  const members = new Set(ula.rule.members.map(member => member.name));
  const hidden = commandConstraints(doc, answer, members, bases);
  assert.deepEqual(
    hidden.filter(item => item.home).map(item => [item.avp, item.block.section]),
    [
      ['Destination-Host', '6.5'],
      ['Destination-Realm', '6.6'],
      ['Auth-Application-Id', '6.8'],
      ['Acct-Application-Id', '6.9'],
      ['Redirect-Host', '6.12'],
      ['Redirect-Max-Cache-Time', '6.14'],
      ['Re-Auth-Request-Type', '8.12'],
    ],
  );
  const lines = constraintLines(doc, doc, bases);
  const wildcard = ula.rule.members.find(member => member.name === 'AVP').line;
  const names = { label: id => (id === 'rfc6733' ? 'RFC 6733' : id), application: String };
  const title = markTitle(doc, doc, wildcard, lines.get(wildcard), names);
  assert.ok(title.includes(everyAnswer('RFC 6733', '6.6')), title.join('\n'));
  assert.ok(title.includes('• Destination-Realm: never sent in these answers'), title.join('\n'));
  const session = ula.rule.members.find(member => member.name === 'Session-Id').line;
  assert.deepEqual(markTitle(doc, doc, session, lines.get(session), names), [
    // It reads the request: not in an <answer-message>, which answers any request.
    everyAnswer('RFC 6733', '6.2', ', not in an E-bit answer'),
    '• present if Session-Id in the request is present; holds the same value as each Session-Id in the request ' +
      '(holds where there is none)\n  Partly read: the quote says more',
    'Click for the rules and their quotes.',
  ]);
  const ulrSession = ulr.rule.members.find(member => member.name === 'Session-Id').line;
  assert.ok(!lines.get(ulrSession)?.some(item => item.home), "a request's member holds none");
});

test('in the document reading them, they hold in its own answers, an <answer-message> those reading no request', () => {
  const lines = [
    line('; Type: Message'), // 0
    line('CEA ::= < Diameter Header: 257 >'),
    line('        < Session-Id >'),
    line('        { Result-Code }'),
    line('      * [ AVP ]'),
    line('; Type: Answer Message'), // 5
    line('<answer-message> ::= < Diameter Header: code, ERR [, PXY] >'),
    line('        < Session-Id >'),
    line('        { Result-Code }'),
    line('; Type: Interpreted Constraints'), // 9
    line('> If the Session-Id is present in the request, it MUST be included in the answer.'),
    line('    equals request/Session-Id'),
    line('; Type: Interpreted Constraints'), // 12
    line('> All Diameter answer messages … MUST include either one Result-Code AVP or one Experimental-Result AVP.'),
    line('    present-if not Experimental-Result'),
    line('; Type: Interpreted Constraints'), // 15
    line('> The Session-Id MUST NOT be present in CEA.'),
    line('    absent'),
  ];
  const member = (name, at, presence = 'required') => ({ name, line: at, min: 1, max: 1, presence });
  const doc = {
    id: 'rfc6733',
    lines,
    blocks: [
      {
        type: 'Message',
        name: 'Capabilities-Exchange-Answer',
        abbreviation: 'CEA',
        section: '5.3.2',
        line: 0,
        last: 4,
        fields: {},
        command: { code: 257, request: false, application_id: 0 },
        rule: { line: 1, members: [member('Session-Id', 2), member('Result-Code', 3), member('AVP', 4, 'optional')] },
      },
      {
        type: 'Answer Message',
        section: '7.2',
        line: 5,
        last: 8,
        fields: {},
        rule: { line: 6, members: [member('Session-Id', 7), member('Result-Code', 8)] },
      },
      interpreted(
        'Session-Id',
        9,
        { Messages: 'answers' },
        { kind: 'equals', reference: { root: 'request', path: ['Session-Id'] } },
      ),
      interpreted(
        'Result-Code',
        12,
        { Messages: 'answers' },
        {
          kind: 'present-if',
          conditions: [[{ path: ['Experimental-Result'], negated: true }]],
        },
      ),
      interpreted('Session-Id', 15, { Command: 'Capabilities-Exchange-Answer' }),
    ],
  };
  const found = constraintLines(doc, doc);
  assert.deepEqual(
    found.get(2).map(item => item.block.line),
    [15],
    "CEA's own block on Session-Id sets the one on every answer aside",
  );
  assert.deepEqual(
    found.get(3).map(item => item.block.line),
    [12],
  );
  assert.deepEqual(
    found.get(8).map(item => item.block.line),
    [12],
    "the <answer-message>'s Result-Code",
  );
  assert.equal(found.get(7), undefined, 'its Session-Id: the echo reads the request, which it answers any of');
  assert.deepEqual(blockContext(doc, doc.blocks[1]), { message: 'answers', anyAnswer: true });
  const [echo] = constraintBlocks(doc);
  assert.deepEqual(referenceContext(doc, echo.block, { root: 'request', path: ['Session-Id'] }), {
    message: 'requests',
  });
});

test('a block within a grouped AVP for one application says so where it is listed', () => {
  const block = { scope: { within: 'Supported-Features', application: 16777264 } };
  const names = id => (id === 16777264 ? '3GPP SWm' : String(id));
  assert.equal(
    scopeWords(block, String, names),
    'within Supported-Features, in 3GPP SWm messages, where it and every step down to it are listed, not where only * [ AVP ] admits one',
  );
  assert.equal(
    scopeWords(block),
    'within Supported-Features, in 16777264 messages, where it and every step down to it are listed, not where only * [ AVP ] admits one',
  );
  assert.equal(scopeQualifier(block, names), 'in 3GPP SWm messages');
  assert.equal(
    scopeQualifier({ scope: { within: 'Supported-Features' } }),
    undefined,
    'for every application: nothing',
  );
  assert.ok(holdsIn(block, { within: 'Supported-Features' }), 'a member line names no application');
  const [item] = constraintBlocks({
    lines: [line('x'), line('x'), line('x')],
    blocks: [interpreted('Feature-List-ID', 0, { Within: 'Supported-Features', 'Application-ID': '16777264' })],
  });
  assert.deepEqual(item.scope, { within: 'Supported-Features', application: 16777264 });
});

/** A Grouped AVP block of `name` at `at`, the AVP of `code`, printing `members` and `* [ AVP ]`. */
const grouped = (name, at, code, members, fields = {}) => ({
  type: 'Grouped AVP',
  name,
  section: '7.3',
  page: null,
  line: at,
  last: at + members.length + 2,
  fields: { Name: name, Section: '7.3', ...fields },
  avp: { code, vendor_id: null },
  rule: {
    line: at + 1,
    name,
    members: [...members, 'AVP'].map((member, index) => ({
      name: member,
      line: at + 2 + index,
      min: 0,
      max: member === 'AVP' ? null : 1,
      presence: 'optional',
    })),
  },
});
const within = (avp, at) => interpreted(avp, at, { Within: 'OC-OLR' });
const command = { type: 'Message', name: 'X-Request', line: 30, last: 31, fields: {}, section: '5', rule: null };
const lines = Array.from({ length: 40 }, (_, index) => line(`line ${index}`));

test("a grouped AVP's print holds the blocks within it of its bases, its origin and the extensions built on it, one hop, a nearer one's member setting the others aside", () => {
  const origin = documentOf(
    'rfc7683',
    ['rfc6733'],
    [grouped('OC-OLR', 0, 623, ['X']), within('X', 10), within('Z', 13)],
    lines,
  );
  const extension = documentOf(
    'rfc8581',
    ['rfc6733', 'rfc7683'],
    [grouped('OC-OLR', 0, 623, ['X', 'SourceID']), within('SourceID', 10), within('X', 13)],
    lines,
  );
  const application = documentOf(
    '29272-j60',
    ['rfc6733', 'rfc7683'],
    [grouped('OC-OLR', 0, 623, ['Y']), within('Y', 10), command],
    lines,
  );
  const reuser = {
    ...documentOf('32299-j00', ['rfc6733'], [grouped('OC-OLR', 0, 623, []), command], lines),
  };
  reuser.blocks.push({
    type: 'Reused AVPs',
    line: 20,
    last: 21,
    section: '7.1.0',
    fields: {},
    columns: ['Name', 'From'],
    rows: [{ name: 'OC-OLR', line: 21, cells: ['OC-OLR', 'RFC7683'] }],
  });
  reuser.lines[21] = {
    tokens: [
      { text: 'OC-OLR', avp: 'OC-OLR', target: { document: '32299-j00', section: '7.3' } },
      { text: ' ' },
      { text: 'RFC7683', target: { document: 'rfc7683', name: 'OC-OLR', section: '7.3' } },
      { text: '\n' },
    ],
  };
  const far = documentOf('rfc9999', ['rfc8581'], [grouped('OC-OLR', 0, 623, []), within('W', 10)], lines);
  const other = documentOf('rfc1111', ['rfc7683'], [grouped('OC-OLR', 0, 999, []), within('V', 10)], lines);
  const reprint = documentOf(
    'rfc2222',
    ['rfc7683'],
    [grouped('OC-OLR', 0, 623, [], { Reprints: 'RFC7683' }), within('U', 10)],
    lines,
  );
  const documents = [origin, extension, application, reuser, far, other, reprint];
  assert.deepEqual(kinWithin(documents), {
    // RFC 8581's SourceID, its X set aside by RFC 7683's own; the application's has a command, RFC 9999 is two hops
    // away, RFC 1111's is another AVP and RFC 2222's a reprint.
    rfc7683: { 'OC-OLR': [{ document: 'rfc8581', blocks: [10] }] },
    // RFC 7683's Z, its X set aside by RFC 8581's own, then RFC 9999's W, built on it and defining no command.
    rfc8581: {
      'OC-OLR': [
        { document: 'rfc7683', blocks: [13] },
        { document: 'rfc9999', blocks: [10] },
      ],
    },
    '29272-j60': { 'OC-OLR': [{ document: 'rfc7683', blocks: [10, 13] }] },
    '32299-j00': { 'OC-OLR': [{ document: 'rfc7683', blocks: [10, 13] }] },
    rfc9999: { 'OC-OLR': [{ document: 'rfc8581', blocks: [10, 13] }] },
  });
  const index = baseRuleIndex(documents, 3);
  assert.deepEqual(index.within, kinWithin(documents));
  assert.deepEqual(
    index.documents.rfc8581.blocks.map(block => block.line),
    [10, 13],
    'every block another document holds, once, in file order',
  );
  assert.deepEqual(Object.keys(index.documents.rfc8581.lines), ['10', '11', '12', '13', '14', '15']);
  assert.deepEqual(index.bases, {}, 'none holds a block on every answer');
  assert.deepEqual(kinHolding(index, 'rfc7683'), index.within.rfc7683);
  assert.deepEqual(kinHolding(undefined, 'rfc7683'), {});

  // In RFC 7683's print: SourceID, which only its * [ AVP ] admits, on that line, said as RFC 8581's.
  const bases = baseConstraints(index, 'rfc7683');
  assert.deepEqual(
    bases.map(item => [item.home.id, item.avp, item.scope.within]),
    [['rfc8581', 'SourceID', 'OC-OLR']],
  );
  assert.deepEqual(
    groupedConstraints(origin, 'OC-OLR', new Set(['X', 'AVP']), bases).map(item => [item.home?.id, item.avp]),
    [
      [undefined, 'Z'],
      ['rfc8581', 'SourceID'],
    ],
    "the document's own first",
  );
  const marked = constraintLines(origin, origin, bases);
  assert.deepEqual(
    marked.get(3).map(item => [item.home?.id, item.avp]),
    [
      [undefined, 'Z'],
      ['rfc8581', 'SourceID'],
    ],
    'the * [ AVP ] line',
  );
  assert.deepEqual(
    marked.get(2).map(item => item.avp),
    ['X'],
    "a member it prints: its own block, the extension's set aside",
  );
  const names = { label: id => id.toUpperCase().replace('RFC', 'RFC '), application: String };
  assert.deepEqual(markTitle(origin, origin, 3, marked.get(3), names), [
    'From the prose of section 6.6:',
    '• Z: never sent in OC-OLR',
    'From RFC 8581 section 6.6:',
    '• SourceID: never sent in OC-OLR',
    'Click for the rules and their quotes.',
  ]);
  // In the application's: RFC 7683's X and Z, each on its line.
  const appBases = baseConstraints(index, '29272-j60');
  assert.deepEqual(
    constraintsFor(application, 'Z', { within: 'OC-OLR' }, appBases).map(item => item.home?.id),
    ['rfc7683'],
  );
  assert.deepEqual(
    constraintsFor(application, 'Y', { within: 'OC-OLR' }, appBases).map(item => item.home?.id),
    [undefined],
  );
  assert.deepEqual(constraintsFor(application, 'Z', { within: 'Other' }, appBases), [], 'within that AVP alone');
  assert.deepEqual(
    kinConstraints(index, 'rfc7683', 'OC-OLR').map(item => item.avp),
    ['SourceID'],
    "what a document reading RFC 7683's OC-OLR reads with RFC 7683's own",
  );
  assert.deepEqual(kinConstraints(index, 'rfc7683', 'Other'), []);
});

test("TS 29.273's MIP6-Agent-Info holds RFC 5447's MIP-Home-Agent-Address block, and its Subscription-Id RFC 4006's", async () => {
  const doc = { ...(await readFixture('documents/29273-j20.json')), id: '29273-j20' };
  const index = await readFixture('../base-rules.json');
  assert.deepEqual(Object.keys(kinHolding(index, doc.id)).toSorted(), ['MIP6-Agent-Info', 'Subscription-Id']);
  const bases = baseConstraints(index, doc.id);
  const lines = constraintLines(doc, doc, bases);
  const agent = doc.blocks.find(block => block.type === 'Grouped AVP' && block.name === 'MIP6-Agent-Info');
  const address = agent.rule.members.find(member => member.name === 'MIP-Home-Agent-Address').line;
  assert.deepEqual(
    lines.get(address).map(item => [item.home?.id, item.block.section, item.scope.within]),
    [['rfc5447', '4.2.2', 'MIP6-Agent-Info']],
  );
  const names = { label: id => (id === 'rfc5447' ? 'RFC 5447' : id), application: String };
  assert.deepEqual(markTitle(doc, doc, address, lines.get(address), names), [
    'From RFC 5447 section 4.2.2:',
    '• IPv4 or IPv6 address',
    'Click for the rules and their quotes.',
  ]);
  const subscription = doc.blocks.find(block => block.type === 'Grouped AVP' && block.name === 'Subscription-Id');
  const data = subscription.rule.members.find(member => member.name === 'Subscription-Id-Data').line;
  assert.ok(
    lines.get(data).some(item => item.home?.id === 'rfc4006' && item.block.section === '8.47'),
    lines
      .get(data)
      .map(item => item.block.section)
      .join(', '),
  );
});

/**
 * A procedures document's block at `at` on `avp` in `command`, which another document prints at `section`
 * (`command_target`), as TS 29.228's on TS 29.229's Cx commands.
 */
const companion = (avp, at, command, section, rule) => ({
  ...interpreted(avp, at, { Command: command }, rule),
  command_target: { document: '29229-j10', section },
});

test("a procedures document's blocks on another's command hold there as its own, setting a base's block on every answer aside", () => {
  const holding = [
    line('; Type: Interpreted Constraints'),
    line('> All Diameter answer messages … MUST include either one Result-Code AVP or one Experimental-Result AVP.'),
    line('    present-if not Experimental-Result'),
  ];
  const base = documentOf(
    'rfc6733',
    [],
    [
      interpreted('Result-Code', 1, { Messages: 'answers' }, { kind: 'present-if', conditions: [[{ path: ['X'] }]] }),
      interpreted('Proxy-Info', 4, { Messages: 'answers' }, { kind: 'absent' }),
    ],
    [...holding, ...holding],
  );
  const uaa = {
    type: 'Message',
    name: 'User-Authorization-Answer',
    abbreviation: 'UAA',
    line: 30,
    last: 34,
    section: '6.1.2',
    fields: {},
    command: { request: false, application_id: 16777216 },
    rule: {
      line: 31,
      name: 'User-Authorization-Answer',
      members: ['Result-Code', 'Server-Name', 'AVP'].map((name, index) => ({
        name,
        line: 32 + index,
        min: 0,
        max: name === 'AVP' ? null : 1,
        presence: 'optional',
      })),
    },
    // Lines 10 and 13 are the companion's on UAA; line 19 another document's, which the set lacks.
    constrained_by: [
      { document: '29228-j20', section: '6.1.1.1', name: 'Result-Code', line: 10 },
      { document: '29228-j20', section: '6.1.1.1', name: 'Origin-State-Id', line: 13 },
      { document: '29228-j20', section: '6.1.1.1', name: 'Result-Code', line: 10 },
      { document: '29999-j00', section: '1', name: 'Server-Name', line: 19 },
    ],
  };
  const protocol = documentOf('29229-j10', ['rfc6733'], [uaa], lines);
  const procedures = documentOf(
    '29228-j20',
    [],
    [
      companion('Result-Code', 10, 'User-Authorization-Answer', '6.1.2', {
        kind: 'present-if',
        conditions: [[{ path: ['Server-Name'] }]],
      }),
      companion('Origin-State-Id', 13, 'User-Authorization-Answer', '6.1.2', { kind: 'absent' }),
      // A block whose tables reach no one print: no command_target, and no Message block names it.
      interpreted('Server-Name', 16, { Command: 'User-Authorization-Answer' }),
    ],
    lines,
  );
  const documents = [base, protocol, procedures];
  assert.deepEqual(companionBlocks(documents), { '29229-j10': [{ document: '29228-j20', blocks: [10, 13] }] });
  const index = baseRuleIndex(documents, 3);
  assert.deepEqual(index.companions, companionBlocks(documents));
  assert.deepEqual(companionsHolding(index, '29229-j10'), index.companions['29229-j10']);
  assert.deepEqual(companionsHolding(undefined, '29229-j10'), []);
  assert.deepEqual(
    index.documents['29228-j20'].blocks.map(block => block.line),
    [10, 13],
    'with their lines, as a base document is held',
  );
  assert.deepEqual(Object.keys(index.documents['29228-j20'].lines), ['10', '11', '12', '13', '14', '15']);

  const bases = baseConstraints(index, '29229-j10');
  assert.deepEqual(
    bases.map(item => [item.home.id, item.avp, isCompanion(item)]),
    [
      ['29228-j20', 'Result-Code', true],
      ['29228-j20', 'Origin-State-Id', true],
      ['rfc6733', 'Result-Code', false],
      ['rfc6733', 'Proxy-Info', false],
    ],
    'the companions first, then the bases',
  );
  assert.deepEqual(bases[0].scope, {
    command: 'User-Authorization-Answer',
    commandTarget: { document: '29229-j10', section: '6.1.2' },
    print: { name: 'User-Authorization-Answer', section: '6.1.2', document: '29229-j10' },
  });
  const answer = blockContext(protocol, uaa);
  assert.deepEqual(
    constraintsFor(protocol, 'Result-Code', answer, bases).map(item => [item.home.id, item.block.line]),
    [['29228-j20', 10]],
    "the companion's block counts as the command's own: RFC 6733's on every answer is set aside",
  );
  assert.deepEqual(
    constraintsFor(
      protocol,
      'Result-Code',
      answer,
      bases.filter(item => !isCompanion(item)),
    ).map(item => item.home.id),
    ['rfc6733'],
    'without it, RFC 6733 holds',
  );
  assert.deepEqual(
    constraintsFor(protocol, 'Result-Code', { ...answer, command: { ...answer.command, section: '6.1.9' } }, bases).map(
      item => item.home.id,
    ),
    ['rfc6733'],
    'on another print of the command, its section not the one the block holds on, it does not hold',
  );
  assert.deepEqual(
    commandConstraints(protocol, answer, new Set(['Result-Code', 'Server-Name', 'AVP']), bases).map(item => [
      item.home.id,
      item.avp,
    ]),
    [
      ['29228-j20', 'Origin-State-Id'],
      ['rfc6733', 'Proxy-Info'],
    ],
    'on the * [ AVP ] line, its own first',
  );
  assert.deepEqual(
    readersFor(protocol, 'Server-Name', answer, bases).map(item => [item.home?.id, item.avp]),
    [['29228-j20', 'Result-Code']],
    "a member its rules read lists them as the command's own",
  );
  const marked = constraintLines(protocol, protocol, bases);
  const names = { label: id => ({ '29228-j20': 'TS 29.228', rfc6733: 'RFC 6733' })[id] ?? id, application: String };
  assert.deepEqual(markTitle(protocol, protocol, 32, marked.get(32), names), [
    'From TS 29.228 section 6.6:',
    '• present if Server-Name is present',
    'Click for the rules and their quotes.',
  ]);
  assert.deepEqual(markTitle(protocol, protocol, 34, marked.get(34), names), [
    'From TS 29.228 section 6.6:',
    '• Origin-State-Id: never sent in UAA',
    everyAnswer('RFC 6733', '6.6'),
    '• Proxy-Info: never sent in these answers',
    'Click for the rules and their quotes.',
  ]);
  assert.deepEqual(baseConstraints(index, '29228-j20'), [], 'the companion holds none of its own in others');
});

test("TS 29.328's blocks on TS 29.329's commands hold there, as base-rules.json holds them", async () => {
  const doc = { ...(await readFixture('documents/29329-j10.json')), id: '29329-j10' };
  const index = await readFixture('../base-rules.json');
  assert.deepEqual(
    companionsHolding(index, doc.id).map(held => held.document),
    ['29328-j20'],
  );
  const bases = baseConstraints(index, doc.id);
  const udr = doc.blocks.find(block => block.type === 'Message' && block.abbreviation === 'UDR');
  const server = udr.rule.members.find(member => member.name === 'Server-Name').line;
  const lines = constraintLines(doc, doc, bases);
  assert.deepEqual(
    lines.get(server).map(item => [item.home?.id, item.block.section, item.scope.commandTarget]),
    [
      ['29328-j20', '6.1.1', { document: '29329-j10', section: '6.1.1' }],
      ['29328-j20', '6.1.1.1', { document: '29329-j10', section: '6.1.1' }],
      ['29328-j20', '7.6', { document: '29329-j10', section: '6.1.1' }],
    ],
  );
  const names = { label: id => (id === '29328-j20' ? 'TS 29.328' : id), application: String };
  assert.deepEqual(markTitle(doc, doc, server, lines.get(server), names), [
    'From TS 29.328 section 6.1.1:',
    '• absent if no Data-Reference is one of InitialFilterCriteria, DSAI',
    'From TS 29.328 section 6.1.1.1:',
    '• present if any Data-Reference is InitialFilterCriteria\n  Partly read: the quote says more',
    'From TS 29.328 section 7.6:',
    '• present if any Data-Reference is DSAI',
    'Click for the rules and their quotes.',
  ]);
  const uda = doc.blocks.find(block => block.type === 'Message' && block.abbreviation === 'UDA');
  assert.ok(
    !constraintLines(doc, doc, bases)
      .get(uda.rule.members.find(member => member.name === 'Server-Name')?.line ?? -1)
      ?.some(
        item =>
          item.block.section === '6.1.1.1' && item.avp === 'Server-Name' && item.scope.command === 'User-Data-Request',
      ),
    "UDR's blocks hold in UDR alone",
  );
});

test('a block within a grouped AVP for one application is not held in the print of a document printing none of its commands', () => {
  const messageOf = application => ({
    type: 'Message',
    name: 'X-Request',
    line: 30,
    last: 31,
    fields: {},
    section: '5',
    rule: null,
    command: { request: true, application_id: application },
  });
  const origin = documentOf(
    '29229-j10',
    [],
    [
      grouped('OC-OLR', 0, 623, []),
      interpreted('A', 10, { Within: 'OC-OLR', 'Application-ID': '16777216' }),
      within('B', 13),
      messageOf(16777216),
    ],
    lines,
  );
  const reuse = (id, application) => {
    const doc = documentOf(id, [], [grouped('OC-OLR', 0, 623, []), messageOf(application)], lines);
    doc.blocks.push({
      type: 'Reused AVPs',
      line: 20,
      last: 21,
      section: '7.1.0',
      fields: {},
      columns: ['Name', 'From'],
      rows: [{ name: 'OC-OLR', line: 21, cells: ['OC-OLR', 'TS29.229'] }],
    });
    doc.lines[21] = {
      tokens: [
        { text: 'OC-OLR', avp: 'OC-OLR', target: { document: id, section: '7.3' } },
        { text: ' ' },
        { text: 'TS29.229', target: { document: '29229-j10', name: 'OC-OLR', section: '7.3' } },
        { text: '\n' },
      ],
    };
    return doc;
  };
  const swx = reuse('29273-j20', 16777265);
  const cx = reuse('ts183033-010200', 16777216);
  const found = kinWithin([origin, swx, cx]);
  assert.deepEqual(
    found['29273-j20'],
    { 'OC-OLR': [{ document: '29229-j10', blocks: [13] }] },
    "not Cx's in SWx's print",
  );
  assert.deepEqual(
    found['ts183033-010200'],
    { 'OC-OLR': [{ document: '29229-j10', blocks: [10, 13] }] },
    "Cx's in Cx's",
  );
});
