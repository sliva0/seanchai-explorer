# Seanchaí Explorer

A static site over the [Seanchaí](https://github.com/sliva0/seanchai) corpus, live at
<https://sliva0.github.io/seanchai-explorer/>: every Diameter dictionary read from 3GPP
specifications and RFCs as one page, highlighted with the corpus's own TextMate grammar,
with a source pane beside the text showing the document it was read from. AVP and command
names link to their definitions and details, section and page numbers to the source
document, and search covers specifications, AVPs, commands, applications, registry rows,
result codes, bits, features, an integer AVP's named values, information elements and every line of text; a name is also
found by its initials or a misspelling, labelled approximate and listed after the precise
matches. A result lists its documents one a line, and past ten, the first ten with a
toggle for the rest. A command's members carry what its specification's Information
Elements tables say of them, their element and category (M, C or O, and TS 32.299's OM, OC
and dash), with the way from a
member to its row and back, in that document or another. What a clause's prose says of an
AVP's value or presence, as a reader read it, is shown as interpreted constraints: in the
text in the order of the document, and in words where the AVP is read. It is unofficial
and not affiliated with or endorsed by any of the specifications' publishers. The site
holds no Python and reads only what `seanchai export` writes.

The index opens with a search box, which `/` focuses from any page, what the site is, and
one line of what it was built from, its corpus, seanchai and build mode, with links to the
project on GitHub and PyPI. It lists the
documents a publisher at a time, in a tab each, with how many it holds. 3GPP's, or any
publisher's with releases, are a release at a time, in a lighter row of tabs: each release
the corpus holds whole, newest first, and `Older copies`, the copies of older releases held
for what a newer document cites, each with its release and why it is held. A row is
number, version where there are releases, interfaces and title, and a click anywhere on it
opens its document, as a link does: Ctrl or the middle button in a new tab, while a drag
over its text selects it. The tab shown is in the address, `#index/ietf`,
`#index/3gpp/18` or `#index/3gpp/older`, the first publisher's newest release plain `#`,
so a link or Back and Forward come back to it, and the header's Index goes to the tab last
shown in the browser. Pressing `?` in the site shows the help: the same list of mouse and
keyboard controls and line marks as below, and the PDF viewer's keys in a self-hosted build
only. The index, search and the Wireshark page are one column
centred in the window, 64rem at most, and scroll at the window's edge; a narrow window gives
the column its whole width but a 1rem gutter.

The header's Wireshark page offers Seanchaí's Wireshark plugin, with its links set to the
copy of the site it is downloaded from. Viewed at one of the addresses the build counts as its
own (`SEANCHAI_EXPLORER_URLS`, below), where the served file's line says the first of them, it
offers the file as served, a plain download and one command for every POSIX shell and fish,
a `curl` to a `.part` file beside the plugin and a `mv` over it once whole, so a dropped
connection leaves the plugin as it was; anywhere else it sets this
site's address in the file as its download and install commands fetch it. Every build shows
the page as a `SEANCHAI_UNLINKED=1` one shows the index, with no introduction: a line on
what the plugin does and the Wireshark it needs, the install commands, the download, the
folders and the restart, and nothing else open. The rest is in four blocks folded under
their headings until a click, Enter or Space opens one, nothing keeping them open from one
visit to the next: "Findings and filters", each severity's expert info field, the filter for
messages with one and what it reports in a line (an error `seanchai.violation`, a warning
`seanchai.warning`, a note `seanchai.note`, `seanchai.interpreted` for a rule read from
the prose, `seanchai.flag_preferred` for an M or P bit held to the document defining the
interface where no text says which governs, and a Chat `seanchai.other_interpreted`, filtered
by `seanchai.other_reading`, for another print's rules, not counted), and the tshark command;
"Rules not checked", what `seanchai.unchecked` and `seanchai.unchecked.reason` hold and each
reason in a line, the build test holding them to the plugin's own list; "Limits", what would
otherwise look like the plugin's mistakes, as where a finding's expert info sits: from
Wireshark 4.7 on Wireshark's own row for the AVP, or for the message or grouped AVP lacking
it, the plugin's subtree listing every finding too, and before 4.7 in that subtree alone; and "Version and links", what the plugin was built from, that its
findings link to this site, which its Explorer address preference changes, and, where the
install sets this site's address, the site the served file links to instead. What a
finding's line looks like, which print a message several read is held to, and the plugin's
other counters are left to the plugin itself and Seanchaí's own documentation.

## Mouse

| On a name | |
|---|---|
| Click | its Details or Definition, as "Click goes to" in the document toolbar says, in the source pane only; where the pane cannot show the source, the inspector; with "Click shows uses" on, its popup |
| Alt-click | the same place in the text and the pane |
| Right-click | its popup: uses, flags, the tables stating it and its interpreted constraints, each place with `Jump to`, which moves both panes, and `Show in source`, the source pane only |
| Ctrl-, Shift- or Cmd-click | the browser's |
| `; Section:`, `; Page:` or `; Table:` in a block header | that place in the source document |
| `; Command-Section:` or `; Request-Section:` in a block header | the section printing the command, or the request its rules read |
| a table in a popup or the inspector | the table's block in the text |

| Line marks, after a line's end and left out of a copy | |
|---|---|
| `C`, `OC`, `OM` | a member's category in its Information Elements table, where its brackets cannot say it; a click opens the row |
| `M`, `O`, `C`, `-` in a warning's colour | a category the ABNF brackets contradict; a click opens the rows |
| `¶` | interpreted constraints hold for the AVP here: its title lists the rules, a click opens them with their quotes |

The text is what is being read and the pane only beside it, so a plain click leaves the
text where it is. "Click goes to" is kept in the browser for every document. In a window
too narrow for the pane, it and "Click shows uses" fold under the toolbar's "Click options".

A definition is the row of the first AVP table listing the name, or the clause its link
names where that is another document's or there is no row. Where that row lists the AVP
as another document's, a `Reused AVPs` row's From or a table's Defined-In, it is no
definition: the definition is the clause the From cell links to in the document defining
the AVP, the edition of the release being read where the build holds it, else its newest,
followed on where that document reuses it in turn and stopping where a chain comes back,
and the row is where it is `Reused`. A popup lists every place an AVP is declared, each
one click away, but the one it was opened on: `Definition`, a note saying so where the
build does not hold the defining document; `Reused`; `Rule`, its Grouped AVP rule in this
document, as TS 29.272 prints one in 7.3.194 for Communication-Pattern-Set, reused from TS
29.336; and `Details`. Where the Definition or the Reused row is a row the popup shows for its
flags or From, that row's title says so, `AVP Table 9.2 · RFC 7944 · Definition`, and is the
way there, no place repeating it. Details are the clause that row points to, and are left out where it
points nowhere else; a click then goes to the definition. A reused row's Details are the
clause its name links to in its own document, its From cell keeping its link to the
defining one. An alt-click on the rule of a reused AVP, whose Details it is, goes to the
definition instead, and Back returns to the rule.

A fact a popup states has the way to the place stating it on its own line: the member's
line, which says its brackets and its bold, `Show in source` after `Here:`; an element and
its category, `Element: Wildcarded PSI (See 7.1A) · O, optional`, the document, clause and
table of the row stating it, `TS 29.328 · 6.1.3 · table 6.1.3.1`, a link to that row in
that document's text, loaded as the view goes there and kept on the jump list, then `Show
in source`, one for each table stating it, which the pane opens at that row, found by the AVP in
the table's second column, its match selected; a line gone to in another document moves the pane
to the row or member it is once that document has loaded; a row's flags and From, its table a link to the
row and `Show in source`; a command's application id where its header prints none, the
clause it is from a link. An Information Elements table's rows print no condition: their
Description cell stays in the document, which `Show in source` opens at the table.

A popup shows what holds where it was opened, the rows on the way from there to the
definition. First this document's rows applying there: the row opened on, or those of a
table whose commands the command read in is among, as TS 29.061's Reused AVPs 20.5.1 for
SGmb's RAR, or beside which no command stands, as an RFC's for the whole document, each with
all its cells, `applies here`. Then each row the way passes through in a document reused from,
its From alone, and the row giving the AVP its code, with what defines it alone, its flags:
its marks of one interface's use, as TS 29.212's Acc-Type and Applicability for Gx, are shown
only where it is that interface's own table read there. Every other row of the documents at
hand naming the AVP, another interface's table of this document or of the one defining it,
as TS 29.212's Gxx, Sd and S15 tables in TS 29.061's popup, is under `Also named in`, closed
under Uses, each a link to its row. Where no table of this document is known to apply, read
in no command, as on a Grouped rule's head, in prose or within a grouped AVP, or in a command
no table stands for, the way starts at the row its places go by, and a line above the rows
says so. What the rows on the way say alike is said once: a row saying all of what a row
above it says is not shown, named under that one, `Also in AVP Table 6.3.0.1 · TS 29.229`; a
row giving the same flags beside cells of its own shows those cells alone, its table named
under the first, `Same flags in AVP Table 7.1.0.1`; flags that differ from those of the first
row giving flags are shown, with how, `Flags differ from AVP Table 6.3.1, which applies here:
M not stated in this table, must not be set in that one`.

A popup says nothing the place it was opened on prints: on a Grouped AVP's rule, no
Contents, which the rule's lines print, and no Rule; on a table's row, its flags in one
line of words with `?` for what its columns mean, rather than its cells again, and not
the row as a place; in a command's own block, neither its AVPs nor its block as its
Definition; in an Interpreted Constraints block, that block's rules in words and element
entry alone, not its scope, rules as printed, quotes or place. Opened anywhere else, those
sections are there. A row of a `Reused AVPs` block with no `; Table:`, an origin a clause's
prose states, is that clause, which is its name's Details.

The PDF pane moves across only to what it goes to out of view: fit to width fits the page
at hand, and a document's landscape pages, as TS 29.328's, are wider at that scale, so the
pane scrolls across, but a name's match, a quote, a page, a chapter or a clause the pane is
sent to comes to its top with the pane left where it is across, unless it is out of view
there, as it can be zoomed past the page's width: a match then comes to the middle, and a
page or a clause to its left edge.

Where the pane cannot show a document's source, as for a public build's PDFs, it is an
inspector instead: a plain click on a name shows there what its popup would say, its
code, type, flags, members or values, uses, Definition and Details, and opens no popup;
the toolbar's box switching the pane on and off reads `Inspector` there, where it reads
`Source` beside a source the pane shows.
The text stays where it is, and the pane's header links to the publisher's copy at the
page the click would have gone to. A place in a document the pane does read, as an RFC,
it goes to as before. Where there is no pane at all (a document in no format it reads, a
narrow window) a click does what an alt-click does. A popup offers only `Jump to` for a
place the pane cannot show.

A value's name goes to its row the same way, and a `; Section:` or `; Page:` link to its
clause, or with no pane to the publisher's copy in a new tab. A `; Table:` number goes to
its table: a clause can hold several, as TS 29.272's 5A.2.1.1.1 does UVR's and UVA's, so
the PDF pane goes from the block's page to the nearest one printing the table's caption,
`Table 5A.2.1.1.1/2:`, and marks it there, past a sentence naming the table, and the RFC
reader to the table above its `Table 1:` caption; where no caption names it, as a `; Table:`
no RFC table has, to its clause. With no pane it opens the publisher's copy at the block's
page, as a page link does, no better anchor there being. A table a popup or the inspector
names, "Here: an element of ULR · table 5.2.1.1.1/1", the table an interpreted rule was read
from, or a place's "· table 6.1.1.1", links to the block printing that `; Table:` in its
document's text, wherever that is. The document a `; Bases:`,
`; Obsoletes:`, `; Reprints:` or `; From:` line names goes to that document. A result code's `from`
document goes to the code's row there, and its popup says the code is defined there.

A command is a name too: its name and abbreviation in its `; Type: Message` block, a
Command Codes registry row's two halves, and a per-command column of an AVP table, as TS
32.299's ACR to CCA. Its definition is its block, a registry half's the block of its code
in the document the row cites; it has no Details. Its popup says what its header does
and where its application id comes from, and offers the other half and its registry rows,
this document's, its print's document's and those saying it is defined there; every other
document printing it, apart from them those printing its name for another command, and
other documents' registry rows of its code are under `Also named in`, closed.

An `Information Elements` block is a specification's table of a command's information
elements, the AVP each maps to and its category: M mandatory, C conditional, O optional,
which the text colours as the grammar scopes it. TS 32.299's tables name no element, only
the AVPs, each grouped AVP's members set off four spaces a level under its row, and use
TS 32.240's categories too, OM and OC, mandatory or conditional where the operator
provisions it, and a dash, not used. A row set off so is a member of the grouped AVP above
it: its popup says which, `A member of Multiple-Services-Credit-Control › Requested-Service-Unit`,
and goes to that row, `Under`, and its interpreted constraints are those holding within
that AVP. Where a document prints a command more than once under one application, as TS
29.273 does Diameter-EAP-Request for SWa, STa and SWd, the block's `; Command-Section:`
names the clause of the one it describes, a link to it. The tables describing a command are those
the export lists for its block, so where a clause prints a command twice, as TS 29.272's
7.2.9 does IDR for S6a's and S6d's application ids, each block has its own. A member of
the command's `; Type: Message` block that a table names has its popup or inspector name
the element and its category, each with the row stating it, a link to that row. Its line shows the
category only where it says what the brackets do not, laid over the text after its end and
left out of a copy: a C, OC or OM, which no brackets say, and, in a warning's colour with a
title saying how, a category the brackets contradict, an M on `[ ]`, an O, C, OC or OM on
`{ }` or `< >`, or a dash on a member the body holds, which the corpus's linter notes as
`element-optional-in-abnf`, `element-required-in-abnf` and `element-unused-in-abnf`. An M on `{ }` and an O on `[ ]` the brackets say already, so
their lines show none, nor does a row offering one of several AVPs, as `Result-Code` or
`Experimental-Result`. An AVP in a row goes back to the
member, `Member`, which may be in another document: TS 29.328's and TS 29.228's tables
describe TS 29.329's and TS 29.229's commands, and those two documents hold nothing else.
A row naming an AVP the rule lacks says so, as does a table naming no command, and a
command's popup lists its tables and each AVP's category. The section list titles a clause
of tables by the commands they describe, as `Information Elements ULR, ULA`. Search lists
the elements in a section of their own, by their names in the tables, each with its
command, category and AVPs, and its link going to its table's clause.

A `Command Result Codes` block is a procedure's table of the result codes its answer may
carry, "Result-Code AVP value | Condition", each code a name the table prints with no
number, which the export finds in the corpus's result-code tables (TS 29.228 table
6.2.2.1.1, Push-Profile-Answer's). Its `; Command:` and `; Command-Section:` find the
answer as an Information Elements block's do. Each code is a name as a value row's is: a
click finds its row in the source, and its popup says its number and AVP, `Result code 5009
of Experimental-Result-Code · listed for PPA`, and goes to its row in the document defining
it, `Defined in`, which it loads, the one printing the answer, this one or for a Result-Code
value RFC 6733. The answer's popup lists the blocks naming it, `Result codes`, of this
document and of the one printing the answer where it is loaded.

An `Interpreted Constraints` block is what a clause's prose says of an AVP's value or
presence, "encoded as a TBCD-string", "values 0 to 255", "shall be present only if bit X
is set", as a reader read it: each rule follows the sentences it was read from, verbatim.
No document prints it as structure, so the site marks it as interpreted wherever it shows
it, quietly. The blocks stand in the corrected text after the blocks of their clause and
read as the rest of it, in the same font and colours: a quote is its `> ` lines, as the corpus
wraps it at 80 columns, a bare `>` between two quotes of one reading, in a string's hue a little
dimmer than the rules read from it, each line wrapped at the pane's edge under its first letter
after `> ` where the pane is narrower, and the names it prints are its words, no links; a rule
its kind and operands as the grammar scopes them, a long one wrapped at the pane's edge
four characters in past its own indent. Two things mark a block as interpreted: a
thin rule left of its lines, in the hue of the ¶ below, and its `;; interpreted` note.
The note is plain text, whose title says what it cites, the block in the `.dadx` file of
interpreted-constraint blocks it is written in, `(TS29.272.dadx#imei-digits)`: unlike a
correction's `;; corrected`, `;; supplied`, `;; inserted` or `;; deleted`, which opens its
record under the line, what it cites on a line of its own, then why, nothing else printing
it, its record would say only the clause and the quotes the block prints right under it.
A hand transcription's block, ETSI TS 183 017's, whose quotes are held to the PDF the
document was copied from, says so at the note's end, `, quoted from the PDF`, and nowhere
else; its quotes' `Source` opens that PDF where the build holds it, and where it does not
there is no `Source`. The raw text has none.
"Interpreted" in a document toolbar hides them and shows them again, kept in the browser
for every document; a move to a line among them shows them for that page. A block holds
for its AVP where Seanchaí's constraints.md ("Precedence") says, and its scope line says no
more and no less. One with no scope holds wherever the document reads the AVP, "wherever used,
where every step down to it is listed, not where only * [ AVP ] admits one"; within a grouped AVP
(`; Within:`), "within APN-Configuration, where it and every step down to it are listed, …"; for
one application's messages where `; Application-ID:` follows it, "within Supported-Features, in
3GPP Sh/Ph messages, …"; but the rules on the AVP's own value of the document defining it (its
length, range, values, encoding, bits, reading nothing but the AVP), and every rule but a `flag`
or `unique` one of a block marked `; Holds: format`, hold wherever the AVP is carried, "wherever
carried, where only * [ AVP ] admits it too", a block of both saying which rules are which; and a
block with no scope of the document defining the AVP adds "unless the document reading it has
its own rules on it with no scope", which set it aside. A block in a command (`; Command:`) holds
on the one print of it its `command_target` names, and at the message's top level alone: where the
document prints the command more than once its scope line says which, "in DEA (3GPP STa, clause
5.2.2.1.2)"; within a path of grouped AVPs in a command (`; Command:` and then `; Within:
SIP-Auth-Data-Item/SIP-Digest-Authenticate`), "within SIP-Auth-Data-Item › SIP-Digest-Authenticate
in MAA", only at that path of that print, never on the grouped AVP's definition or in another
command. An Information Elements row holds the blocks of the print its table describes, of the
table's `; Application-ID:`, so TS 29.273's SWm AA-Answer table holds SWm's blocks and not STa's,
and a nested row those of its path. A block on every answer or request (`; Messages: answers` or
`requests`), as RFC 6733's "The Destination-Realm AVP MUST NOT be present in answer messages",
"never sent in these answers", holds in each answer of its own document and of every document
built on it, as its `; Bases:` line says, through another too, at the message's top level, where
the answer's ABNF can carry what its rules read, but where that document has a block of its own on
the AVP in the command, which sets it aside, said in full, "in every answer of RFC 6733 and of the
documents built on it, where its ABNF can carry what the rules read, unless the command's own
document has rules on the AVP there"; one reading the request adds ", not in an E-bit answer", as
an `<answer-message>` answers any request. `node scripts/check-scopes.mjs`, which the build runs
after `prepare`, holds every row of every document to this: each rule block the site shows on a
row must be one the export's scope data place there, and none they place there may be missing,
and every rule of the export but a `text-only` one must be said in words, of a kind, form and
codec the site has words for, or the build fails, naming the rule. A member, table row or Information Elements row reading an AVP
that blocks hold for there has a ¶ after its line, a paragraph's mark for a rule read from
prose, beside any category. Its title says where the rules were read from, "From this row's
description:", "From this member's description in table 5.2.2.2.1/1" or "From the prose of
section 7.3.102", then each in words, a text-only one as "not checked" and its quote, and under
the rules of a reading ending in `partial`, whose quote states more than they check, "Partly
read: the quote says more"; a click on it, or Enter, opens the AVP's popup, or the inspector where the
pane is one, at them, unfolded and flashing. The popup and the inspector list them in a section of their
own, on a faint tint of the ¶'s hue behind a firmer rule than the text's, folded as Uses is
under a heading counting them and saying what they are, `Interpreted 5  2 on this AVP · 3
reading it`, opened by a click and by nothing kept from one popup to the next; each rule once, in
words, as the text prints it its title; a rule the words cannot say, of a kind or shape the site
does not know, or holding a number past 2^53 that JavaScript reads inexactly (the corpus has none, and a build refuses one), is shown as printed alone ("3 octets", "0 to 255", "always 3", "TBCD-encoded E.164 number",
"present only if any DSR-Flags has bit … set", "defaults to FALSE when absent" for a `default`,
"at most one of bits 3, 6 set", "bit 1 set", "bits 4, 5, 6, 7 clear" or "no bits set except 9"
for `bits`, of an unsigned integer or an OctetString's octets read as one big-endian
number, "at least one of A, B present", "no members present except IMEI, Software-Version", "at most
one instance of Redirect-Address-IPAddress or Redirect-Address-URL present" or "exactly one
instance of … present" for `members`, every instance of each name counted, with "if" and its conditions where it holds only there, "no members
present except Final-Unit-Action if any Final-Unit-Action in this QoS-Final-Unit-Indication is
TERMINATE", "at most 2" or "exactly one if Content-Version is present" for `occurs`, how many
instances its scope holds, a condition on the AVP it counts met by any instance of it, "at most one
if any Specific-Action is INDICATION_OF_LOSS_OF_BEARER and any Specific-Action is one of …" (TS
29.209's RAR, two values never sent together), "unique across APN-Configuration instances" for `unique` within one,
"is 1 if any Monitoring-Type is 1" for `values`, and without `if` "is one of octets starting
with the UTF-8 encoding of “PCEF”, octets starting with the UTF-8 encoding of “PCRF”", text in
curly quotes, its spaces as written and its UTF-8 octets beside it where it is not all printable
ASCII, "“é” (UTF-8 0xc3a9)", and octets in hex with their text where every octet is printable
ASCII or a line end, "octets starting with 0x75706c696e6b0a (“uplink\n”)", "holds the same value as each User-Name in the request (holds where there is none)"
or "… as the number of SIP-Auth-Data-Item instances" (`count(…)`), a selector after "instances",
"the number of Load instances (those where any Load-Type is PEER) at the message's top level",
for `equals`, "differs from each Called-Party-Address (holds where there is none)", "is at most each
SIP-Number-Auth-Items in the request (…)", compared with every value the target names,
"is at least …" or "is below …" for `differs`, `at-most`, `at-least` and `below`, "holds exactly one
member in all" or "holds at least one member in all" for `members total`, which counts the members
a `* [ AVP ]` admits too, "M flag clear" for `flag`, with ", here and on each AVP framed inside it, down through members
typed Grouped (not into Failed-AVP, a group that does not frame, or past 32 levels)" where `deep`,
"at least 16 octets" for an open range (`16..*`), a condition on the header, "the message's
Command-Code is 272 and the message's R (Request) flag is clear" (`@header/…`), on the message
the rule is read in, "VCS-Information in the message's top-level Service-Information" (`@message/…`), or on
the instances a selector picks, "Subscription-Id (those where any Subscription-Id-Type is
END_USER_IMSI) is present" (`Subscription-Id[…]`), each name in it linked as a path's is, "never sent in STR" for `absent`, "required in AA-Request" for `present`, an
AVP its scope always holds though its ABNF prints it optional, an APN Network Identifier as
"APN Network Identifier (no Operator Identifier)", TS 29.272's and TS 29.273's Served-Party-IP-Address
as "IPv4 address, or IPv6 prefix (lower 64 bits zero)" or "…, or IPv6 interface identifier (higher 64
bits zero)", TS 29.273's Mobile-Node-Identifier as "IMSI root NAI, no digit prepended to the IMSI", an IP filter in its codec's words and the
restrictions its clause adds, "IP filter rule (permit, no options): out only; source an
address or “any”, ports: a single port or range; destination an address or “assigned”",
a Feature-List's bit by its features table's name "any Feature-List has feature “Update-Eff”"),
with its quote, one line ending in an
ellipsis where it is longer, its title the whole sentence, which a click, Enter or Space opens
whole and closes again, and where the pane shows the document a `Source` button sending the
pane to that sentence, as the block's place's `Show in source` does to its first: the PDF
viewer finds its first dozen words, or six, from the clause's heading on through its
subclauses and a page past, compared on letters and digits alone, and selects them; the RFC
reader marks and flashes every line of it, from its first words through to its last, over a
page's running footer and header; where the
clause does not print it, each in turn looks in the clause containing it and so on up, as RFC
6733's clause 10 prints the symbol "0" its table 10.1's blocks quote; where it
is not found the clause is the place, with nothing highlighted; and a text-only one, a rule
no checker can run on one message, as a `not checked` tag and its quote. A reading ending in
`partial`, its quote stating more than its rules check, has a `partly read` tag after its rules,
its title saying so, as RFC 6733's on every answer's Session-Id does. What the
Wireshark plugin makes of a rule is a terse tag at most, its title saying more: `partly
checked` or `not checked` for an element rule it checks so, `needs request` for one reading
the request. A rule's conditions read as the
grammar joins them, `and` binding tighter than `or`, each test on a path met by any instance it
names and `not` negating the whole test: "present if any Result-Code is DIAMETER_SUCCESS and any
TWAN-Connection-Mode has bit “MC-MODE” set", "no Result-Code is DIAMETER_SUCCESS", "Redirect-Host
is absent", a path from the block's own AVP read in the instance checked, "any Vendor-Id in this
Experimental-Result", and a comma before `or` where an alternative joins several. A condition may test an AVP for any of a
list, `Result-Code in DIAMETER_SUCCESS, DIAMETER_MULTI_ROUND_AUTH`, numbers and ranges of
numbers among them, said "is one of DIAMETER_SUCCESS, DIAMETER_MULTI_ROUND_AUTH", a range
"5000 to 5999", and with `not` "no Result-Code is one of"; a title cuts a long one after its first value,
"is one of DIAMETER_ERROR_USER_DATA_NOT_RECOGNIZED, … (14 values)", and a popup shows its
first three and `and 11 more`, a button showing the rest. A rule the corpus's formatter
wraps after a comma of such a list goes on in lines indented eight spaces, highlighted,
linked and tinted as its first line is, and said and printed as one line (TS 29.329's
clause 6.2). A name may be a path through grouped
AVPs, `MIP6-Agent-Info/MIP-Home-Agent-Host`, said "MIP-Home-Agent-Host in MIP6-Agent-Info",
and in a block on an answer `request/` names a member of the request it answers, said "in the
request": "present if any IDR-Flags in the request has bit “EPS User State Request” set and
any Result-Code is DIAMETER_SUCCESS". Every name of a path is a name of its own on the rule's
line, `request` and `/` scoped apart and no names: it links to the member it is, in the
grouped AVP before it, the request or the block's command, and its popup says so, `Here:
member of the request, read by an interpreted rule on EPS-User-State`, with `Member` going
to that line. A value or bit a rule names is the name of its row where the document lists it, in
a value table, its AVP's `Enumerated AVP` block, or for a Feature-List's feature the features
table of the list the rule holds Feature-List-ID to (TS 29.329's `Update-Eff`): `3GPP_PS_DATA_OFF_CHANGE`, or in its quotes
`"H(E)NB_LOCAL_IP_ADDRESS_CHANGE"`, a link, a popup and a place in the source as the row's own
name is; one another document defines, as TS 29.336's Monitoring-Type values in TS 29.128's
rules or RFC 6733's `DIAMETER_SUCCESS` in most documents', is a link to its row there, by the
clause the AVP's own link names and the value's name, its title naming that document, "Value
of Monitoring-Type, row in TS 29.336": a click sends the pane to that row, an alt-click the
text too, loading that document and kept on the jump list as any move is; where the AVP is
this document's and no row names the value, it is text. A name of
digits only, which the line quotes, `"16"` (TS 29.272's Report-Amount, its value 4), reads
“16” in words, where a number reads 16. A rule reading the request has its `needs request` tag, whose title says the Wireshark plugin
checks it only when the capture holds the request, and its block offers `Request`, the request's
block, where `request_target` and `; Request-Section:` put it. A member of the request, or
of a path's grouped AVP, lists in its popup the rules on other AVPs that read it there,
`rule on EPS-User-State · in IDA (3GPP S6a, clause 7.2.10)`. A block scoped to a command holds in the print its
`; Command-Section:` names, where a document prints the command more than once under one
application (TS 29.273's Diameter-EAP-Answer for STa and SWd), and its `; Command:` links to
that print, or where the document prints the command for several applications and only
`; Application-ID:` tells them apart, as TS 29.212 does CC-Request for Gx, Gxx, Sd and S15,
to that application's. An AVP a command's body
admits only through `* [ AVP ]`, as TS 29.273's session-handling clauses keep
Auth-Session-State out of STa's commands, has no member line to mark: its ¶ is on the
command's `* [ AVP ]` line, its title naming the AVP, "Auth-Session-State: never sent in
DEA (3GPP STa, clause 5.2.2.1.2)", and a click opens the command's popup, which lists, as its inspector does, the blocks
its lines cannot show, those on such an AVP and every `absent` rule of the command. A grouped
AVP's `* [ AVP ]` line is marked so too, for the blocks within it on AVPs its body does not
print, "SourceID: present if …" in RFC 7683's OC-OLR, and a click opens the grouped AVP's
popup on its head, which lists them, each by its AVP, its heading counting them, `2 on its
other members`. Where
three or more blocks of a command say only that an AVP is never sent there, and are not partly
read, as RFC 6733's
table 10.1 does of dozens in each of its own commands, they are one line of the ¶'s title,
"never sent in CER: Acct-Interim-Interval, Accounting-Realtime-Required, …", and one of the
popup, its AVPs links to their definitions, the first eight shown and `and 19 more` the
rest, with `From` the first block of each clause they are in; the folded heading counts
them, `Interpreted 27  27 never sent`. An AVP's own popup, opened where it is read in no
command, message or grouped AVP, on its row, its rule's head or in prose, says in one line the
commands blocks of its document say it is never sent in, `never sent in:
CER, CEA, DPR, DPA, DWR, DWA, RAA, ASR and 3 more`, each a link to its block, a command
named twice with its print's clause, `DER (5.2.2.1.1)`, and the heading counts them,
`11 never sent`; its Uses name the command of each such block, `10.1 · in CER · ; AVP:
Acct-Interim-Interval`; a block saying it is never sent in every answer is `every answer`
there. Read in a command, those are other commands' facts, and the popup leaves them to its
Uses. A block of a document with one edition, an RFC's,
names no `; Versions:`, and nothing reads it. An `encoding element` rule names another document's
element, a clause of one letter as an annex, "encoded as TS 29.228 Annex E “IMSSubscription”"
(TS 29.229's User-Data); where the corpus holds that document, its name links to it, to the clause where it
is the block's own document, as TS 29.212's own Framed-IPv6-Prefix layout of clause 5b.4.0,
and a `members`
rule's names link to their AVPs as the text's do. Under an element rule, what its layout
means for the value where that is short, "1 to 8 octets", "an integer 0 to 255", a text
template's fields, "<NSAPI> (NSAPI 1 hexadecimal digits)", or the template alone where
they are long, "<MCC><MNC><LAC><RAC>", its title the whole check; only the
inspector says, under a closed `Checking`, what the corpus's element registry says of it:
what the element is, what the Wireshark plugin checks of it and how far ("full layout",
"partly", "length only", or not checked), what that leaves unchecked and why, and the
documents, editions and clauses its layout was read from, each a link where the corpus
holds it; the ¶'s title says only how far. Each block offers `From`, its clause
in the publisher's copy and `Jump to` the block. An AVP read in a document with no block on it wherever read
shows those of the document its link names, once loaded, as the corpus takes an AVP's from
its origin, its scope line and `From` naming that document, `wherever used, where every step down to it is listed, … · TS 29.061 ·
16.4.7.2` in TS 29.212's 3GPP-User-Location-Info; and a member read within a grouped AVP
another document defines shows that document's blocks within it, once loaded, where this
one has none of its own there, as RFC 6733's on Vendor-Specific-Application-Id's
Auth-Application-Id in TS 29.154's rule reading it (Seanchaí's constraints.md, "Precedence").
The ¶ marks are of the document's own blocks, as its lines are drawn before any other
document is loaded, and of the blocks on every answer or request of the documents it is built
on, which `base-rules.json` holds with their lines, fetched with the first document: in
TS 29.272's ULA, Session-Id's ¶ says "From RFC 6733 section 6.2, in every answer of RFC 6733 and of
the documents built on it, …, not in an E-bit answer: present if Session-Id in the request is
present; holds the same value as each Session-Id in the request (holds where there is none)",
its `* [ AVP ]` line's "Destination-Realm: never sent in these answers", and the popups list
them beside the document's own, their scope line naming the base document, `in every answer of
RFC 6733 and of the documents built on it, … · RFC 6733 · 6.2`, and `From` going to the block there. So are those of the blocks within a grouped
AVP that another document printing it again writes, which `base-rules.json` holds too: a
document's own print of a grouped AVP holds the blocks within it of the document its `Reused
AVPs` row names the AVP's origin, of each it is built on, and of each built on it that
defines no command of its own, one step and no further, a member a nearer one reads setting
the others' aside, and a block for one application only where the document prints commands of
it, so that TS 29.229's blocks within Cx's SIP-Auth-Data-Item hold in no SWx print of TS 29.273's
(Seanchaí's constraints.md, "Precedence"). TS 32.299's
Multiple-Services-Credit-Control's G-S-U-Pool-Reference has a ¶ "From RFC 4006 section
8.16:", RFC 7683's OC-OLR's `* [ AVP ]` "From RFC 8581 section 6.2.4: SourceID: present if
…", and their popups say `within Multiple-Services-Credit-Control, where it and every step down to it are listed, … ·
RFC 4006 · 8.16` and
`SourceID · RFC 8581 · 6.2.4`; a member read within a grouped AVP another document defines
lists that document's kin blocks with its own. So are those of a procedures document's blocks on
the commands its Information Elements tables describe, which another document prints, which
`base-rules.json` holds too, by the commands' `constrained_by`: TS 29.228's on TS 29.229's Cx
commands and TS 29.328's on TS 29.329's Sh commands. They count as the command's own, beside the
protocol document's blocks, set aside a base's block on every answer or request on the AVP there
as those do, and list as reading a member their rules read (Seanchaí's constraints.md,
"Precedence"): TS 29.329's UDR Server-Name has a ¶ "From TS 29.328 section 6.1.1: absent if
no Data-Reference is one of InitialFilterCriteria, DSAI", its popup's scope line `in UDR · TS
29.328 · 6.1.1 · table 6.1.1.1`, `From` going to the block there and `Request` to the protocol
document's request. In the procedures document, such a block's `; AVP:` name, which the export
leaves a plain link, is the AVP's name, its popup saying under "Here:" the print it holds on,
`Holds on TS 29.329 · UDR · 6.1.1`, a link to that command's block with `Show in source`, and a
popup listing the block there names that print as `Command`, beside `From` and `Request`.
[docs/constraints.md](https://github.com/sliva0/seanchai/blob/main/docs/constraints.md)
says what they are, but the site links to no documentation, and its help says nothing of them
past the `¶` line mark. Search has no entries of its own for them, as the export
gives none: their lines are found as any line of text is.

## Keyboard

Every move of the text, within a document or to another, keeps the place it leaves on a
list for the tab, which goes back to it to the pixel and survives a reload. A move of the
pane alone is not on the list: the text has not gone anywhere. The arrows left of a
document's title walk the list too, and a browser's Back and Forward step between
documents, the index and search. Where a move lands, the line, or the section of a popup a
mark opened it at, is tinted and outlined: in quickly, held half a second, then fading out
over a second and a half, about two seconds in all, the tint pale enough for all the text on it
to keep its contrast; with reduced motion the tint and outline hold still as long and go at once.

| Keys | Do |
|---|---|
| `Ctrl+O`, `Alt+O`, `[j` | the place before on the jump list |
| `Ctrl+I`, `Alt+I`, `]j` | the place after on the jump list |
| `[d` | the place before on the list in another document |
| `]d` | the place after on the list in another document |
| `Menu`, `Shift+F10` | on a name with the focus, what a right-click does |
| `←`, `→` | on the divider between the panes, resize the panes |
| `/` | goes to search: its box, from any page |
| `Escape` | closes a popup, or the help |
| `?` | opens or closes the help |

The keys wait while the focus is in a text box or a list, and a bracket's second key
must come within a second.

| In search | |
|---|---|
| `↑`, `↓` | from result to result, from the search box too |
| `←`, `→` | between the links of one result; in the box they move the caret |

| In the PDF viewer, with the focus in it: listed by the help of a self-hosted build only | |
|---|---|
| `Ctrl++`, `Ctrl+-` | zoom in or out, with `=` and `_` too, and Cmd on a Mac |
| `Ctrl+wheel` | zooms at the pointer, as a pinch does |
| `Enter` | in the page box goes to the page, in the find box to the next match |

## Two build modes

ETSI's PDF responses forbid framing from another origin (`X-Frame-Options`,
`Content-Security-Policy: frame-ancestors 'self'`) and their CORS header allows only
its own portal, so a page can show ETSI's copy in a side pane only by serving it
from its own origin. Redistributing those PDFs publicly needs ETSI's written
permission. So there are two builds, and the plain one is the safe one:

| | `npm run build` (public) | `npm run build:self-hosted` |
|---|---|---|
| ETSI documents | side pane as an inspector of the name last clicked, with a link to ETSI's URL at its page; section links open that URL in a new tab | side pane with a PDF.js viewer |
| RFCs | side pane, from shipped text or rfc-editor.org | side pane |
| Ships PDFs, PDF.js, `viewer.html` | never; the build fails if a PDF is in `dist/` | yes |

Self-hosted output is for an organisation's own use behind its own access control.

Either build, with `SEANCHAI_UNLINKED=1` in its environment, names nothing of the
open-source project: no link to it or word of GitHub or PyPI, no introduction of the site
on the index, which keeps its search box, its line of the corpus, seanchai and build mode,
and its hint, no pointer to another build in the source pane, no command generating the
Wireshark plugin from PyPI where the build has none. Its plugin links where every build's
does, to the addresses `SEANCHAI_EXPLORER_URLS` gives, else to seanchai's default, the public
site, which only the raw file's one marked line then holds: the page never shows it, nor
names it in a sentence or a command, and its install commands find the line by its pattern;
no chunk of the site spells it, as such a build counts no address its own. The build ends by
checking it, `scripts/check-unlinked.mjs`, and fails if a file of the site's own, outside the
corpus's `data/` and that one line, still names the project.

```sh
SEANCHAI_UNLINKED=1 npm run build
SEANCHAI_UNLINKED=1 npm run build:self-hosted
```

## Building

Node 24 or newer with npm, and [uv](https://docs.astral.sh/uv/). Nothing else: the
build runs the `seanchai` and `seanchai-corpus` that `seanchai-release.json` pins, through
`uvx`, so one commit always builds one corpus. The pin is a release on PyPI, or a commit
of [Seanchaí's repository](https://github.com/sliva0/seanchai) while no release writes
the export schema the site reads; the site reads that one schema only, and a build from
an export of any other fails.

```sh
npm ci
npm run build               # the public site, in dist/
```

A self-hosted site also ships the source documents, which are downloaded once, about
200 MB, into `specifications/` here. A build reads that, else the `specifications/` of
the Seanchaí checkout this repository is inside, which no script here writes: a download
without conversion there would drop the documents the checkout converted.

```sh
npm ci
npm run sources             # download the PDFs, RFC texts and Wireshark's dictionary
npm run build:self-hosted   # the site with its sources, in dist/
npm run preview             # serve dist/
```

A public build uses `specifications/` too if it is there, for Wireshark's AVP names in
search and for the RFC texts, which the browser otherwise fetches from rfc-editor.org.

Every build runs what `seanchai-release.json` pins, through `uvx`, unless told otherwise,
even where this repository is checked out inside a Seanchaí checkout at
`.local/seanchai-explorer`: a site built by the steps above is always the one the pin
names, and a build fails if its export names other versions than the pin. To run another
`seanchai`, say so:

- `SEANCHAI_ROOT` names a Seanchaí checkout to run through `uv run`, its working tree as it
  is: `SEANCHAI_ROOT=../.. npm run build` runs the one this repository is inside;
- `SEANCHAI_ON_PATH=1` runs the `seanchai` command on `PATH`, which needs the `extract`
  extra for `npm run sources`;
- `SEANCHAI_PINNED=1` runs the pin whatever else is set.

Either of the first two writes the export of whatever code it runs, which the site reads
only if it is of the site's schema and in a shape the site knows; a page that cannot read
its data says so.

A plugin passed in `SEANCHAI_PLUGIN` must name the export's `seanchai` and corpus
versions on its `-- seanchai:versions` line, or the build fails. Any plugin the build ships,
made or passed, must have the fields the Wireshark page says it has, folded or not,
`seanchai.unchecked` and `seanchai.unchecked.reason`, the expert info field of each row of
its findings table, `seanchai.flag_preferred` among them, which no seanchai before 2388290
writes, the field each row's filter reads (`seanchai.errors`, `seanchai.warnings`,
`seanchai.notes`, `seanchai.other_reading`), and the
reasons a rule is not checked the page lists, in its `REASON_ORDER`'s order, or the build
fails, saying what differs (`pluginMismatch`).

### The plugin's address

The Wireshark plugin's references link to a copy of this site, the default of its
`seanchai.explorer_url` preference, which a build writes on its one line marked
`-- seanchai:explorer`. `SEANCHAI_EXPLORER_URLS` names the addresses a build is served at,
a JSON array, or one URL alone:

```sh
SEANCHAI_EXPLORER_URLS='["http://abcdef:9001/seanchai", "http://172.28.2.3:9001/seanchai"]' npm run build:self-hosted
```

The first, `http://abcdef:9001/seanchai/`, is the plugin's, which `seanchai wireshark-plugin
--explorer` writes, or the build sets in a plugin `SEANCHAI_PLUGIN` gives; every one is the
site's own, so the Wireshark page viewed at the host's name or straight at its IP offers the
plugin as served, still linking to the first. Each is an http or https URL with no user,
password, query or fragment, nor a double quote, backslash, control character or space,
and is written normal, with a closing slash and without a default port; an address given
twice counts once. Two addresses are one only exactly so: `http:` is not `https:`, nor
`www.host` `host`. A value that is none of this fails the build, saying which entry and why.
Without it, a plugin seanchai makes links to its default, the public site, in every build.

### Bumping the pinned release

`seanchai-release.json` names the versions the export must name. With `commit` it also
names a commit of `repository`, whose two packages `uvx` installs from there instead of
PyPI: the released 0.2.0 writes export schema 2, and the site reads schema 3, so until a
release writes it the pin is a commit of the repository, whose packages still call
themselves 0.2.0 and 2026.11.12:

```json
{
  "seanchai": "0.2.0",
  "seanchai-corpus": "2026.11.12",
  "repository": "https://github.com/sliva0/seanchai",
  "commit": "057061021ec1ef32b7ca73b29f0f5efe7875e5a0"
}
```

The export does not say which commit wrote it, so a build checks its versions and its
schema, not its commit. At the next release of both packages, the pin returns to their
PyPI versions alone: drop `repository` and `commit` and set the two versions.

Then build with the new pin and run the checks. Where the export's schema changed,
regenerate the fixture and types first, as CONTRIBUTING.md's "Generated files" says.

```sh
npm run build               # runs the pin, as every build does by default
npm test
```

Commit the file on its own, and run the deploy workflow: it fails if the site it built
is not the pinned release's or not of the schema the site reads, and its summary says
what it published and from where.

[CONTRIBUTING.md](CONTRIBUTING.md) has the other commands, the tests and the export
contract.

## Environment

| Variable | Meaning |
|---|---|
| `SEANCHAI_ROOT` | A Seanchaí checkout to run through `uv run` instead of the pin, its working tree as it is; `../..` is the one this repository is inside. |
| `SEANCHAI_ON_PATH` | `1` runs the `seanchai` on `PATH` instead of the pin. |
| `SEANCHAI_PINNED` | `1` runs what `seanchai-release.json` pins, whatever else is set; it is the default. |
| `SEANCHAI_SPECIFICATIONS` | The directory `npm run sources` fills and a build reads. Default: `specifications/` here for both; a build reads the one of the checkout `SEANCHAI_ROOT` names or this repository is inside where there is none here. |
| `SEANCHAI_EXPORT` | A prebuilt export to use instead of running `seanchai`. Its mode must match the build's. |
| `SEANCHAI_UNLINKED` | `1` builds a site naming nothing of the open-source project (see "Two build modes"). |
| `SEANCHAI_EXPLORER_URLS` | The addresses the site is served at, as a JSON array or one URL: the first is written into the Wireshark plugin, its links' default, and all count as the site's own (see "The plugin's address"). Default: none, the plugin linking to seanchai's default, the public site. |
| `SEANCHAI_PLUGIN` | A prebuilt Wireshark plugin to ship instead of running `seanchai wireshark-plugin`. Without it, a build from `SEANCHAI_EXPORT` still makes one if a `seanchai` with the command runs, and otherwise ships none. |

## License

[MIT](LICENSE) for this site's code. The specifications remain under their publishers'
terms.
