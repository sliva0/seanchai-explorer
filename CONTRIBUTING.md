# Contributing

## Setup

Node 24 or newer with npm, and [uv](https://docs.astral.sh/uv/) for the builds, which run
the `seanchai` that `seanchai-release.json` pins (see [Building](README.md#building)), even
inside a Seanchaí checkout; `SEANCHAI_ROOT=../..` runs that checkout's working tree
instead. Run `npm ci`. The unit tests need
neither uv nor an export: they read `tests/fixtures/export`.

## Commands

```sh
npm run dev                 # public mode on 127.0.0.1
npm run dev:self-hosted     # with the PDFs and viewer
npm run build               # public build in dist/
npm run build:self-hosted   # self-hosted build in dist/
npm run preview             # serve dist/
npm run sources             # download the source documents for a self-hosted build
npm run data                # fill public/ from an export without building
npm run check               # type check
npm run lint                # oxlint over src, scripts, tests and vite.config.ts
npm run format              # oxfmt: format the tree in place
npm run format:check        # oxfmt: fail on a file not formatted

npm test                    # unit tests over tests/fixtures/export; no build, no export
npm run test:build          # one real build per mode, overwrites public/data and dist/
npm run strings             # list the interface's words as Markdown: node scripts/strings.mjs [out.md]
npm run test:smoke          # headless Chromium over a fixture build, and row links over a held PDF and RFC, the fixture's site beside TS 29.328's; CHROMIUM=path to choose the browser
```

## Before every push

Run what CI runs, in the order `.github/workflows/ci.yml` runs it:

```sh
npm ci
npm run lint
npm run format:check
npm run check
npm test
npm run test:build
npm run test:smoke
```

Run `npm run format` before committing, so `npm run format:check` passes. `.oxfmtrc.json`
and `.oxlintrc.json` hold the settings, and say what each leaves out and why.

CI installs Chromium through `playwright-core` before the smoke tests; locally, set
`CHROMIUM` to a Chromium or Chrome executable if the tests do not find one. Every
command must pass. Fix a failure; do not suppress it, and do not push while any of them
is red. Without `specifications/`, the tests that need it skip, as they do in CI.

`npm run build` and `npm run build:self-hosted` run `node scripts/check-scopes.mjs` after `prepare`: for every row of
every corrected document the site reads an AVP on, it compares the blocks `constraintLines` marks it with against those
the export's own scope data place there, read apart from the site's code (Seanchaí's constraints.md, "Precedence"),
and fails the build on a block shown where it does not hold or missing where it does; it fails it too on a rule
other than `text-only` that `ruleWords` would say as printed, or whose codec `codecs` has no words for, so that a kind,
form or codec the export adds is given words before a site ships it. `node scripts/check-scopes.mjs
tests/fixtures/export tests/fixtures/base-rules.json` runs it over the fixture, as `tests/unit/check-scopes.test.mjs`
does.

## Tests

Run the unit tests through `npm test`. It runs them under `scripts/guard.mjs`, which kills every test process
once one holds more than 2 GB or the run has taken five minutes (`TEST_MEMORY_MB`, `TEST_TIME_S`), caps each
process's heap at 1 GB and each test at two minutes, and loads `tests/setup.mjs` first. It runs three test files at a
time (`--test-concurrency=3`), so the whole run fits in 3 GB: node's default, a file for each core but one, booting the
site in each, took more than that on a machine of many cores, where a run under a 3 GB cap was killed. Run it with
another `--test-concurrency` through the guard as below where a machine has more memory to give it. Node caps neither memory
outside the V8 heap nor a loop that never yields, as a component setting its state on every draw does, and either
would otherwise take the machine: a failed assertion prints its operands to a depth of 1000, and printing a DOM node
walks the whole document and window. `tests/setup.mjs` makes a strict comparison over a node fail with each node
named by its tag, id and class instead. For one file or one test, keep both:

```sh
node scripts/guard.mjs node --import ./tests/setup.mjs --max-old-space-size=1024 --test --test-timeout=120000 --test-name-pattern='<name>' tests/unit/app-targets.test.mjs
```

In a test, check a node with `absent`, `present`, `same` or `notSame` from
`tests/unit/helpers.mjs`, which compare with `===` and print no node, or compare its text.
`boot` there starts the site on a happy-dom page over the fixture. The tests booting the
whole site are `tests/unit/app-<area>.test.mjs`, one file per area, since node runs each
file in its own process; the other unit tests cover one module each.

## The export contract

`src/types.ts`, including `SCHEMA_VERSION`, is generated from the export's
`schema.json`. The site reads that schema only: `src/data.ts` refuses an `index.json` of
any other before fetching anything else, and prepare refuses the export, saying the
schema it found and the one it reads, as it does one without `commands.json`. There is no
compatibility with an older `seanchai`: the pin moves with the site (README.md, "Bumping
the pinned release"). `tests/fixtures/export` is ten real documents cut from a real
public export, TS 29.328 among them for its Information Elements tables of TS 29.329's
commands, and TS 29.272, TS 29.273 and TS 29.329 for their Interpreted Constraints blocks,
TS 29.273's with `; Command-Section:`, `; Request-Section:` and `absent` rules. TS 29.272
and TS 29.273 are the longest, seconds to draw in the unit tests, so a test file booting
one shares one page among its checks. `tests/fixtures/stand-in-pcc` holds TS 29.061 V19.1.0
and TS 29.212 V19.1.0, which the fixture lacks, cut to what QoS-Information's popups read: the
commands printing it, the AVP and Reused AVPs tables' headers and its rows, its Grouped rule and
the Interpreted Constraints blocks on it, every other line empty. `cut.mjs` there writes them
again from an export prepare wrote, and `serve.mjs` gives `boot` the index listing them and
their files.

The site reads a document's structure from the export and never from its text: each
file's `blocks` give its rules and their members, its AVP tables and registries row by
row, its value tables, its commands and where its lines name one, all by line index.
`src/blocks.ts` holds what the readers of them share, the block a line is in, a file's
AVP rows by name, one reading per file, and `src/values.ts`, `src/commands.ts`,
`src/avp-facts.ts` and `src/avp-context.ts` make what the page shows of them. The first
reading of a file marks the tokens naming a value or a command, so they link as other
names do. The index of documents gives each one's interfaces, which the index page and
search show beside its title, a blank where it has none or the corpus does not say.

Every data file is checked as it arrives, in `loadJSON` (`src/data.ts`): a 404, or a web
page sent in its place as `vite preview` sends `index.html` for a file it does not have, is
the file missing; then it must be JSON, of the schema the site reads, and have the parts
every file of its kind has. Each failure is a `DataError` (`src/errors.ts`) naming its
problem, which `describeFailure` turns into the page's words: the file, the HTTP status,
both schema numbers, or a document the data does not list. A page that throws as it is
drawn, in a component or an effect, is held by `FailureBoundary` (`src/failure-view.tsx`),
which shows the failure in its place, and the router says which document failed; where
the frame itself fails, `main.tsx` draws the message without Preact. An error nothing
caught, in a handler or a promise, is a notice at the foot of the page. Each failure is
logged once with `console.error`, the error object itself. `commands.json`,
`elements.json`, `tables.json` and `base-rules.json` are indexes the pages go on without:
one failing is empty, said in a notice and logged.

The export's `commands.json` holds every command block and Command Codes registry row,
about 130 kB, which a command's popup needs from documents not loaded and which
`search.json` holds only inside 8 MB the document pages never fetch. It comes with the
first document, and where its fetch fails a popup says what the open document says.

Prepare writes `public/data/elements.json`, which `src/elements.ts` derives from the
export's documents: for each Message block, every `Information Elements` table its
`described_by` lists, with the table's rows and the lines of the members each row maps to,
about 180 kB and 20 kB compressed. A member's category and row need it where the tables
are another document's (TS 29.328's of TS 29.329's commands), and a row's member where the
rule is: `described_by` says which tables, not what their rows say. It comes with the
first document too, and a build without it shows no categories. A table names its block by
document, clause, name, line and `ordinal`, which of the clause's blocks of that name it
is: TS 29.272's 7.2.9 prints IDR twice, for S6a's and S6d's application ids, each
described by its own table, which matching by name alone gave both. The corrected text and
`commands.json` find a block's tables by its line, a raw view, whose blocks list no
`described_by` and whose lines differ, by its clause, name and ordinal.

A row's `name` is null in a table naming its rows by their AVPs alone (`; Columns: AVP
Cat`, TS 32.299's), and its `depth` the levels it is set off under the grouped AVP rows
above it; the index gives each row its `parents`, those rows' AVPs outermost first
(`rowParents`), and maps a member of the command only from a row of the command's own
level, as the corpus's model does: a row set off under Requested-Service-Unit describes
that AVP's CC-Time, not the command's. A row of the file at hand and the index's are the
same by name, AVPs and parents (`sameElementRow`), where a name alone tells no row of such
a table from another. A category is the export's: M, C, O, TS 32.299's OM and OC, a dash
for not used, or null for a blank cell; `categoryNote` compares them with the brackets as
the corpus's linter does. A block's `; Command-Section:`, the clause printing the command
its table describes where a document prints it more than once, links to that clause.

Prepare writes `public/data/tables.json` too, which `src/tables.ts` derives from the
export's documents: each document's tables by their `; Table:` number, at the first block
printing it, its line and clause, an `Interpreted Constraints` block's left out, as it
names the table it was read from. A table a popup names links to its block through it
where that document is not loaded; one loaded is read itself. It comes with the first
document, and without it such a table is text. The export gives a `; Table:` line no
link: `src/tables.ts`'s reader splits its number into a token of its own whose `source`
carries `table`, which the pane's readers find the caption by.

Prepare writes `public/data/base-rules.json` too, which `src/base-rules.ts` derives from the
export's documents (`baseRuleIndex`): each document's Interpreted Constraints blocks of
`; Messages: answers` or `requests`, RFC 6733's, RFC 4006's and RFC 8506's, with the lines
they are printed on, and every document built on one of them, by the export's `bases` of each
document, the ids its header's `; Bases:` line names, through a base too, nearest first; and
`within` (`kinWithin`), for each grouped AVP a document prints itself, its first Grouped AVP
block of the name with no `; Reprints:`, the blocks within it that its kin write, each kin
document's by their first lines, with those blocks and lines beside the others: the document
its `Reused AVPs` row's link names the AVP's origin and each in its `bases`, in that order,
then each document built on it, or naming it the origin, that has no Message block, printing
the AVP of the same code and vendor, one hop, a member a nearer document reads within it, the
document's own first, setting the others' blocks on it aside, as Seanchaí's model does
(constraints.md, "Precedence"), RFC 8581's SourceID in RFC 7683's OC-OLR and RFC 4006's in TS
32.299's Multiple-Services-Credit-Control among them, a kin block for one application
(`; Application-ID:`) only where the document prints a command of that application, as it holds
in that application's messages alone; and `companions` (`companionBlocks`), for each document
whose Message blocks list `constrained_by`, the blocks of other documents those name, by their
first lines, a procedures document's on the protocol document's commands its Information
Elements tables describe, TS 29.228's on TS 29.229's Cx commands and TS 29.328's on TS 29.329's
Sh commands, with those blocks and lines beside the others. It is about 590 kB, 63 kB
compressed, most of it the companions' blocks and lines. The export gives a document's blocks
alone, not those of its kin a print holds, and lists a companion's blocks on a command by their
lines only, so the site derives them as it does the blocks on every answer. A document's
lines are drawn before any other is loaded, so its ¶ marks need what its bases and kin say from
an index; it comes with the first document. `baseFile` makes each such document a file of those
lines alone, every other line empty, which the readers read as any (`markConstraints`), and
`baseConstraints` its blocks, each with that file as its `home`: its companions' on its
commands (`isCompanion`), which count as the command's own, then those on every answer or
request of the bases, then the kin blocks within the grouped AVPs the document prints, which
hold where its lines read a member within that AVP; `kinConstraints` gives a grouped AVP's of
another document, which a member read within it there reads with that document's own. `tests/fixtures/base-rules.json`
is the export's cut to the fixture's documents and the bases and kin they reach, which `npm run fixture` writes beside it and
`boot({ baseRules: true })` serves; without it the tests serve what prepare derives from the
fixture, which holds none of those documents.

An `Interpreted Constraints` block, only in a corrected file, has `interpreted`, the AVP
its `; AVP:` names as `name` with `avp_target`, its scope in `fields` (`Within` with
`Application-ID`, `Command` with `Application-ID`, `Command-Section` and `Request-Section`,
`Command` with `Within`, a path of grouped AVPs in that command, its steps `within_path`,
`Application-ID` alone, or `Messages`, `answers` or `requests`, and `Holds: format`, wherever
the AVP is carried, a `* [ AVP ]` too), which `scopeOf` reads as `within`, `withinPath`,
`application` and `format`, with the one print a block on a command holds on, `print`, its name, clause,
application and document, from `command_target` or the one Message block its scope names (`printOf`), `several`
where the document prints the command more than once, and `defining` for the document defining the AVP;
`holdsIn` matching a path in a command by its whole path and the print (`samePrint`: clause, application and document
equal where both sides know them, one of the first two at least), `ruleAuthority` which of a block's rules hold where
only `* [ AVP ]` admits the AVP (constraints.md's `format`, else `carried` or `attached`), and `scopeWords` and
`scopeQualifier` saying all of it, and `Versions`,
which an RFC's block has not and nothing reads, `quoted_from_pdf`, true for a hand
transcription's block, which nothing reads either, its `;; interpreted` note saying so,
`request_target`, where the request its rules read is printed, `command_target`, where the
command is printed for a procedures document's block on another document's command, which
`scopeOf` keeps as the scope's `commandTarget`, its section the print's where the block names
no `; Command-Section:`, and `readings`, each `quotes` and `rules` by line and `partial`, true
where the reading ends in `partial`, its quotes stating more than its rules check, which the ¶'s
title says under its rules and the popup as a `partly read` tag (`partlyRead`), and which keeps a
block out of a command's one line of AVPs never sent there (`groupedAbsent`); a quote's `line` is
the first of the `> ` lines it is wrapped over, `quoteLines` giving them all and `partialLine` the
line of a reading's `partial`, which the text classes as a quote's and a rule's, and
`markConstraints` leaves a name a quote's line prints, which the export links, plain text
(`plainQuote`); a Message block's
`constrained_by` names those blocks of other documents holding on it, by document, clause, AVP
and line, which prepare reads for `base-rules.json`. `src/constraints.ts` reads them: which hold where a name is read
(unscoped ones always, a `Within` one as a member of that grouped AVP, of its `Application-ID`'s messages
where the place says which, a `Command` one at the top level of that print's Message block or of the Information
Elements table describing it, the table's own print, of its `; Application-ID:` (`describedPrint`), a nested row
holding its path, and a `Command` and `Within` one only at that path of the print, never on the grouped AVP's own
definition, the place read saying which print and path it is (`command` and `path` in `ReadContext`), a `Messages`
one at the top level of each answer or request, the place read saying which (`message`), an
`<answer-message>` holding only those reading no request, and set aside where the file, or a
companion, reads the AVP in a block of its own on the command, `setAside`), the blocks of the bases
`baseConstraints` gives passed to `constraintsFor`, `commandConstraints`, `groupedConstraints` and
`constraintLines` beside the file's own, a grouped AVP's `* [ AVP ]` line marked with the blocks
within it on AVPs its rule does not print, as a command's is, its popup opened on the head
listing them (`admittedHere`), a rule in words,
and the lines a hide leaves out, of which the quotes and rules wrap at the pane's edge. A
rule's `line` is the first of those the formatter wrapped it onto, each after it indented
eight spaces after a comma of its `in` list: `ruleLines` gives them all, and `ruleLineText` the rule as one line, which the marks, the words' titles and the
popup's printed rule read. `rulePieces` says a rule as `ruleWords` does with each `in`
list a piece of its own, which `Folded` in `popup/constraints.tsx` shows the first few of,
and the title words (`listWords`) cut after the first. A
rule's `filter`, an `ip-filter`'s further restrictions, its direction and each end's keywords
and ports, is said in words by `filterParts`, a value of a shape the site does not know making
the rule said as printed. A
rule's `conditions` are alternatives, each a list of conditions that must all hold, each
`{root, path, value, values, bit, negated}`, `value` a number, a name, a literal `{text}` or
`{hex}` (`starts` its own test) or a reference `{root, path}`, as an `equals` rule's or a
relation's (`differs`, `at-most`, `at-least`, `below`) `reference` is, `values` an `in` list of
numbers, names, literals and ranges `{low, high}`, `high` null for an open one (`5000..*`),
empty for a test of another kind. A reference's `root` is `request`, `@message`, the message
the rule is read in, or `@header`, whose one-step path is a header field or flag
(`R`, `P`, `E`, `T`, `Application-ID`, `Command-Code`); `count` makes it the number of its
instances, and `where`, `{step, tests}`, selects at a step the instances its tests hold for,
printed `NAME[tests]`. `rulePaths` lists the paths a rule reads, `ruleReferences` those that
name AVPs, the selectors' members among them, and `printedReference` finds one on the rule's
line, each name of it, a selector's members too, with the path to it; `alternativesOf` reads them, an older export's flat
list too, and a shape it does not know makes the rule said as its line prints it, never
thrown on. `markConstraints`, one of `data.ts`'s readers, makes a block's `; AVP:` name the
export left a plain link, as in a procedures document, the AVP's (`markSubjectLine`), every name of
a path its own token on the rule's line, with `constraintRef`, the path to it, and the link of the
member it is (in the grouped AVP before it, the request, the block's command or grouped
AVP), `request` and `/` left as text the grammar scopes; marks every value or bit a rule
names (`namedValues`, a condition's, a `default`'s, a `bits` rule's) whose row the file holds
(`namedValueRow` in `src/values.ts`, a Feature-List's feature by its features tables, of the
list a `Feature-List-ID = n` beside it names) as that row's name, `valueRow` as a value table's has,
inside its quotes where the line quotes it, an `Enumerated AVP` block's values read as rows
(`enumeratedTables`) for it, and one it has no row of, where its AVP's link (the block's
`avp_target`, else `linkOf`, the file's first) names another document, as a link to that
clause there by the value's name, `elsewhereOf` its AVP, which the router finds the row by
(`valueRowAt`) and the pane by `heldPosition` once that document has loaded; links `; Command:` to the print `scopeMessage` finds, where the
export gave no link or one to another print; and links `; Command-Section:` and
`; Request-Section:`. `readersFor` gives the blocks on other AVPs whose rules read a name
where it is read, `commandConstraints` those of a command its lines cannot show, on an AVP
only its `* [ AVP ]` admits or `absent`, which the ¶ on that line and the command's popup
list, those saying only `absent` (`onlyAbsent`) in one line where there are `ABSENT_GROUP`
or more. `constraintsHere` in `popup/constraints.tsx` adds the blocks of other documents: the
document's own unscoped blocks on the AVP or else those of the document its link names, and
within a grouped AVP another document defines (`withinOrigin`) the document's own there or
else that document's, each once its popup has loaded it, as Seanchaí's constraints.md's
"Precedence" says; a block on a command never reaches another document's print of it, but a
companion's, which `baseConstraints` gives and `readersFor` and `commandConstraints` count as the
command's own, and whose print `companionCommand` names from `commands.json`, the popup's
`Command` place and the `Holds on` line under "Here:" in the procedures document. `absentElsewhere`
gives an AVP's popup the blocks saying it is never sent in commands other than where it is
read, one line of links, which `ConstraintFacts` shows only where it is read in no command,
message or grouped AVP (`useContext` empty): read in one, they are other commands' facts. `ruleKinds` there lists every
kind the schema has, which `ruleWords` says in words, and a test holds it to the schema's list; a kind the export adds later, or a `bits`
or `members` relation, is said as its line prints it, never refused by the site, though `check-scopes` fails a build
holding one. A `unique` rule is
said of its block's `Within`, as `absent` and `present` of its scope, a `members` rule's
`members` link in a popup to their AVPs by the tokens naming them on its line, and a `members`
or `occurs` rule's `conditions`, empty where it always holds, are said after "if"
(`membersParts`, `occursPieces`), an `occurs` rule's `low` and `high`, null for no bound, as a
count, and its condition on the AVP it counts as one any instance meets, "any Specific-Action is
…" (`subjectWords`, the AVP a rule is on given by `ruleWhere` as `on`). An `encoding
element` rule's `document` is a reference, as `TS24.008`, which a popup links to the
corpus's newest edition of (`newestOf` in `src/data.ts`) and leaves as text where it holds
none. Its `element_entry`, where the export gives one, is the element registry's: what the
element is, its check and `depth`, what is left `unchecked`, and its `sources`, which only
the inspector draws, under the rule in a closed Checking, a source's document linking to the
edition read where the corpus holds it, else to its newest; a popup gives only what the
check means for the value where that is short (`shortCheck`) and a tag where the depth is
not `full`. A rule is said once, in words (`ruleWords`), its line as printed their title; where the
words are the line as printed, a kind or shape the site does not know, or a number past
2^53 that JavaScript would read inexactly (`inexact`; the corpus has none), it is shown as
printed alone. A block's place carries its first quote's needle as `quote` in its position, and its last
words as `quoteEnd` where the needle does not reach them (`quotePosition`, `quoteTail`), which
the route keeps as `sourceQuote` and `sourceQuoteEnd` and the readers take as `quote` and
`quoteEnd`, the RFC reader marking it through to them (`quoteThrough`), the PDF viewer selecting
its first words, looking for it from its
clause and then from each clause containing it (`clauseAndParents`); each quote has a button of
its own where the pane shows the document. A place in another document whose position the
index cannot give is read by `linePosition` once that document loads, in `showPlace` and the
router, as the row or member at its line. Its quotes are folded to a line each where longer (`Quote` in `popup/constraints.tsx`,
measured as laid out), but a text-only reading's, and the section is folded under its heading
(`ConstraintSection`) until a ¶ sends the reader there (`unfoldConstraints`, from `showMark`). A raw view reads them from the corrected document by its blocks' names, as it reads
the element index, and goes to the corrected text for a block. `search.json` has no
entries for them.

Prepare also writes `public/plugin/seanchai_diameter.lua`, the Wireshark plugin, with
`seanchai wireshark-plugin` from the same `seanchai` as the export, or copies `SEANCHAI_PLUGIN`. It ships in both
modes. A build fails if `seanchai` ran for the export and the plugin command failed, saying so where that `seanchai`
is too old to have it; from `SEANCHAI_EXPORT` it goes on without the plugin, and the Wireshark page gives the command
making one instead. `SEANCHAI_EXPLORER_URLS` (`explorerAddresses` in `src/plugin-file.ts`) gives the site's own
addresses, the first passed to `seanchai wireshark-plugin --explorer` or set in `SEANCHAI_PLUGIN`'s line, and prepare
checks the line says it, as the page reads it (`explorerOf`); `vite.config.ts` defines them as
`SEANCHAI_EXPLORER_ADDRESSES`, else the line's address, but none in a `SEANCHAI_UNLINKED=1` build asked for none, whose
line keeps seanchai's default, the public site, which `scripts/check-unlinked.mjs` allows there and nowhere else. The
page reads the served file's head for its marked line. Viewed at one of the own addresses
(`isOwnAddress`, `sameAddress`: exactly, once each is `normalAddress`), with that line the first of them, it offers the
file as served and one command (`directInstall`), a `curl` to a `.part` file beside the plugin and, once it ends well,
a `mv` over it, then an `echo` saying it is installed, as the other commands end; its install section empty until the
file is read; anywhere else, or
where the line says another or cannot be read, it rewrites the one line ending `-- seanchai:explorer` to the address it
is served at, as its install commands for POSIX shells or fish do with a `sed` that edits no file in place, which GNU's
and BSD's sed spell differently. The findings table (`FINDING_FILTERS`, whose fields `pluginMismatch` holds a plugin
to) is in view, then the install command and the restart, and last the download and the folders, folded in
a `<details>` closed until opened.
`tests/fixtures/plugin/` holds a few lines standing in for it, which the unit and smoke tests serve.

`syntax/dad.tmLanguage.json` is a committed copy of the corpus's grammar for an export
that lacks one. `src/highlight.ts` runs a grammar's `match` rules and its `begin`/`end`
regions, held on a stack from line to line, as the Information Elements block whose rows
end in a category (`constant.language.category.dad`, which `layout.css` colours, where the
older grammar took an M for an AVP flag); it refuses any other key, as `while`, rather
than match nothing. A `;;` note, which the export keeps whole as a comment or a correction's
token, keeps its kind as its scope, and the highlighter gives it `parts`, what the grammar
scopes inside it: its kind, `corrected`, and the declaration it cites,
`markup.underline.link.declaration.dad`, which the text draws in spans of their own and never
as a link, as it does only a `markup.underline.link` scope over an `http(s)` address. A build
copies the export's grammar, or else this one, to the generated `public/syntax/` and never
changes this one.

## Generated files

Refresh them when `seanchai export` changes: `npm run fixture` when what it writes
changes, `npm run types` as well when its `schema.json` does.

```sh
npm run data -- --any-schema   # or any public export, passed below
npm run fixture             # node scripts/make-fixture.mjs [export-dir], default public/data
npm run types               # node scripts/generate-types.mjs [schema.json], default the fixture's
npm test
```

`npm run fixture` rewrites `tests/fixtures/export`, the export's `commands.json` cut to
its documents, `tests/fixtures/base-rules.json`, the `base-rules.json` prepare derived cut to
the bases of its documents, and `syntax/dad.tmLanguage.json`, and the tests hold the copy to the
exported grammar. `--any-schema` lets through an export of
another schema version, which `npm run build` refuses until the types are regenerated:
a new schema means the site reads that one, and the pin moves to a `seanchai` writing it.
Do not edit `src/types.ts` by hand.

## Source map

| Files in `src/` | Hold |
|---|---|
| `main.tsx`, `app.tsx`, `render.ts`, `navigation.ts`, `data.ts`, `storage.ts` | the router, the site's component and how it is drawn, its routes, the export it fetches, the keys it stores |
| `errors.ts`, `failure-view.tsx` | what a failure is and says, and the page shown in its place and the boundary holding it |
| `document-view.tsx`, `highlight.ts`, `comments.ts`, `dom.ts` | a document's page: its highlighted text, header and toolbar |
| `blocks.ts`, `values.ts`, `result-codes.ts`, `commands.ts`, `elements.ts`, `constraints.ts`, `base-rules.ts`, `avp-facts.ts`, `avp-context.ts`, `table-row.ts`, `printed-row.ts` | what the export's blocks say of a name, a value, a command, a command's information elements or an AVP's interpreted constraints |
| `annotations.ts` | what a block type adds to its lines beside the highlighting: a class, and a mark after the text |
| `clicks.ts`, `click-target.ts`, `avp-places.ts`, `command-places.ts`, `element-places.ts` | what a click on a name does, and the places it can go |
| `popup/` | the popups: `index.tsx` opens and closes them, `root.tsx` holds what one stands on and has loaded, `avp.tsx`, `command.tsx` and `value.tsx` draw each kind, `constraints.tsx` an AVP's interpreted constraints, `shared.tsx` what they share, `place.ts` where they go by their name |
| `source-pane.tsx`, `pdf-navigation.ts`, `quote-text.ts` | the pane beside the text and the place it is sent to, a row by any of its columns or a quote by its first words (`quoteNeedle`, `findQuote`), and where it cannot show the source, its inspector of the name last clicked, drawn by the popups' components |
| `jump-list.ts`, `jump-controls.tsx`, `positions.ts`, `scroll.ts`, `keys.ts`, `landing.ts` | the jump list, its keys and buttons, where each document was left, and the highlight of where a move lands |
| `tables.ts` | a block's `; Table:` as a link to the source, and every document's tables by number |
| `index-view.tsx`, `index-tabs.ts`, `search.ts`, `fuzzy.ts`, `search-view.tsx` | the index page, its tabs by publisher and release and their routes, and search |
| `wireshark-view.tsx`, `plugin-file.ts` | the Wireshark plugin's page, and the plugin file it offers and rewrites |
| `build-options.d.ts` | what a build is asked for beyond its mode, as globals `vite.config.ts` defines: `SEANCHAI_UNLINKED`, `SEANCHAI_EXPLORER_ADDRESSES` |
| `help.tsx`, `notice.ts`, `theme.ts` | the help dialog, notices, the theme |
| `text/` | every word of the interface that is not the corpus's, by where it shows: `site.ts` the header, the index and errors, `search.ts`, `document.ts`, `popup.ts`, `rules.ts` the interpreted constraints', `pane.ts`, `wireshark.ts`, `help.ts`, `terms.ts` what several share, and `controls.ts` the list of controls the help shows |
| `rfc.ts`, `rfc-text.ts`, `viewer.ts`, `pdf-scroll.ts`, `zoom.ts` | the pane's readers: `rfc.html` for RFC text and `viewer.html` for PDFs, whose moves keep the pane across where what they go to is in view |
| `types.ts` | generated from the export's schema |

`text/controls.ts` is the list README.md's Mouse and Keyboard sections follow, its line marks
README.md's Line marks table: change both together. A group of `marks` is drawn as the marks
a line shows, not as keys, and a `selfHosted` one, the PDF viewer's keys, only by the help of a
self-hosted build.

### The interface's words

Every word the site says of its own, as against what the corpus says, is in `src/text/`: a label, a tooltip, a
placeholder, a message, a rule's words, each an entry of an object there, a function where something is filled in.
Code never spells one: a new text goes there, under a comment saying where it shows, which holds for the entries
after it until the next, and marks `[self-hosted]`, `[public]`, `[linked]`, `[unlinked]` where it shows in some
builds only and `[limit]` where the layout holds its length. `npm run strings` lists them all as Markdown, with their
contexts, for whoever rewrites them; `index.html`, `rfc.html` and `viewer.html` keep their few words, there before any
script runs, and the list takes those from them.

### A new block type

A block type is read in one module of its own, as `values.ts`, `commands.ts` and
`elements.ts` are, from the export's `blocks` by line, never from the text. What it
shows plugs in at a few places, each a list or a switch to add to:

- a reader marking the tokens its lines name, run once per file: `readers` in `data.ts`;
- what a line of it adds beside the highlighting: `annotators` in `annotations.ts`, a class
  and a mark of its own after the line's end, beside every other type's, as a member's
  category and its interpreted constraints' ¶, a button where a click opens what it says,
  which `showMark` in `document-view.tsx` opens the name's popup or inspector at;
- what a name's line in it is: a kind of `Use` in `avp-context.ts`'s `useAt`, which
  `UseContext` in `popup/avp.tsx` says under "Here:", with the facts and places it
  offers drawn beside `elementFacts`; the inspector draws the same components. A popup says
  what holds where it was opened, never what the corpus says of the name elsewhere:
  `definitionFacts` shows this document's rows whose table applies there (`contextMessages`,
  `commandsBeside`, a table no command stands beside applying everywhere), then the rows the
  way to the definition passes through, `rowOrigin`, and `followOrigin`'s `path`, each away
  from the place's own table with what defines it alone (`pathRow`); the other rows of the
  documents at hand are `NamedElsewhere`'s, closed, and a command's other prints and other
  documents' registry rows its popup's `command-elsewhere`;
- a clause's title where the export's says only the type: `sectionTitle` in
  `document-view.tsx`;
- an index across documents, where a page needs what another document says: derived in
  `scripts/prepare.mjs`, fetched in `data.ts` beside `elements.json`. `scripts/` holds prepare, the sources download, the fixture and type
generators and the public build's check.

### Components

The site is one [Preact](https://preactjs.com) tree, written in TSX in `.tsx` files for Preact's automatic JSX
runtime. `main.tsx` is the router: it works out from the route what the page shows, draws `<App>` from `app.tsx` with
it, and keeps the jump list, the browser's history and where each document was left. Every page and part of one is a
component with its own state: the index, search, the Wireshark page, the help, the jump buttons, a document's toolbar and
the source pane, which `source-pane.tsx` holds as a small store its components draw from and the rest of the code
moves. The popups are a second root of their own, which `popup/index.tsx` opens and closes for the text.

What stays imperative does so on purpose, each behind one component or module:

- A document's text, tens of thousands of token nodes, is built once by hand in `document-view.tsx`'s `DocumentText`,
  whose component draws only its empty pane: nothing drawn around it, as the toolbar's crumb on every scroll, diffs it.
  Its clicks, popups, jumps and positions work on those nodes through the `DocumentView` it gives the router.
- Positions are put back to the pixel by the router once a document is drawn, before anything is waited for.
- The PDF and RFC readers, `viewer.ts` and `rfc.ts`, are pages of their own in the pane's frame, driving PDF.js.
- `notice.ts` is a service any module, the PDF viewer's page too, can tell of a failure.

A page of its own, the index, search, the Wireshark page or a failure, scrolls in `#content`, which spans the window so
that its scrollbar is at the window's edge; `layout.css` pads it into one column centred in it, `--page-width` (64rem)
at most and a 1rem gutter on a narrow window. Give a block of such a page the column's width: no `max-width` of its own
but a paragraph's measure (80ch, left on the column's edge), a table `width: 100%` in a box scrolling sideways or
stacking its rows where the column is narrower than it, and a `<pre>` scrolling its lines in its box. A column is never
narrower than its heading: no `table-layout: fixed` with widths from its cells alone, which in oneM2M's tab of the
index, its one interface `Mch`, drew `Interfaces` over `Title`; the index's `<col>` widths are what a column takes
at least, its heading widening it, and a smoke test holds every heading inside its cell in each tab. Never set a
width on `#content` itself, which made the Wireshark page's scrollbar stand mid-window. A document's page is laid out
by its own rules (`#content.document-view`).

Drawing is synchronous (`render.ts`): `mount()` has drawn before it returns, and a state update before the handler
making it returns, so the router can position a text it has just drawn and the tests read the page straight after
what they did. An update made while a draw is under way, as from a layout effect, is drawn right after that draw ends,
not inside it. Keep a component's state where it is drawn; what a handler outside the tree must read at the moment of
a click, as the "Click shows uses" box, it reads from the node.

Node strips the types of `src/*.ts` but compiles no JSX, so `npm test` loads `tests/tsx.mjs` through `tests/setup.mjs`, which compiles
a `.tsx` module with oxc as Vite does; run a single test file with `--import ./tests/setup.mjs` too. Code that the scripts import,
as `src/commands.ts` and `src/plugin-file.ts`, stays `.ts` with no JSX.

## Deployment

Manual only. `.github/workflows/pages.yml` deploys to GitHub Pages when run by hand from
the Actions tab: it runs every check CI runs on the tree being published, builds in public
mode, checks no PDF is in `dist/`, and publishes with the Pages actions. Pages must be set to deploy from
GitHub Actions.

The build runs what `seanchai-release.json` pins (see README.md, "Bumping the pinned
release"): for now a commit of <https://github.com/sliva0/seanchai>, as no release writes
schema 3 yet, and at the next release its PyPI versions again. It fails if the site it
built names other versions or another schema than the site reads, unless the repository
variable `SEANCHAI_GIT_REF`, or the run's `seanchai_git_ref` input, names a ref of that
repository, whose two packages it then installs from that ref, and whose export must still
be of the site's schema. The run's summary says which versions it published, the schema
and where they came from.
