import { type AIConfig, createAI } from "../ai/config.ts";
import { VokabelDB } from "../core/db.ts";
import { clear, h } from "./dom.ts";
import type { Ctx, View } from "./context.ts";
import { homeView } from "./views/home.ts";
import { importView } from "./views/importView.ts";
import { settingsView } from "./views/settings.ts";
import { studyView } from "./views/study.ts";
import { vocabView } from "./views/vocab.ts";

/** Neue Ansicht = eine Zeile hier plus eine Datei in views/. */
const ROUTES: Record<string, { view: View; label?: string }> = {
  home: { view: homeView, label: "Start" },
  study: { view: studyView },
  import: { view: importView, label: "Foto" },
  vocab: { view: vocabView, label: "Vokabeln" },
  settings: { view: settingsView, label: "Einstellungen" },
};

export async function start(root: HTMLElement) {
  const db = new VokabelDB();
  const ctx: Ctx = {
    db,
    settings: await db.getSettings(),
    ai: null,
    go: (route) => {
      const target = `#/${route}`;
      // Gleiche Adresse löst kein hashchange aus, dann direkt neu zeichnen.
      if (location.hash === target) void render();
      else location.hash = target;
    },
    reload: async () => {
      ctx.settings = await db.getSettings();
      ctx.ai = createAI(await db.getAIConfig<AIConfig>());
    },
  };
  await ctx.reload();

  const nav = h("nav");
  const main = h("main");
  root.append(main, nav);
  let cleanup: (() => void) | void;

  async function render() {
    cleanup?.();
    const name = location.hash.replace(/^#\//, "") || "home";
    const route = ROUTES[name] ?? ROUTES.home!;
    nav.replaceChildren(
      ...Object.entries(ROUTES)
        .filter(([, r]) => r.label)
        .map(([key, r]) => h("a", { href: `#/${key}`, class: key === name ? "active" : "" }, r.label)),
    );
    clear(main);
    try {
      cleanup = await route.view(ctx, main);
    } catch (e) {
      main.append(h("p", { class: "notice error" }, `Fehler: ${e instanceof Error ? e.message : e}`));
    }
    window.scrollTo(0, 0);
  }
  addEventListener("hashchange", render);
  await render();
}
