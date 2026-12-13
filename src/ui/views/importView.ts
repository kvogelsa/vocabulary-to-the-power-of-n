import type { ExtractedItem } from "../../ai/provider.ts";
import { importItems } from "../../core/import.ts";
import { langName } from "../../core/languages.ts";
import { h, notice } from "../dom.ts";
import { prepareImage } from "../image.ts";
import type { Ctx, View } from "../context.ts";

export const importView: View = async (ctx, root) => {
  root.append(h("h1", null, "Seite fotografieren"));
  if (ctx.settings.languages.length === 0) {
    root.append(notice("Wähle zuerst Sprachen in den Einstellungen."));
    return;
  }
  if (!ctx.ai) {
    root.append(notice("Dafür brauchst du einen KI-Zugang (Einstellungen)."), h("button", { onClick: () => ctx.go("settings") }, "Zu den Einstellungen"));
    return;
  }
  const ai = ctx.ai;
  const status = h("div");
  const result = h("div");
  const file = h("input", { type: "file", accept: "image/*", multiple: true });
  const tag = h("input", { type: "text", placeholder: "z. B. Lektion 5 (optional)", maxLength: 60 });
  const go = h("button", { class: "primary" }, "Vokabeln lesen");

  root.append(
    notice(`Datenschutz: Das Foto wird an deinen KI-Anbieter gesendet. Fotografiere nur Vokabelseiten, keine Personen.`),
    h("label", null, "Foto(s) der Buchseite", file),
    h("label", null, "Lektion / Markierung", tag),
    go, status, result,
  );

  go.addEventListener("click", async () => {
    const files = Array.from(file.files ?? []);
    if (files.length === 0) return void status.replaceChildren(notice("Bitte zuerst ein Foto wählen.", "error"));
    go.disabled = true;
    const items: ExtractedItem[] = [];
    try {
      for (const [i, f] of files.entries()) {
        status.replaceChildren(notice(`Lese Seite ${i + 1} von ${files.length} …`));
        items.push(...(await ai.extractFromImage(await prepareImage(f), ctx.settings.languages)));
      }
      status.replaceChildren();
      review(ctx, result, items, tag.value.trim());
    } catch (e) {
      status.replaceChildren(notice(e instanceof Error ? e.message : String(e), "error"));
    } finally {
      go.disabled = false;
    }
  });
};

/** Erkannte Vokabeln prüfen und ändern lassen, bevor etwas gespeichert wird. */
function review(ctx: Ctx, box: HTMLElement, items: ExtractedItem[], tag: string) {
  if (items.length === 0) return void box.replaceChildren(notice("Keine Vokabeln erkannt. Foto schärfer oder näher versuchen.", "error"));
  const keep = new Set(items);
  const rows = items.map((it) => {
    const on = h("input", { type: "checkbox", checked: true, ariaLabel: "übernehmen" });
    on.addEventListener("change", () => (on.checked ? keep.add(it) : keep.delete(it)));
    const field = (key: "word" | "grammar" | "native", ph: string) => {
      const i = h("input", { type: "text", value: it[key] ?? "", placeholder: ph });
      i.addEventListener("input", () => {
        if (key === "word") it.word = i.value;
        else if (i.value) it[key] = i.value;
        else delete it[key];
      });
      return i;
    };
    return h("div", { class: "item" }, on, h("span", { class: "tagchip" }, langName(it.lang)), field("word", "Wort"), field("grammar", "Grammatik"), field("native", "Deutsch"));
  });
  const save = h("button", { class: "primary" }, `${items.length} Vokabeln übernehmen`);
  const msg = h("div");
  box.replaceChildren(h("h2", null, "Erkannt – bitte prüfen"), ...rows, save, msg);

  save.addEventListener("click", async () => {
    save.disabled = true;
    try {
      const chosen = items.filter((i) => keep.has(i) && i.word.trim());
      const existing = await ctx.db.concepts.toArray();
      const r = await importItems(chosen, existing, ctx.settings.languages, ctx.ai, {
        ...(tag ? { tag } : {}),
        onProgress: (d, t) => msg.replaceChildren(notice(`KI ergänzt Übersetzungen … ${d}/${t}`)),
      });
      await ctx.db.saveConcepts(r.changed, ctx.settings.languages);
      msg.replaceChildren(
        notice(`${r.created} neu, ${r.extended} ergänzt.`, "ok"),
        ...r.errors.map((e) => notice(`KI-Fehler (Vokabeln sind trotzdem gespeichert, Ergänzung später unter „Vokabeln“): ${e}`, "error")),
        h("button", { onClick: () => ctx.go("vocab") }, "Vokabeln ansehen"),
      );
      save.remove();
    } catch (e) {
      msg.replaceChildren(notice(e instanceof Error ? e.message : String(e), "error"));
      save.disabled = false;
    }
  });
}
