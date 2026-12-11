// Generated from the export's schema.json by scripts/generate-types.mjs. Do not edit.
export const SCHEMA_VERSION = 3;

export type SeanchaiExport = Index | Search | Document | RawDocument | Commands;
/**
 * The closed set of Diameter AVP data types: the basic formats of
 * RFC 6733 §4.2 and the common derived formats of §4.3.1, spelled as the
 * specifications print them.
 *
 * Closed rather than free text because the alternative silently accepts
 * typos: TS 29.272 clause 7.3.83 gives `Alert-Reason` the type "Enumerate",
 * which no reader would defend and nothing else would have caught. A source
 * typo is what the input-patch layer is for.
 *
 * RFC 3588 additionally defined `QoSFilterRule`, which RFC 4005 uses. RFC
 * 6733 later dropped it, but the historical source still needs to round-trip.
 * RFC 6733 §4.3 also lets an application define *new* derived formats, so a
 * specification may eventually print another type that belongs here and is
 * not a mistake. That case has not appeared yet, and it — not convenience —
 * is what would justify opening this set.
 */
export type DataType =
  | 'OctetString'
  | 'Integer32'
  | 'Integer64'
  | 'Unsigned32'
  | 'Unsigned64'
  | 'Float32'
  | 'Float64'
  | 'Grouped'
  | 'Address'
  | 'Time'
  | 'UTF8String'
  | 'DiameterIdentity'
  | 'DiameterURI'
  | 'Enumerated'
  | 'IPFilterRule'
  | 'QoSFilterRule';
/**
 * The code space a registry table allocates, as `; Registry:` writes it.
 *
 * TS 29.230 allocates four: application ids (table 4.1), command codes
 * (5.1/1-5.1/4), the 3GPP vendor's AVP codes (7.1) and its experimental
 * result codes (8.1.2-8.1.4).
 */
export type RegistryKind = 'Application IDs' | 'Command Codes' | 'AVP Codes' | 'Result Codes';
/**
 * What the numbers of a `ValueTable` are, as `; Kind:` writes it.
 */
export type ValueKind = 'result-codes' | 'bits' | 'features' | 'values';
/**
 * An information element's category, the "Cat." column of a stage-3
 * document's per-command tables (TS 29.272 clause 5.2: "M" mandatory, "C"
 * conditional, "O" optional), or the "Category" column of TS 32.299's
 * message tables, which clauses 6.2.1.2 and 6.4.1.2 say are "as specified in
 * TS 32.240": "M" and "C" again, "OM" and "OC" operator provisionable,
 * mandatory and conditional ("all operator provisionable parameters (Oc and
 * Om)", clause 7.1.12), and a printed dash, "Not used in 3GPP" or "Not used
 * in CCR" in the row's description.
 */
