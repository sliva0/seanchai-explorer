// Interpreted Constraints: the rule kinds and forms of the rule language's later grammar, each said in words: a value
// rule's conditions, `members total`, the relations, `flag`, octet literals, open ranges, the checked message's header
// and top level, `count(PATH)`, instance selectors; and the scopes a block may name, a path within a command, an
// application alone and `; Holds: format`.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  alternativesOf,
  constraintBlocks,
  holdsIn,
  markConstraints,
  markTitle,
  readsRequest,
  referenceOf,
  ruleReferences,
  ruleWords,
  scopeOf,
  scopeQualifier,
  scopeWords,
} from '../../src/constraints.ts';

const words = (rule, printed = '') => ruleWords({ line: 0, ...rule }, printed);
const when = (path, more = {}) => [[{ path, ...more }]];

test('a value rule after if holds where its conditions do, and says so', () => {
  const variable = when(['Variable-Part-Type'], { value: 0 });
  assert.equal(
    words({ kind: 'length', unit: 'digits', low: 1, high: 10, conditions: variable }),
    '1 to 10 digits if Variable-Part-Type is 0',
  );
  assert.equal(words({ kind: 'range', low: 0, high: 32, conditions: variable }), '0 to 32 if Variable-Part-Type is 0');
  assert.equal(words({ kind: 'exclude', values: [0], conditions: variable }), 'not 0 if Variable-Part-Type is 0');
  assert.equal(
    words({
      kind: 'encoding',
      codec: 'digits',
      conditions: when(['Variable-Part-Type'], { values: [{ low: 0, high: 4 }] }),
    }),
    'decimal digits as text if Variable-Part-Type is 0 to 4',
  );
  assert.equal(
    words({ kind: 'bits', relation: 'set', bits: [0], conditions: [[{ root: '@header', path: ['R'] }]] }),
    "bit 0 set if the message's R (Request) flag is set",
  );
  assert.equal(
    words({
      kind: 'equals',
      reference: { root: 'request', path: ['User-Name'] },
      conditions: when(['Result-Code'], { value: 'DIAMETER_SUCCESS' }),
    }),
    "holds the same value as the request's User-Name if Result-Code is DIAMETER_SUCCESS",
  );
  assert.equal(
    words({
      kind: 'encoding',
      codec: 'mac-address-any-case',
      conditions: when(['User-Equipment-Info-Type'], { value: 'MAC' }),
    }),
    'MAC address as text, either case (00-10-a4-23-19-c0) if User-Equipment-Info-Type is MAC',
  );
});

test('members total counts every member of each instance, and the relations compare with the value they name', () => {
  assert.equal(words({ kind: 'members-total', low: 1, high: 1 }), 'holds exactly one member in all');
  assert.equal(words({ kind: 'members-total', low: 1 }), 'holds at least one member in all');
  assert.equal(words({ kind: 'members-total', low: 0, high: 0 }), 'holds no members');
  assert.equal(words({ kind: 'members-total', low: 1, high: 3 }), 'holds 1 to 3 members in all');
  assert.equal(words({ kind: 'members-total', low: 0, high: 2 }), 'holds at most 2 members in all');
  assert.equal(
    words({ kind: 'members-total', low: 1, high: 1, conditions: when(['A'], { value: 'X' }) }),
    'holds exactly one member in all if A is X',
  );
  const target = { root: 'request', path: ['SIP-Number-Auth-Items'] };
  assert.equal(words({ kind: 'at-most', reference: target }), "is at most the request's SIP-Number-Auth-Items");
  assert.equal(words({ kind: 'at-least', reference: target }), "is at least the request's SIP-Number-Auth-Items");
  assert.equal(words({ kind: 'below', reference: target }), "is below the request's SIP-Number-Auth-Items");
  assert.equal(
    words({
      kind: 'differs',
      reference: { root: null, path: ['Called-Party-Address'] },
      conditions: [[{ root: '@message', path: ['Service-Information', 'VCS-Information'], negated: true }]],
    }),
    "differs from Called-Party-Address if VCS-Information in the message's Service-Information is absent",
  );
  assert.equal(
    words({ kind: 'equals', reference: { root: null, path: ['SIP-Auth-Data-Item'], count: true } }),
    'holds the same value as the number of SIP-Auth-Data-Item instances',
  );
  assert.equal(
    words({ kind: 'equals', reference: { root: '@header', path: ['Command-Code'] } }),
    "holds the same value as the message's Command-Code",
  );
});

