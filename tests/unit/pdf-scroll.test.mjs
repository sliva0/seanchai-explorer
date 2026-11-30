import assert from 'node:assert/strict';
import test from 'node:test';
import { Window } from 'happy-dom';
import { inViewAcross, matchScroll, paneBox } from '../../src/pdf-scroll.ts';

test('a point is in view across within the pane, a pixel either side allowed', () => {
  assert.equal(inViewAcross({ point: 0 }, 700), true);
  assert.equal(inViewAcross({ point: 700 }, 700), true);
  assert.equal(inViewAcross({ point: -1 }, 700), true);
  assert.equal(inViewAcross({ point: -2 }, 700), false);
  assert.equal(inViewAcross({ point: 702 }, 700), false);
});

test('a span narrower than the pane is in view whole, and one wider where it covers the pane', () => {
  assert.equal(inViewAcross({ left: 0, right: 700 }, 700), true, 'a page fit to the width');
  assert.equal(inViewAcross({ left: 0, right: 700.6 }, 700), true, 'a page a fraction wider');
  assert.equal(inViewAcross({ left: -97, right: 603 }, 700), false, 'that page with the pane scrolled across');
  assert.equal(inViewAcross({ left: 640, right: 690 }, 700), true, 'a match at the right');
  assert.equal(inViewAcross({ left: 680, right: 730 }, 700), false, 'one cut by the edge');
  assert.equal(inViewAcross({ left: -300, right: 1300 }, 700), true, 'a page zoomed past the width, scrolled into');
  assert.equal(inViewAcross({ left: 200, right: 1700 }, 700), false, 'that page with a gap at its left');
});

const pane = { scrollLeft: 0, scrollTop: 1000, left: 200, top: 50, width: 700 };

test('a match in view across leaves the pane where it is across, and comes to its top below the margin', () => {
  // TS 29.328's Vendor ID at fit width, at the page's right: pdf.js centred it, scrolling the pane 97 pixels across.
  assert.deepEqual(matchScroll(pane, { left: 840, right: 890, top: 450 }, 50), { left: 0, top: 1350 });
  assert.deepEqual(matchScroll({ ...pane, scrollLeft: 120 }, { left: 210, right: 260, top: 450 }, 50), {
    left: 120,
    top: 1350,
  });
});

test('a match out of view across is centred, and one a navigation went to moves the pane across alone', () => {
  assert.deepEqual(matchScroll({ ...pane, scrollLeft: 800 }, { left: 0, right: 50, top: 450 }, 50), {
    left: 800 + (0 - 200 + 50 - 200 - 700) / 2,
    top: 1350,
  });
  assert.deepEqual(matchScroll(pane, { left: 1000, right: 1050, top: 450 }, 50, false), {
    left: (800 + 850 - 700) / 2,
    top: 1000,
  });
  assert.deepEqual(matchScroll(pane, { left: 300, right: 350, top: 450 }, 0, false), { left: 0, top: 1000 });
});

test("a pane's box is inside its borders, with its scroll", () => {
  const { document } = new Window();
  const element = document.createElement('div');
  document.body.append(element);
  element.getBoundingClientRect = () => ({ left: 190, top: 40, right: 905, bottom: 840, width: 715, height: 800 });
  Object.defineProperties(element, {
    clientLeft: { value: 10 },
    clientTop: { value: 10 },
    clientWidth: { value: 700 },
    scrollLeft: { value: 5 },
    scrollTop: { value: 1000 },
  });
  assert.deepEqual(paneBox(element), { ...pane, scrollLeft: 5 });
});