export type Category = 'M' | 'C' | 'O' | 'OM' | 'OC' | '-';
export type CommandFlag = 'REQ' | 'PXY' | 'ERR';
/**
 * The layouts a clause names for an AVP's payload, each defined in the
 * clause cited. A closed set, read from TS 29.272 Release 19's clauses: a
 * layout no clause states is not here.
 *
 * - `e164-tbcd`: an international number (ITU-T E.164, at most 15 decimal
 *   digits) as a TBCD-string, TS 29.002 clause 17.7.8: two digits per
 *   octet, the first in bits 1-4, "1111" filling the last octet's bits 5-8
 *   after an odd count, with no octet for the nature of address and the
 *   numbering plan (TS 29.272 clauses 7.3.39, 7.3.85).
 * - `plmn-id`: MCC and MNC in three octets, TS 29.272 table 7.3.9/1 after
 *   TS 24.008 clause 10.5.1.13: MCC digit 2 and 1 in octet 1, MNC digit 3
 *   and MCC digit 3 in octet 2, MNC digit 2 and 1 in octet 3; a two-digit
 *   MNC sets MNC digit 3 to "1111".
 * - `plmn-id-prefix`: a `plmn-id` in the first three octets and further
 *   octets after it (TS 29.272 table 7.3.64/1, Trace-Reference).
 * - `digits`: decimal digits as text, a character each (TS 29.272 clauses
 *   7.3.4, 7.3.50).
 * - `labels`: one or more non-empty labels separated by dots, as text
 *   (TS 29.272 clause 7.3.32).
 * - `apn`: `labels`, or the wild card APN `*` (TS 29.272 clause 7.3.36).
 * - `apn-ni`: an APN Network Identifier as text (TS 23.003 clauses 9.1
 *   and 9.1.1): one or more labels separated by dots, each of letters,
 *   digits and hyphens, beginning and ending with a letter or digit, 63
 *   octets at most encoded (62 characters), not beginning with "rac",
 *   "lac", "sgsn" or "rnc", its last label not "gprs", in any case, and
 *   never the wild card `*`.
 * - `plmn-domain`: `mnc<MNC>.mcc<MCC>.3gppnetwork.org` (TS 29.272 clause
 *   7.3.105), MNC two or three digits and MCC three.
 * - `epc-plmn-domain`: `epc.mnc<MNC>.mcc<MCC>.3gppnetwork.org` (TS 29.272
 *   clause 7.3.43).
 * - `ip-address`: an Address of family IPv4 (1) or IPv6 (2) (RFC 6733
 *   clause 4.3.1), the clause allowing no other (TS 29.272 clause 7.3.98).
 * - `ip-address-ipv6-prefix`: an `ip-address` whose IPv6 address is a
 *   prefix, its lower 64 bits zero; an IPv4 address any (TS 29.272 clause
 *   7.3.35).
 * - `ip-address-ipv6-interface-id`: an `ip-address` whose IPv6 address is
 *   an interface identifier, its higher 64 bits zero; an IPv4 address any
 *   (TS 29.273 clause 5.2.3.26).
 * - `imsi-root-nai`: an IMSI's root NAI without the leading digit an EAP
 *   method prepends (TS 29.273 clauses 4.1.2.1.1, 5.1.2.1.1, 7.1.2.1.1 and
 *   9.1.2.1.1, after TS 23.003 clauses 19.2 and 19.3.2): where the NAI is
 *   `<digits>@nai.epc.mnc<MNC>.mcc<MCC>.3gppnetwork.org`, its letters
 *   ASCII's in any case, its user part is not the IMSI the realm's MCC and
 *   MNC begin with one digit before it, the MNC's three digits or, where
 *   the first is the 0 a two-digit MNC is padded with, its last two. Any
 *   other NAI is not read, a user part disagreeing with its realm
 *   otherwise among them.
 * - `time-zone`: the offset from UTC in units of 15 minutes, a sign and
 *   decimal digits, `+8`, a zero offset `+` (TS 29.272 clause 7.3.163).
 * - `mac-address`: a 6-octet MAC address as text, each octet two
 *   upper-case hexadecimal digits, separated by dashes,
 *   `00-10-A4-23-19-C0` (TS 29.273 clauses 5.2.3.23 and 5.2.3.30).
 * - `mac-address-any-case`: a `mac-address` whose hexadecimal digits may be
 *   of either case, `00-10-a4-23-19-c0`: IEEE Std 802's canonical format,
 *   which RFC 3580 clause 3.21 names as its verified erratum 1503 corrects
 *   it (RFC 4006 and RFC 8506 clause 8.50).
 * - `ip-filter`: an IPFilterRule (RFC 6733 clause 4.3.1) as TS 29.212
 *   restricts it: the action `permit`, a direction `in` or `out`, a
 *   protocol number or `ip`, `from` a source and `to` a destination, each
 *   `any`, `assigned` or an IPv4 or IPv6 number with an optional mask
 *   width, and optional ports, a list of ports and port ranges; no options
 *   and no `!` (TS 29.212 clause 5.3.34). Its `IpFilter` restricts it
 *   further, as each document's clause does: one direction, the keywords
 *   each end may take, and the ports one port, or one port or range (TS
 *   29.212 clauses 5.3.13, 5.3.54 and 5.4.2, TS 29.214 clause 5.3.8, ETSI
 *   TS 183 017 clause 7.3.17).
 * - `base64`: text in base64 (RFC 4648 clause 4): characters of its
 *   alphabet, four to a group, the last group padded with `=` (TS 29.214
 *   clause 5.3.77).
 * - `session-id`: a Session-Id's text, the sender's DiameterIdentity
 *   first, then a `;` and any text but none, the remainder (RFC 6733
 *   clauses 8.8 and 9.8.5), `aaa.example.com;1876543210;523`.
 * - `element`: an information element another document defines, carried
 *   whole: `document`, and the `clause` and `element` name where the
 *   clause gives them. Checked no further than a length rule states.
 */
export type Codec =
  | 'e164-tbcd'
  | 'plmn-id'
  | 'plmn-id-prefix'
  | 'digits'
  | 'labels'
  | 'apn'
  | 'apn-ni'
  | 'plmn-domain'
  | 'epc-plmn-domain'
  | 'ip-address'
  | 'ip-address-ipv6-prefix'
  | 'ip-address-ipv6-interface-id'
  | 'imsi-root-nai'
  | 'time-zone'
  | 'mac-address'
  | 'mac-address-any-case'
  | 'ip-filter'
  | 'session-id'
  | 'base64'
  | 'element';
/**
 * A keyword an IPFilterRule's address may be (RFC 6733 clause 4.3.1):
 * `any`, or `assigned`, the UE's address or prefix.
 */
export type IpFilterKeyword = 'any' | 'assigned';
/**
 * What an `ip-filter` end's ports, where given, may be: `ports`, a list
 * of ports and port ranges (RFC 6733 clause 4.3.1); `port-or-range`, one
 * port or one range (TS 29.212 clause 5.4.2); `port`, one port, no list
 * or range (TS 29.214 clause 5.3.8's source port).
 */