test('a flag rule says the M flag, deep of every AVP inside it too, and where it holds', () => {
  assert.equal(words({ kind: 'flag', avp_flag: 'M', relation: 'clear' }), 'M flag clear');
  assert.equal(
    words({ kind: 'flag', avp_flag: 'M', relation: 'set', deep: true }),
    'M flag set, and on every AVP inside it',
  );
  assert.equal(
    words({
      kind: 'flag',
      avp_flag: 'M',
      relation: 'clear',
      conditions: [
        [
          { path: ['CC-Request-Type'], value: 'INITIAL_REQUEST' },
          { root: 'request', path: ['Supported-Features'] },
        ],
      ],
    }),
    "M flag clear if CC-Request-Type is INITIAL_REQUEST and the request's Supported-Features is present",
  );
  const printed = '    flag P set';
  assert.equal(words({ kind: 'flag', avp_flag: 'P', relation: 'set' }, printed), printed.trim(), 'no other flag');
});

test('a values rule may hold always, and a list hold octet literals and open ranges', () => {
  assert.equal(
    words({ kind: 'values', values: [{ text: 'EAP-AKA' }, { text: "EAP-AKA'" }] }),
    "is one of “EAP-AKA”, “EAP-AKA'”",
  );
  assert.equal(words({ kind: 'values', values: [{ text: 'flus', starts: true }] }), 'is text starting with “flus”');
  assert.equal(
    words({ kind: 'exclude', values: [{ text: 'urn:service:', starts: true }] }),
    'not text starting with “urn:service:”',
  );
  assert.equal(words({ kind: 'exclude', values: [{ low: 5000 }] }), 'not 5000 or more');
  assert.equal(words({ kind: 'exclude', values: [0, { low: 5000, high: null }] }), 'none of 0, 5000 or more');
  assert.equal(
    words({ kind: 'values', values: [{ hex: '75706c696e6b0a', starts: true }, { hex: '00ff' }] }),
    'is one of octets starting with 0x75706c696e6b0a (“uplink\\n”), 0x00ff',
    'octets that spell text say it, a line end as \\n',
  );
  assert.equal(
    words({
      kind: 'absent-if',
      conditions: when(['SIP-Authentication-Scheme'], { value: { text: 'Digest-AKAv1-MD5' } }),
    }),
    'absent if SIP-Authentication-Scheme is “Digest-AKAv1-MD5”',
  );
  assert.equal(
    words({
      kind: 'requires',
      conditions: when(['IP-Address'], { values: [{ hex: '0001', starts: true }], negated: true }),
    }),
    'present only if IP-Address is not octets starting with 0x0001',
  );
  assert.equal(
    words({
      kind: 'present-if',
      conditions: when(['Transfer-Policy'], { count: true, values: [{ low: 2, high: null }] }),
    }),
    'present if the number of Transfer-Policy instances is 2 or more',
  );
});

test('the checked message is read by its header and its top level', () => {
  assert.equal(
    words({
      kind: 'absent-if',
      conditions: [
        [
          { root: '@header', path: ['Command-Code'], value: 272 },
          { root: '@header', path: ['R'], negated: true },
        ],
      ],
    }),
    "absent if the message's Command-Code is 272 and the message's R (Request) flag is clear",
  );
  assert.equal(
    words({
      kind: 'absent-if',
      conditions: [[{ root: '@header', path: ['Application-ID'], values: [{ low: 0, high: 4 }] }]],
    }),
    "absent if the message's Application-ID is 0 to 4",
  );
  assert.equal(
    words({
      kind: 'excludes',
      conditions: when(['SourceID'], { value: { root: '@message', path: ['Origin-Host'] }, negated: true }),
    }),
    "never present if SourceID differs from the message's Origin-Host",
  );
  for (const raw of [
    { root: '@header', path: ['X'] },
    { root: '@header', path: ['R', 'P'] },
    { root: '@header', path: ['R'], count: true },
    { root: '@elsewhere', path: ['R'] },
  ])
    assert.equal(referenceOf(raw), undefined, JSON.stringify(raw));
  const flag = { kind: 'present-if', line: 0, conditions: [[{ root: '@header', path: ['E'], value: 1 }]] };
  assert.equal(alternativesOf(flag), undefined, 'a header flag takes no test');
  assert.deepEqual(
    ruleReferences({ kind: 'present-if', line: 0, conditions: [[{ root: '@header', path: ['E'] }]] }),
    [],
  );
});

