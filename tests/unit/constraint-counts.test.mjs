// Interpreted Constraints that count or require: `present`, `occurs`, the counting `members` relations and a members
// rule holding only where its conditions do; and the APN Network Identifier codec.
import assert from 'node:assert/strict';
import test from 'node:test';
import { membersParts, ruleNote, rulePieces, ruleWords } from '../../src/constraints.ts';
import { codecs, ruleKinds } from '../../src/text/rules.ts';

const words = (rule, printed = 'AS PRINTED', where = {}) => ruleWords({ line: 0, ...rule }, printed, where);
const terminate = [[{ path: ['QoS-Final-Unit-Indication', 'Final-Unit-Action'], value: 'TERMINATE' }]];

test('a present rule says the AVP is required where its block holds, as absent says it is never sent', () => {
  assert.equal(words({ kind: 'present' }, 'present', { command: 'AAR' }), 'required in AAR');
  assert.equal(
    words({ kind: 'present' }, 'present', { within: 'Media-Component-Description' }),
    'required in Media-Component-Description',
  );
  // Which answers or requests, the block's scope words say: its document's and those built on it.
  assert.equal(words({ kind: 'present' }, 'present', { messages: 'answers' }), 'required in these answers');
  assert.equal(words({ kind: 'present' }, 'present', { messages: 'requests' }), 'required in these requests');
  assert.equal(words({ kind: 'present' }, 'present'), 'required', 'with no scope, which the corpus refuses');
  assert.match(ruleKinds.present.says, /though its ABNF says optional/);
});

test('an occurs rule says how many instances its scope holds, and where its conditions say', () => {
  assert.equal(words({ kind: 'occurs', low: 0, high: 2, conditions: [] }), 'at most 2', 'ETSI TS 183 017 Codec-Data');
  assert.equal(
    words({ kind: 'occurs', low: 1, high: 1, conditions: [[{ path: ['Content-Version'] }]] }),
    'exactly one if Content-Version is present',
    "TS 29.212's Charging-Rule-Name beside a Content-Version",
  );
  assert.equal(words({ kind: 'occurs', low: 2, high: 2, conditions: [] }), 'exactly 2');
  assert.equal(words({ kind: 'occurs', low: 0, high: 1, conditions: [] }), 'at most one');
  assert.equal(words({ kind: 'occurs', low: 1, high: null, conditions: [] }), 'at least one', 'no high bound');
  assert.equal(words({ kind: 'occurs', low: 3, high: null }), 'at least 3', 'no conditions given: always');
  assert.equal(words({ kind: 'occurs', low: 1, high: 3, conditions: [] }), '1 to 3');
  assert.equal(
    words({
      kind: 'occurs',
      low: 0,
      high: 1,
      conditions: [[{ path: ['Content-Version'] }], [{ path: ['Rule-Type'], value: 2 }]],
    }),
    'at most one if Content-Version is present or any Rule-Type is 2',
  );
  assert.deepEqual(
    rulePieces({ kind: 'occurs', line: 0, low: 0, high: 1, conditions: [[{ path: ['X'], values: ['A', 'B'] }]] }, ''),
    ['at most one', ' if ', 'any X is one of ', { values: ['A', 'B'] }],
    'a list of values a piece of its own',
  );
  // TS 29.209 clause 6.3.3: a condition on the AVP counted reads every instance of it, so any instance meets it; two
  // values never sent together.
  const notCombined = {
    kind: 'occurs',
    low: 0,
    high: 1,
    conditions: [
      [
        { path: ['Specific-Action'], value: 'INDICATION_OF_LOSS_OF_BEARER' },
        { path: ['Specific-Action'], values: ['INDICATION_OF_RECOVERY_OF_BEARER', 'INDICATION_OF_RELEASE_OF_BEARER'] },
      ],
      [
        { path: ['Specific-Action'], value: 'INDICATION_OF_RECOVERY_OF_BEARER' },
        { path: ['Rule-Type'], value: 2 },
      ],
    ],
  };
  assert.equal(
    words(notCombined, 'occurs …', { command: 'RAR', on: 'Specific-Action' }),
    'at most one if any Specific-Action is INDICATION_OF_LOSS_OF_BEARER and any Specific-Action is one of ' +
      'INDICATION_OF_RECOVERY_OF_BEARER, INDICATION_OF_RELEASE_OF_BEARER, or any Specific-Action is ' +
      'INDICATION_OF_RECOVERY_OF_BEARER and any Rule-Type is 2',
    'another AVP, any of its instances',
  );
  assert.equal(
    words(notCombined, 'occurs …', { command: 'RAR' }),
    'at most one if any Specific-Action is INDICATION_OF_LOSS_OF_BEARER and any Specific-Action is one of ' +
      'INDICATION_OF_RECOVERY_OF_BEARER, INDICATION_OF_RELEASE_OF_BEARER, or any Specific-Action is ' +
      'INDICATION_OF_RECOVERY_OF_BEARER and any Rule-Type is 2',
    'not knowing the AVP counted, a test on a path holds of any AVP it names as ever',
  );
  assert.equal(
    words(
      {
        kind: 'occurs',
        low: 0,
        high: 1,
        conditions: [[{ path: ['Specific-Action'], value: 1, negated: true }, { path: ['Specific-Action'] }]],
      },
      'occurs …',
      { on: 'Specific-Action' },
    ),
    'at most one if no Specific-Action is 1 and Specific-Action is present',
    'a negated test holds where no instance meets it (constraints.md: not applies to the whole test)',
  );
  assert.equal(
    words({ kind: 'present' }, 'present', { command: 'AAR', on: 'Media-Component-Description' }),
    'required in AAR',
    'the AVP a rule is on says nothing to another kind',
  );
  for (const odd of [
    { low: null, high: 2 },
    { low: 3, high: 1 },
    { low: 0, high: 2.5 },
    { low: 0, high: 2, conditions: [[{ path: [] }]] },
    { low: 0, high: 2, conditions: 'Content-Version' },
  ])
    assert.equal(words({ kind: 'occurs', ...odd }, 'occurs ?'), 'occurs ?', JSON.stringify(odd));
});

