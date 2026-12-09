// The words the site says interpreted constraints in: what each kind of rule says, each codec, a rule in plain
// words, the ¶ mark's title, and the Interpreted section of a popup. Each entry's comment says where it shows; see
// site.ts for the marks. A rule's printed form, "length 3", is the corpus's syntax, not words to rewrite.
import type { Codec, ConstraintRule } from '../types.ts';

/**
 * Each rule kind as the text prints one (`printed`, the corpus's syntax, an example) and what it says (`says`), listed
 * by the help. A kind the export adds later is said as the file prints it.
 */
export const ruleKinds: Record<ConstraintRule['kind'], { printed: string; says: string }> = {
  length: { printed: 'length 3', says: 'Length in octets, digits or characters.' },
  range: { printed: 'range 0 255', says: 'Values an integer may take.' },
  exclude: { printed: 'exclude 0', says: 'Values it may not take.' },
  encoding: {
    printed: 'encoding e164-tbcd',
    says: "How the payload is laid out: an encoding below, or another document's element.",
  },
  'present-if': { printed: 'present-if Other-AVP', says: 'Present when a condition on a sibling AVP holds.' },
  'absent-if': { printed: 'absent-if Other-AVP', says: 'Absent when a condition holds.' },
  requires: { printed: 'requires Flags bit 3', says: 'Present only if a condition holds.' },
  excludes: { printed: 'excludes Other-AVP', says: 'Never present if a condition holds.' },
  default: { printed: 'default FALSE', says: 'What an absent AVP is read as.' },
  bits: {
    printed: 'bits at-most-one 3 6',
    says: "Which of the value's bits may or must be set.",
  },
  members: {
    printed: 'members at-least-one A B',
    says: "Which of a grouped AVP's members must or may be present.",
  },
  'members-total': {
    printed: 'members total 1',
    says: 'How many members a grouped AVP holds in all, whatever their names.',
  },
  occurs: {
    printed: 'occurs 0..2',
    says: 'How many times it occurs, beyond what its ABNF says.',
  },
  unique: {
    printed: 'unique',
    says: 'Differs across instances of the grouped AVP it is in.',
  },
  values: {
    printed: 'values 1 if Other-AVP = 1',
    says: 'Values it takes, or takes when a condition holds.',
  },
  equals: {
    printed: 'equals request/User-Name',
    says: "Same value as the AVP named, usually the request's.",
  },
  differs: {
    printed: 'differs request/Origin-Host',
    says: 'A value other than the AVP named.',
  },
  'at-most': {
    printed: 'at-most request/X',
    says: 'Not above the value named.',
  },
  'at-least': {
    printed: 'at-least request/X',
    says: 'Not below the value named.',
  },
  below: {
    printed: 'below request/X',
    says: 'Below the value named.',
  },
  flag: {
    printed: 'flag M clear',
    says: "Its header's M flag set or clear; with deep, every AVP inside it too.",
  },
  absent: {
    printed: 'absent',
    says: 'Never sent where the block holds.',
  },
  present: {
    printed: 'present',
    says: 'Always sent where the block holds, though its ABNF says optional.',
  },
  'text-only': {
    printed: 'text-only',
    says: 'Not checkable on a message: the quote says it.',
  },
};

/**
 * Each codec's name in a few words (`words`, a rule's words in popups and titles), and its layout (`layout`, in a rule's
 * tooltip and the help). A codec the export adds later is said by its own name. An `element` has no words of its own:
 * a rule naming one is said by its document, section and name, with `ruleText`'s words around them.
 */
