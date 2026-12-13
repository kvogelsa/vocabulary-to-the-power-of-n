import { type AIConfig, EMPTY_CONFIG, PRESETS, createLLM } from "../../ai/config.ts";
import { LANGUAGES, langName } from "../../core/languages.ts";
import { type AnswerMode, NATIVE, type Settings } from "../../core/types.ts";
import { h, notice } from "../dom.ts";
import type { View } from "../context.ts";

export const settingsView: View = async (ctx, root) => {
  const s: Settings = structuredClone(ctx.settings);
  const cfg: AIConfig = { ...EMPTY_CONFIG, ...(await ctx.db.getAIConfig<AIConfig>()) };
  const msg = h("div");

  // --- Sprachen
  const langBoxes = LANGUAGES.filter((l) => l.code !== NATIVE).map((l) => {
    const cb = h("input", { type: "checkbox", checked: s.languages.includes(l.code) });
    cb.addEventListener("change", () => {
      s.languages = LANGUAGES.map((x) => x.code).filter((c) => (c === l.code ? cb.checked : s.languages.includes(c)));
      drawGrammar();
    });
    return h("label", { class: "check" }, cb, l.name);
  });

  // --- Grammatik pro Sprache
  const grammarBox = h("div");
  const drawGrammar = () => {
    grammarBox.replaceChildren(
      ...s.languages.map((l) => {
        const cb = h("input", { type: "checkbox", checked: s.checkGrammar[l] === true });
        cb.addEventListener("change", () => (s.checkGrammar[l] = cb.checked));
        return h("label", { class: "check" }, cb, `${langName(l)}: Grammatik mitprüfen (z. B. Genitiv, Stammformen)`);
      }),
    );
  };
  drawGrammar();

  // --- Kopplung
  const coupling = (dir: "toNative" | "fromNative", text: string) => {
    const cb = h("input", { type: "checkbox", checked: s.coupled[dir] });
    cb.addEventListener("change", () => (s.coupled[dir] = cb.checked));
    return h("label", { class: "check" }, cb, text);
  };

  const perDay = h("input", { type: "number", min: 0, max: 500, value: s.newPerDay });
  perDay.addEventListener("input", () => (s.newPerDay = Math.max(0, Math.min(500, Number(perDay.value) || 0))));
  const mode = h("select", null,
    h("option", { value: "reveal", selected: s.answerMode === "reveal" }, "Aufdecken und selbst bewerten (wie Anki, ohne KI)"),
    h("option", { value: "type", selected: s.answerMode === "type" }, "Tippen und von der KI prüfen lassen"),
  );
  mode.addEventListener("change", () => (s.answerMode = mode.value as AnswerMode));

  // --- KI
  const preset = h("select", null, h("option", { value: "" }, "Anbieter wählen …"), ...PRESETS.map((p) => h("option", { value: p.id }, p.label)));
  const kind = h("select", null, h("option", { value: "openai" }, "OpenAI-kompatibel"), h("option", { value: "anthropic" }, "Anthropic"));
  const baseUrl = h("input", { type: "url", value: cfg.baseUrl, placeholder: "https://…" });
  const model = h("input", { type: "text", value: cfg.model, placeholder: "Modellname (mit Bildeingabe)" });
  const key = h("input", { type: "password", value: cfg.apiKey, autocomplete: "off", placeholder: "API-Schlüssel" });
  kind.value = cfg.kind;
  baseUrl.addEventListener("input", () => (cfg.baseUrl = baseUrl.value.trim()));
  model.addEventListener("input", () => (cfg.model = model.value.trim()));
  key.addEventListener("input", () => (cfg.apiKey = key.value.trim()));
  kind.addEventListener("change", () => (cfg.kind = kind.value as AIConfig["kind"]));
  preset.addEventListener("change", () => {
    const p = PRESETS.find((x) => x.id === preset.value);
    if (!p) return;
    Object.assign(cfg, { kind: p.kind, baseUrl: p.baseUrl, model: p.model });
    kind.value = p.kind; baseUrl.value = p.baseUrl; model.value = p.model;
  });
  const test = h("button", { onClick: async () => {
    test.disabled = true;
    msg.replaceChildren(notice("Teste …"));
    try {
      const out = await createLLM(cfg).complete({ system: "Antworte kurz.", user: "Sage nur: OK", maxTokens: 20 });
      msg.replaceChildren(notice(`Verbindung ok (Antwort: ${out.trim().slice(0, 40)})`, "ok"));
    } catch (e) {
      msg.replaceChildren(notice(e instanceof Error ? e.message : String(e), "error"));
    } finally {
      test.disabled = false;
    }
  } }, "Verbindung testen");

  // --- Sicherung
  const importFile = h("input", { type: "file", accept: "application/json,.json" });
  importFile.addEventListener("change", async () => {
    const f = importFile.files?.[0];
    if (!f || !confirm("Alle aktuellen Daten werden durch die Sicherung ersetzt. Fortfahren?")) return;
    try {
      await ctx.db.importJson(await f.text());
      await ctx.reload();
      ctx.go("home");
    } catch (e) {
      msg.replaceChildren(notice(e instanceof Error ? e.message : String(e), "error"));
    }
  });

  root.append(
    h("h1", null, "Einstellungen"),
    h("h2", null, "Sprachen, die ich lerne"), h("div", { class: "checks" }, ...langBoxes),
    h("h2", null, "Mitlernen"),
    h("p", { class: "muted" }, "Wird eine Sprache abgefragt, kommen die anderen Sprachen derselben Vokabel mit dran – je Richtung einstellbar."),
    coupling("toNative", "Fremdsprache → Deutsch: andere Sprachen mit abfragen"),
    coupling("fromNative", "Deutsch → Fremdsprache: andere Sprachen mit abfragen"),
    h("h2", null, "Lernen"),
    h("label", null, "Neue Karten pro Tag", perDay), h("label", null, "Antwortart", mode), grammarBox,
    h("h2", null, "KI-Zugang"),
    h("p", { class: "muted" }, "Jeder nutzt seinen eigenen Zugang. Der Schlüssel bleibt nur auf diesem Gerät. Für Foto-Import brauchst du ein Modell mit Bildeingabe."),
    h("label", null, "Voreinstellung", preset), h("label", null, "Format", kind), h("label", null, "Adresse", baseUrl), h("label", null, "Modell", model), h("label", null, "Schlüssel", key), test,
    msg,
    h("button", { class: "primary", onClick: async () => {
      await ctx.db.saveSettings(s);
      await ctx.db.saveAIConfig(cfg);
      await ctx.reload();
      msg.replaceChildren(notice("Gespeichert.", "ok"));
    } }, "Speichern"),
    h("h2", null, "Daten"),
    h("button", { onClick: async () => {
      const url = URL.createObjectURL(new Blob([await ctx.db.exportJson()], { type: "application/json" }));
      h("a", { href: url, download: `vokabel-${new Date().toISOString().slice(0, 10)}.json` }).click();
      URL.revokeObjectURL(url);
    } }, "Sicherung speichern"),
    h("label", null, "Sicherung laden", importFile),
    h("button", { class: "danger", onClick: async () => {
      if (confirm("Wirklich ALLE Vokabeln, Fortschritte und Einstellungen löschen?")) {
        await ctx.db.wipe();
        await ctx.reload();
        ctx.go("home");
      }
    } }, "Alles löschen"),
    h("h2", null, "Über"),
    h("p", { class: "muted" }, "Vokabel ist freie Software (AGPL-3.0-or-later). ",
      h("a", { href: "https://github.com/kvogelsa/vocabulary-to-the-power-of-n", target: "_blank", rel: "noopener" }, "Quellcode")),
  );
};
