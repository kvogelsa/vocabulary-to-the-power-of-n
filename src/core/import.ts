import type { AIProvider, ExtractedItem, FillRequest } from "../ai/provider.ts";
import type { Concept, Entry, Lang } from "./types.ts";
import { NATIVE } from "./types.ts";
import { findConcept, mergeEntry, needsFill } from "./vocab.ts";

export interface ImportOptions {
  tag?: string;
  newId?: () => string;
  now?: Date;
  batchSize?: number;
  onProgress?: (done: number, total: number) => void;
}

export interface ImportResult {
  /** Neue oder geänderte Konzepte (zum Speichern). */
  changed: Concept[];
  created: number;
  extended: number;
  /** Fehlermeldungen der KI. Betroffene Konzepte sind trotzdem gespeichert, nur evtl. unvollständig. */
  errors: string[];
}

/**
 * Verarbeitet vom Foto gelesene oder von Hand eingegebene Wörter:
 * 1. Gibt es das Wort in dieser Sprache schon? Dann wird das Konzept ergänzt.
 * 2. Sonst entsteht ein neues Konzept.
 * 3. Was fehlt (Sprachen, Grammatik, Beispielsatz), fragt die KI gesammelt nach.
 *    Ohne KI (null) bleibt es bei den vorhandenen Angaben.
 */
export async function importItems(
  items: ExtractedItem[],
  existing: Concept[],
  languages: Lang[],
  ai: AIProvider | null,
  opts: ImportOptions = {},
): Promise<ImportResult> {
  const newId = opts.newId ?? (() => crypto.randomUUID());
  const now = opts.now ?? new Date();
  const pool = [...existing];
  const touched = new Map<string, Concept>();
  let created = 0;
  let extended = 0;

  for (const item of items) {
    let concept = findConcept(pool, item.lang, item.word);
    if (!concept) {
      concept = { id: newId(), entries: {}, createdAt: now, ...(opts.tag ? { tag: opts.tag } : {}) };
      pool.push(concept);
      created++;
    } else if (!touched.has(concept.id)) {
      extended++;
    }
    const entry: Entry = { text: item.word };
    if (item.grammar) entry.grammar = item.grammar;
    if (item.example) entry.example = { text: item.example };
    concept.entries[item.lang] = mergeEntry(concept.entries[item.lang], entry);
    if (item.native && !concept.entries[NATIVE]) concept.entries[NATIVE] = { text: item.native };
    touched.set(concept.id, concept);
  }

  const errors = await completeConcepts([...touched.values()], languages, ai, opts);
  return { changed: [...touched.values()], created, extended, errors };
}

/** Lässt die KI fehlende Einträge in den Konzepten ergänzen (verändert die Konzepte direkt). */
export async function completeConcepts(
  concepts: Concept[],
  languages: Lang[],
  ai: AIProvider | null,
  opts: ImportOptions = {},
): Promise<string[]> {
  if (!ai) return [];
  const jobs: { concept: Concept; request: FillRequest }[] = [];
  for (const concept of concepts) {
    const targets = needsFill(concept, languages);
    if (targets.length === 0) continue;
    const from = [...languages, NATIVE].find((l) => concept.entries[l]);
    if (!from) continue;
    const known = Object.fromEntries(Object.entries(concept.entries).map(([l, e]) => [l, e.text]));
    jobs.push({ concept, request: { from, entry: concept.entries[from]!, known, targets } });
  }

  const errors: string[] = [];
  const size = opts.batchSize ?? 15;
  for (let i = 0; i < jobs.length; i += size) {
    const batch = jobs.slice(i, i + size);
    try {
      const results = await ai.fill(batch.map((j) => j.request));
      batch.forEach((job, k) => {
        for (const [lang, entry] of Object.entries(results[k] ?? {})) {
          job.concept.entries[lang] = mergeEntry(job.concept.entries[lang], entry);
        }
      });
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
    opts.onProgress?.(Math.min(i + size, jobs.length), jobs.length);
  }
  return errors;
}