export const codecs: Record<Exclude<Codec, 'element'>, { words: string; layout: string }> &
  Record<'element', { layout: string }> = {
  'e164-tbcd': {
    words: 'TBCD-encoded E.164 number',
    layout:
      'An E.164 number, 1 to 15 digits, as a TBCD string: two digits an octet, "1111" filling an odd count (TS 29.002 section 17.7.8).',
  },
  'plmn-id': {
    words: 'PLMN ID (MCC and MNC in 3 octets)',
    layout: 'MCC and MNC in 3 octets, "1111" for a 2-digit MNC (TS 29.272 table 7.3.9/1).',
  },
  'plmn-id-prefix': {
    words: 'PLMN ID in the first 3 octets, followed by additional octets',
    layout: 'A PLMN ID in the first 3 octets, more octets after it (TS 29.272 table 7.3.64/1).',
  },
  digits: { words: 'decimal digits as text', layout: 'Decimal digits encoded as text characters.' },
  labels: { words: 'labels separated by dots', layout: 'One or more non-empty labels separated by dots, as text.' },
  apn: { words: 'APN: labels separated by dots, or *', layout: 'Labels separated by dots, or the wildcard "*".' },
  'apn-ni': {
    words: 'APN Network Identifier (no Operator Identifier)',
    layout:
      'An APN Network Identifier: labels separated by dots, at most 62 characters, never "*" (TS 23.003 section 9.1).',
  },
  'plmn-domain': {
    words: 'mnc<MNC>.mcc<MCC>.3gppnetwork.org',
    layout: '"mnc<MNC>.mcc<MCC>.3gppnetwork.org", in any case.',
  },
  'epc-plmn-domain': {
    words: 'epc.mnc<MNC>.mcc<MCC>.3gppnetwork.org',
    layout: '"epc.mnc<MNC>.mcc<MCC>.3gppnetwork.org", in any case.',
  },
  'ip-address': {
    words: 'IPv4 or IPv6 address',
    layout: 'An Address of family 1 (IPv4) or 2 (IPv6), RFC 6733 section 4.3.1.',
  },
  'time-zone': {
    words: 'time zone offset from UTC (15-minute units)',
    layout: 'A signed offset from UTC in 15-minute units, as "+8".',
  },
  'mac-address': {
    words: 'MAC address as text (00-10-A4-23-19-C0)',
    layout: 'Six octets as upper-case hexadecimal pairs separated by dashes, as "00-10-A4-23-19-C0".',
  },
  'mac-address-any-case': {
    words: 'MAC address as text, either case (00-10-a4-23-19-c0)',
    layout: 'Six octets as hexadecimal pairs of either case separated by dashes, as "00-10-a4-23-19-c0".',
  },
  'ip-filter': {
    words: 'IP filter rule (permit, no options)',
    layout:
      'An IPFilterRule as TS 29.212 section 5.3.34 restricts it: "permit", no options; a clause may restrict it further.',
  },
  'session-id': {
    words: "Session-Id: the sender's DiameterIdentity first, then “;” and more",
    layout: 'The sender\'s DiameterIdentity, then ";" and more text (RFC 6733 section 8.8).',
  },
  base64: {
    words: 'base64 text',
    layout: 'Base64 text, padded with "=" (RFC 4648 section 4).',
  },
  element: {
    layout: 'An information element of another specification, by its document, section and name.',
  },
};

