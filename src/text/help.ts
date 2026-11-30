// The help dialog's own words; the list of controls it shows is controls.ts, and what each kind of rule says and each
// codec is are in rules.ts. Each entry's comment says where it shows; see site.ts for the marks.

export const helpText = {
  /** The dialog's heading, the "?" button's name for a screen reader, and its tooltip. [limit] the button shows "?" */
  title: 'Help',
  toggleTitle: 'Help (?)',
  /** Between two keys doing the same, for a screen reader only: the keys stand apart on screen. */
  or: ' or ',
  /**
   * The section on interpreted constraints, after the lists of controls: its heading, a line on what they are, a line
   * on how the text shows them, then the line before the list of rule kinds and the line before the list of codecs.
   */
  constraints: 'Interpreted constraints',
  constraintsIntro:
    "Rules read from a specification's prose, not its tables or ABNF, each with the sentences it was read from.",
  constraintsShown:
    'Their blocks have a left border in the corrected view; "Interpreted" in the toolbar shows or hides them. A ¶ after a line marks an AVP they hold for: hover for the rules, click for their quotes.',
  ruleKinds: 'Rule kinds:',
  codecs: 'Encodings:',
};
