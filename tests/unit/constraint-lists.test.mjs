// Interpreted Constraints: a condition's `in` list, a rule wrapped over lines, the AVPs a command never sends said
// together, and the Session-Id codec.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  alternativesOf,
  constraintBlocks,
  constraintLines,
  interpretedLines,
  listWords,
  markConstraints,
  markTitle,
  onlyAbsent,
  partialLine,
  partlyRead,
  groupedAbsent,
  quoteLines,
  ruleLines,
  ruleLineText,
  ruleNote,
  rulePieces,
  ruleWords,
} from '../../src/constraints.ts';
import { shortCheck } from '../../src/popup/constraints.tsx';
import { clauseAndParents } from '../../src/quote-text.ts';
import { codecs } from '../../src/text/rules.ts';

const words = (rule, printed = '') => ruleWords({ line: 0, ...rule }, printed);
const codes = Array.from({ length: 14 }, (_, index) => `CODE_${index + 1}`);
const on = (path, values, more = {}) => ({ path, values, ...more });

test('a condition holding one of a list is said with the list, a long one cut after its first value in a title', () => {
  assert.equal(
    words({ kind: 'absent-if', conditions: [[on(['Experimental-Result', 'Experimental-Result-Code'], codes)]] }),
    'absent if any Experimental-Result-Code in Experimental-Result is one of CODE_1, … (14 values)',
  );
  assert.equal(
    words({ kind: 'requires', conditions: [[on(['Result-Code'], ['DIAMETER_SUCCESS', 'DIAMETER_MULTI_ROUND_AUTH'])]] }),
    'present only if any Result-Code is one of DIAMETER_SUCCESS, DIAMETER_MULTI_ROUND_AUTH',
  );
  assert.equal(
    words({ kind: 'present-if', conditions: [[on(['Result-Code'], ['A', 'B', 'C', 'D'])]] }),
    'present if any Result-Code is one of A, B, C, D',
    'four are said whole: cutting one would save nothing',
  );
  assert.equal(
    words({
      kind: 'present-if',
      conditions: [[on(['Result-Code'], ['DIAMETER_SUCCESS', 2001, { low: 5000, high: 5999 }])]],
    }),
    'present if any Result-Code is one of DIAMETER_SUCCESS, 2001, 5000 to 5999',
    'a number and a range of numbers',
  );
  assert.equal(
    words({ kind: 'excludes', conditions: [[on(['Result-Code'], ['A', 'B'], { negated: true })]] }),
    'never present if no Result-Code is one of A, B',
  );
  assert.equal(words({ kind: 'present-if', conditions: [[on(['X'], ['A'])]] }), 'present if any X is A');
  assert.equal(
    words({ kind: 'present-if', conditions: [[on(['X'], ['A'], { negated: true })]] }),
    'present if no X is A',
  );
  assert.equal(
    words({ kind: 'present-if', conditions: [[on(['X'], ['16', 17], { root: 'request' })]] }),
    'present if any X in the request is one of “16”, 17',
    'a name of digits only quoted, as a single value is',
  );
  assert.equal(
    words({ kind: 'present-if', conditions: [[on(['A'], ['X', 'Y']), { path: ['B'] }], [{ path: ['C'], value: 1 }]] }),
    'present if any A is one of X, Y and B is present, or any C is 1',
  );
  assert.equal(
    words({
      kind: 'values',
      values: [1],
      conditions: [[on(['Monitoring-Type'], ['UE_REACHABILITY', 'LOCATION_REPORTING'])]],
    }),
    'is 1 if any Monitoring-Type is one of UE_REACHABILITY, LOCATION_REPORTING',
  );
  assert.equal(listWords(['A', 'B', 'C', 'D', 'E']), 'A, … (5 values)');
  assert.equal(
    words({ kind: 'present-if', conditions: [[{ path: ['X'], value: 3, values: [] }]] }),
    'present if any X is 3',
    'an empty list is a test of another kind',
  );
});

test('a list is a piece of its own, which a popup folds after its first few', () => {
  assert.deepEqual(
    rulePieces(
      { kind: 'absent-if', line: 0, conditions: [[on(['Experimental-Result', 'Experimental-Result-Code'], codes)]] },
      '',
    ),
    ['absent if ', 'any Experimental-Result-Code in Experimental-Result is one of ', { values: codes }],
  );
  assert.deepEqual(
    rulePieces({ kind: 'values', line: 0, values: [1, 2], conditions: [[on(['A'], [{ low: 1, high: 3 }, 7])]] }, ''),
    ['is one of 1, 2 if ', 'any A is one of ', { values: ['1 to 3', '7'] }],
  );
  assert.deepEqual(rulePieces({ kind: 'length', line: 0, unit: 'octets', low: 3, high: 3 }, ''), ['3 octets']);
});