/** A rule in plain words, in the ¶ mark's title and the Interpreted section: the pieces each kind is said with. */
export const ruleText = {
  /** A unit for one of it: "1 octet" where the rule's unit is "octets". */
  unit: (count: number, unit: string) => (count === 1 ? unit.replace(/s$/, '') : unit),
  /** A count with its unit: "3 octets". */
  counted: (count: number, unit: string) => `${count} ${unit}`,
  /** A length's or a range's bounds: "3 to 255", "at least 1 character", "at most 3 octets". */
  between: (low: number, high: string) => `${low} to ${high}`,
  /** A range of one value, which alone would read as a bare number: "always 3". */
  always: (value: number) => `always ${value}`,
  atLeast: (low: string) => `at least ${low}`,
  atMost: (high: string) => `at most ${high}`,
  anyNumberOf: (unit: string) => `any number of ${unit}`,
  anyValue: 'any value',
  /** A length's unit where the rule names none. */
  octets: 'octets',
  /** A value's name of digits only, quoted, as it would read as a number: “16”. */
  namedValue: (name: string) => `“${name}”`,
  /** A bit a rule names by its bit table's name, quoted: “Trace Data Withdrawal”. */
  namedBit: (name: string) => `“${name}”`,
  /** A `bits` rule's bits: "bit 1", "bits 4, 5, 6, 7". */
  bits: (count: number, list: string) => `${count > 1 ? 'bits' : 'bit'} ${list}`,
  /** A `bits` rule by its relation, `said` its bits as above and `list` them alone. */
  bitsAtMostOne: (said: string) => `at most one of ${said} set`,
  bitsAtLeastOne: (said: string) => `at least one of ${said} set`,
  bitsSet: (said: string) => `${said} set`,
  bitsClear: (said: string) => `${said} clear`,
  bitsOnly: (list: string) => `no bits set except ${list}`,
  /** A `members` rule's words around the names it lists, which a popup links. */
  membersAtLeastOneOf: 'at least one of',
  membersPresent: 'present',
  membersOnly: 'no members present except',
  membersAtMostOneOf: 'at most one of',
  membersAtMostOne: 'at most one',
  membersExactlyOneOf: 'exactly one of',
  membersExactlyOne: 'exactly one',
  /** Before the conditions a rule holds only where one of holds: "… if Content-Version is present". */
  ifConditions: ' if ',
  /** An `occurs` rule: how many instances its scope holds, "exactly one", "exactly 2", "at most 2", "1 to 3", "at least one". */
  occursExactly: (count: number) => `exactly ${count === 1 ? 'one' : count}`,
  occursAtMost: (count: number) => `at most ${count === 1 ? 'one' : count}`,
  occursAtLeast: (count: number) => `at least ${count === 1 ? 'one' : count}`,
  occursBetween: (low: number, high: number) => `${low} to ${high}`,
  /**
   * A `members total` rule: how many members each instance holds, every name counted, "holds exactly one member in
   * all", "holds no members", "holds 1 to 3 members in all"; `count` as an `occurs` rule's.
   */
  membersTotal: (count: string, one: boolean) => `holds ${count} ${one ? 'member' : 'members'} in all`,
  membersNone: 'holds no members',
  /**
   * The AVP a condition is on: a member of the request, "the request's IDR-Flags", and a member of a grouped AVP,
   * "MIP-Home-Agent-Host in MIP6-Agent-Info", its grouped AVPs outermost first, joined.
   */
  requests: (name: string) => `the request's ${name}`,
  /** A path from the checked message's top level (`@message/`): "the message's Origin-Host". */
  messages: (name: string) => `the message's ${name}`,
  memberIn: (name: string, parents: string) => `${name} in ${parents}`,
  /**
   * A path's step through an instance selector: the instances it keeps, "Supported-Features (one where Vendor-Id is
   * 10415 and Feature-List-ID is 1)".
   */
  selected: (name: string, tests: string) => `${name} (one where ${tests})`,
  /** `count(PATH)`: how many AVPs a path names, "the number of SIP-Auth-Data-Item instances". */
  countOf: (path: string) => `the number of ${path} instances`,
  /** A field of the checked message's header (`@header/`), by its name in the grammar. */
  headerField: {
    R: "the message's R (Request) flag",
    P: "the message's P (Proxiable) flag",
    E: "the message's E (Error) flag",
    T: "the message's T (retransmitted) flag",
    'Application-ID': "the message's Application-ID",
    'Command-Code': "the message's Command-Code",
  } as Record<string, string>,
  /** A header flag tested as a condition: "the message's R (Request) flag is set", with "not" "is clear". */
  flagIsSet: (flag: string) => `${flag} is set`,
  flagIsClear: (flag: string) => `${flag} is clear`,
  /**
   * In an `occurs` rule's conditions, the AVP it counts, which they read in every instance, so that a condition holds
   * where any instance meets it: "at most one if any Specific-Action is INDICATION_OF_LOSS_OF_BEARER and any
   * Specific-Action is INDICATION_OF_RECOVERY_OF_BEARER", two values never sent together (TS 29.209 clause 6.3.3).
   */
  anyInstance: (name: string) => `any ${name}`,
  pathJoin: ' › ',
  /**
   * A condition on an AVP: "DSR-Flags has bit “X” set", "Result-Code is DIAMETER_SUCCESS", and with "not" "the
   * request's ULR-Flags does not have bit “X” set", "is not 2", "is absent"; a value read from another AVP, "Result-Code
   * equals the request's Result-Code".
   */
  hasBit: (avp: string, bit: string) => `${avp} has bit ${bit} set`,
  lacksBit: (avp: string, bit: string) => `${avp} does not have bit ${bit} set`,
  /** A Feature-List's bit by its features table's name: "Feature-List has feature “Update-Eff”". */
  hasFeature: (avp: string, feature: string) => `${avp} has feature ${feature}`,
  lacksFeature: (avp: string, feature: string) => `${avp} does not have feature ${feature}`,
  is: (avp: string, value: string) => `${avp} is ${value}`,
  isNot: (avp: string, value: string) => `${avp} is not ${value}`,
  equalsOther: (avp: string, other: string) => `${avp} equals ${other}`,
  differsFrom: (avp: string, other: string) => `${avp} differs from ${other}`,
  /**
   * A condition on an AVP holding one of an `in` list's values, "Result-Code is one of A, B, 5000 to 5999", and with
   * "not" "is none of"; `values` the list, which a popup folds and a title cuts.
   */
  isOneOf: (avp: string, values: string) => `${avp} is one of ${values}`,
  isNoneOf: (avp: string, values: string) => `${avp} is none of ${values}`,
  /** Between a list's values. */
  listJoin: ', ',
  /** An open range of a list, `5000..*`: "5000 or more". */
  orMore: (low: number) => `${low} or more`,
  /**
   * An octet literal: `text "EAP-AKA"` “EAP-AKA”, `hex "0001"` 0x0001, and with `starts` the payloads beginning with
   * it, "text starting with “flus”", "octets starting with 0x0001".
   */
  text: (text: string) => `“${text}”`,
  hex: (hex: string) => `0x${hex}`,
  /** Octets that spell text, with that text: 0x75706c696e6b0a (“uplink\n”), a line end as \n or \r. */
  hexReading: (hex: string, text: string) => `${hex} (“${text}”)`,
  textStarting: (said: string) => `text starting with ${said}`,
  octetsStarting: (said: string) => `octets starting with ${said}`,
  /** A long list in a title: its first value and how many there are, "DIAMETER_SUCCESS, … (14 values)". */
  listCut: (first: string, count: number) => `${first}, … (${count} values)`,
  /** [limit] After a list's first few values in a popup, the button showing the rest: "and 11 more". */
  andMore: (count: number) => `and ${count} more`,
  andMoreTitle: 'Show every value',
  isPresent: (avp: string) => `${avp} is present`,
  isAbsent: (avp: string) => `${avp} is absent`,
  /** Conditions that must all hold, joined; then alternatives, and alternatives of which one joins several conditions. */
  and: ' and ',
  or: ' or ',
  orAfterAnd: ', or ',
  /** The predicates tying a member's presence to its siblings, before their conditions. */
  presentIf: 'present if',
  absentIf: 'absent if',
  requires: 'present only if',
  excludes: 'never present if',
  /**
   * An `encoding element` rule: "encoded as TS 24.008 section 10.5.1.13 “PLMN identity”", the document a link; a clause
   * of one letter is an annex, "encoded as TS 29.228 Annex E “IMSSubscription”".
   */
  encodedAs: 'encoded as',
  clause: (clause: string) => (/^[A-Z]$/.test(clause) ? `Annex ${clause}` : `section ${clause}`),
  element: (element: string) => `“${element}”`,
  anotherElement: 'an element from another specification',
  /** An encoding the site does not know: "encoded as x-codec". */
  encodedAsCodec: (codec: string) => `encoded as ${codec}`,
  aCodec: 'a codec',
  /** An `exclude` rule: "not 0", "none of 0, 255". */
  not: (value: string) => `not ${value}`,
  noneOf: (values: string) => `none of ${values}`,
  /** A `default` rule: "defaults to FALSE when absent". */
  readAs: (value: string) => `defaults to ${value} when absent`,
  aDefault: 'a default',
  /** A `unique` rule: "unique across APN-Configuration instances". */
  differs: (within: string) => `unique across ${within} instances`,
  groupedAvp: 'grouped AVP',
  /** A `values` rule: "is 1 if Monitoring-Type is 1", "is one of 1, 2 if …", and always, "is one of “EAP-AKA”, …". */
  values: (said: string, conditions: string) => `is ${said} if ${conditions}`,
  valuesAlways: (said: string) => `is ${said}`,
  oneOf: (values: string) => `one of ${values}`,
  /** An `equals` rule: "holds the same value as the request's User-Name". */
  sameValueAs: (other: string) => `holds the same value as ${other}`,
  /**
   * A relation of its value to another's: `differs` "differs from the request's X", `at-most` "is at most the
   * request's Maximum-Retransmission-Time", `at-least` "is at least …", `below` "is below …".
   */
  relations: {
    differs: (other: string) => `differs from ${other}`,
    'at-most': (other: string) => `is at most ${other}`,
    'at-least': (other: string) => `is at least ${other}`,
    below: (other: string) => `is below ${other}`,
  } as Record<string, (other: string) => string>,
  /**
   * A `flag` rule: its AVP header's flag, "M flag set", "M flag clear", and with `deep` "M flag clear, and on every AVP
   * inside it".
   */
  flag: (flag: string, set: boolean) => `${flag} flag ${set ? 'set' : 'clear'}`,
  flagDeep: (said: string) => `${said}, and on every AVP inside it`,
  /** An `absent` rule: "never sent in STR", "never sent in Non-3GPP-User-Data", and with no scope. */
  neverSentIn: (scope: string) => `never sent in ${scope}`,
  neverSent: 'never sent',
  /** A `present` rule, the AVP required though its ABNF prints it optional: "required in AAR", and with no scope. */
  requiredIn: (scope: string) => `required in ${scope}`,
  required: 'required',
  /** A `present` rule on every answer or request: "required in every answer". */
  requiredInMessages: (messages: 'answers' | 'requests') =>
    messages === 'answers' ? 'required in every answer' : 'required in every request',
  /** An `absent` rule on every answer or request: "never sent in an answer". */
  neverSentInMessages: (messages: 'answers' | 'requests') =>
    messages === 'answers' ? 'never sent in an answer' : 'never sent in a request',
  /** A rule no checker can run on one message. */
  textOnly: 'not checked',
};

