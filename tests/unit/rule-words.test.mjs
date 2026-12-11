// A rule's words, each kind and form, as constraints.md says the rule means: a condition met by any instance its path
// names, `not` of the whole test ("no X is V"), a path from the block's own AVP read in the instance checked, a
// relation compared with every value its target names and holding where there is none, a selector's tests, a members
// rule counting instances, a flag rule `deep` as far as the plugin reads, an `if` guard on every kind, octet literals
// byte for byte. The ¶ mark's title says them through `ruleWords`; the popup through its own components, where a
// members rule's names and an element rule's document are links: both are checked on one block of TS 29.329's UDA.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ruleWords } from '../../src/constraints.ts';
import { boot, popupOf, present } from './helpers.mjs';

const when = (path, more = {}) => ({ path, ...more });

/** [what, rule, its words in UDA's block on Experimental-Result]. */
const CASES = [
  // Conditions: one any instance meets; `not` the whole test negated; presence and absence of any instance.
  [
    'presence',
    { kind: 'present-if', conditions: [[when(['Wildcarded-IMPU'])]] },
    'present if Wildcarded-IMPU is present',
  ],
  [
    'a value: any instance',
    { kind: 'present-if', conditions: [[when(['Auth-Session-State'], { value: 1 })]] },
    'present if any Auth-Session-State is 1',
  ],
  [
    'not a value: no instance',
    { kind: 'present-if', conditions: [[when(['Auth-Session-State'], { value: 1, negated: true })]] },
    'present if no Auth-Session-State is 1',
  ],
  [
    'not present',
    { kind: 'absent-if', conditions: [[when(['Wildcarded-IMPU'], { negated: true })]] },
    'absent if Wildcarded-IMPU is absent',
  ],
  [
    'not in a list',
    { kind: 'requires', conditions: [[when(['Auth-Session-State'], { values: [0, 1], negated: true })]] },
    'present only if no Auth-Session-State is one of 0, 1',
  ],
  [
    'alternatives',
    { kind: 'excludes', conditions: [[when(['Wildcarded-IMPU'])], [when(['User-Data'])]] },
    'never present if Wildcarded-IMPU is present or User-Data is present',
  ],
  // Where a path starts: the instance checked, the message's top level, the request, the header.
  [
    "the block's own AVP: the instance checked",
    { kind: 'excludes', conditions: [[when(['Experimental-Result', 'Vendor-Id'], { value: 10415 })]] },
    'never present if any Vendor-Id in this Experimental-Result is 10415',
  ],
  [
    "the message's top level",
    { kind: 'requires', conditions: [[{ root: '@message', path: ['Supported-Features', 'Vendor-Id'], value: 10415 }]] },
    "present only if any Vendor-Id in the message's top-level Supported-Features is 10415",
  ],
  [
    'the request',
    { kind: 'requires', conditions: [[{ root: 'request', path: ['User-Identity'] }]] },
    'present only if User-Identity in the request is present',
  ],
  [
    "the header's T flag",
    { kind: 'excludes', conditions: [[{ root: '@header', path: ['T'] }]] },
    "never present if the message's T (Potentially retransmitted message) flag is set",
  ],
  [
    "the header's T flag clear",
    { kind: 'requires', conditions: [[{ root: '@header', path: ['T'], negated: true }]] },
    "present only if the message's T (Potentially retransmitted message) flag is clear",
  ],
  // Selectors: the instances of a step their tests hold of, a quoted `]` inside one.
  [
    'a selector',
    {
      kind: 'requires',
      conditions: [
        [
          {
            path: ['Supported-Features', 'Feature-List'],
            bit: 0,
            where: [
              { step: 0, tests: [when(['Vendor-Id'], { value: 10415 }), when(['Feature-List-ID'], { value: 2 })] },
            ],
          },
        ],
      ],
    },
    'present only if any Feature-List in Supported-Features (those where any Vendor-Id is 10415 and any ' +
      'Feature-List-ID is 2) has bit 0 set',
  ],
  [
    'a selector testing a text holding ]',
    {
      kind: 'requires',
      conditions: [
        [
          {
            path: ['Supported-Features'],
            where: [{ step: 0, tests: [when(['Feature-List'], { value: { text: 'x]y' } })] }],
          },
        ],
      ],
    },
    'present only if Supported-Features (those where any Feature-List is “x]y”) is present',
  ],
  // Relations: every value the target names, holding where there is none; a count one number.
  [
    'equal to the request',
    { kind: 'equals', reference: { root: 'request', path: ['User-Data'] } },
    'holds the same value as each User-Data in the request (holds where there is none)',
  ],
  [
    'equal to a sibling',
    { kind: 'equals', reference: { root: null, path: ['User-Data'] } },
    'holds the same value as each User-Data (holds where there is none)',
  ],
  [
    'at most a count',
    { kind: 'at-most', reference: { root: null, path: ['User-Data'], count: true } },
    'is at most the number of User-Data instances',
  ],
  [
    'differing from a member of the instance checked',
    { kind: 'differs', reference: { root: null, path: ['Experimental-Result', 'Vendor-Id'] } },
    'differs from each Vendor-Id in this Experimental-Result (holds where there is none)',
  ],
  // A count is of its last step's instances, where its path puts them: the request's, a grouped AVP's (TS 29.328's PUA
  // Data-Reference, `count(request/Data-Reference) in 2..*`; TS 29.273's `equals count(SIP-Auth-Data-Item)`).
  [
    "a count of the request's AVPs in a range",
    {
      kind: 'present-if',
      conditions: [[{ root: 'request', path: ['User-Data'], count: true, values: [{ low: 2, high: null }] }]],
    },
    'present if the number of User-Data instances in the request is 2 or more',
  ],
  [
    "a count of a grouped AVP's members",
    { kind: 'at-most', reference: { root: 'request', path: ['Supported-Features', 'Feature-List'], count: true } },
    "is at most the number of Feature-List instances in the request's Supported-Features",
  ],
  [
    'a count of members of the instance checked',
    { kind: 'equals', reference: { root: null, path: ['Experimental-Result', 'Vendor-Id'], count: true } },
    'holds the same value as the number of Vendor-Id instances in this Experimental-Result',
  ],
  // A count through a selector says the instances, then the selector: RFC 8583's `exclude PEER if not @header/R and
  // count(@message/Load[Load-Type = PEER]) in 2..*`, TS 29.273's `excludes count(Non-3GPP-User-Data/
  // TWAN-Access-Info[not WLAN-Identifier]) in 2..*`.
  [
    'a count through a selector at the top level, under a header flag',
    {
      kind: 'excludes',
      conditions: [
        [
          { root: '@header', path: ['R'], negated: true },
          {
            root: '@message',
            path: ['Supported-Features'],
            count: true,
            values: [{ low: 2, high: null }],
            where: [{ step: 0, tests: [when(['Vendor-Id'], { value: 10415 })] }],
          },
        ],
      ],
    },
    "never present if the message's R (Request) flag is clear and the number of Supported-Features instances " +
      "(those where any Vendor-Id is 10415) at the message's top level is 2 or more",
  ],
  [
    'a count through a selector in the instance checked',
    {
      kind: 'excludes',
      conditions: [
        [
          {
            path: ['Experimental-Result', 'Vendor-Id'],
            count: true,
            values: [{ low: 2, high: null }],
            where: [{ step: 1, tests: [when(['Experimental-Result-Code'], { negated: true })] }],
          },
        ],
      ],
    },
    'never present if the number of Vendor-Id instances (those where Experimental-Result-Code is absent) in this ' +
      'Experimental-Result is 2 or more',
  ],
  // A header field compared with, under a guard on the header (RFC 6733 sections 6.8 and 6.9's application ids).
  [
    "the header's Application-ID under a guard on the header",
    {
      kind: 'equals',
      reference: { root: '@header', path: ['Application-ID'] },
      conditions: [
        [
          { root: '@header', path: ['Command-Code'], values: [257, 258], negated: true },
          { root: '@header', path: ['Application-ID'], value: 4294967295, negated: true },
        ],
      ],
    },
    "holds the same value as the message's Application-ID if the message's Command-Code is none of 257, 258 and " +
      "the message's Application-ID is not 4294967295",
  ],
  [
    'a relation under a guard',
    { kind: 'equals', reference: { root: 'request', path: ['User-Data'] }, conditions: [[when(['Wildcarded-IMPU'])]] },
    'holds the same value as each User-Data in the request (holds where there is none) if Wildcarded-IMPU is present',
  ],
  // Members: names, and for at-most-one and exactly-one, every instance of each counted.
  [
    'members at-least-one',
    { kind: 'members', relation: 'at-least-one', members: ['Vendor-Id', 'Experimental-Result-Code'] },
    'at least one of Vendor-Id, Experimental-Result-Code present',
  ],
  [
    'members at-most-one',
    { kind: 'members', relation: 'at-most-one', members: ['Vendor-Id', 'Experimental-Result-Code'] },
    'at most one instance of Vendor-Id or Experimental-Result-Code present',
  ],
  [
    'members exactly-one',
    { kind: 'members', relation: 'exactly-one', members: ['Vendor-Id', 'Experimental-Result-Code'] },
    'exactly one instance of Vendor-Id or Experimental-Result-Code present',
  ],
  [
    'members exactly-one of one name',
    { kind: 'members', relation: 'exactly-one', members: ['Vendor-Id'] },
    'exactly one instance of Vendor-Id present',
  ],
  [
    'members only under a guard',
    {
      kind: 'members',
      relation: 'only',
      members: ['Vendor-Id'],
      conditions: [[when(['Experimental-Result', 'Vendor-Id'], { value: 10415 })]],
    },
    'no members present except Vendor-Id if any Vendor-Id in this Experimental-Result is 10415',
  ],
  ['members total', { kind: 'members-total', low: 1, high: 1 }, 'holds exactly one member in all'],
  [
    'members total under a guard',
    {
      kind: 'members-total',
      low: 0,
      high: 0,
      conditions: [[when(['Experimental-Result', 'Vendor-Id'], { value: 0 })]],
    },
    'holds no members if any Vendor-Id in this Experimental-Result is 0',
  ],
  [
    'occurs, under the instances a selector keeps where a member is absent',
    {
      kind: 'occurs',
      low: 0,
      high: 1,
      conditions: [
        [{ path: ['Experimental-Result'], where: [{ step: 0, tests: [when(['Vendor-Id'], { negated: true })] }] }],
      ],
    },
    'at most one if Experimental-Result (those where Vendor-Id is absent) is present',
  ],
  [
    'occurs, a condition on what it counts met by any instance',
    { kind: 'occurs', low: 0, high: 1, conditions: [[when(['Experimental-Result', 'Vendor-Id'], { value: 10415 })]] },
    'at most one if any Vendor-Id in Experimental-Result is 10415',
  ],
  // Flags: `deep` as far as the plugin reads.
  ['flag', { kind: 'flag', avp_flag: 'M', relation: 'set' }, 'M flag set'],
  [
    'flag deep',
    { kind: 'flag', avp_flag: 'M', relation: 'clear', deep: true },
    'M flag clear, here and on each AVP framed inside it, down through members typed Grouped (not into Failed-AVP, ' +
      'a group that does not frame, or past 32 levels)',
  ],
  // Bits of a vector wider than 32 (TS 29.273's MIP6-Feature-Vector).
  ['bits clear', { kind: 'bits', relation: 'clear', bits: [40, 44] }, 'bits 40, 44 clear'],
  ['a bit set', { kind: 'bits', relation: 'set', bits: [44] }, 'bit 44 set'],
  // Literals, octet for octet: spaces as written, non-ASCII text with its UTF-8 octets, a byte order mark kept, a
  // prefix the octets a payload starts with.
  ['text with two spaces', { kind: 'values', values: [{ text: 'a  b' }] }, 'is “a  b”'],
  ['text with a byte order mark', { kind: 'values', values: [{ text: '﻿ab' }] }, 'is “﻿ab” (UTF-8 0xefbbbf6162)'],
  ['non-ASCII text', { kind: 'values', values: [{ text: 'é' }] }, 'is “é” (UTF-8 0xc3a9)'],
  [
    'text a payload starts with',
    { kind: 'values', values: [{ text: 'sip:', starts: true }] },
    'is octets starting with the UTF-8 encoding of “sip:”',
  ],
  ['octets of a byte order mark', { kind: 'values', values: [{ hex: 'efbbbf41' }] }, 'is 0xefbbbf41'],
  [
    'octets spelling text',
    { kind: 'values', values: [{ hex: '75706c696e6b0a' }] },
    'is 0x75706c696e6b0a (“uplink\\n”)',
  ],
  [
    'octets a payload starts with',
    { kind: 'values', values: [{ hex: '00415c', starts: true }] },
    'is octets starting with 0x00415c',
  ],
  [
    'not text a payload starts with',
    { kind: 'exclude', values: [{ text: 'tel:', starts: true }] },
    'not octets starting with the UTF-8 encoding of “tel:”',
  ],
  // An `if` guard on a value rule and on an element encoding.
  [
    'values under a guard',
    { kind: 'values', values: [1, 2], conditions: [[when(['Auth-Session-State'], { value: 1 })]] },
    'is one of 1, 2 if any Auth-Session-State is 1',
  ],
  [
    'an element encoding under a guard',
    {
      kind: 'encoding',
      codec: 'element',
      document: 'TS29.272',
      clause: '7.3.53',
      element: 'Zone Code',
      conditions: [[when(['Auth-Session-State'], { value: 1 })]],
    },
    'encoded as TS 29.272 section 7.3.53 “Zone Code” if any Auth-Session-State is 1',
  ],
  // The codecs of TS 29.272's and TS 29.273's zero halves and root NAI, each in words of its own.
  [
    'an IPv6 prefix',
    { kind: 'encoding', codec: 'ip-address-ipv6-prefix' },
    'IPv4 address, or IPv6 prefix (lower 64 bits zero)',
  ],
  [
    'an IPv6 interface identifier',
    { kind: 'encoding', codec: 'ip-address-ipv6-interface-id' },
    'IPv4 address, or IPv6 interface identifier (higher 64 bits zero)',
  ],
  ['a root NAI', { kind: 'encoding', codec: 'imsi-root-nai' }, 'IMSI root NAI, no digit prepended to the IMSI'],
  [
    'a length under a guard',
    { kind: 'length', low: 3, high: 3, conditions: [[when(['Wildcarded-IMPU'], { negated: true })]] },
    '3 octets if Wildcarded-IMPU is absent',
  ],
  ['absent', { kind: 'absent' }, 'never sent in UDA'],
];