test('a path through an instance selector says the instances it keeps, and reads their members', () => {
  const rule = {
    kind: 'requires',
    line: 0,
    conditions: [
      [
        {
          path: ['Supported-Features', 'Feature-List'],
          where: [
            {
              step: 0,
              tests: [
                { path: ['Vendor-Id'], value: 10415 },
                { path: ['Feature-List-ID'], value: 1 },
              ],
            },
          ],
          bit: 'IMSRestorationInd',
        },
      ],
    ],
  };
  assert.equal(
    ruleWords(rule, ''),
    'present only if Feature-List in Supported-Features (one where Vendor-Id is 10415 and Feature-List-ID is 1) has feature “IMSRestorationInd”',
  );
  assert.deepEqual(
    ruleReferences(rule).map(ref => ref.path.join('/')),
    ['Supported-Features/Feature-List', 'Supported-Features/Vendor-Id', 'Supported-Features/Feature-List-ID'],
  );
  assert.equal(
    words({
      kind: 'requires',
      conditions: when(['Charging-Rule-Report'], {
        where: [{ step: 0, tests: [{ path: ['PCC-Rule-Status'], value: 'TEMPORARILY INACTIVE' }] }],
      }),
    }),
    'present only if Charging-Rule-Report (one where PCC-Rule-Status is “TEMPORARILY INACTIVE”) is present',
  );
  for (const where of [
    [{ step: 2, tests: [{ path: ['A'] }] }],
    [{ step: 0, tests: [] }],
    [{ step: 0, tests: [{ root: 'request', path: ['A'] }] }],
  ])
    assert.equal(referenceOf({ path: ['X', 'Y'], where }), undefined, JSON.stringify(where));
});

test('a number past 2^53, which JSON.parse rounds, makes the rule said as its line prints it', () => {
  const printed = '    range 18446744073709551615';
  // As the export writes it, exactly, and JSON.parse reads it.
  const rule = JSON.parse('{"kind": "range", "line": 0, "low": 18446744073709551615, "high": 18446744073709551615}');
  assert.equal(ruleWords(rule, printed), printed.trim());
  assert.equal(words({ kind: 'range', low: 2 ** 53 - 1 }), `at least ${2 ** 53 - 1}`);
});

/** A file of blocks on `C` and `S`: one on a path within a command, one for one application with no other scope, one marked format. */
function scoped() {
  const text = [
    '; Type: Interpreted Constraints\n',
    '; AVP: S\n',
    '; Command: Multimedia-Auth-Answer\n',
    '; Within: SIP-Auth-Data-Item/SIP-Digest-Authenticate\n',
    '; Section: 6.3\n',
    '> A quote.\n',
    '    requires Supported-Features[Vendor-Id = 10415 and Feature-List-ID = 1]/Feature-List bit F and count(D) in 2..*\n',
    '; Type: Interpreted Constraints\n',
    '; AVP: C\n',
    '; Application-ID: 16777251\n',
    '; Holds: format\n',
    '; Section: 7.3\n',
    '> Another.\n',
    '    absent-if @header/R and not @message/Origin-Host\n',
    '\n',
  ];
  const block = (line, last, name, fields, rules, more = {}) => ({
    type: 'Interpreted Constraints',
    interpreted: true,
    name,
    fields: { AVP: name, ...fields },
    section: fields.Section,
    page: 1,
    line,
    last,
    readings: [{ quotes: [{ line: line + (last - line) - 1, text: 'A quote.' }], rules }],
    ...more,
  });
  return {
    id: 'doc',
    lines: text.map(line => ({ section: '1', tokens: [{ text: line }] })),
    blocks: [
      block(
        0,
        6,
        'S',
        {
          Command: 'Multimedia-Auth-Answer',
          Within: 'SIP-Auth-Data-Item/SIP-Digest-Authenticate',
          Section: '6.3',
        },
        [
          {
            kind: 'requires',
            line: 6,
            conditions: [
              [
                {
                  path: ['Supported-Features', 'Feature-List'],
                  where: [
                    {
                      step: 0,
                      tests: [
                        { path: ['Vendor-Id'], value: 10415 },
                        { path: ['Feature-List-ID'], value: 1 },
                      ],
                    },
                  ],
                  bit: 'F',
                },
                { path: ['D'], count: true, values: [{ low: 2 }] },
              ],
            ],
          },
        ],
        { within_path: ['SIP-Auth-Data-Item', 'SIP-Digest-Authenticate'] },
      ),
      block(7, 13, 'C', { 'Application-ID': '16777251', Holds: 'format', Section: '7.3' }, [
        {
          kind: 'absent-if',
          line: 13,
          conditions: [
            [
              { root: '@header', path: ['R'] },
              { root: '@message', path: ['Origin-Host'], negated: true },
            ],
          ],
        },
      ]),
    ],
  };
}