/**
 * What an `encoding element` rule's element is and how far the Wireshark plugin checks it, as the corpus's element
 * registry says: rows under the rule in the Interpreted section, each a label and its text, and one line under the
 * rule in the ¶ mark's title.
 */
export const elementText = {
  /** [limit] Each row's label, before its colon: what the element is, what is checked, what is not, and where read. */
  is: 'Element',
  checked: 'Checked',
  /** What a fully checked element leaves open, as any value of a field. */
  open: 'Left open',
  /** Why a partly checked or unchecked element is not checked further. */
  unchecked: 'Not checked',
  sources: 'Read from',
  /** How far it is checked, before what is checked: "full layout — 7 octets; …". A `none` has no Checked row. */
  depth: { full: 'full layout', partial: 'partly', length: 'length only', none: 'not checked' } as Record<
    string,
    string
  >,
  checks: (depth: string, check: string) => `${depth} — ${check}`,
  /** A source read: "TS 29.002 V19.1.0 (17.7.8)", the document a link where the corpus holds it; between two. */
  source: (edition: string, clause: string) => ` ${edition} (${clause})`,
  between: ', ',
  /** The ¶ mark's line under the rule: "Checked: full layout", "Not checked". */
  mark: (depth: string) => (depth === 'none' ? '  Not checked' : `  Checked: ${elementDepth(depth)}`),
};

