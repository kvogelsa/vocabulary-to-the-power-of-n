import type { Card, Settings } from "./types.ts";
import { isNew } from "./scheduler.ts";

export interface SessionOptions {
  now?: Date;
  /** Wie viele neue Karten heute noch begonnen werden dürfen. Standard: settings.newPerDay. */
  newBudget?: number;
}

/**
 * Baut die Lernreihenfolge.
 * 1. Fällige, schon gelernte Karten (älteste zuerst), dann neue Karten bis zum Tageslimit.
 *    Das Limit zählt jede neue Karte, auch mitgekoppelte. Eine Gruppe wird nicht zerrissen,
 *    deshalb kann die letzte das Limit um wenige Karten überschreiten.
 * 2. Ist für die Richtung "gekoppelt" eingestellt, werden direkt nach einer Karte die
 *    Geschwisterkarten (gleiches Konzept, gleiche Richtung, andere Sprachen) eingereiht,
 *    auch wenn sie noch nicht fällig sind.
 * Jede Karte kommt nur einmal vor.
 */
export function buildSession(allCards: Card[], settings: Settings, opts: SessionOptions = {}): Card[] {
  const now = opts.now ?? new Date();
  const budget = opts.newBudget ?? settings.newPerDay;

  const active = allCards.filter((c) => settings.languages.includes(c.lang));
  const byDue = (a: Card, b: Card) => a.due.getTime() - b.due.getTime();
  const reviews = active.filter((c) => !isNew(c) && c.due <= now).sort(byDue);
  const fresh = active.filter((c) => isNew(c)).sort(byDue);

  const byKey = new Map<string, Card[]>();
  for (const c of active) {
    const k = `${c.conceptId}:${c.direction}`;
    byKey.set(k, [...(byKey.get(k) ?? []), c]);
  }

  const seen = new Set<string>();
  const out: Card[] = [];
  let used = 0;
  const push = (c: Card) => {
    if (!seen.has(c.id)) {
      if (isNew(c)) used++;
      seen.add(c.id);
      out.push(c);
    }
  };
  const withSiblings = (c: Card) => {
    push(c);
    if (settings.coupled[c.direction]) {
      const siblings = byKey.get(`${c.conceptId}:${c.direction}`) ?? [];
      [...siblings]
        .sort((a, b) => settings.languages.indexOf(a.lang) - settings.languages.indexOf(b.lang))
        .forEach(push);
    }
  };

  reviews.forEach(withSiblings);
  for (const c of fresh) {
    if (seen.has(c.id)) continue;
    if (used >= budget) break;
    withSiblings(c);
  }
  return out;
}
