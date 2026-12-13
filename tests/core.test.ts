import "fake-indexeddb/auto";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Rating, formatInterval, isNew, newCard, preview, review } from "../src/core/scheduler.ts";
import { buildSession } from "../src/core/session.ts";
import { cardsForConcept, findConcept, mergeEntry, needsFill, normalize } from "../src/core/vocab.ts";
import { importItems } from "../src/core/import.ts";
import { localCheck } from "../src/core/grading.ts";
import { fromBackup } from "../src/core/backup.ts";
import { VokabelDB } from "../src/core/db.ts";
import type { AIProvider } from "../src/ai/provider.ts";
import { DEFAULT_SETTINGS, type Concept, type Settings } from "../src/core/types.ts";

const langs = ["la", "en", "fr"];
const ex = { text: "satz", de: "Satz" };
const dog: Concept = {
  id: "c1",
  entries: {
    de: { text: "der Hund" },
    la: { text: "canis", grammar: "canis, canis m.", example: ex },
    en: { text: "dog", example: ex },
    fr: { text: "chien", example: ex },
  },
  createdAt: new Date(),
};
const settings = (coupled: Settings["coupled"]): Settings => ({ ...DEFAULT_SETTINGS, languages: langs, coupled });
const FAR = new Date(Date.now() + 86_400_000 * 10);

describe("Scheduler", () => {
  it("Good verschiebt die Fälligkeit in die Zukunft", () => {
    const now = new Date();
    const c = review(newCard("x", "la", "toNative", now), Rating.Good, now);
    assert.ok(c.due.getTime() > now.getTime());
    assert.equal(isNew(c), false);
  });
  it("Easy ergibt ein längeres Intervall als Again", () => {
    const now = new Date();
    const p = preview(newCard("x", "la", "toNative", now), now);
    assert.ok(p[Rating.Easy].getTime() > p[Rating.Again].getTime());
  });
  it("formatInterval", () => {
    const t = new Date("2026-01-01T00:00:00Z");
    const plus = (ms: number) => new Date(t.getTime() + ms);
    assert.equal(formatInterval(t, plus(10 * 60_000)), "10 Min.");
    assert.equal(formatInterval(t, plus(3 * 3_600_000)), "3 Std.");
    assert.equal(formatInterval(t, plus(86_400_000)), "1 Tag");
    assert.equal(formatInterval(t, plus(5 * 86_400_000)), "5 Tage");
    assert.equal(formatInterval(t, plus(60 * 86_400_000)), "2 Mon.");
  });
});

describe("gekoppelte Abfrage", () => {
  const cards = cardsForConcept(dog, langs);
  // Latein ist gelernt und fällig, die anderen Sprachen sind erst in der Zukunft dran.
  const learned = (c: ReturnType<typeof newCard>, due: Date) => ({ ...review(c, Rating.Good, new Date(0)), due });
  const onlyLatinDue = cards.map((c) => learned(c, c.lang === "la" ? new Date(1000) : FAR));

  it("erzeugt 2 Richtungen pro Sprache", () => assert.equal(cards.length, 6));

  it("toNative gekoppelt: Latein fällig, en und fr kommen mit", () => {
    const s = buildSession(onlyLatinDue, settings({ toNative: true, fromNative: false }));
    assert.deepEqual(s.filter((c) => c.direction === "toNative").map((c) => c.lang).sort(), ["en", "fr", "la"]);
  });

  it("fromNative nicht gekoppelt: nur Latein wird gefragt", () => {
    const s = buildSession(onlyLatinDue, settings({ toNative: true, fromNative: false }));
    assert.deepEqual(s.filter((c) => c.direction === "fromNative").map((c) => c.lang), ["la"]);
  });

  it("keine Duplikate", () => {
    const s = buildSession(cards, settings({ toNative: true, fromNative: true }));
    assert.equal(new Set(s.map((c) => c.id)).size, s.length);
  });

  it("ignoriert Sprachen, die nicht aktiv sind", () => {
    const s = buildSession(cards, { ...settings({ toNative: true, fromNative: true }), languages: ["la"] });
    assert.ok(s.every((c) => c.lang === "la"));
  });

  it("Tageslimit für neue Karten", () => {
    const s = buildSession(cards, settings({ toNative: false, fromNative: false }), { newBudget: 2 });
    assert.equal(s.length, 2);
    assert.equal(buildSession(cards, settings({ toNative: false, fromNative: false }), { newBudget: 0 }).length, 0);
  });

  it("Tageslimit zählt mitgekoppelte Karten, ohne eine Gruppe zu zerreißen", () => {
    const many = Array.from({ length: 40 }, (_, i) => cardsForConcept({ ...dog, id: `c${i}` }, langs)).flat();
    const coupled = settings({ toNative: true, fromNative: false });
    const s = buildSession(many, coupled, { newBudget: 20 });
    assert.ok(s.length >= 20 && s.length < 20 + langs.length, `${s.length} Karten`);
    // Nach dem Lernen der Sitzung ist das Limit verbraucht.
    assert.equal(buildSession(many, coupled, { newBudget: 20 - s.length }).length, 0);
  });
});

describe("Vokabeln", () => {
  it("normalize ignoriert Akzente und Groß-/Kleinschreibung", () => assert.equal(normalize("Élève!"), "eleve"));
  it("findConcept findet vorhandene Vokabel", () => {
    assert.equal(findConcept([dog], "la", "Canis"), dog);
    assert.equal(findConcept([dog], "en", "cat"), undefined);
  });
  it("needsFill: nur was fehlt", () => {
    assert.deepEqual(needsFill(dog, langs), []);
    const half: Concept = { id: "h", entries: { la: { text: "feles" } }, createdAt: new Date() };
    assert.deepEqual(needsFill(half, langs), ["de", "la", "en", "fr"]);
  });
  it("mergeEntry überschreibt nie vorhandene Angaben", () => {
    const m = mergeEntry({ text: "canis", grammar: "alt" }, { text: "x", grammar: "neu", example: ex });
    assert.deepEqual(m, { text: "canis", grammar: "alt", example: ex });
  });
});

