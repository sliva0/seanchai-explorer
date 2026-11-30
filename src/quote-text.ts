import { normalizeName } from './table-row.ts';

/**
 * What of a quote an interpreted rule was read from is looked for in the source: its words up to an ellipsis, where a
 * .dadx file cut the sentence, at most `words` of them, with no quotation marks around them; nothing where fewer than
 * three words, or a dozen letters, are left to tell it from any other sentence.
 */
export function quoteNeedle(quote: string, words = 12): string | undefined {
  const text = quote
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["“”'‘’]+/, '')
    .split(/\s*(?:\[\s*(?:\.\.\.|…)\s*\]|\.\.\.|…)/)[0];
  const taken = text.split(' ').filter(Boolean).slice(0, words);
  if (taken.length < 3 || normalizeName(taken.join('')).length < 12) return undefined;
  return taken.join(' ').replace(/["“”'‘’]+$/, '');
}

/**
 * What of a quote's end is looked for after its start, so that the source marks every line of it, however many lines
 * the sentence or its `> ` lines run over: its last words, after an ellipsis where a .dadx file cut it, at most `words`
 * of them, with no quotation marks around them; nothing where its needle already reaches its end, or where fewer than
 * three words, or a dozen letters, are left to tell it from any other sentence.
 */
export function quoteTail(quote: string, words = 6): string | undefined {
  const text = quote
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/["“”'‘’]+$/, '');
  const parts = text.split(/\s*(?:\[\s*(?:\.\.\.|…)\s*\]|\.\.\.|…)\s*/);
  if (parts.length === 1 && text.split(' ').length <= 12) return undefined;
  const taken = parts.at(-1)!.split(' ').filter(Boolean).slice(-words);
  if (taken.length < 3 || normalizeName(taken.join('')).length < 12) return undefined;
  return taken.join(' ').replace(/^["“”'‘’]+/, '');
}

/**
 * The lines a quote found at `start` by its first words runs over through to its last, `end`, where they follow within
 * `reach` lines; `start` as it is where there is no end or it is not found there.
 */
export function quoteThrough(
  lines: readonly string[],
  start: [number, number],
  end: string | null | undefined,
  reach = 80,
): [number, number] {
  const found = end ? findQuote(lines, end, start[0]) : null;
  return found && found[1] >= start[1] && found[1] - start[0] <= reach ? [start[0], found[1]] : start;
}

/** Where the source pane finds a quote: its first words, and its last where the first do not reach them. */
export function quotePosition(quote: string): { quote?: string; quoteEnd?: string } {
  const start = quoteNeedle(quote);
  const end = start && quoteTail(quote);
  return { ...(start ? { quote: start } : {}), ...(end ? { quoteEnd: end } : {}) };
}

/** The needles a quote is looked for by, the longer first: a page break or a misprint can end the longer one early. */
export function quoteNeedles(quote: string): string[] {
  return [
    ...new Set([quoteNeedle(quote), quoteNeedle(quote, 6)].filter((needle): needle is string => Boolean(needle))),
  ];
}

/**
 * A clause and the clauses containing it, nearest first, where a quote is looked for in turn: a clause may print for
 * its subclauses what a block of one of them quotes, as RFC 6733's clause 10 the symbols of 10.1's table. `10.1`,
 * `10`; `A.1.2`, `A.1`, `A`.
 */
export function clauseAndParents(section: string): string[] {
  const parts = section.split('.').filter(Boolean);
  return parts.map((_, index) => parts.slice(0, parts.length - index).join('.'));
}

/** A running header or footer of an RFC's page, which a paragraph running on over the break has between its lines. */
export const runningLine = (text: string) =>
  /\[Page \d+\]\s*$/.test(text) || /^RFC \d+\s{2,}\S.*\s{2,}\S.*\b\d{4}\s*$/.test(text);

/**
 * The first and last of `lines` that `needle` runs over, from line `from` on, compared on their letters and digits
 * alone, so that whatever wraps, hyphenates, spaces or quotes them differently, "out-of-" over "order" and curly quotes
 * among them, still matches; null where no line from `from` on starts it.
 */
export function findQuote(lines: readonly string[], needle: string, from = 0): [number, number] | null {
  const wanted = normalizeName(needle);
  if (!wanted) return null;
  const starts: number[] = [];
  let text = '';
  for (const line of lines) {
    starts.push(text.length);
    text += normalizeName(line);
  }
  const at = text.indexOf(wanted, starts[from] ?? text.length);
  if (at < 0) return null;
  // The line holding an offset: the last one starting at or before it that has any letters there.
  const lineAt = (offset: number) => {
    let index = starts.length - 1;
    while (index > 0 && (starts[index] > offset || normalizeName(lines[index]).length === 0)) index--;
    return index;
  };
  return [lineAt(at), lineAt(at + wanted.length - 1)];
}