export type IpFilterPorts = 'ports' | 'port-or-range' | 'port';
/**
 * The one direction an `ip-filter` may take: `in` (uplink) or `out`
 * (downlink).
 */
export type IpFilterDirection = 'in' | 'out';
/**
 * What a `bits` rule says of the bits it names, and a `members` rule of
 * the members it names.
 *
 * - `at-most-one`: at most one of them is set ("excluding alternatives",
 *   "shall not both be set");
 * - `at-least-one`: at least one is set, or present ("At least one of the
 *   bits 0 and 1 shall be set to 1");
 * - `exactly-one`: of members, one instance of them in all ("Exactly one
 *   of either Auth-Application-Id or Acct-Application-Id");
 * - `set`: each is set ("it shall have bit 1 set");
 * - `clear`: each is clear ("shall have bit 0 cleared", "the 4 most
 *   significant bits of the octet ... shall be set to 0");
 * - `only`: none but these is set, or present ("only the bit 9 ... is
 *   meaningful, other bits shall be cleared").
 */
export type BitsRelation = 'at-most-one' | 'at-least-one' | 'exactly-one' | 'set' | 'clear' | 'only';
/**
 * What a `length` rule counts: the payload's octets, the decimal digits
 * an encoding carries (a TBCD-string's, or a digit string's), or the
 * characters of a text.
 */
export type LengthUnit = 'octets' | 'digits' | 'characters';
/**
 * ABNF bracket around an AVP reference inside a message/grouped rule.
 */
export type Presence = 'fixed' | 'required' | 'optional';
export type Severity = 'error' | 'note' | 'accepted';
/**
 * AVP header bits an AVP table's flag-rule columns can name.
 *
 * `P` is RFC 3588's "protected" bit. RFC 6733 deprecated it, but the
 * specifications did not stop printing it — TS 29.061, 29.212, 29.214 and
 * 29.273 all write flags cells like `V, P` — and a file that records what its
 * source document says has to be able to hold it.
 *
 * Declaration order is the canonical spelling order of a flags cell, so `P`
 * goes last: putting it anywhere else would rewrite every committed file for
 * no gain.
 */
export type AvpFlag = 'M' | 'V' | 'P';

/**
 * `index.json`: what the export is and which documents it holds. `generator`
 * marks the directory as an export, which a later export may replace.
 * `corpus_version` is null for a corpus other than the installed one.
 * `releases` are the 3GPP releases the corpus holds whole, oldest first: a
 * document of one of them that `pinned` gives no reason for is that
 * release's copy, read as the release reads it.
 */
export interface Index {
  corpus_version: string | null;
  documents: DocumentSummary[];
  generator: 'seanchai';
  mode: 'public' | 'self-hosted';
  releases: number[];
  schema_version: number;
  seanchai_version: string | null;
}
/**
 * A document as the index lists it. `path` and `raw` are its files in the
 * export; `raw` is null for a corpus with no raw mirror. `pinned` says why an
 * older release is held. `interfaces` are the Diameter interfaces or
 * reference points it specifies, or an RFC's application, from the corpus's
 * `interfaces.toml`: empty for none, null where the corpus does not say.
 */
export interface DocumentSummary {
  id: string;
  interfaces: string[] | null;
  path: string;
  pinned: string | null;
  publisher: '3GPP' | '3GPP2' | 'ETSI' | 'IETF' | 'OMA' | 'oneM2M' | 'Private';
  raw: string | null;
  reference: string;
  release: number | null;
  source: Source;
  specification: string;
  title: string;
  version: string | null;
}
/**
 * The document a file was read from. `local` and `text` are paths in the
 * export, the PDF of a self-hosted one and an RFC's text, null where absent.
 */
export interface Source {
  kind: 'etsi-pdf' | 'rfc-text' | 'other';
  local: string | null;
  text: string | null;
  url: string | null;
}
/**
 * `search.json`: what only the search page needs.
 */
export interface Search {
  entries: SearchEntry[];
  mentions: Mention[];
  schema_version: number;
}
/**
 * A name as one document means it. `target` is where the name is defined,
 * null for a hole. `defined_in` is the documents defining it, several for a
 * registry row. `abbreviation` is a command's or a registry row's own,
 * `wireshark_name` Wireshark's name for an AVP.
 */
export interface SearchEntry {
  abbreviation: string | null;
  across_releases: CrossRelease | null;
  data_type: DataType | null;
  defined_in: string[];
  document: string;
  identity:
    AvpIdentity | CommandIdentity | ApplicationIdentity | RegistryIdentity | ValueIdentity | ElementIdentity | null;
  kind: 'avp' | 'command' | 'application' | 'registry' | 'value' | 'element';
  name: string;
  target: Target | null;
  wireshark_name: string | null;
}
/**
 * A citation resolved outside the citing document's release, and the rule
 * that allowed it (`corpus.CrossRelease`).
 */
export interface CrossRelease {
  cited: string;
  cited_revision: string | null;
  citing: string;
  meant: string | null;
  revision: string | null;
  rule: string;
  version: string;
}
/**
 * An AVP's identity on the wire.
 */
