import type { Card as FsrsCard } from "ts-fsrs";

/** Sprachcode, z. B. "de", "la", "en", "fr". */
export type Lang = string;

/** Muttersprache des Schülers. */
export const NATIVE: Lang = "de";

export interface Example {
  text: string;
  /** Deutsche Übersetzung des Beispielsatzes. */
  de?: string;
}

/** Eine Vokabel in einer Sprache. */
export interface Entry {
  text: string;
  /**
   * Grammatik als Freitext, je nach Sprache und Wortart, z. B.
   * Latein: "canis, canis m." oder "amo, amare, amavi, amatum";
   * Französisch: "le chien, pl. les chiens".
   */
  grammar?: string;
  example?: Example;
}

/**
 * Ein Konzept ist eine Bedeutung mit einem Eintrag pro Sprache,
 * z. B. { de: "Hund", la: "canis", en: "dog", fr: "chien" }.
 */
export interface Concept {
  id: string;
  entries: Record<Lang, Entry>;
  /** Frei wählbar, z. B. "Lektion 5". */
  tag?: string;
  createdAt: Date;
}

/**
 * toNative:   Fremdsprache -> Deutsch
 * fromNative: Deutsch -> Fremdsprache
 */
export type Direction = "toNative" | "fromNative";

/** Eine Karte = ein Konzept, eine Fremdsprache, eine Richtung. */
export interface Card {
  id: string; // `${conceptId}:${lang}:${direction}`
  conceptId: string;
  lang: Lang;
  direction: Direction;
  fsrs: FsrsCard;
  due: Date; // Kopie von fsrs.due für den Index
}

export type AnswerMode = "reveal" | "type";

export interface Settings {
  /** Gelernte Fremdsprachen, z. B. ["la", "en", "fr"]. */
  languages: Lang[];
  /**
   * Pro Richtung: Werden beim Wiederholen einer Sprache die anderen
   * Fremdsprachen desselben Konzepts mit abgefragt?
   */
  coupled: Record<Direction, boolean>;
  newPerDay: number;
  /** reveal = aufdecken und selbst bewerten (wie Anki), type = tippen und von der KI prüfen lassen. */
  answerMode: AnswerMode;
  /** Pro Sprache: Muss bei Deutsch→Fremdsprache auch die Grammatik (z. B. Genitiv) stimmen? */
  checkGrammar: Record<Lang, boolean>;
}

export const DEFAULT_SETTINGS: Settings = {
  languages: [],
  coupled: { toNative: true, fromNative: false },
  newPerDay: 20,
  answerMode: "reveal",
  checkGrammar: {},
};