test('a list of a shape the site does not know makes the rule said as the file prints it, never thrown on', () => {
  const printed = '    present-if X in A, B';
  for (const condition of [
    { path: ['X'], values: 'A' },
    { path: ['X'], values: ['A'], value: 'B' },
    { path: ['X'], values: ['A'], bit: 1 },
    { path: ['X'], values: [{ low: 1, high: 'x' }] },
    { path: ['X'], values: [{ text: 'a', hex: '61' }] },
    { path: ['X'], values: [{ text: 1 }] },
    { path: ['X'], values: [{ low: 1, high: 2, step: 1 }] },
    { path: ['X'], values: [null] },
    { path: ['X'], values: [['A']] },
  ]) {
    const rule = { kind: 'present-if', line: 0, conditions: [[condition]] };
    assert.equal(alternativesOf(rule), undefined, JSON.stringify(condition));
    assert.equal(ruleWords(rule, printed), printed.trim(), JSON.stringify(condition));
  }
});

/** A file of one Interpreted Constraints block on C, its rule wrapped over three lines, and a one-line rule after it. */
function wrapped() {
  const text = [
    '; Type: Interpreted Constraints\n',
    '; AVP: C\n',
    '> A quote of it.\n',
    '    absent-if A in X,\n',
    '        Y,\n',
    '        Z and B = Q\n',
    '    length 3\n',
    '\n',
  ];
  const rule = {
    kind: 'absent-if',
    line: 3,
    conditions: [
      [
        { path: ['A'], values: ['X', 'Y', 'Z'] },
        { path: ['B'], value: 'Q' },
      ],
    ],
  };
  return {
    id: 'doc',
    lines: text.map(line => ({ section: '1', tokens: [{ text: line }] })),
    blocks: [
      {
        type: 'Interpreted Constraints',
        interpreted: true,
        name: 'C',
        fields: { AVP: 'C', Section: '1' },
        section: '1',
        page: 1,
        line: 0,
        last: 6,
        readings: [
          {
            quotes: [{ line: 2, text: 'A quote of it.' }],
            rules: [rule, { kind: 'length', line: 6, low: 3, high: 3 }],
          },
        ],
      },
    ],
  };
}

test('a rule the formatter wrapped is read over all its lines, from the first, which the export names', () => {
  const file = wrapped();
  const [rule, length] = file.blocks[0].readings[0].rules;
  assert.deepEqual(ruleLines(file, rule), [3, 4, 5]);
  assert.deepEqual(ruleLines(file, length), [6], 'a rule of one line');
  assert.equal(ruleLineText(file, rule), '    absent-if A in X, Y, Z and B = Q');
  const kinds = interpretedLines(file);
  assert.deepEqual(
    [3, 4, 5, 6].map(line => kinds.get(line)),
    ['rule', 'rule', 'rule', 'rule'],
  );
  assert.equal(kinds.get(2), 'quote');
  markConstraints(file);
  const named = line => file.lines[line].tokens.filter(token => token.avp).map(token => token.text);
  assert.deepEqual(
    [named(3), named(4), named(5)],
    [['A'], [], ['B']],
    "each path where its line prints it, B's after the list",
  );
  assert.equal(file.lines[5].tokens.map(token => token.text).join(''), '        Z and B = Q\n', 'the text as it was');
});

/**
 * A file printing CER, whose * [ AVP ] admits the AVPs `absent` names, each never sent in it, those `partial` names read
 * partly, and one rule of another kind.
 */
function command(absent, partial = []) {
  const text = ['<CER> ::= < Diameter Header: 257, REQ >\n', '  { Origin-Host }\n', '* [ AVP ]\n', '\n'];
  const blocks = [
    {
      type: 'Message',
      name: 'Capabilities-Exchange-Request',
      abbreviation: 'CER',
      fields: {},
      section: '5.3.1',
      page: 1,
      line: 0,
      last: 2,
      command: { application_id: 0, request: true },
      rule: {
        name: 'Capabilities-Exchange-Request',
        line: 0,
        members: [
          { name: 'Origin-Host', line: 1 },
          { name: 'AVP', line: 2 },
        ],
      },
    },
  ];
  const add = (avp, kind) => {
    const line = text.length;
    const partly = partial.includes(avp);
    text.push('; Type: Interpreted Constraints\n', `; AVP: ${avp}\n`, '; Command: Capabilities-Exchange-Request\n');
    text.push('> 0 The AVP MUST NOT be present in the message.\n', `    ${kind}\n`);
    if (partly) text.push('    partial\n');
    text.push('\n');
    blocks.push({
      type: 'Interpreted Constraints',
      interpreted: true,
      name: avp,
      // An RFC's block: no ; Versions:.
      fields: { AVP: avp, Command: 'Capabilities-Exchange-Request', Section: '10.1', Page: '133' },
      section: '10.1',
      page: 133,
      line,
      last: line + (partly ? 5 : 4),
      readings: [
        {
          quotes: [{ line: line + 3, text: '0 The AVP MUST NOT be present in the message.' }],
          rules: [{ kind, line: line + 4 }],
          ...(partly ? { partial: true } : {}),
        },
      ],
    });
  };
  for (const avp of absent) add(avp, 'absent');
  add('Host-IP-Address', 'text-only');
  return { id: 'rfc', lines: text.map(line => ({ section: '5.3.1', tokens: [{ text: line }] })), blocks };
}

