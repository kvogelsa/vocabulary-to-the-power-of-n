import Dexie, { type Table } from "dexie";
import type { Card, Concept, Lang, Settings } from "./types.ts";
import { DEFAULT_SETTINGS } from "./types.ts";
import { cardsForConcept } from "./vocab.ts";
import { fromBackup, toBackup } from "./backup.ts";

interface Meta {
  key: string;
  value: unknown;
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/** Einzige Stelle, die IndexedDB kennt. */
export class VokabelDB extends Dexie {
  concepts!: Table<Concept, string>;
  cards!: Table<Card, string>;
  meta!: Table<Meta, string>;

  constructor(name = "vokabel") {
    super(name);
    this.version(1).stores({
      concepts: "id",
      cards: "id, conceptId, lang, due",
      meta: "key",
    });
  }

  private async getMeta<T>(key: string): Promise<T | undefined> {
    return (await this.meta.get(key))?.value as T | undefined;
  }
  private async setMeta(key: string, value: unknown) {
    await this.meta.put({ key, value });
  }

  async getSettings(): Promise<Settings> {
    return { ...DEFAULT_SETTINGS, ...(await this.getMeta<Settings>("settings")) };
  }
  saveSettings(s: Settings) {
    return this.setMeta("settings", s);
  }

  /** KI-Zugang. Bleibt lokal und ist nicht Teil der Sicherung. */
  getAIConfig<T>() {
    return this.getMeta<T>("ai");
  }
  saveAIConfig(c: unknown) {
    return this.setMeta("ai", c);
  }

  /** Wie viele neue Karten dürfen heute noch begonnen werden? */
  async newRemaining(settings: Settings, now = new Date()): Promise<number> {
    const d = await this.getMeta<{ day: string; done: number }>("daily");
    const done = d && d.day === dayKey(now) ? d.done : 0;
    return Math.max(0, settings.newPerDay - done);
  }
  async markNewDone(now = new Date()) {
    const d = await this.getMeta<{ day: string; done: number }>("daily");
    const done = d && d.day === dayKey(now) ? d.done : 0;
    await this.setMeta("daily", { day: dayKey(now), done: done + 1 });
  }

  /**
   * Speichert Konzepte, legt fehlende Karten an (bestehende bleiben unverändert)
   * und löscht Karten zu Sprachen, deren Eintrag entfernt wurde.
   */
  async saveConcepts(concepts: Concept[], languages: Lang[]) {
    await this.transaction("rw", this.concepts, this.cards, async () => {
      await this.concepts.bulkPut(concepts);
      const byId = new Map(concepts.map((c) => [c.id, c]));
      await this.cards
        .where("conceptId")
        .anyOf([...byId.keys()])
        .filter((card) => !byId.get(card.conceptId)!.entries[card.lang])
        .delete();
      const wanted = concepts.flatMap((c) => cardsForConcept(c, languages));
      const have = await this.cards.bulkGet(wanted.map((c) => c.id));
      await this.cards.bulkPut(wanted.filter((_, i) => !have[i]));
    });
  }

  async deleteConcept(id: string) {
    await this.transaction("rw", this.concepts, this.cards, async () => {
      await this.concepts.delete(id);
      await this.cards.where("conceptId").equals(id).delete();
    });
  }

  async exportJson(): Promise<string> {
    return toBackup(await this.getSettings(), await this.concepts.toArray(), await this.cards.toArray());
  }

  async importJson(json: string) {
    const b = fromBackup(json);
    await this.transaction("rw", this.concepts, this.cards, this.meta, async () => {
      await this.concepts.clear();
      await this.cards.clear();
      await this.concepts.bulkPut(b.concepts);
      await this.cards.bulkPut(b.cards);
      await this.saveSettings({ ...DEFAULT_SETTINGS, ...b.settings });
    });
  }

  async wipe() {
    await this.transaction("rw", this.concepts, this.cards, this.meta, async () => {
      await Promise.all([this.concepts.clear(), this.cards.clear(), this.meta.clear()]);
    });
  }
}