describe("Antwortprüfung ohne KI", () => {
  it("Alternativen und Akzente", () => {
    assert.equal(localCheck("Chien", { text: "chien" }, false), "correct");
    assert.equal(localCheck("köter", { text: "Hund; Köter" }, false), "correct");
    assert.equal(localCheck("katze", { text: "Hund" }, false), "unknown");
  });
  it("Grammatik verlangt", () => {
    const e = { text: "canis", grammar: "canis, canis m." };
    assert.equal(localCheck("canis", e, true), "unknown");
    assert.equal(localCheck("canis, canis m.", e, true), "correct");
  });
});

describe("Import", () => {
  it("fragt die KI gesammelt und nur für Fehlendes", async () => {
    const calls: string[][][] = [];
    const ai: AIProvider = {
      extractFromImage: async () => [],
      grade: async () => ({ correct: true, feedback: "" }),
      fill: async (reqs) => {
        calls.push(reqs.map((r) => r.targets));
        return reqs.map((r) => Object.fromEntries(r.targets.map((t) => [t, { text: `${t}-x`, example: ex }])));
      },
    };
    const partial: Concept = {
      id: "c2",
      entries: { de: { text: "Katze" }, la: { text: "feles", example: ex }, en: { text: "cat", example: ex } },
      createdAt: new Date(),
    };
    const r = await importItems(
      [{ lang: "en", word: "cat" }, { lang: "la", word: "mensa", native: "Tisch", grammar: "mensa, -ae f." }],
      [partial], langs, ai, { newId: () => "new1" },
    );
    assert.equal(calls.length, 1, "eine gesammelte Anfrage");
    assert.deepEqual(calls[0], [["fr"], ["la", "en", "fr"]]);
    assert.equal(r.extended, 1);
    assert.equal(r.created, 1);
    const mensa = r.changed.find((c) => c.id === "new1")!;
    assert.equal(mensa.entries.la?.text, "mensa");
    assert.equal(mensa.entries.la?.grammar, "mensa, -ae f.", "Buchangabe bleibt erhalten");
    assert.equal(mensa.entries.la?.example?.text, "satz");
    assert.equal(mensa.entries.de?.text, "Tisch");
  });

  it("ohne KI bleibt es bei den Angaben", async () => {
    const r = await importItems([{ lang: "la", word: "mensa", native: "Tisch" }], [], langs, null, { newId: () => "n" });
    assert.equal(r.changed.length, 1);
    assert.deepEqual(r.errors, []);
  });

  it("KI-Fehler gehen nicht verloren, Wörter bleiben erhalten", async () => {
    const ai: AIProvider = {
      extractFromImage: async () => [],
      grade: async () => ({ correct: true, feedback: "" }),
      fill: async () => { throw new Error("Limit"); },
    };
    const r = await importItems([{ lang: "la", word: "mensa" }], [], langs, ai, { newId: () => "n" });
    assert.equal(r.changed.length, 1);
    assert.deepEqual(r.errors, ["Limit"]);
  });
});

describe("Datenbank", () => {
  it("speichert, legt Karten an und löscht", async () => {
    const db = new VokabelDB("test-db");
    await db.saveConcepts([dog], langs);
    assert.equal(await db.cards.where("lang").equals("la").count(), 2);
    await db.saveConcepts([dog], langs); // erneut: keine Duplikate
    assert.equal(await db.cards.count(), 6);
    await db.deleteConcept("c1");
    assert.equal(await db.cards.count(), 0);
  });

  it("entfernt Karten, wenn der Eintrag einer Sprache gelöscht wird", async () => {
    const db = new VokabelDB("test-orphans");
    await db.saveConcepts([dog, { ...dog, id: "c2" }], langs);
    const { fr: _, ...entries } = dog.entries;
    await db.saveConcepts([{ ...dog, entries }], langs);
    assert.equal(await db.cards.where("conceptId").equals("c1").count(), 4);
    assert.equal(await db.cards.where("conceptId").equals("c2").count(), 6);
    // Eine nur abgewählte Sprache behält ihren Lernstand.
    await db.saveConcepts([{ ...dog, entries }], ["la"]);
    assert.equal(await db.cards.where("conceptId").equals("c1").count(), 4);
  });

  it("Tageslimit zählt", async () => {
    const db = new VokabelDB("test-daily");
    const s = { ...DEFAULT_SETTINGS, newPerDay: 2 };
    assert.equal(await db.newRemaining(s), 2);
    await db.markNewDone();
    assert.equal(await db.newRemaining(s), 1);
  });

  it("Sicherung: Export und Import ergeben dasselbe", async () => {
    const a = new VokabelDB("test-a");
    await a.saveSettings({ ...DEFAULT_SETTINGS, languages: langs });
    await a.saveConcepts([dog], langs);
    const json = await a.exportJson();
    const b = new VokabelDB("test-b");
    await b.importJson(json);
    const c = (await b.cards.toArray())[0]!;
    assert.ok(c.due instanceof Date && c.fsrs.due instanceof Date);
    assert.equal(await b.cards.count(), 6);
    assert.deepEqual((await b.getSettings()).languages, langs);
  });

  it("kaputte Sicherung wird abgelehnt", () => {
    assert.throws(() => fromBackup('{"format":"x"}'));
  });
});
