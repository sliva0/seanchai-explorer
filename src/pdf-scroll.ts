/**
 * Where the PDF viewer's moves leave its pane across. Fit to width fits the page at hand, but a document's landscape
 * pages, as TS 29.328's, are wider at that scale and make the pane scroll across: pdf.js's own moves would set that
 * scroll, a find centring its match and a page or destination putting its left edge at the pane's, wherever the pane
 * was. These keep it where what the move goes to is already in view across.
 */

/** What a move goes to across a pane, from the pane's left edge as it is scrolled: a point, or a span to show. */
export type Across = { point: number } | { left: number; right: number };

/** A pixel either way: a page fit to the pane's width may come out a fraction wider or narrower. */
const SLACK = 1;

/** `target` is in view across a pane `width` wide: a point within it, a span whole or, wider than the pane, covering it. */
export function inViewAcross(target: Across, width: number): boolean {
  if ('point' in target) return target.point >= -SLACK && target.point <= width + SLACK;
  const shown = Math.min(target.right, width) - Math.max(target.left, 0);
  return shown >= Math.min(target.right - target.left, width) - SLACK;
}

/** A pane's scroll and its inner box, the scrollbars left out, in the coordinates its content's boxes are given in. */
export interface PaneBox {
  scrollLeft: number;
  scrollTop: number;
  left: number;
  top: number;
  width: number;
}

/**
 * Where a pane scrolls to show a match: at its top, below `margin`, as a scrollIntoView to the block's start would put
 * it, or where it is if `vertical` is false; across, where it is while the match is in view, else centred on the match.
 */
export function matchScroll(
  pane: PaneBox,
  match: { left: number; right: number; top: number },
  margin: number,
  vertical = true,
): { left: number; top: number } {
  const across = { left: match.left - pane.left, right: match.right - pane.left };
  return {
    left: inViewAcross(across, pane.width)
      ? pane.scrollLeft
      : pane.scrollLeft + (across.left + across.right - pane.width) / 2,
    top: vertical ? pane.scrollTop + match.top - pane.top - margin : pane.scrollTop,
  };
}

/** `pane`'s box for `matchScroll`, as it is now. */
export function paneBox(pane: HTMLElement): PaneBox {
  const box = pane.getBoundingClientRect();
  return {
    scrollLeft: pane.scrollLeft,
    scrollTop: pane.scrollTop,
    left: box.left + pane.clientLeft,
    top: box.top + pane.clientTop,
    width: pane.clientWidth,
  };
}