export interface AvpIdentity {
  code: number;
  kind: 'avp';
  vendor_id: number;
}
/**
 * A command's identity. `application_id` is the effective one: the header's,
 * or for a header printing none the one an Application Scope block covering
 * its clause states, named in `application`. `header_application_id` is what
 * the header prints, null for a bare one.
 */
export interface CommandIdentity {
  application: string | null;
  application_id: number | null;
  command_code: number;
  header_application_id: number | null;
  kind: 'command';
}
/**
 * An application a document names in an Application Scope block.
 */
export interface ApplicationIdentity {
  application_id: number;
  kind: 'application';
}
/**
 * A row of a registry table, by the code space it allocates in.
 */
export interface RegistryIdentity {
  code: number;
  kind: 'registry';
  registry: RegistryKind;
}
/**
 * A name a value table gives a number: `value_kind` says of which sort, and
 * `avp` of which AVP; a feature's `application` and `feature_list_id` say which
 * list, as the table's caption does.
 */
export interface ValueIdentity {
  application: string | null;
  avp: string;
  feature_list_id: number | null;
  kind: 'value';
  value: number;
  value_kind: ValueKind;
}
/**
 * An information element of a command's table: its category and the
 * AVPs it maps to. `command` is the command the table describes, null
 * where it names none.
 */
export interface ElementIdentity {
  avps: string[];
  category: Category | null;
  command: string | null;
  kind: 'element';
}
/**
 * Where a link goes: a document's page, at a clause when `section` is set.
 * `name` is the AVP a re-used row's origin cell links to there, or the value
 * a result code's origin links to.
 */
export interface Target {
  document: string;
  name?: string | null;
  section?: string | null;
}
/**
 * A non-blank line of a corrected file, with the AVPs it names.
 */
export interface Mention {
  avps: string[];
  document: string;
  line: number;
  section: string | null;
  text: string;
}
/**
 * `documents/<id>.json`: one corrected file, with what the page shows of
 * it. `corrections` is keyed by citation, `TS29.272.py#area-scope-code`
 * or an interpretation's `TS29.272.dadx#imei-digits`.
 * `blocks` are its `; Type:` blocks in file order, by index into `lines`.
 * `bases` are the documents its header's `; Bases:` line names, by `id`,
 * in the line's order, each the copy the line's link goes to; a base the
 * export holds no copy of is left out.
 */
export interface Document {
  bases: string[];
  blocks: Block[];
  corrections: {
    [k: string]: Correction;
  };
  findings: Finding[];
  holes: Hole[];
  id: string;
  interfaces: string[] | null;
  lines: Line[];
  path: string;
  pinned: string | null;
  publisher: '3GPP' | '3GPP2' | 'ETSI' | 'IETF' | 'OMA' | 'oneM2M' | 'Private';
  raw: string | null;
  reference: string;
  release: number | null;
  schema_version: number;
  sections: Section[];
  source: Source;
  specification: string;
  title: string;
  version: string | null;
}
/**
 * A `; Type:` block of a file: lines `line` (its `; Type:` line) to
 * `last`, comments included. `fields` holds its other directives as printed,
 * `Name` to `Applies-To`; `name` and `abbreviation` are what its `; Name:`
 * or `; AVP:` names. What else it holds depends on `type`:
 *
 * - `rule` for a Message, Answer Message or Grouped AVP, with `command` for
 *   a Message and `avp` for a Grouped AVP, whose `fields` hold `Reprints`
 *   where it reprints another document's rule; a Message's `described_by`
 *   lists the Information Elements blocks that describe it, in any
 *   document (TS 29.228's describe TS 29.229's commands), and its
 *   `constrained_by` the Interpreted Constraints blocks of other
 *   documents holding on it (`command_target`), in document order then
 *   line order;
 * - `avp` and `values` for an Enumerated AVP;
 * - `columns` and `rows` for an AVP Table or Reused AVPs block;
 * - `columns`, `allocations` and `reservations` for a Registry;
 * - `value_kind`, `feature_list_id`, `application`, `avp_target` and
 *   `value_rows` for a Value Table, `avp_target` being where its `; AVP:`
 *   line links;
 * - `columns`, `element_rows` and `described` for an Information Elements
 *   block, `name` being the command it describes and `described` where the
 *   model finds that command, none where the block names none or several
 *   applications print it;
 * - `result_codes` and `described` for a Command Result Codes block,
 *   `name` being the command whose answer it lists codes of and
 *   `described` where the model finds that command, as an Information
 *   Elements block's;
 * - `interpreted`, `avp_target` and `readings` for an Interpreted
 *   Constraints block, `name` being the AVP it constrains, `avp_target`
 *   where its `; AVP:` line links, `request_target` where the request
 *   its rules read is printed, for a block scoped to an answer whose
 *   rules read one, and `fields` its scope (`Command`, `Application-ID`,
 *   `Command-Section`, `Request-Section`, `Within` or `Messages`) and
 *   `Versions`.
 *   `interpreted` is true only here: a person read the block in the
 *   clause's prose, and no document prints it as structure.
 *   `quoted_from_pdf` is true for a hand transcription's block, its quotes
 *   held to the text of the PDF the document was copied from.
 *   `command_target` is where the command is printed for a block whose
 *   `Command` names another document's, one the file's Information
 *   Elements blocks describe (TS 29.228's on TS 29.229's Cx commands):
 *   the block holds on that print as if its document had written it,
 *   `request_target` then being that document's request; null for a
 *   block on its own file's command or on none. That print's Message
 *   block lists it in `constrained_by`.
 *
 * `commands` marks where its lines name a command.
 */
