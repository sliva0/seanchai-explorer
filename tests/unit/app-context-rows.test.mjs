// An AVP's popup says what holds where it was opened: the rows on the way from there to the definition, and every other
// row naming it apart, closed. TS 29.061 reuses QoS-Information from TS 29.212 for SGmb's RAR (20.5.1); TS 29.212
// defines it in its Gx table (5.3.0.1) and reuses it for Gxx (5a.4.0.1), Sd (5b.4.0.1) and S15 (E.6.4.1.1). The fixture
// holds neither, so the tests serve the stand-ins cut from a real export in tests/fixtures/stand-in-pcc.
import assert from 'node:assert/strict';
import test from 'node:test';
import { standIns } from '../fixtures/stand-in-pcc/serve.mjs';
import { absent, boot, factText, popupOf, present, settle } from './helpers.mjs';

const AVP = 'QoS-Information';
/** TS 29.061's RAR member line; TS 29.212's Sd TS-Request member, its Gx CC-Request member and its Grouped rule's head. */
const SGMB_RAR = 1112;
const SD_TSR = 1181;
const GX_CCR = 821;
const GROUPED_HEAD = 2921;

const at = (document, line) =>
  [...document.querySelectorAll(`.dad-line[data-line="${line}"] [data-avp]`)].find(node => node.dataset.avp === AVP);
const texts = (node, selector) => [...node.querySelectorAll(selector)].map(factText);
const close = async page => {
  page.document.querySelector('.avp-popup .popup-title button')?.click();
  await settle();
};

/** Opens the popup on the name at `line` and waits for the documents it loads. */
async function open(page, line) {
  const name = at(page.document, line);
  present(name);
  const popup = await popupOf(page, name);
  await settle();
  await settle();
  return page.document.querySelector('.avp-popup') ?? popup;
}

test("TS 29.061's SGmb RAR: its own row and TS 29.212's definition, the definition's Gx marks and TS 29.212's other tables apart", async () => {
  const page = await boot({ hash: '#29061-j10/20.4.1', ...(await standIns()) });
  try {
    const popup = await open(page, SGMB_RAR);
    assert.deepEqual(texts(popup, '.popup-identity p'), ['Code 1016 · Vendor-ID 10415 · Grouped']);
    assert.match(texts(popup, '.popup-context p')[0], /^Here: in command Re-Auth-Request \(RAR\) · 20\.4\.1/);
    assert.deepEqual(texts(popup, '.popup-row-title'), [
      'Reused AVPs 20.5.1 · SGmb · Reused · applies here',
      'AVP Table 5.3.0.1 · Gx · TS 29.212',
    ]);
    const [own, defining] = popup.querySelectorAll('.popup-row');
    assert.deepEqual(texts(own, '.popup-facts dt, .popup-facts dd'), ['From', 'TS29.212'], "its own row's cells");
    assert.deepEqual(texts(defining, '.popup-flags th, .popup-flags td'), ['Must', 'M, V'], 'what defines it');
    absent(defining.querySelector('.popup-facts'), 'no Acc-Type or Applicability: they say how Gx uses it');
    absent(popup.querySelector('.popup-also'), "no row of another interface named under a row of this context's");
    absent(popup.querySelector('.popup-scope-note'), 'a table applies');
    assert.ok(
      !texts(popup, '.popup-places .place-where').some(text => /5a\.4\.0|5b\.4\.0|E\.6\.4\.1/.test(text)),
      texts(popup, '.popup-places .place-where').join('\n'),
    );
    const named = popup.querySelector('.popup-named');
    present(named, "the other tables naming it, which apply elsewhere: TS 29.212's own for Gxx, Sd and S15");
    assert.equal(named.open, false, 'closed');
    assert.equal(factText(named.querySelector('summary')), 'Also named in 3');
    assert.deepEqual(texts(named, '.named-link'), [
      'Reused AVPs 5a.4.0.1 · Gxx · TS 29.212',
      'Reused AVPs 5b.4.0.1 · Sd · TS 29.212',
      'Reused AVPs E.6.4.1.1 · S15 · TS 29.212',
    ]);
    assert.match(named.querySelector('.named-link').getAttribute('href'), /^#29212-j10\/5a\.4\.0\?.*line=1881/);
    assert.match(
      texts(popup, '.place-definition .place-where')[0] ?? '',
      /^TS 29\.212 · 5\.3\.16$/,
      'the definition, the clause the row links to',
    );
    await close(page);
  } finally {
    await page.close();
  }
});

test('TS 29.212: read in a command, the table for its interface; read in none, the definition, and why', async t => {
  const page = await boot({ hash: '#29212-j10/5b.6.2', ...(await standIns()) });
  try {
    await t.test("in Sd's TS-Request: the Sd row and the Gx definition, without Gx's marks", async () => {
      const popup = await open(page, SD_TSR);
      assert.deepEqual(texts(popup, '.popup-row-title'), [
        'Reused AVPs 5b.4.0.1 · Sd · applies here',
        'AVP Table 5.3.0.1 · Gx · Definition',
      ]);
      absent(popup.querySelectorAll('.popup-row')[1].querySelector('.popup-facts'), 'no Gx marks');
      assert.deepEqual(texts(popup, '.popup-named .named-link'), [
        'Reused AVPs 5a.4.0.1 · Gxx',
        'Reused AVPs E.6.4.1.1 · S15',
      ]);
      await close(page);
    });

    await t.test("in Gx's CC-Request: the Gx table, its marks too, which say how Gx uses it", async () => {
      const popup = await open(page, GX_CCR);
      assert.deepEqual(texts(popup, '.popup-row-title'), ['AVP Table 5.3.0.1 · Gx · Definition']);
      assert.deepEqual(texts(popup, '.popup-row .popup-facts dt'), ['Acc-Type', 'Applicability']);
      assert.equal(factText(popup.querySelector('.popup-named summary')), 'Also named in 3');
      await close(page);
    });

    await t.test("on its Grouped rule's head, read in no command: the definition, saying so", async () => {
      const popup = await open(page, GROUPED_HEAD);
      assert.deepEqual(texts(popup, '.popup-row-title'), ['AVP Table 5.3.0.1 · Gx · Definition']);
      absent(popup.querySelector('.popup-row .popup-facts'), 'no one interface applies: no marks');
      assert.match(factText(popup.querySelector('.popup-scope-note')), /^Not read in a command here/);
      assert.equal(factText(popup.querySelector('.popup-named summary')), 'Also named in 3');
      await close(page);
    });
  } finally {
    await page.close();
  }
});
