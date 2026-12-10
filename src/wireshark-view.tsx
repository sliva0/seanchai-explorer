import { Fragment } from 'preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { siteURL } from './data.ts';
import type { Site } from './data.ts';
import { attempt } from './notice.ts';
import {
  FINDING_FILTERS,
  PLUGIN_NAME,
  PLUGIN_PATH,
  directInstall,
  explorerAddress,
  explorerOf,
  fishInstall,
  isOwnAddress,
  generateCommand,
  pluginVersions,
  posixInstall,
  resolveInstallShell,
  sameAddress,
  withExplorer,
} from './plugin-file.ts';
import type { InstallShell } from './plugin-file.ts';
import { readStored, writeStored } from './storage.ts';
import { missingGenerate, wiresharkPage as words } from './text/wireshark.ts';

const FOLDERS = [
  [words.linuxMac, '~/.local/lib/wireshark/plugins/'],
  [words.windows, '%APPDATA%\\Wireshark\\plugins\\'],
];

/** The head of the file, which holds its versions line: the page is shown without fetching all 1.5 MB. */
const HEAD_BYTES = 16384;

/** The plugin as the build serves it, or null where the build has none. `head` asks for its first bytes only. */
async function fetchPlugin(head = false): Promise<{ text: string; whole: boolean } | null> {
  const response = await fetch(
    siteURL(PLUGIN_PATH),
    head ? { headers: { Range: `bytes=0-${HEAD_BYTES - 1}` } } : undefined,
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${response.status}: ${PLUGIN_PATH}`);
  // A byte-order mark is a byte of the file like the others, which the saved copy keeps.
  const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await response.arrayBuffer());
  return { text, whole: response.status !== 206 };
}

/** One object URL at a time: the one before goes when the next is made, by when its download has long started. */
let saved: string | undefined;

function save(text: string) {
  if (saved) URL.revokeObjectURL(saved);
  saved = URL.createObjectURL(new Blob([text], { type: 'text/x-lua' }));
  const anchor = document.createElement('a');
  anchor.href = saved;
  anchor.download = PLUGIN_NAME;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
}

/** A path that wraps after a separator, where it still reads as one, and nowhere else. */
function Path({ text }: { text: string }) {
  const parts = text.split(/(?<=[/\\])/);
  return (
    <code class="path">
      {parts.map((part, index) => (
        <Fragment key={index}>
          <span>{part}</span>
          {index < parts.length - 1 && <wbr />}
        </Fragment>
      ))}
    </code>
  );
}

/**
 * Puts `text` on the clipboard, and where there is no clipboard API, as on a page not served over HTTPS, selects
 * `node` and copies it with the document's own copy command; where that is refused too it stays selected for the
 * reader's copy key. Says whether it was copied.
 */
async function copy(text: string, node: HTMLElement): Promise<boolean> {
  try {
    await window.navigator.clipboard.writeText(text);
    return true;
  } catch {
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    let copied: boolean;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    if (copied) selection?.removeAllRanges();
    return copied;
  }
}

const SHELLS = [
  ['posix', words.posixShells, posixInstall],
  ['fish', words.fishShell, fishInstall],
] as const;

/**
 * The terminal way: a choice of shell, kept for the next visit, and its commands with a Copy button, or where the
 * plugin links to this site already, its one command for every shell. A copy is said once where the reader looks, on
 * the button, and to a screen reader in a status line unseen; text selected instead is said in that line, shown, the
 * button left as it was. Nothing where the address cannot be quoted for a shell.
 */
function TerminalInstall({ scripts }: { scripts: Map<InstallShell, string> | string }) {
  const [current, setCurrent] = useState(() => resolveInstallShell(readStored('installShell')));
  const [copied, setCopied] = useState<boolean | undefined>(undefined);
  const text = useRef<HTMLElement>(null);
  const reset = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(reset.current), []);
  const single = typeof scripts === 'string';
  const script = single ? scripts : (scripts.get(current) ?? '');
  const onCopy = async () => {
    const done = await copy(script, text.current!);
    setCopied(done);
    clearTimeout(reset.current);
    reset.current = setTimeout(() => setCopied(undefined), 2000);
  };
  return (
    <>
      <h2>{words.terminal}</h2>
      <div class="plugin-command-bar">
        <div class="shell-choice" role="radiogroup" aria-label={words.shell} hidden={single}>
          {(single ? [] : SHELLS).map(([shell, label]) => (
            <label key={shell} class="visibility-toggle">
              <input
                type="radio"
                name="install-shell"
                value={shell}
                // What the browser would restore on a reload is the stored choice's to say.
                autocomplete="off"
                checked={shell === current}
                onChange={event => {
                  if (!event.currentTarget.checked) return;
                  writeStored('installShell', shell);
                  setCurrent(shell);
                  setCopied(undefined);
                }}
              />
              {label}
            </label>
          ))}
        </div>
        {/* A live region is announced only if it was there before its text. */}
        <span class={copied ? 'copy-status sr-only' : 'copy-status'} role="status">
          {copied === undefined ? '' : copied ? words.copied : words.selected}
        </span>
        <button
          type="button"
          class="control"
          aria-label={single ? words.copyCommandLabel : words.copyLabel}
          onClick={() => void onCopy()}
        >
          {copied ? words.copied : words.copy}
        </button>
      </div>
      <pre class="plugin-command">
        <code ref={text}>{script}</code>
      </pre>
    </>
  );
}

/**
 * A block of what the page says beyond the install, folded under its heading until opened: a click or Enter or Space on
 * the heading opens it, as every `<details>` does.
 */
function Fold({ heading, className, children }: { heading: string; className: string; children: ComponentChildren }) {
  return (
    <details class={`plugin-more ${className}`}>
      <summary>
        <h2>{heading}</h2>
      </summary>
      {children}
    </details>
  );
}

function FolderTable() {
  return (
    <div class="plugin-table">
      <table class="plugin-folders">
        <thead>
          <tr>
            <th>{words.system}</th>
            <th>{words.folder}</th>
          </tr>
        </thead>
        <tbody>
          {FOLDERS.map(([system, folder]) => (
            <tr key={system}>
              <th>{system}</th>
              <td>
                <Path text={folder} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** What the download says: nothing yet, under way, done, or saved as built with why. */
type Status = { text: string; warning?: boolean };

/**
 * The Wireshark plugin's page: a line on what it does, its install commands and download set to link to this site, and
 * the rest, what its findings and filters are, what it leaves unchecked, its limits and its versions, folded until
 * opened, as what a reader needs before installing is not.
 */
export function WiresharkView({ site }: { site: Site }) {
  // Read once: the page's address does not change under it.
  const [address] = useState(() => explorerAddress(location.href));
  const [scripts] = useState(() => installScripts(address));
  const { corpus_version: corpus, seanchai_version: seanchai } = site.index;
  const [said, setSaid] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [status, setStatus] = useState<Status>({ text: '' });
  const [busy, setBusy] = useState(false);
  const held = useRef<string | undefined>(undefined);
  const live = useRef(true);

  // Viewed at one of the build's own addresses, the plain download waits for the served file to say it links to the
  // first, as the build wrote it: the install section is empty until then. Anywhere else, or where the file says
  // another, the rewriting one is right whatever the file says.
  const expected = isOwnAddress(address, SEANCHAI_EXPLORER_ADDRESSES);
  // The address on the served file's marked line: undefined until read, null where it has none or could not be read.
  const [built, setBuilt] = useState<string | null | undefined>(undefined);
  const direct = expected && sameAddress(built, SEANCHAI_EXPLORER_ADDRESSES[0]);
  const pending = expected && built === undefined && !missing;

  // Whether the build has the plugin, what it was generated from and the site it links to are in its first lines.
  useEffect(() => {
    live.current = true;
    void fetchPlugin(true).then(
      found => {
        if (!live.current) return;
        if (!found) setMissing(true);
        else {
          if (found.whole) held.current = found.text;
          setSaid(pluginVersions(found.text));
          setBuilt(explorerOf(found.text));
        }
      },
      // The download says so with a Retry; until then the page offers it as if it were there.
      (error: unknown) => {
        console.warn(error);
        if (live.current) setBuilt(null);
      },
    );
    return () => {
      live.current = false;
    };
  }, []);

  async function download() {
    setBusy(true);
    setStatus({ text: words.fetching });
    try {
      held.current ??= (await fetchPlugin())?.text;
      if (!live.current) return;
      if (held.current === undefined) {
        setMissing(true);
        return;
      }
      const rewrite = withExplorer(held.current, address);
      save(rewrite.text);
      setStatus(
        rewrite.written
          ? { text: words.saved }
          : {
              text: words.savedAsBuilt(rewrite.reason),
              warning: true,
            },
      );
    } catch (error) {
      if (live.current) setStatus({ text: words.failed });
      throw error;
    } finally {
      if (live.current) setBusy(false);
    }
  }

  return (
    <>
      <h1 tabIndex={-1}>{words.heading}</h1>
      <p class="plugin-about">{words.about}</p>
      <section class="plugin-ways" aria-label={words.install}>
        {missing ? (
          <>
            {SEANCHAI_UNLINKED ? (
              <p>{words.missing}</p>
            ) : (
              <>
                <p>{missingGenerate}</p>
                <pre>
                  <code>{generateCommand(address)}</code>
                </pre>
              </>
            )}
            <FolderTable />
          </>
        ) : pending ? null : direct ? (
          <DirectInstall />
        ) : (
          <>
            {scripts && <TerminalInstall scripts={scripts} />}
            <h2>{scripts ? words.byHandAnySystem : words.byHand}</h2>
            <div class="plugin-download">
              <button
                type="button"
                class="control"
                aria-disabled={busy ? 'true' : undefined}
                onClick={() => {
                  if (!busy) attempt(words.fetchFailed, download);
                }}
              >
                {words.download(PLUGIN_NAME)}
              </button>
              <span class={status.warning ? 'plugin-status plugin-warning' : 'plugin-status'} role="status">
                {status.text}
              </span>
            </div>
            <FolderTable />
          </>
        )}
      </section>
      <p class="plugin-then">{words.restart}</p>
      <Fold heading={words.findingsHeading} className="plugin-findings-fold">
        <div class="plugin-table">
          <table class="plugin-findings" aria-label={words.findings}>
            <thead>
              <tr>
                <th>{words.severity}</th>
                <th>{words.expertInfo}</th>
                <th>{words.messages}</th>
                <th>{words.reports}</th>
              </tr>
            </thead>
            <tbody>
              {(Object.keys(FINDING_FILTERS) as (keyof typeof FINDING_FILTERS)[]).map(field => (
                <tr key={field}>
                  <th>{words.rows[field].severity}</th>
                  <td>
                    <code>seanchai.{field}</code>
                  </td>
                  <td>
                    <code>{FINDING_FILTERS[field]}</code>
                  </td>
                  <td>{words.rows[field].reports}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {words.runs}
          <code>tshark -r capture.pcap -X lua_script:seanchai_diameter.lua -Y "seanchai.errors {'>'} 0"</code>
          {'.'}
        </p>
      </Fold>
      <Fold heading={words.uncheckedHeading} className="plugin-unchecked-fold">
        <p>
          {words.unchecked}
          <code>seanchai.unchecked</code>
          {words.uncheckedCount}
          <code>seanchai.unchecked.reason</code>
          {words.uncheckedReason}
          <code>untyped: 2</code>
          {words.uncheckedEnd}
        </p>
        <div class="plugin-table">
          <table class="plugin-findings plugin-unchecked" aria-label={words.uncheckedReasons}>
            <thead>
              <tr>
                <th>{words.reason}</th>
                <th>{words.meaning}</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(words.reasons).map(([reason, meaning]) => (
                <tr key={reason}>
                  <th>
                    <code>{reason}</code>
                  </th>
                  <td>{meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Fold>
      <Fold heading={words.limitsHeading} className="plugin-limits">
        <ul>
          {words.limits.map(limit => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </Fold>
      <Fold heading={words.versionHeading} className="plugin-version">
        <p class="plugin-versions">
          {words.builtFrom(
            said ?? [seanchai && `seanchai ${seanchai}`, corpus && `corpus ${corpus}`].filter(Boolean).join(', '),
          )}
        </p>
        <p>{words.links}</p>
        {!missing && !direct && !pending && <ElsewhereNote built={built ?? null} address={address} />}
      </Fold>
    </>
  );
}

/**
 * Why the install sets this site's address in the plugin: the site the served file links to, or none, where that is
 * not this one. A build naming nothing of the project names only a site of its own there, never the public
 * one its plugin links to by default. Nothing where the file names no site the page can tell, as one without its
 * marked line, or until it is read.
 */
function ElsewhereNote({ built, address }: { built: string | null; address: string }) {
  if (built === null || sameAddress(built, address)) return null;
  const said = !built
    ? words.noSite
    : SEANCHAI_UNLINKED && !isOwnAddress(built, SEANCHAI_EXPLORER_ADDRESSES)
      ? words.anotherSite
      : words.otherSite(built);
  return <p class="plugin-elsewhere">{said}</p>;
}

/**
 * The install where the plugin links to this site already: one command for every shell, and the file as served,
 * neither rewriting the line that names the site.
 */
function DirectInstall() {
  const plugin = siteURL(PLUGIN_PATH).href;
  const command = directInstall(plugin);
  return (
    <>
      {command && <TerminalInstall scripts={command} />}
      <h2>{command ? words.byHandAnySystem : words.byHand}</h2>
      <div class="plugin-download">
        <a class="control" href={plugin} download={PLUGIN_NAME}>
          {words.download(PLUGIN_NAME)}
        </a>
      </div>
      <FolderTable />
    </>
  );
}

/** Each shell's commands installing the plugin with its links set to `address`, or null where one cannot be written. */
function installScripts(address: string): Map<InstallShell, string> | null {
  const plugin = siteURL(PLUGIN_PATH).href;
  const scripts = new Map<InstallShell, string>();
  for (const [shell, , build] of SHELLS) {
    const script = build(address, plugin);
    if (script) scripts.set(shell, script);
  }
  return scripts.size === SHELLS.length ? scripts : null;
}
