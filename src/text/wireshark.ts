// The Wireshark plugin's page. Each entry's comment says where it shows; see site.ts for the marks. The commands and
// folder paths it shows are not words to rewrite, but the shells' and systems' names are.

export const wiresharkPage = {
  /** The page's heading. */
  heading: 'Wireshark plugin',
  /** Under it, the one line on what the plugin does and what it needs. */
  about: 'Checks Diameter messages against the specifications in Wireshark 4.2 or later, and in tshark.',
  /**
   * The folded blocks after the install, each closed until opened: what each holds is below. [limit] each heading a few
   * words.
   */
  findingsHeading: 'Findings and filters',
  uncheckedHeading: 'Rules not checked',
  limitsHeading: 'Limits',
  versionHeading: 'Version and links',
  /** The findings table: its name for a screen reader and its headings. */
  findings: 'Findings',
  severity: 'Severity',
  expertInfo: 'Expert info',
  messages: 'Messages with one',
  reports: 'Reports',
  /** Each row of the table, by its expert info field, beside it and the filter for messages, which are not words. */
  rows: {
    violation: { severity: 'Error', reports: 'A specification rule broken.' },
    warning: { severity: 'Warning', reports: 'A "should not" broken, an undefined value, a wrong E bit.' },
    note: { severity: 'Note', reports: 'An unknown AVP or command without the M bit, or an incomplete definition.' },
    interpreted: { severity: 'Note', reports: 'A rule read from prose broken; its source ends in "interpreted".' },
    flag_preferred: {
      severity: 'Note',
      reports: "An M or P bit held to the interface's own document, where no text says which governs.",
    },
    other_interpreted: {
      severity: 'Chat',
      reports: 'A prose rule of another print, under "Also read as"; not counted.',
    },
  },
  /** Under the findings table, before the tshark command, which follows this; a full stop closes it. */
  runs: 'In tshark: ',
  /**
   * The unchecked block's line, around the fields counting the rules not checked, which follow each part in code type: a
   * message's count, then each reason's line, as "untyped: 2", one of those the table below lists.
   */
  unchecked: 'Rules resting on what was not read make no finding: ',
  uncheckedCount: ' counts them, ',
  uncheckedReason: ' says why, as ',
  uncheckedEnd: '.',
  /** The table of those reasons: its name for a screen reader and its headings. */
  uncheckedReasons: 'Reasons a rule is not checked',
  reason: 'Reason',
  meaning: 'Not read',
  /** Each reason, by its name in the field, which is not words, and what was not read. */
  reasons: {
    truncated: 'Past the octets captured.',
    unframed: 'AVPs that do not frame, grouped or at the top.',
    deep: 'Past 32 nested grouped AVPs.',
    failed: 'Inside a Failed-AVP.',
    untyped: 'A value of uncertain type.',
    unreadable: "Octets not of the value's type or its encoding, or members of an AVP not grouped.",
    codec: 'Digits with no single encoding.',
    'request-unavailable': 'The request: not captured, or not kept.',
    'request-incomplete': 'A request cut short or not framing: its rest, and any test on it.',
    'flag-scope': "An M or P bit the command's document leaves undecided.",
  },
  /** The limits block's list: what would otherwise look like the plugin's mistakes. */
  limits: [
    "From Wireshark 4.7, each finding's expert info sits on Wireshark's own AVP row, or the row of the message or grouped AVP lacking it. The plugin's subtree lists every finding too; before 4.7, only there.",
    "Wireshark's Diameter dictionary plays no part.",
    'Each document is checked at its newest version.',
    'Prose no one has read as a rule, negotiated features and more than a request and its answer go unchecked.',
  ],
  /** The version block: what the plugin was made from, `versions` as "seanchai 0.2.0, corpus 2026.11.12". */
  builtFrom: (versions: string) => `Built from ${versions}.`,
  /** Under it, where its findings link and how to change that. */
  links: "Findings link to this site, or where the plugin's Explorer address preference says.",
  /** The install section's name, for a screen reader. */
  install: 'Install',
  /** Where the build has no plugin. [unlinked] */
  missing: 'The Wireshark plugin is not included in this build.',
  /**
   * In the version block, where the served plugin links to another site than the one showing the page, `address`, to
   * none, or, in a build naming nothing of the project, to a site not its own, which it does not name: that the install
   * sets this site's address in it.
   */
  otherSite: (address: string) => `The served file links to ${address}; the install sets this site.`,
  noSite: 'The served file links to no site; the install sets this site.',
  anotherSite: 'The served file links to another site; the install sets this site.',
  /** The heading over the install commands. */
  terminal: 'Install from a terminal (Linux and macOS)',
  /** The choice of shell, for a screen reader, and its options. [limit] short */
  shell: 'Shell',
  posixShells: 'bash / zsh / sh',
  fishShell: 'fish',
  /**
   * [limit] The copy button, a word, and its name for a screen reader: beside the commands, or beside the one command
   * where the plugin links to this site already.
   */
  copy: 'Copy',
  copied: 'Copied',
  copyLabel: 'Copy commands',
  copyCommandLabel: 'Copy command',
  /** Beside the button, where the browser let the commands be selected but not copied. */
  selected: 'Selected — press Ctrl+C to copy',
  /** The heading over the download, where the terminal's commands are there too, and where they cannot be written. */
  byHandAnySystem: 'Manual install (any system)',
  byHand: 'Manual install',
  /** [limit] The download button: `file` is "seanchai_diameter.lua". */
  download: (file: string) => `Download ${file}`,
  /** Beside the download button, as it goes. */
  fetching: 'Downloading…',
  saved: 'Saved',
  failed: 'Download failed',
  /** Where the plugin's links could not be set to this site: `reason` is one of the reasons below. */
  savedAsBuilt: (reason: string) => `Saved with original links (could not update site URL: ${reason}).`,
  badAddress: 'the site URL contains quotes, backslashes, or control characters',
  explorerLines: (count: number) => `found ${count} explorer URL markers instead of 1`,
  noExplorerLine: 'no explorer URL marker found in plugin file',
  /** A notice where the download fails, with a Retry. */
  fetchFailed: 'Could not download the Wireshark plugin',
  /** The table of where to put the file: its headings and its systems' names. */
  system: 'System',
  folder: 'Folder',
  linuxMac: 'Linux and macOS',
  windows: 'Windows',
  /** Under the install. */
  restart: 'Restart Wireshark, or press Ctrl+Shift+L to reload Lua plugins.',
};

/**
 * Where the build has no plugin, followed by the command generating it, which names the project's package. [linked]
 * Apart, so that a SEANCHAI_UNLINKED=1 build, which leaves it unused, ships none of it.
 */
export const missingGenerate = 'The Wireshark plugin is not included in this build. Generate it with:';