/**
 * An `ip-filter` rule's further restrictions, after the codec's words: "IP filter rule (permit, no options): out only;
 * source an address or “any”, ports: a single port or range; destination an address or “assigned”".
 */
export const filterText = {
  /** The codec's words and the restrictions, joined. */
  restricted: (codec: string, parts: string) => `${codec}: ${parts}`,
  join: '; ',
  /** The one direction it takes: "out only". */
  direction: (direction: string) => `${direction} only`,
  /** An end: what its address may be, and the ports' form where restricted. */
  source: (address: string, ports?: string) => `source ${address}${ports ? `, ports: ${ports}` : ''}`,
  destination: (address: string, ports?: string) => `destination ${address}${ports ? `, ports: ${ports}` : ''}`,
  /** What an end's address may be beside an address: none, “any”, “assigned”, or both. */
  address: (keywords: string[]) =>
    keywords.length === 0
      ? 'an address only'
      : keywords.length === 1
        ? `an address or ${keywords[0]}`
        : `an address, ${keywords.slice(0, -1).join(', ')} or ${keywords[keywords.length - 1]}`,
  /** The ports' form: one port, or one port or one range. */
  ports: { port: 'a single port', 'port-or-range': 'a single port or range', ports: 'ports and ranges' },
};

/** How far an element is checked, in plain words; a depth the export adds later is said as it names it. */
export const elementDepth = (depth: string) => elementText.depth[depth] ?? depth;