export interface Block {
  abbreviation?: string | null;
  allocations?: Allocation[];
  application?: string | null;
  avp?: AvpHeader | null;
  avp_target?: Target | null;
  columns?: string[];
  command?: Command | null;
  command_target?: Target | null;
  commands?: CommandSpan[];
  constrained_by?: ConstraintRef[];
  described?: Target[];
  described_by?: ElementTableRef[];
  element_rows?: ElementRow[];
  feature_list_id?: number | null;
  fields: {
    [k: string]: string;
  };
  interpreted?: boolean;
  last: number;
  line: number;
  name?: string | null;
  page: number | null;
  quoted_from_pdf?: boolean;
  readings?: ConstraintReading[];
  request_target?: Target | null;
  reservations?: Reservation[];
  result_codes?: ResultCodeLine[];
  rows?: TableRow[];
  rule?: Rule | null;
  section: string;
  type: string;
  value_kind?: ValueKind | null;
  value_rows?: ValueRow[];
  values?: EnumEntry[];
  within_path?: string[];
}
/**
 * A row of a Registry block at `line`, `cells` as a `TableRow`'s. `code`
 * is null where the row prints a placeholder; `name` and `abbreviation` are
 * unquoted, null for a dash. `type` is the Diameter data type its Type
 * cell prints. `documents` are the exported documents its Defined-In cell
 * resolves to; `vendor` is an AVP Codes row's, the file's `; Vendor-ID:`.
 */
export interface Allocation {
  abbreviation?: string | null;
  cells: string[];
  code: number | null;
  documents?: string[];
  line: number;
  name?: string | null;
  type?: DataType | null;
  vendor?: number | null;
}
/**
 * What an AVP's `< AVP header: code vendor-id >` says; `vendor_id` is
 * null where it prints none.
 */
export interface AvpHeader {
  code: number;
  vendor_id: number | null;
}
/**
 * A Message block's header. `flags` in printed order; `application_id`
 * is the effective id, the header's or for a bare header the one the first
 * Application Scope block covering its clause states. `application` names
 * the application, as `CommandIdentity` reads it, and `application_clause`
 * is the clause to cite for it: for a bare header that covering block's,
 * which states the id, else the clause of the scope block naming it. Both
 * are null where no scope block names the application.
 */
export interface Command {
  application?: string | null;
  application_clause?: string | null;
  application_id: number | null;
  code: number;
  flags: CommandFlag[];
  header_application_id: number | null;
  request: boolean;
}
/**
 * Characters `start` to `end` of line `line` name a command: a Message
 * block's name, abbreviation or rule head, a half of a Command Codes row's
 * name or abbreviation, or a table's column for it. `block` indexes the
 * document's Message block for it; a registry half has none, and
 * `allocation` indexes its row in its own block's `allocations` instead.
 */
export interface CommandSpan {
  abbreviation?: string | null;
  allocation?: number | null;
  block?: number | null;
  code: number;
  end: number;
  line: number;
  name: string;
  request: boolean;
  start: number;
}
/**
 * An Interpreted Constraints block of another document holding on a
 * command: its document, clause, the AVP it constrains, and its `; Type:`
 * line in that document's `lines`, as its `Block.line`.
 */
export interface ConstraintRef {
  document: string;
  line: number;
  name: string;
  section: string;
}
/**
 * An Information Elements block: its document, clause and table label,
 * which tell two tables of one clause apart (a command's request and its
 * answer).
 */
export interface ElementTableRef {
  document: string;
  section: string;
  table?: string | null;
}
/**
 * A row of an Information Elements block at `line`, `cells` as a
 * `TableRow`'s: the element's `name` unquoted, null where the block's
 * columns are `AVP Cat` (TS 32.299's), the `avps` its mapping cell names
 * (`either`: one of them) or the cell as `printed`, its `category`, `M`,
 * `C`, `O`, `OM`, `OC` or `-` (not used), null for a blank cell, and
 * `depth`, how many levels it is set off under the grouped AVP rows above
 * it.
 */
export interface ElementRow {
  avps?: string[];
  category?: Category | null;
  cells: string[];
  depth?: number;
  either?: boolean;
  line: number;
  name: string | null;
  printed?: string | null;
}
/**
 * Quotes and the rules read from them. `partial` is true where the
 * reading ends in `partial`, the quotes stating more than the rules check,
 * and omitted otherwise.
 */
