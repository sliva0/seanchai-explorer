// Cuts the stand-ins of TS 29.061 V19.1.0 and TS 29.212 V19.1.0 in this directory from a public export, which the
// fixture does not hold, to what QoS-Information's popups read: the commands printing it, the AVP tables and Reused
// AVPs tables, their headers and its row alone, TS 29.212's Grouped rule of it and the Interpreted Constraints blocks
// on it, every other line left empty and every other block out. Run from the repository's root over an export prepare
// wrote: node tests/fixtures/stand-in-pcc/cut.mjs [public/data]
import { readFile, writeFile } from 'node:fs/promises';

const AVP = 'QoS-Information';
const DOCUMENTS = ['29061-j10', '29212-j10'];
const root = process.argv[2] ?? 'public/data';
const kept = block =>
  ['AVP Table', 'Reused AVPs'].includes(block.type) ||
  (block.type === 'Message' && block.rule.members.some(member => member.name === AVP)) ||
  (block.type === 'Grouped AVP' && block.rule?.name === AVP) ||
  (block.type === 'Interpreted Constraints' && (block.name ?? block.fields.AVP) === AVP);
/** A table's header lines and its row of the AVP alone, every other row left out. */
const cutTable = block => {
  if (!block.rows) return block;
  const rows = block.rows.filter(row => row.name === AVP);
  return { ...block, rows };
};
/** The lines a block keeps: all of them, but a table's, its lines before its first row and its row of the AVP. */
const linesOf = block => {
  const all = Array.from({ length: block.last - block.line + 1 }, (_, at) => block.line + at);
  if (!block.rows?.length) return all;
  const first = Math.min(...block.rows.map(row => row.line));
  return all.filter(line => line < first || block.rows.some(row => row.line === line && row.name === AVP));
};

for (const id of DOCUMENTS) {
  const doc = JSON.parse(await readFile(`${root}/documents/${id}.json`, 'utf8'));
  const blocks = doc.blocks.filter(kept);
  const keep = new Set(blocks.flatMap(linesOf));
  const last = Math.max(...keep);
  const lines = doc.lines
    .slice(0, last + 1)
    .map((line, index) =>
      keep.has(index) ? line : { section: line.section, ...(line.anchor ? { anchor: line.anchor } : {}), tokens: [] },
    );
  const cut = { ...doc, raw: null, corrections: {}, findings: [], holes: [], lines, blocks: blocks.map(cutTable) };
  await writeFile(new URL(`./${id}.json`, import.meta.url), `${JSON.stringify(cut)}\n`);
}