/**
 * Where a block's rules hold, in the Interpreted section's scope line: "within APN-Configuration", "in DSR", "in every
 * answer"; a block within a grouped AVP for one application, "within Supported-Features, in SWm messages", which a ¶'s
 * title says too after where the block was read from.
 */
export const scopeText = {
  within: (name: string) => `within ${name}`,
  withinFor: (name: string, application: string) => `within ${name}, in ${application} messages`,
  messagesOf: (application: string) => `in ${application} messages`,
  in: (command: string) => `in ${command}`,
  every: (messages: 'answers' | 'requests') => (messages === 'answers' ? 'in every answer' : 'in every request'),
  /** A block on a path within a command (`; Command:` and `; Within:` A/B): "within A › B in MAA". */
  withinIn: (path: string, command: string) => `within ${path} in ${command}`,
  /**
   * A block marked `; Holds: format`, whose quote says what the AVP holds wherever it goes: after where it holds, or
   * alone where the block names no scope.
   */
  format: 'wherever carried, * [ AVP ] too',
  /** An application the corpus's registries do not name, by its id. */
  application: (id: number) => `application ${id}`,
  wherever: 'wherever used',
};

/**
 * The ¶ mark's title after a line reading an AVP that interpreted constraints hold for there: a heading saying where
 * the rules were read from, then each in words a line, then what a click does.
 */
export const markText = {
  /** Headings, each followed by a colon. */
  fromClause: (section: string) => `From the prose of section ${section}`,
  /** A base document's block, which holds in every answer or request of the documents built on it. */
  fromDocument: (document: string, section: string) => `From ${document} section ${section}`,
  /** A heading and where its blocks hold, where the line alone does not say: "…, in every answer". */
  qualified: (heading: string, scope: string) => `${heading}, ${scope}`,
  fromThisRow: "From this row's description",
  fromMemberRow: (table: string) => `From this member's description in table ${table}`,
  fromRow: (table: string) => `From its row's description in table ${table}`,
  heading: (heading: string) => `${heading}:`,
  /** A rule's line. */
  item: (words: string) => `• ${words}`,
  /** On a command's `* [ AVP ]` line, a rule on an AVP the line does not name: "Auth-Session-State: never sent in DEA". */
  named: (avp: string, words: string) => `${avp}: ${words}`,
  /** On a command's `* [ AVP ]` line, the many AVPs never sent there in one line: "never sent in CER: A, B, C". */
  grouped: (words: string, avps: string) => `${words}: ${avps}`,
  /** A rule no checker can run, as its quote, cut at a word near 100 characters with … */
  textOnly: (quote: string) => `not checked: “${quote}”`,
  cut: (quote: string) => `${quote}…`,
  /** Under a reading's rules where its quotes state more than they check (`partial`), as an element's depth is. */
  partial: '  Partly read: the quote says more',
  /** Rules of one reading on one line. */
  joined: '; ',
  /** The title's last line. */
  click: 'Click for the rules and their quotes.',
};

