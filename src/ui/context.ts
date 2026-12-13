import type { AIProvider } from "../ai/provider.ts";
import type { VokabelDB } from "../core/db.ts";
import type { Settings } from "../core/types.ts";

/** Alles, was eine Ansicht braucht. Ansichten kennen sich gegenseitig nicht. */
export interface Ctx {
  db: VokabelDB;
  settings: Settings;
  /** null, wenn kein KI-Zugang eingerichtet ist. */
  ai: AIProvider | null;
  /** Wechselt die Ansicht, z. B. go("study"). */
  go(route: string): void;
  /** Lädt Einstellungen und KI-Zugang neu (nach Änderungen). */
  reload(): Promise<void>;
}

/** Eine Ansicht zeichnet sich in `root`. Rückgabe: optionale Aufräumfunktion. */
export type View = (ctx: Ctx, root: HTMLElement) => void | (() => void) | Promise<void | (() => void)>;