export interface ConstraintReading {
  partial?: boolean;
  quotes: ConstraintQuote[];
  rules: ConstraintRule[];
}
/**
 * A sentence an Interpreted Constraints block quotes, at `line`, the
 * first of the `> ` lines it is wrapped over, and its lines joined.
 */
export interface ConstraintQuote {
  line: number;
  text: string;
}
/**
 * A rule of an Interpreted Constraints block at `line`, a rule wrapped
 * over several lines at its first, by `kind`, as
 * the dictionary's `Rule`: `length` has `unit`, `low` and `high`; `range`
 * `low` and `high`; `exclude` `values`; `encoding` `codec`, and an
 * `element`'s `document`, `clause` and `element`, with `element_entry`,
 * the element registry's entry for it, omitted where it has none, and an
 * `ip-filter`'s `filter`, its further restrictions, omitted where it has
 * none;
 * `present-if`,
 * `absent-if`, `requires` and `excludes` their `conditions`, alternatives,
 * each conditions joined by `and`;
 * `default` its `value`; `bits` its `relation` and `bits`; `members` its
 * `relation`, `members` and `conditions`, none where it always holds;
 * `values` its `values` and `conditions`;
 * `equals` its `reference`; `occurs` its `low`, `high` and `conditions`,
 * none where it always holds; `members-total` its `low`, `high` (omitted
 * for no bound) and `conditions`, as `occurs`; `flag` its `avp_flag`,
 * `relation`, `deep` and `conditions`; `unique`, `absent`, `present` and
 * `text-only` nothing. A `length`, `range`, `exclude`, `encoding`, `bits`
 * or `equals` rule has `conditions` too, those after its `if`, omitted
 * where it always holds; `differs`, `at-most`, `at-least` and `below`
 * their `reference` and `conditions`, as `equals`.
 */
export interface ConstraintRule {
  avp_flag?: 'M' | null;
  bits?: number[];
  clause?: string | null;
  codec?: Codec | null;
  conditions?: ConstraintCondition[][];
  deep?: boolean;
  document?: string | null;
  element?: string | null;
  element_entry?: ElementEntry | null;
  filter?: ConstraintIpFilter | null;
  high?: number | null;
  kind:
    | 'length'
    | 'range'
    | 'exclude'
    | 'encoding'
    | 'present-if'
    | 'absent-if'
    | 'requires'
    | 'excludes'
    | 'default'
    | 'bits'
    | 'members'
    | 'members-total'
    | 'unique'
    | 'values'
    | 'equals'
    | 'differs'
    | 'at-most'
    | 'at-least'
    | 'below'
    | 'absent'
    | 'present'
    | 'occurs'
    | 'flag'
    | 'text-only';
  line: number;
  low?: number | null;
  members?: string[];
  reference?: ConstraintReference | null;
  relation?: BitsRelation | null;
  unit?: LengthUnit | null;
  value?: number | string | null;
  values?: (number | string | ConstraintValueRange | ConstraintLiteral)[];
}
/**
 * A predicate's condition: the AVP `root` and `path` name present,
 * holding `value` (a number, a name, a `ConstraintLiteral`, or the value
 * of the AVP a `ConstraintReference` names), holding one of `values`
 * (numbers, names and `ConstraintValueRange`s, or literals), or with `bit`
 * set, a number or a name; with `negated`, not so.
 */
export interface ConstraintCondition {
  bit?: number | string | null;
  count?: boolean;
  negated?: boolean;
  path: string[];
  root?: ('request' | '@header' | '@message') | null;
  value?: number | string | ConstraintReference | ConstraintLiteral | null;
  values?: (number | string | ConstraintValueRange | ConstraintLiteral)[];
  where?: ConstraintStepTests[];
}
/**
 * An AVP a rule reads beside its own, by `path`, the names from the
 * block's scope down to it, or with `root` `request` from the request
 * its answer answers, the block's `request_target`, or with `@message`
 * from the checked message's top level; with `@header`, `path` is one
 * field of the checked message's header (`R`, `P`, `E`, `T`,
 * `Application-ID`, `Command-Code`). With `count` true, omitted
 * otherwise, `count(PATH)`: how many AVPs the path names. `where`, its
 * instance selectors, omitted where it has none.
 */
export interface ConstraintReference {
  count?: boolean;
  path: string[];
  root?: ('request' | '@header' | '@message') | null;
  where?: ConstraintStepTests[];
}
/**
 * An instance selector on step `step` of a path: an instance of the
 * step's AVP is kept where each of `tests`, a condition on one of its
 * members, holds.
 */
export interface ConstraintStepTests {
  step: number;
  tests: ConstraintCondition[];
}
/**
 * An octet string a rule compares a payload with: `text`, the UTF-8
 * octets of its characters, or `hex`, its octets in lower-case
 * hexadecimal; `starts`, true where a payload beginning with those octets
 * meets it, omitted otherwise.
 */
