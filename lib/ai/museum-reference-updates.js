import { createHash } from 'node:crypto';
import { DESHOU_PERSONA } from '../../data/personas/deshou-palace.js';

// Only replace unchanged copies of the original published reference text. Keep
// administrator edits and disabled knowledge intact without republishing the
// persona or invalidating existing conversations bound to its version.
const originalReferenceHashes = new Map([
  ['DS001', '29b265b4e46ba12813cedf5ad0c3722150776e2200475b5394e7f4e1aad56eb0'],
  ['DS002', '21a6c017f940a47e921394ec2e857ca2c87a2886bdc841dd98a1c2178a64fd7c'],
  ['DS003', '1d81cef41568d87ea3dec6241d20ec933abe59fbdb3cad7e9ff77ac53562b9b3'],
  ['DS010', '53a8dcf280e747a80f45ae8c8689faab5760762511b3e72c1b5ad3819d1e900b'],
  ['DS013', '03f4a8a8b8c2165999e4b1dcf7333ce7c4d4b20951f61211cc0f475b3ff99edc'],
  ['DS021', 'a97c8ecfa7ba3907258864198908802e6836d90c43576fc0283588c18b9e3917'],
]);

export function updatePublishedMuseumReferences(records) {
  return records.map(record => {
    const originalHash = originalReferenceHashes.get(record.id);
    if (!originalHash) return record;
    const content = [record.question_en, record.question_zh, record.answer_en, record.answer_zh,
      record.sources.map(source => [source.name, source.url])];
    if (createHash('sha256').update(JSON.stringify(content)).digest('hex') !== originalHash) return record;
    const updated = DESHOU_PERSONA.knowledge.find(reference => reference.id === record.id);
    return { ...record, answer_en: updated.answer_en, answer_zh: updated.answer_zh, sources: updated.sources };
  });
}