/** The Interpreted section of a name's popup and the inspector. */
export const constraintsSection = {
  /** Its name, for a screen reader. */
  label: 'Interpreted constraints',
  /** [limit] Its heading, followed by a count. A word. */
  heading: 'Interpreted',
  /**
   * [limit] After the folded heading's count, what the blocks are: how many hold on the name itself and how many are on
   * other AVPs reading it, "2 on this AVP · 3 reading it", either left out where there are none; opened on a grouped
   * AVP's head, how many are on members only its `* [ AVP ]` admits, "2 on its other members".
   */
  gist: (on: number, reading: number, absent = 0, members = 0) =>
    [
      on > 0 && `${on} on this AVP`,
      reading > 0 && `${reading} reading it`,
      absent > 0 && `${absent} never sent`,
      members > 0 && `${members} on its other members`,
    ]
      .filter(Boolean)
      .join(' · '),
  /** [limit] Its button opening the help at what they are, at the heading's right, and the button's tooltip. */
  about: 'What is this?',
  aboutTitle: 'Rules read from the prose, each with its quote',
  /** [limit] Beside a quote, where the pane shows its document: its button showing that sentence there, and its tooltip. */
  quoteSource: 'Source',
  quoteSourceTitle: 'Show this sentence in the source pane',
  /** A rule's words' tooltip: the rule as the document view prints it. */
  printedTitle: (printed: string) => `As written: ${printed}`,
  /**
   * [limit] Terse tags after a rule on what the Wireshark plugin makes of it, a word or two, with tooltips: a text-only
   * reading, in place of a rule, before its quote; an element rule checked partly or not at all; a rule reading the
   * request.
   */
  notChecked: 'not checked',
  textOnlyTitle: 'Not checkable on a message: read the quote',
  partlyChecked: 'partly checked',
  /**
   * [limit] After the rules of a reading ending in `partial`, whose quote states more than its rules check, and its
   * tooltip.
   */
  partlyRead: 'partly read',
  partlyReadTitle: 'The quote says more than these rules check',
  elementTitle: (how: string) => `Wireshark plugin checks: ${how}`,
  needsRequestTag: 'needs request',
  /** [inspector] The disclosure under an element rule over what the element registry says of how far it is checked. */
  checking: 'Checking',
  /**
   * [limit] After a command's folded heading's count, where many blocks say only that an AVP is never sent in it:
   * "27 never sent · 3 other", the other left out where there are none.
   */
  commandGist: (absent: number, other: number) =>
    [`${absent} never sent`, other > 0 && `${other} other`].filter(Boolean).join(' · '),
  /** In a command's popup, the words before the AVPs never sent there, which follow as links: "never sent in CER: ". */
  absentBefore: (words: string) => `${words}: `,
  /**
   * In an AVP's popup, the words before the commands the document says it is never sent in, other than the one where it
   * is read, which follow as links to those blocks: "never sent in: CER, CEA, DWR". The tooltip of each link.
   */
  absentIn: 'never sent in: ',
  absentInTitle: (command: string, section: string) => `Never sent in ${command} (${section})`,
  /** In that line, a block on every answer or request: "every answer". */
  everyMessage: (messages: 'answers' | 'requests') => (messages === 'answers' ? 'every answer' : 'every request'),
  /** One of those commands where the line names it more than once, with the clause printing it or else the block's. */
  absentInClause: (command: string, clause: string) => `${command} (${clause})`,
  /** In a popup's Uses, before a line of an Interpreted Constraints block scoped to a command: "in CER". */
  usedIn: (command: string) => `in ${command}`,
  /** [limit] A block's place's label, before its colon. */
  readIn: 'From',
  /** [limit] The place of the request a block's rules read, before its colon: the request's block. */
  request: 'Request',
  /**
   * [limit] The place of the command a procedures document's block holds on where another document prints it, before
   * its colon: that command's block, "TS 29.229 · UAA · 6.1.2".
   */
  command: 'Command',
  /** The tooltip of the tag after a rule reading the request its answer answers. */
  needsRequest: 'Checked only when the capture holds the request',
  /**
   * The scope line of a block on another AVP whose rules read the name here: "rule on Subscription-Data", before where it
   * holds.
   */
  ruleOn: (avp: string) => `rule on ${avp}`,
};