export interface ConstraintLiteral {
  hex?: string | null;
  starts?: boolean;
  text?: string | null;
}
/**
 * A range in a list of items, `low` and `high` included, `high`
 * omitted for no bound.
 */
export interface ConstraintValueRange {
  high?: number | null;
  low: number;
}
/**
 * The element registry's entry for an `encoding element` rule
 * (`elements.Element`): the element as the rule names it (`document`,
 * `clause`, `name`), `title`, what it is, `check`, its checks in words,
 * `depth` (`full`, `partial`, `length` or `none`), `unchecked`, what the
 * checks leave out and why, and the `sources` read.
 */
export interface ElementEntry {
  check: string;
  clause: string | null;
  depth: 'full' | 'partial' | 'length' | 'none';
  document: string;
  name: string | null;
  sources: ElementSource[];
  title: string;
  unchecked: string | null;
}
/**
 * Where an element's layout is written (`elements.Source`): the
 * `document`, the `edition` read as its cover prints it (`V19.1.0`), the
 * `clause`, and `where` in it, a table, figure or ASN.1 type.
 */
export interface ElementSource {
  clause: string;
  document: string;
  edition: string;
  where: string;
}
/**
 * How a clause restricts an `ip-filter`: the one `direction` it takes,
 * omitted for either, and its `source` and `destination` ends.
 */
export interface ConstraintIpFilter {
  destination?: ConstraintIpFilterEnd;
  direction?: IpFilterDirection | null;
  source?: ConstraintIpFilterEnd1;
}
/**
 * What one end of an `ip-filter` may hold: an address always, the
 * `keywords` among `any` and `assigned`, and `ports` of that form
 * (`ports`, a list of ports and ranges; `port-or-range`; `port`).
 */
export interface ConstraintIpFilterEnd {
  keywords?: IpFilterKeyword[];
  ports?: IpFilterPorts;
}
/**
 * What one end of an `ip-filter` may hold: an address always, the
 * `keywords` among `any` and `assigned`, and `ports` of that form
 * (`ports`, a list of ports and ranges; `port-or-range`; `port`).
 */
export interface ConstraintIpFilterEnd1 {
  keywords?: IpFilterKeyword[];
  ports?: IpFilterPorts;
}
/**
 * A registry's `; RESERVED first..last` line at `line`.
 */
export interface Reservation {
  defined_in?: string[];
  first: number;
  last: number;
  line: number;
  purpose?: string | null;
}
/**
 * A row of a Command Result Codes block at `line`: the code's `name`
 * unquoted, and the `value` and `vendor_id` (0 for a Result-Code value) the
 * result-code tables give it, null where none does.
 */
export interface ResultCodeLine {
  line: number;
  name: string;
  value?: number | null;
  vendor_id?: number | null;
}
/**
 * A row of an AVP Table or Reused AVPs block at `line`. `cells` are as
 * printed, one per column, quotes kept: `""` is a blank cell, `-` a dash.
 * The rest is what needs more than a cell to read: `name` unquoted, `code`
 * and `type` where the row prints a code and a Diameter data type,
 * `vendor` the vendor space the row places the AVP in (its Vendor-ID cell,
 * else its V flag read with the file's `; Vendor-ID:`), and `marks` each
 * mark column's marks, unquoted, with no marks for a dash and no entry for a
 * blank cell.
 */
export interface TableRow {
  cells: string[];
  code?: number | null;
  line: number;
  marks?: {
    [k: string]: string[];
  };
  name: string;
  type?: DataType | null;
  vendor?: number | null;
}
/**
 * A block's ABNF rule: the name its `::=` line at `line` defines
 * (`answer-message` for an Answer Message block) and its members in file
 * order, struck ones included.
 */
export interface Rule {
  line: number;
  members: Member[];
  name: string;
}
/**
 * A member of a rule, at its `line`. `qualifier` is as printed (`1*`,
 * `*2`, or empty); `min` and `max` are RFC 6733 clause 3.2's bounds, `max`
 * null for none. A `strikethrough` member is one the document prints struck
 * through and the rule keeps. A `struck` member is a commented-out line keeping its `;
 * strikethrough`, as the document strikes it, and no member of the rule the
 * corpus reads.
 */
export interface Member {
  bold?: boolean;
  line: number;
  max: number | null;
  min: number;
  name: string;
  presence: Presence;
  qualifier?: string;
  strikethrough?: boolean;
  struck?: boolean;
}
/**
 * A Value Table row at `line`. `section` is a result code's own clause,
 * `mark` a feature's M/O, `origin` the document a result code's row says
 * defines it, and `origin_target` where its token links.
 */
export interface ValueRow {
  line: number;
  mark?: string | null;
  name: string;
  origin?: string | null;
  origin_target?: Target | null;
  section?: string | null;
  value: number;
}
/**
 * A line of an Enumerated AVP's body at `line`: a `value` with its
 * `name`, or a `reserved`, `void` or `vendor-specific` range `first` to
 * `last`. `description` is what the line says of it.
 */