test("many AVPs never sent in a command are one line of the ¶'s title on its * [ AVP ] line, a few each their own", () => {
  const many = command(['Acct-Interim-Interval', 'Destination-Host', 'Destination-Realm', 'Session-Id']);
  const lines = constraintLines(many, many);
  assert.equal(lines.get(2).length, 5);
  assert.deepEqual(markTitle(many, many, 2, lines.get(2)), [
    'From the prose of section 10.1:',
    '• never sent in CER: Acct-Interim-Interval, Destination-Host, Destination-Realm, Session-Id',
    '• Host-IP-Address: not checked: “0 The AVP MUST NOT be present in the message.”',
    'Click for the rules and their quotes.',
  ]);
  const few = command(['Destination-Host', 'Destination-Realm']);
  const said = markTitle(few, few, 2, constraintLines(few, few).get(2));
  assert.ok(said.includes('• Destination-Host: never sent in CER'), said.join('\n'));
  assert.ok(said.includes('• Destination-Realm: never sent in CER'), said.join('\n'));
  assert.deepEqual(
    lines.get(2).map(onlyAbsent),
    [true, true, true, true, false],
    'a block saying only that is absent, a text-only one not',
  );
  assert.equal(onlyAbsent({ block: { readings: [] } }), false, 'nor one saying nothing');
});

test('a reading whose quote says more than its rules check says so under them, on a line of its own, never grouped', () => {
  const file = command(
    ['Acct-Interim-Interval', 'Destination-Host', 'Destination-Realm', 'Session-Id'],
    ['Session-Id'],
  );
  const lines = constraintLines(file, file);
  assert.deepEqual(markTitle(file, file, 2, lines.get(2)), [
    'From the prose of section 10.1:',
    '• never sent in CER: Acct-Interim-Interval, Destination-Host, Destination-Realm',
    '• Session-Id: never sent in CER\n  Partly read: the quote says more',
    '• Host-IP-Address: not checked: “0 The AVP MUST NOT be present in the message.”',
    'Click for the rules and their quotes.',
  ]);
  assert.deepEqual(lines.get(2).map(onlyAbsent), [true, true, true, true, false], 'it says only that still');
  assert.deepEqual(lines.get(2).map(partlyRead), [false, false, false, true, false]);
  assert.deepEqual(lines.get(2).map(groupedAbsent), [true, true, true, false, false], 'but is said on its own');
  const session = file.blocks.find(block => block.name === 'Session-Id');
  assert.equal(partialLine(file, session.readings[0]), session.last, 'its partial line, after its rule');
  assert.equal(interpretedLines(file).get(session.last), 'rule', 'which reads as a rule does');
});

/**
 * A block on C: a quote wrapped over two `> ` lines, a bare `>`, a quote of one line, a rule and `partial`; then a second
 * reading of one quote and one rule. The second line of the first quote names B, which the export links.
 */
function quoted() {
  const text = [
    '; Type: Interpreted Constraints\n',
    '; AVP: C\n',
    '> The C AVP shall be present when the A AVP is present, and it shall carry\n',
    '> what the B AVP names.\n',
    '>\n',
    '> Another sentence.\n',
    '    requires A\n',
    '    partial\n',
    '> A third.\n',
    '    length 3\n',
    '\n',
  ];
  const lines = text.map(line => ({ section: '1', tokens: [{ text: line }] }));
  lines[3].tokens = [
    { text: '> what the ' },
    { text: 'B', avp: 'B', target: { document: 'doc', section: '2' } },
    { text: ' AVP names.\n' },
  ];
  return {
    id: 'doc',
    lines,
    blocks: [
      {
        type: 'Interpreted Constraints',
        interpreted: true,
        name: 'C',
        fields: { AVP: 'C', Section: '1' },
        section: '1',
        page: 1,
        line: 0,
        last: 9,
        readings: [
          {
            quotes: [
              {
                line: 2,
                text: 'The C AVP shall be present when the A AVP is present, and it shall carry what the B AVP names.',
              },
              { line: 5, text: 'Another sentence.' },
            ],
            rules: [{ kind: 'requires', line: 6, conditions: [[{ path: ['A'] }]] }],
            partial: true,
          },
          { quotes: [{ line: 8, text: 'A third.' }], rules: [{ kind: 'length', line: 9, low: 3, high: 3 }] },
        ],
      },
    ],
  };
}

