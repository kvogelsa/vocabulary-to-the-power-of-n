import { createEmptyCard, fsrs, Rating, State } from "ts-fsrs";
import type { Card, Direction, Lang } from "./types.ts";

export { Rating };
/** Anki-Knöpfe: Again, Hard, Good, Easy. */
export type Grade = Rating.Again | Rating.Hard | Rating.Good | Rating.Easy;
export const GRADES: Grade[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];

const scheduler = fsrs();

export function cardId(conceptId: string, lang: Lang, direction: Direction): string {
  return `${conceptId}:${lang}:${direction}`;
}

export function newCard(conceptId: string, lang: Lang, direction: Direction, now = new Date()): Card {
  const f = createEmptyCard(now);
  return { id: cardId(conceptId, lang, direction), conceptId, lang, direction, fsrs: f, due: f.due };
}

/** Wurde die Karte noch nie gelernt? */
export function isNew(card: Card): boolean {
  return card.fsrs.state === State.New;
}

/** Wendet eine Bewertung an und liefert die aktualisierte Karte. */
export function review(card: Card, grade: Grade, now = new Date()): Card {
  const { card: next } = scheduler.next(card.fsrs, now, grade);
  return { ...card, fsrs: next, due: next.due };
}

/** Vorschau der nächsten Fälligkeit für die vier Knöpfe. */
export function preview(card: Card, now = new Date()): Record<Grade, Date> {
  const r = scheduler.repeat(card.fsrs, now);
  return {
    [Rating.Again]: r[Rating.Again].card.due,
    [Rating.Hard]: r[Rating.Hard].card.due,
    [Rating.Good]: r[Rating.Good].card.due,
    [Rating.Easy]: r[Rating.Easy].card.due,
  };
}

/** "10 min", "3 Std", "5 Tage", "2 Mon." */
export function formatInterval(from: Date, to: Date): string {
  const min = Math.max(1, Math.round((to.getTime() - from.getTime()) / 60_000));
  if (min < 60) return `${min} Min.`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} Std.`;
  const d = Math.round(h / 24);
  if (d < 30) return d === 1 ? "1 Tag" : `${d} Tage`;
  const m = Math.round(d / 30);
  return m < 12 ? `${m} Mon.` : `${Math.round(m / 12)} J.`;
}
