// The help dialog's own words; the list of controls it shows is controls.ts, and what each kind of rule says and each
// codec is are in rules.ts. Each entry's comment says where it shows; see site.ts for the marks.

export const helpText = {
  /** The dialog's heading, the "?" button's name for a screen reader, and its tooltip. [limit] the button shows "?" */
  title: 'Help',
  toggleTitle: 'Help (?)',
  /** Between two keys doing the same, for a screen reader only: the keys stand apart on screen. */
  or: ' or ',
  /**
   * The section on interpreted constraints, after the lists of controls: its heading, two paragraphs, what they are and
   * how far to trust them, then how the site shows them and what the Wireshark plugin checks of them; then the line
   * before the list of rule kinds, the paragraph after it on conditions, and the line before the list of codecs.
   */
  constraints: 'Interpreted constraints',
  constraintsIntro:
    'Interpreted constraints capture AVP value and presence rules stated only in specification prose, not in tables or ABNF. Each rule is extracted manually and paired with the exact sentences quoted from the specification—always verify a rule against its quote. Corpus builds fail if a specification changes and no longer contains the quoted text.',
  constraintsShown:
    'In the corrected view, Interpreted Constraints blocks appear with a left border and a ";; interpreted" note, whose tooltip names the .dadx file of interpreted-constraint blocks they are written in; toggle "Interpreted" in the document toolbar to show or hide them across all documents. Lines referencing a constrained AVP show a ¶ mark: hover to preview the rules, or click it (or press Enter) to open the rules and quotes in the popup or inspector. There the Interpreted section is folded until clicked, its heading saying how many rules are on the AVP and how many read it; a ¶ opens it. Each rule is said once, in words, with the rule as written in its tooltip; a long quote shows one line until clicked (or Enter), its whole text in its tooltip. Tags after a rule say what the plugin makes of it: "not checked", "partly checked", "needs request"; the inspector says more of an element rule under "Checking". A reading ending in "partial" in the document view is tagged "partly read": its quote says more than its rules check, and the rest is left to the reader. The Wireshark plugin checks every rule kind on each message except "text-only" (not machine-checkable) and "default" (informational only), an "encoding element" rule only as far as the document defining the element allows, and reports a broken rule as a note under seanchai.interpreted, or, broken in another reading of the message, under "Also read as", as seanchai.other_interpreted. A rule reading the request an answer answers is checked only when the capture holds that request.',
  /** After it: where a block holds, by its scope lines. */
  constraintsScope:
    'A block holds wherever the document uses its AVP, or where its scope says: "; Command:" a command, "; Within:" a member of a grouped AVP, for one application\'s messages where "; Application-ID:" follows it, and "; Messages: answers" (or requests) every answer (or request) of every document built on this one, as its "; Bases:" line says, unless that document has a block of its own on the AVP in the command. A procedures document\'s "; Command:" may name a command another document prints, one its Information Elements tables describe, as TS 29.228\'s blocks do TS 29.229\'s Cx commands: they hold on that print as the protocol document\'s own, beside its own blocks, and set aside a "; Messages:" block on the AVP there as they do. A document\'s print of a grouped AVP also holds the blocks within that AVP of the documents it is built on or names the AVP\'s origin, and of those built on it that define no command of their own, one step and no further, as RFC 8581\'s SourceID within OC-OLR holds in RFC 7683\'s OC-OLR, unless a nearer document has a block of its own on the member there; one for a single application only where the document prints commands of that application. Such a rule from another document, as RFC 6733\'s on every answer, is listed beside the document\'s own rules, that document named.',
  ruleKinds: 'Rule kinds:',
  /** After the list of rule kinds: how a predicate's or a values rule's conditions are written. */
  conditions:
    'A condition names a sibling AVP, or a member of a grouped AVP as Grouped-AVP/Member; a "members" or "occurs" rule followed by "if" and conditions holds only where they do, an "occurs" rule\'s condition on the AVP it counts where any instance meets it ("any Specific-Action is …"); in a block on an answer, request/Name is a member of the request it answers. "and" binds tighter than "or", and "not" negates one condition. A bit is a number or its bit table\'s name, a Feature-List\'s its features table\'s name ("Feature-List bit Update-Eff"). A value is a number or a name its table gives, quoted where it is digits only ("16") or holds other characters ("H(E)NB_LOCAL_IP_ADDRESS_CHANGE"); a name links to its row where the document lists it. "Name in A, B, 5000..5999" holds where the AVP has any of the values listed, a range of numbers among them, "not Name in …" where it has none; a rule too long for a line goes on in lines indented eight spaces after a comma of its list.',
  codecs: 'Encoding rules use one of these codecs:',
};
