// TS 29.061 V19.1.0 and TS 29.212 V19.1.0 as the stand-ins cut.mjs wrote in this directory, for the index to list
// beside the fixture's documents and the build to serve: TS 29.061 reuses QoS-Information from TS 29.212 for SGmb's RAR,
// and TS 29.212 defines it in its Gx table and reuses it for Gxx, Sd and S15.
import { readFile } from 'node:fs/promises';

export const DOCUMENTS = ['29061-j10', '29212-j10'];

const read = async id => JSON.parse(await readFile(new URL(`./${id}.json`, import.meta.url), 'utf8'));

/** A document's summary, as the index lists it: the document less its text and what is read from it. */
const summaryOf = doc => {
  const summary = { ...doc, path: `documents/${doc.id}.json` };
  for (const key of ['lines', 'blocks', 'sections', 'corrections', 'findings', 'holes', 'schema_version', 'bases'])
    delete summary[key];
  return summary;
};

/** What `boot` takes to hold the two stand-ins: the index listing them, and each served where the index says. */
export async function standIns() {
  const docs = new Map(await Promise.all(DOCUMENTS.map(async id => [id, await read(id)])));
  const summaries = [...docs.values()].map(summaryOf);
  return {
    transform: (path, data) =>
      path === 'data/index.json'
        ? { ...data, documents: [...data.documents.filter(doc => !docs.has(doc.id)), ...summaries] }
        : data,
    serve: path => {
      const id = path.match(/^data\/documents\/(.+)\.json$/)?.[1];
      const doc = id && docs.get(id);
      return doc
        ? { ok: true, status: 200, statusText: 'OK', headers: new Map(), json: async () => structuredClone(doc) }
        : undefined;
    },
  };
}
