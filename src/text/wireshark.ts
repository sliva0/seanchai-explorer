// The Wireshark plugin's page. Each entry's comment says where it shows; see site.ts for the marks. The commands and
// folder paths it shows are not words to rewrite, but the shells' and systems' names are.

export const wiresharkPage = {
  /** The page's heading. Beside it, the versions the plugin was made from. */
  heading: 'Wireshark plugin',
  /** The first paragraph: what the plugin does. */
  about:
    "Checks every Diameter message in a capture against the corpus: AVPs, flags, lengths, values and what its command requires. Each finding cites its section, table and page, with links to the publisher's copy and to this site.",
  /**
   * The second paragraph, around the form of a finding's line, which follows this in code type, its words standing for
   * what the plugin writes there; then an example of one, which is not words.
   */
  findingLine: 'Each finding is a line on the AVP it is about: ',
  findingForm: 'Severity: place: problem [source]',
  findingExample: ', as:',
  /** The findings table: its name for a screen reader and its headings. */
  findings: 'Findings',
  severity: 'Severity',
  expertInfo: 'Expert info',
  messages: 'Messages with one',
  reports: 'Reports',
  /** Each row of the table, by its expert info field, beside it and the filter for messages, which are not words. */
  rows: {
    violation: { severity: 'Error', reports: 'Broken specification rules.' },
    warning: { severity: 'Warning', reports: '"Should not" rules broken, undefined values, a wrong E bit.' },
    note: { severity: 'Note', reports: 'Incomplete corpus data, or an unknown AVP or command without the M bit.' },
    interpreted: { severity: 'Note', reports: 'Broken interpreted constraints.' },
    flag_preferred: {
      severity: 'Note',
      reports:
        'M and P bit rules broken where no text says which document governs, held to the one defining the interface.',
    },
    other_interpreted: {
      severity: 'Chat',
      reports: 'Interpreted constraints broken in another print of the command, under "Also read as"; not counted.',
    },
  },
  /**
   * Under the findings table, around the fields counting the rules not checked, which follow each part in code type: a
   * message's count, then each reason's line, as "untyped: 2", one of those the table below lists.
   */
  unchecked: 'A rule that rests on what the plugin could not read makes no finding: ',
  uncheckedCount: ' counts those rules and flags, and each ',
  uncheckedReason: ' line gives a reason and its count, as ',
  uncheckedEnd: '.',
  /** The table of those reasons: its name for a screen reader and its headings. */
  uncheckedReasons: 'Reasons a rule is not checked',
  reason: 'Reason',
  meaning: 'Not read',
  /** Each reason, by its name in the field, which is not words, and what was not read. */
  reasons: {
    truncated: 'Beyond the octets the capture holds of the message.',
    unframed:
      "Inside a grouped AVP whose payload does not frame as AVPs, or among the message's own AVPs where they do not frame.",
    deep: 'Beyond 32 nested grouped AVPs.',
    failed: 'Inside a Failed-AVP, which holds the AVP as received.',
    untyped: 'A value whose type is not known for certain.',
    unreadable:
      "A value whose octets are not its type's, or the members asked of an AVP of a scalar type, whatever its octets.",
    codec: 'A digit count where no one digit encoding applies.',
    'request-unavailable': 'The request, not in the capture or not kept.',
    'request-incomplete': 'What the capture lacks of the request, or what lies past where its AVPs do not frame.',
    'flag-scope': "An M or P bit the command's document leaves undecided there.",
  },
  /** Under the table, before the tshark command, which follows this; a full stop closes it. */
  runs: 'Requires Wireshark 4.2 or later; works with tshark too: ',
  /** The install section's name, for a screen reader. */
  install: 'Install',
  /** Where the build has no plugin. [unlinked] */
  missing: 'The Wireshark plugin is not included in this build.',
  /**
   * Over the install commands and the download, where the plugin was built to link to another site than the one
   * showing the page, `address`, to none, or, in a build naming nothing of the project, to a site not its own, which
   * it does not name: why they set this site's address in it.
   */
  otherSite: (address: string) => `The plugin links to ${address}; the commands and download below link it here.`,
  noSite: 'The plugin links to no site; the commands and download below link it here.',
  anotherSite: 'The plugin links to another site; the commands and download below link it here.',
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
  /** Under it all. */
  restart: 'Restart Wireshark, or press Ctrl+Shift+L to reload Lua plugins.',
};

/**
 * Where the build has no plugin, followed by the command generating it, which names the project's package. [linked]
 * Apart, so that a SEANCHAI_UNLINKED=1 build, which leaves it unused, ships none of it.
 */
export const missingGenerate = 'The Wireshark plugin is not included in this build. Generate it with:';