test('a block on a path within a command holds on its last grouped AVP there, said with the path and the command', () => {
  const file = scoped();
  const [within] = constraintBlocks(file);
  assert.deepEqual(within.scope, {
    within: 'SIP-Digest-Authenticate',
    withinPath: ['SIP-Auth-Data-Item', 'SIP-Digest-Authenticate'],
    command: 'Multimedia-Auth-Answer',
  });
  assert.deepEqual(
    scopeOf({ fields: { Command: 'X', Within: 'A/B' } }),
    { within: 'B', withinPath: ['A', 'B'], command: 'X' },
    'read from the line where the export gives no path',
  );
  assert.ok(holdsIn(within, { within: 'SIP-Digest-Authenticate' }), 'a member line, read in no command');
  assert.ok(holdsIn(within, { within: 'SIP-Digest-Authenticate', command: { name: 'Multimedia-Auth-Answer' } }));
  assert.ok(!holdsIn(within, { within: 'SIP-Digest-Authenticate', command: { name: 'Multimedia-Auth-Request' } }));
  assert.ok(!holdsIn(within, { within: 'SIP-Auth-Data-Item' }));
  assert.ok(!holdsIn(within, { command: { name: 'Multimedia-Auth-Answer' } }), 'not on the command top level');
  assert.equal(
    scopeWords(within, command => (command === 'Multimedia-Auth-Answer' ? 'MAA' : command)),
    'within SIP-Auth-Data-Item › SIP-Digest-Authenticate in MAA',
  );
  assert.equal(
    scopeQualifier(within, String, () => 'MAA'),
    'in MAA',
  );
});

test('a block for one application alone, or marked format, says so where it holds', () => {
  const file = scoped();
  const [, format] = constraintBlocks(file);
  assert.deepEqual(format.scope, { application: 16777251, format: true });
  assert.ok(holdsIn(format, {}), 'wherever the document reads the AVP, a member line naming no application');
  const application = id => (id === 16777251 ? '3GPP S6a/S6d' : String(id));
  assert.equal(scopeWords(format, String, application), 'in 3GPP S6a/S6d messages, wherever carried, * [ AVP ] too');
  assert.equal(scopeQualifier(format, application), 'in 3GPP S6a/S6d messages, wherever carried, * [ AVP ] too');
  assert.equal(scopeWords({ scope: { format: true } }), 'wherever carried, * [ AVP ] too');
  assert.equal(scopeWords({ scope: { within: 'G', format: true } }), 'within G, wherever carried, * [ AVP ] too');
  assert.equal(scopeWords({ scope: {} }), 'wherever used');
  assert.deepEqual(scopeOf({ fields: { Messages: 'answers', 'Application-ID': '1' } }), { messages: 'answers' });
  assert.deepEqual(markTitle(file, file, 13, [format], { label: String, application }), [
    'From the prose of section 7.3, in 3GPP S6a/S6d messages, wherever carried, * [ AVP ] too:',
    "• absent if the message's R (Request) flag is set and the message's Origin-Host is absent",
    'Click for the rules and their quotes.',
  ]);
});

test("a rule's line marks the names a selector's path, its tests, count() and @message/ read, and no header field", () => {
  const file = scoped();
  markConstraints(file);
  const named = line =>
    file.lines[line].tokens.filter(token => token.avp).map(token => [token.text, token.constraintRef.path.join('/')]);
  assert.deepEqual(named(6), [
    ['Supported-Features', 'Supported-Features'],
    ['Vendor-Id', 'Supported-Features/Vendor-Id'],
    ['Feature-List-ID', 'Supported-Features/Feature-List-ID'],
    ['Feature-List', 'Supported-Features/Feature-List'],
    ['D', 'D'],
  ]);
  assert.deepEqual(named(13), [['Origin-Host', 'Origin-Host']]);
  assert.equal(file.lines[13].tokens.find(token => token.text.includes('@header/R'))?.avp, undefined);
  assert.equal(file.lines[13].tokens.find(token => token.avp === 'Origin-Host').constraintRef.root, '@message');
  const rule = file.blocks[1].readings[0].rules[0];
  assert.equal(readsRequest(rule), false, 'the checked message is no request');
});
