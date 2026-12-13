import { completeConcepts, importItems } from "../../core/import.ts";
import { langName } from "../../core/languages.ts";
import { type Concept, type Entry, NATIVE } from "../../core/types.ts";
import { needsFill, normalize } from "../../core/vocab.ts";
import { h, notice } from "../dom.ts";
import type { Ctx, View } from "../context.ts";

export const vocabView: View = async (ctx, root) => {
  const concepts = (await ctx.db.concepts.toArray()).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const incomplete = concepts.filter((c) => needsFill(c, ctx.settings.languages).length > 0);

  const search = h("input", { type: "search", placeholder: "Suchen …" });
  const list = h("div");
  const msg = h("div");
  const draw = () => {
    const q = normalize(search.value);
    const shown = concepts.filter((c) => !q || normalize(`${c.tag ?? ""} ${Object.values(c.entries).map((e) => e.text).join(" ")}`).includes(q));
    list.replaceChildren(...shown.slice(0, 200).map((c) => row(ctx, c, () => ctx.go("vocab"))));
    if (shown.length > 200) list.append(h("p", { class: "muted" }, "Die ersten 200 werden angezeigt. Bitte Suche nutzen."));
  };
  search.addEventListener("input", draw);

  root.append(h("h1", null, `Vokabeln (${concepts.length})`), addForm(ctx), search, msg);
  if (incomplete.length > 0 && ctx.ai) {
    const btn = h("button", { onClick: async () => {
      btn.disabled = true;
      const errors = await completeConcepts(incomplete, ctx.settings.languages, ctx.ai, {
        onProgress: (d, t) => msg.replaceChildren(notice(`Ergänze … ${d}/${t}`)),
      });
      await ctx.db.saveConcepts(incomplete, ctx.settings.languages);
      if (errors.length) msg.replaceChildren(...errors.map((e) => notice(e, "error")));
      else ctx.go("vocab");
    } }, `${incomplete.length} unvollständige Vokabeln mit KI ergänzen`);
    root.append(btn);
  }
  root.append(list);
  draw();
};

function row(ctx: Ctx, c: Concept, refresh: () => void): HTMLElement {
  const langs = [NATIVE, ...ctx.settings.languages];
  const box = h("div", { class: "vrow" });

  const showView = () => {
    box.replaceChildren(
      h("div", { class: "vlines" },
        ...langs.map((l) => {
          const e = c.entries[l];
          return h("div", null, h("span", { class: "tagchip" }, langName(l)), " ", e ? [e.text, e.grammar ? ` (${e.grammar})` : ""].join("") : h("em", { class: "muted" }, "fehlt"));
        }),
        c.tag ? h("small", { class: "muted" }, c.tag) : null,
      ),
      h("div", { class: "row" },
        h("button", { onClick: showEdit }, "Bearbeiten"),
        h("button", { class: "danger", onClick: async () => {
          if (confirm("Diese Vokabel mit allen Karten löschen?")) {
            await ctx.db.deleteConcept(c.id);
            refresh();
          }
        } }, "Löschen"),
      ),
    );
  };

  const showEdit = () => {
    const error = h("div");
    const fields = langs.map((l) => {
      const e = c.entries[l];
      const text = h("input", { type: "text", value: e?.text ?? "", placeholder: langName(l) });
      const grammar = h("input", { type: "text", value: e?.grammar ?? "", placeholder: "Grammatik" });
      const example = h("input", { type: "text", value: e?.example?.text ?? "", placeholder: "Beispielsatz" });
      return { l, text, grammar, example };
    });
    box.replaceChildren(
      ...fields.map((f) => h("div", { class: "edit" }, h("span", { class: "tagchip" }, langName(f.l)), f.text, f.l === NATIVE ? null : f.grammar, f.l === NATIVE ? null : f.example)),
      error,
      h("div", { class: "row" },
        h("button", { class: "primary", onClick: async () => {
          if (fields.some((f) => f.l === NATIVE && !f.text.value.trim()))
            return void error.replaceChildren(notice("Die deutsche Bedeutung darf nicht leer sein.", "error"));
          for (const f of fields) {
            const t = f.text.value.trim();
            if (!t) { delete c.entries[f.l]; continue; }
            const entry: Entry = { text: t };
            if (f.grammar.value.trim()) entry.grammar = f.grammar.value.trim();
            const old = c.entries[f.l]?.example;
            if (f.example.value.trim()) entry.example = { text: f.example.value.trim(), ...(old && old.text === f.example.value.trim() && old.de ? { de: old.de } : {}) };
            c.entries[f.l] = entry;
          }
          await ctx.db.saveConcepts([c], ctx.settings.languages);
          refresh();
        } }, "Speichern"),
        h("button", { onClick: showView }, "Abbrechen"),
      ),
    );
  };

  showView();
  return box;
}

/** Eine Vokabel von Hand eintragen (die KI ergänzt den Rest, falls eingerichtet). */
function addForm(ctx: Ctx): HTMLElement {
  const langs = ctx.settings.languages;
  if (langs.length === 0) return h("span");
  const lang = h("select", null, ...langs.map((l) => h("option", { value: l }, langName(l))));
  const word = h("input", { type: "text", placeholder: "Wort in dieser Sprache" });
  const grammar = h("input", { type: "text", placeholder: "Grammatik, z. B. canis, canis m. (optional)" });
  const de = h("input", { type: "text", placeholder: "Deutsch (optional mit KI)" });
  const msg = h("div");
  const add = h("button", { class: "primary", onClick: async () => {
    if (!word.value.trim()) return;
    if (!de.value.trim() && !ctx.ai) return void msg.replaceChildren(notice("Ohne KI bitte auch die deutsche Bedeutung eintragen.", "error"));
    add.disabled = true;
    try {
      const r = await importItems(
        [{
          lang: lang.value,
          word: word.value.trim(),
          ...(grammar.value.trim() ? { grammar: grammar.value.trim() } : {}),
          ...(de.value.trim() ? { native: de.value.trim() } : {}),
        }],
        await ctx.db.concepts.toArray(), langs, ctx.ai,
      );
      await ctx.db.saveConcepts(r.changed, langs);
      if (r.errors.length) return void msg.replaceChildren(...r.errors.map((e) => notice(e, "error")));
      ctx.go("vocab");
    } catch (e) {
      msg.replaceChildren(notice(e instanceof Error ? e.message : String(e), "error"));
    } finally {
      add.disabled = false;
    }
  } }, "Hinzufügen");
  return h("details", null, h("summary", null, "Vokabel hinzufügen"), h("div", { class: "form" }, lang, word, grammar, de, add, msg));
}

