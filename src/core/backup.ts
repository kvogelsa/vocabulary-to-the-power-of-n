import type { Card, Concept, Settings } from "./types.ts";

export interface Backup {
  format: "vokabel-backup";
  version: 1;
  exportedAt: string;
  settings: Settings;
  concepts: Concept[];
  cards: Card[];
}

export function toBackup(settings: Settings, concepts: Concept[], cards: Card[]): string {
  const b: Backup = { format: "vokabel-backup", version: 1, exportedAt: new Date().toISOString(), settings, concepts, cards };
  return JSON.stringify(b);
}

const d = (v: unknown): Date => {
  const x = new Date(v as string);
  if (Number.isNaN(x.getTime())) throw new Error("Ungültiges Datum in der Sicherung");
  return x;
};

/** Liest eine Sicherung und macht aus den Datumstexten wieder Date-Objekte. */
export function fromBackup(json: string): Backup {
  const b = JSON.parse(json) as Backup;
  if (b.format !== "vokabel-backup" || b.version !== 1) throw new Error("Keine gültige Vokabel-Sicherung");
  if (!Array.isArray(b.concepts) || !Array.isArray(b.cards) || typeof b.settings !== "object")
    throw new Error("Sicherung ist unvollständig");
  for (const c of b.concepts) c.createdAt = d(c.createdAt);
  for (const c of b.cards) {
    c.due = d(c.due);
    c.fsrs.due = d(c.fsrs.due);
    if (c.fsrs.last_review) c.fsrs.last_review = d(c.fsrs.last_review);
  }
  return b;
}
