import type { Lang } from "./types.ts";

/** Wählbare Sprachen. Neue Sprache = eine Zeile mehr. */
export const LANGUAGES: { code: Lang; name: string }[] = [
  { code: "de", name: "Deutsch" },
  { code: "en", name: "Englisch" },
  { code: "fr", name: "Französisch" },
  { code: "la", name: "Latein" },
  { code: "es", name: "Spanisch" },
  { code: "it", name: "Italienisch" },
  { code: "grc", name: "Altgriechisch" },
  { code: "el", name: "Griechisch" },
  { code: "ru", name: "Russisch" },
  { code: "tr", name: "Türkisch" },
  { code: "pl", name: "Polnisch" },
  { code: "nl", name: "Niederländisch" },
  { code: "pt", name: "Portugiesisch" },
];

export function langName(code: Lang): string {
  return LANGUAGES.find((l) => l.code === code)?.name ?? code;
}