/** The literal a case's rule gives, filled out as the export gives one: `starts` false where not said. */
const exported = value =>
  Array.isArray(value)
    ? value.map(exported)
    : value && typeof value === 'object'
      ? 'text' in value || 'hex' in value
        ? { starts: false, ...value }
        : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, exported(item)]))
      : value;
const rules = CASES.map(([, rule], at) => ({ ...exported(rule), line: at }));

test("each kind and form of rule is said as constraints.md says it holds, in a ¶ mark's title's words", () => {
  const where = { command: 'UDA', on: 'Experimental-Result' };
  for (const [at, [what, , words]] of CASES.entries())
    assert.equal(ruleWords(rules[at], 'as printed', where), words, what);
});

// TS 29.329's block on Experimental-Result in UDA (clause 6.2), and UDA's Experimental-Result line.
const UDA_BLOCK = 325;
const UDA_EXPERIMENTAL_RESULT = 57;

/** The block's readings, one a case, each its rule alone on a line of its own after the document's. */
function everyForm(path, data) {
  if (path !== 'data/documents/29329-j10.json') return data;
  const first = data.lines.length;
  data.lines.push(...CASES.map(([what]) => ({ tokens: [{ text: `    ${what}\n` }] })));
  const block = data.blocks.find(item => item.type === 'Interpreted Constraints' && item.line === UDA_BLOCK);
  const [reading] = block.readings;
  block.readings = rules.map(rule => ({ ...reading, rules: [{ ...rule, line: first + rule.line }] }));
  return data;
}

