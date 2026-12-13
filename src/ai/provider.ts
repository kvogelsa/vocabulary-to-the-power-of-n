import type { Entry, Lang } from "../core/types.ts";

/** Ein vom Foto gelesenes Wort. */
export interface ExtractedItem {
  lang: Lang;
  word: string;
  grammar?: string;
  /** Deutsche Bedeutung, falls im Buch angegeben. */
  native?: string;
  example?: string;
}

export interface FillRequest {
  /** Sprache und Eintrag, von dem ausgegangen wird. */
  from: Lang;
  entry: Entry;
  /** Bereits bekannte Übersetzungen (Kontext gegen Mehrdeutigkeit). */
  known: Record<Lang, string>;
  /** Sprachen, für die ein vollständiger Eintrag gewünscht ist. */
  targets: Lang[];
}

export interface GradeRequest {
  /** Was dem Schüler angezeigt wurde. */
  prompt: string;
  answer: string;
  expected: Entry;
  /** Sprache, in der geantwortet wurde. */
  lang: Lang;
  needGrammar: boolean;
}

export interface GradeResult {
  correct: boolean;
  /** Kurze Rückmeldung (Deutsch). */
  feedback: string;
}

/** Was die App von einer KI braucht. Unabhängig vom Anbieter. */
export interface AIProvider {
  extractFromImage(image: Image, languages: Lang[]): Promise<ExtractedItem[]>;
  /** Ergebnis in derselben Reihenfolge wie die Anfragen; je Anfrage ein Eintrag pro Zielsprache. */
  fill(requests: FillRequest[]): Promise<Record<Lang, Entry>[]>;
  grade(req: GradeRequest): Promise<GradeResult>;
}

export interface Image {
  base64: string;
  mediaType: string;
}
