/**
 * What the site answers to, by mouse and by key, as the help dialog lists it. One list, so README.md's "Mouse" and
 * "Keyboard" tables could be generated from it or checked against it: `keys` are spelt as the README spells them.
 * Where the two differ the handlers are right: clicks.ts, keys.ts, document-view.tsx, the popups in popup/,
 * search-view.tsx, source-pane.tsx and viewer.ts.
 */
export interface Control {
  /** Each a way to do it, any one of them; in a group of `marks`, each a mark as a line shows it. */
  keys: string[];
  does: string;
  /** In a group of `marks`, how its marks look: a category, one its brackets contradict, or the ¶. */
  mark?: 'category' | 'disagrees' | 'constraint';
}

export interface ControlGroup {
  title: string;
  /** Said under the title, of every control in the group. */
  note?: string;
  controls: Control[];
  /** What a line shows after its end rather than what a key or the mouse does: its keys are drawn as the marks. */
  marks?: boolean;
  /** Listed only in a self-hosted build, as the PDF viewer's keys are. [self-hosted] */
  selfHosted?: boolean;
}

export const controlGroups: ControlGroup[] = [
  {
    title: 'Mouse (on a name)',
    note: 'Where the pane cannot show the source, a click opens the inspector; with no pane, it acts like Alt-click.',
    controls: [
      {
        keys: ['Click'],
        does: 'Its Details or Definition, as "Click goes to" says, in the source pane only. With "Click shows uses" on, its popup.',
      },
      {
        keys: ['Alt-click'],
        does: 'The same place in the document view and the source pane.',
      },
      {
        keys: ['Right-click'],
        does: 'Its popup: uses, flags, the tables stating it and its interpreted constraints, each place with "Jump to" (both panes) and "Show in source" (source pane only).',
      },
      {
        keys: ['Ctrl-click', 'Shift-click', 'Cmd-click'],
        does: "The browser's own.",
      },
      {
        keys: ['; Section:', '; Page:', '; Table:'],
        does: 'In a block header: that place in the source document.',
      },
      {
        keys: ['; Command-Section:', '; Request-Section:'],
        does: 'In a block header: the section printing the command, or the request its rules read.',
      },
      {
        keys: ['Table link'],
        does: "In a popup or the inspector: the table's block in the document view.",
      },
    ],
  },
  {
    title: 'Line marks',
    note: "Shown after a line's end; copying from the document view leaves them out.",
    marks: true,
    controls: [
      {
        keys: ['C', 'OC', 'OM'],
        mark: 'category',
        does: "A member's category in its Information Elements table, where brackets cannot say it. Click for the row.",
      },
      {
        keys: ['M', 'O', 'C', '-'],
        mark: 'disagrees',
        does: 'In the warning colour: a category the ABNF brackets contradict. Click for the rows.',
      },
      {
        keys: ['¶'],
        mark: 'constraint',
        does: 'Interpreted constraints hold for the AVP here: hover for the rules, click for their quotes.',
      },
    ],
  },
  {
    title: 'Keyboard',
    note: "Inactive in a text box or list; a bracket's second key must come within a second.",
    controls: [
      { keys: ['Ctrl+O', 'Alt+O', '[j'], does: 'Previous position in jump history.' },
      { keys: ['Ctrl+I', 'Alt+I', ']j'], does: 'Next position in jump history.' },
      { keys: ['[d'], does: 'Previous document in jump history.' },
      { keys: [']d'], does: 'Next document in jump history.' },
      { keys: ['Menu', 'Shift+F10'], does: 'On a focused name, what right-click does.' },
      { keys: ['←', '→'], does: 'On the pane divider, resize the panes.' },
      { keys: ['/'], does: 'Go to the search box, from any page.' },
      { keys: ['Escape'], does: 'Close a popup or this help.' },
      { keys: ['?'], does: 'Open or close this help.' },
    ],
  },
  {
    title: 'Search',
    controls: [
      { keys: ['↑', '↓'], does: 'From result to result, from the box too.' },
      { keys: ['←', '→'], does: 'Between the links of a result; in the box, move the cursor.' },
    ],
  },
  /** [self-hosted] The PDF viewer's keys, listed only in a self-hosted build. */
  {
    title: 'PDF viewer',
    note: 'With the focus in the PDF viewer.',
    selfHosted: true,
    controls: [
      { keys: ['Ctrl++', 'Ctrl+-'], does: 'Zoom in or out (= and _ too; Cmd on macOS).' },
      { keys: ['Ctrl+wheel'], does: 'Zoom at the pointer, as a pinch does.' },
      { keys: ['Enter'], does: 'In the page box, go to the page; in the find box, the next match.' },
    ],
  },
];