test('a members rule counts instances, at most or exactly one, and holds only where its conditions do', () => {
  assert.equal(
    words({
      kind: 'members',
      relation: 'at-most-one',
      members: ['Redirect-Address-IPAddress', 'Redirect-Address-URL'],
    }),
    'at most one instance of Redirect-Address-IPAddress or Redirect-Address-URL present',
    "RFC 8506's Redirect-Server-Extension: instances counted, two of one name being two",
  );
  assert.equal(
    words({ kind: 'members', relation: 'exactly-one', members: ['Auth-Application-Id', 'Acct-Application-Id'] }),
    'exactly one instance of Auth-Application-Id or Acct-Application-Id present',
  );
  assert.equal(
    words({ kind: 'members', relation: 'at-most-one', members: ['Codec-Data'] }),
    'at most one instance of Codec-Data present',
  );
  assert.equal(
    words({ kind: 'members', relation: 'only', members: ['Final-Unit-Action'], conditions: terminate }),
    'no members present except Final-Unit-Action if any Final-Unit-Action in QoS-Final-Unit-Indication is TERMINATE',
    "RFC 8506's QoS-Final-Unit-Indication, read in no block: any instance",
  );
  assert.equal(
    words({ kind: 'members', relation: 'only', members: ['Final-Unit-Action'], conditions: terminate }, '', {
      on: 'QoS-Final-Unit-Indication',
    }),
    'no members present except Final-Unit-Action if any Final-Unit-Action in this QoS-Final-Unit-Indication is TERMINATE',
    "a path from the block's own AVP reads the instance checked",
  );
  assert.equal(
    words({ kind: 'members', relation: 'at-least-one', members: ['A', 'B'], conditions: [] }),
    'at least one of A, B present',
    'no conditions: always',
  );
  const parts = membersParts({ relation: 'only', members: ['Final-Unit-Action'], conditions: terminate });
  assert.deepEqual(parts.names, ['Final-Unit-Action'], 'the names apart, which a popup links');
  assert.deepEqual(parts.conditions, [' if ', 'any Final-Unit-Action in QoS-Final-Unit-Indication is TERMINATE']);
  assert.deepEqual(membersParts({ relation: 'only', members: ['A'] }).conditions, []);
  assert.equal(
    words({ kind: 'members', relation: 'only', members: ['A'], conditions: [[{ path: 42 }]] }, 'members only A if ?'),
    'members only A if ?',
    'conditions of a shape the site does not know: as printed',
  );
  assert.equal(words({ kind: 'members', relation: 'all', members: ['A'] }, 'members all A'), 'members all A');
  assert.match(ruleKinds.members.says, /grouped AVP's members/);
  assert.match(ruleKinds.occurs.printed, /^occurs\b/);
});

test("TS 23.003's APN Network Identifier is a codec of its own, in words and with its layout for a title", () => {
  const rule = { kind: 'encoding', codec: 'apn-ni', line: 0 };
  assert.equal(words(rule), 'APN Network Identifier (no Operator Identifier)');
  assert.equal(ruleNote(rule), codecs['apn-ni'].layout);
  assert.match(codecs['apn-ni'].layout, /TS 23\.003 section 9\.1/);
  assert.match(codecs['apn-ni'].layout, /never "\*"/);
});
