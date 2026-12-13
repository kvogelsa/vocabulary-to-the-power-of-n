import type { Entry } from "./types.ts";
import { normalize } from "./vocab.ts";

/** Trennt Alternativen wie "Hund; Köter" oder "dog, hound". */
function alternatives(text: string): string[] {
  return text.split(/[;,/]/).map(normalize).filter(Boolean);
}

/**
 * Schnellprüfung ohne KI. "correct" nur bei eindeutiger Übereinstimmung;
 * alles andere ("unknown") geht an die KI, falls eingerichtet.
 * Ist Grammatik verlangt (z. B. Genitiv), muss sie in der Antwort vorkommen.
 */
export function localCheck(answer: string, expected: Entry, needGrammar: boolean): "correct" | "unknown" {
  const a = normalize(answer);
  if (!a) return "unknown";
  if (!needGrammar || !expected.grammar) {
    return alternatives(expected.text).includes(a) || a === normalize(expected.text) ? "correct" : "unknown";
  }
  // Grammatik verlangt: Antwort muss den Grammatikteil enthalten (z. B. "canis, canis m.").
  const full = normalize(expected.grammar);
  return a === full || a === normalize(`${expected.text} ${expected.grammar}`) ? "correct" : "unknown";
}
