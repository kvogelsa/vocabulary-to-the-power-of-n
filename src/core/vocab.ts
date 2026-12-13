import type { Card, Concept, Direction, Entry, Lang } from "./types.ts";
import { NATIVE } from "./types.ts";
import { newCard } from "./scheduler.ts";

/** Vergleichsform: klein, ohne Akzente/Satzzeichen (für Duplikat-Suche und Antwortvergleich). */
export function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Sucht ein Konzept, das in dieser Sprache schon dieses Wort hat. */
export function findConcept(concepts: Concept[], lang: Lang, word: string): Concept | undefined {
  const w = normalize(word);
  return concepts.find((c) => {
    const e = c.entries[lang];
    return e !== undefined && normalize(e.text) === w;
  });
}

/**
 * Sprachen, die bei der KI nachgefragt werden müssen:
 * der Eintrag fehlt ganz, oder er hat (außer Deutsch) noch keinen Beispielsatz.
 */
export function needsFill(concept: Concept, languages: Lang[]): Lang[] {
  const out: Lang[] = [];
  if (!concept.entries[NATIVE]) out.push(NATIVE);
  for (const l of languages) {
    const e = concept.entries[l];
    if (!e || !e.example) out.push(l);
  }
  return out;
}

/** Ergänzt nur fehlende Felder, überschreibt nie vorhandene Angaben. */
export function mergeEntry(existing: Entry | undefined, incoming: Entry): Entry {
  if (!existing) return incoming;
  const merged: Entry = { text: existing.text };
  const grammar = existing.grammar ?? incoming.grammar;
  const example = existing.example ?? incoming.example;
  if (grammar) merged.grammar = grammar;
  if (example) merged.example = example;
  return merged;
}

/** Erzeugt alle Karten (beide Richtungen) für die vorhandenen Fremdsprachen. */
export function cardsForConcept(concept: Concept, languages: Lang[], now = new Date()): Card[] {
  const dirs: Direction[] = ["toNative", "fromNative"];
  return languages
    .filter((l) => concept.entries[l] && concept.entries[NATIVE])
    .flatMap((l) => dirs.map((d) => newCard(concept.id, l, d, now)));
}