test('a quote wrapped over `> ` lines is read over all of them, from the first, which the export names', () => {
  const file = quoted();
  const [first, second] = file.blocks[0].readings;
  assert.deepEqual(quoteLines(file, first.quotes[0]), [2, 3], 'up to the bare > opening the next');
  assert.deepEqual(quoteLines(file, first.quotes[1]), [5], 'up to the rule');
  assert.deepEqual(quoteLines(file, second.quotes[0]), [8]);
  assert.equal(partialLine(file, first), 7);
  assert.equal(partialLine(file, second), undefined, 'a reading not partly read has none');
  const kinds = interpretedLines(file);
  assert.deepEqual(
    [2, 3, 4, 5, 6, 7, 8, 9].map(line => kinds.get(line)),
    ['quote', 'quote', 'quote', 'quote', 'rule', 'rule', 'quote', 'rule'],
    'each line of a quote, the bare > between two, and partial as a rule',
  );
  assert.equal(kinds.get(0), 'interpreted');
  markConstraints(file);
  assert.deepEqual(
    file.lines[3].tokens.map(token => Object.keys(token)),
    [['text'], ['text'], ['text']],
    'a name in a quote is the sentence’s word, no link',
  );
  assert.equal(
    file.lines[3].tokens.map(token => token.text).join(''),
    '> what the B AVP names.\n',
    'the text as it was',
  );
  assert.deepEqual(
    file.lines[6].tokens.filter(token => token.avp).map(token => token.text),
    ['A'],
    'a name on a rule still is',
  );
  const title = markTitle(file, file, 0, constraintBlocks(file));
  assert.ok(title.includes('• present only if A is present\n  Partly read: the quote says more'), title.join('\n'));
  assert.ok(title.includes('• 3 octets'), 'the other reading is read whole');
});

test('a quote is looked for in its clause, then in each clause containing it', () => {
  assert.deepEqual(clauseAndParents('10.1'), ['10.1', '10']);
  assert.deepEqual(clauseAndParents('A.1.2'), ['A.1.2', 'A.1', 'A']);
  assert.deepEqual(clauseAndParents('5'), ['5']);
  assert.deepEqual(clauseAndParents(''), []);
});

test("RFC 6733's Session-Id layout is a codec of its own, in words and with its layout for a title", () => {
  assert.equal(words({ kind: 'encoding', codec: 'session-id' }), codecs['session-id'].words);
  assert.match(words({ kind: 'encoding', codec: 'session-id' }), /DiameterIdentity first/);
  assert.match(
    ruleNote({ kind: 'encoding', codec: 'session-id', line: 0 }),
    /^The sender's DiameterIdentity, then ";" and more text \(RFC 6733 section 8\.8\)\.$/,
  );
});

test("an element's check is said in a few words beside its rule, a text template's by its fields or its template alone", () => {
  const entry = (check, depth = 'full') => ({ check, depth });
  assert.equal(shortCheck(entry('7 octets; octet 1 (spare) 0000')), '7 octets');
  assert.equal(shortCheck(entry('an integer 0 to 255')), 'an integer 0 to 255');
  // TS 29.061 clause 16.4.7.2's NSAPI, and clause 17.7.12's RAI, its MNC a field of two widths.
  assert.equal(
    shortCheck(entry('<NSAPI> (NSAPI 1 hexadecimal digits), in any case')),
    '<NSAPI> (NSAPI 1 hexadecimal digits)',
  );
  assert.equal(
    shortCheck(
      entry(
        '<MCC><MNC><LAC><RAC> (MCC 3 digits, MNC 2 or 3 digits, LAC 4 hexadecimal digits, RAC 2 hexadecimal digits), in any case',
      ),
    ),
    '<MCC><MNC><LAC><RAC>',
  );
  assert.equal(shortCheck(entry('nothing checked', 'none')), undefined);
  assert.equal(
    shortCheck(entry('a 32-bit charging identifier: every value of the Unsigned32')),
    undefined,
    'a sentence',
  );
});