test('the popup and the ¶ mark of a line say each form so, the guard of an element rule and its document linked', async () => {
  const page = await boot({ hash: '#29329-j10/6.1.2', transform: everyForm });
  const { document } = page;
  try {
    const line = document.querySelector(`.dad-line[data-line="${UDA_EXPERIMENTAL_RESULT}"]`);
    const mark = line.querySelector('.constraint-mark');
    present(mark);
    for (const [what, , words] of CASES) assert.ok(mark.title.includes(`\n• ${words}\n`), `${what}: ${mark.title}`);
    const name = [...line.querySelectorAll('[data-avp]')].find(node => node.dataset.avp === 'Experimental-Result');
    const popup = await popupOf(page, name);
    const said = [...popup.querySelectorAll('.popup-constraints .constraint-words')]
      .filter(node => !node.closest('.constraint-reader'))
      .map(node => node.textContent);
    assert.deepEqual(
      said,
      [...CASES.map(([, , words]) => words), 'present only if any Vendor-Id in this Experimental-Result is 10415'],
      "each in the block's order, then TS 29.328's block on UDA's Experimental-Result",
    );
    const element = [...popup.querySelectorAll('.constraint-words')].find(node =>
      node.textContent.startsWith('encoded as'),
    );
    assert.equal(
      element.querySelector('a.constraint-document')?.getAttribute('href'),
      '#29272-j60',
      "another document's, the newest the index holds",
    );
  } finally {
    await page.close();
  }
});