export interface EnumEntry {
  description?: string | null;
  first: number;
  kind: 'value' | 'reserved' | 'void' | 'vendor-specific';
  last: number;
  line: number;
  name?: string | null;
}
/**
 * A declaration the file cites, by its reason.
 */
export interface Correction {
  kind: 'correction' | 'delete' | 'insert' | 'supply' | 'interpret' | 'accept';
  reason: string;
}
/**
 * A linter finding on the file. `accepted_by` cites the acceptance, whose
 * reason is in the document's `corrections`.
 */
export interface Finding {
  accepted_by: string | null;
  message: string;
  origin: string | null;
  rule: string;
  section: string | null;
  severity: Severity;
}
/**
 * A name the corpus cannot complete (`model.Hole`): the document that falls
 * short, what it leaves unstated in `missing`, and what it does state.
 * `recorded` is the reason the corpus's record of known holes gives.
 */
export interface Hole {
  across_releases: CrossRelease | null;
  code: number | null;
  conflict: string | null;
  data_type: DataType | null;
  flag_rules: FlagRules | null;
  missing: string[];
  name: string;
  origin: string | null;
  recorded: string | null;
  reference: string;
  section: string | null;
  undefined: UndefinedBlock | null;
  vendor_id: number | null;
  version: string | null;
  wireshark_name: string | null;
}
/**
 * AVP flag rules, as a table's columns place the flags. `application_defined`
 * holds a bit RFC 6733 leaves to the application using the AVP.
 */
export interface FlagRules {
  application_defined: AvpFlag[];
  may: AvpFlag[];
  must: AvpFlag[];
  must_not: AvpFlag[];
  should_not: AvpFlag[];
}
/**
 * The `Undefined AVP` block declaring a name no document defines.
 */
export interface UndefinedBlock {
  cited_in: string[];
  note: string | null;
  page: number | null;
  section: string;
}
/**
 * One line of a file. `anchor` is the clause this line is the link target
 * of, `section` the clause it sits in, and `warning` marks a raw line the
 * corrected file changes.
 */
export interface Line {
  anchor?: string | null;
  section?: string | null;
  tokens: Token[];
  warning?: boolean;
}
/**
 * A span of a file's text. Every token joined gives the file, byte for
 * byte. Highlighting is the client's, from the editor grammar; `kind` marks
 * only the `;;` comments, a note citing a declaration as `correction-note`.
 */
export interface Token {
  avp?: string | null;
  correction?: string | null;
  kind?: ('comment' | 'correction-note') | null;
  source?: Citation | null;
  target?: Target | null;
  text: string;
}
/**
 * A place in the source document, for a link into it. `name` and `row` mark
 * an AVP-table row's name, whose source is its table and not its definition.
 */
export interface Citation {
  name?: string | null;
  page?: number | null;
  row?: boolean;
  section: string;
}
/**
 * A clause of the file, for its table of contents. `title` is what the file
 * places there: "Message User-Data-Request", "AVP Table", "Grouped AVP
 * Server-Capabilities", or "AVP PCSCF-FQDN" for a clause only a table row names.
 */
export interface Section {
  page: number | null;
  section: string;
  title: string;
}
/**
 * `documents/<id>.raw.json`: the raw mirror of a file, for the raw view,
 * with its own `blocks`, by index into its own `lines`.
 */
export interface RawDocument {
  blocks: Block[];
  id: string;
  lines: Line[];
  schema_version: number;
}
/**
 * `commands.json`: every document's commands and Command Codes registry
 * rows, in document order, and each application's name by its id as the
 * first Application IDs registry naming it prints it, for what a page
 * shows of a command another document defines.
 */
export interface Commands {
  applications: {
    [k: string]: string;
  };
  commands: IndexedCommand[];
  registry: IndexedCodeRow[];
  schema_version: number;
}
/**
 * A Message block, as `commands.json` lists it across the corpus:
 * `document` is the document's `id`, `line` its `; Type:` line, `flags` the
 * header's in printed order, `header` the id the header prints and
 * `application` the effective one.
 */
export interface IndexedCommand {
  abbreviation: string | null;
  application: number | null;
  code: number;
  document: string;
  flags: CommandFlag[];
  header: number | null;
  line: number;
  name: string;
  page: number | null;
  scope: Scope | null;
  section: string;
}
/**
 * The Application Scope block naming a command's application, and for a
 * bare header the one stating its id (`Command.application` and
 * `application_clause`).
 */
export interface Scope {
  name: string;
  section: string;
}
/**
 * A Command Codes registry row with a code and a name, at `line` of
 * `document`; `defined` is the documents its Defined-In cell resolves to.
 */
export interface IndexedCodeRow {
  abbreviation: string | null;
  code: number;
  defined: string[];
  document: string;
  line: number;
  name: string;
  page: number | null;
  section: string;
  table: string | null;
}
