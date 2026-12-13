import { isNew } from "../../core/scheduler.ts";
import { buildSession } from "../../core/session.ts";
import { langName } from "../../core/languages.ts";
import { h, notice } from "../dom.ts";
import type { View } from "../context.ts";

export const homeView: View = async (ctx, root) => {
  const { settings, db } = ctx;
  if (settings.languages.length === 0) {
    root.append(
      h("h1", null, "Willkommen"),
      notice("Wähle zuerst die Sprachen, die du lernst, und richte den KI-Zugang ein."),
      h("button", { class: "primary", onClick: () => ctx.go("settings") }, "Einstellungen öffnen"),
    );
    return;
  }

  const [cards, concepts, budget] = await Promise.all([db.cards.toArray(), db.concepts.count(), db.newRemaining(settings)]);
  const session = buildSession(cards, settings, { newBudget: budget });
  const now = new Date();

  const rows = settings.languages.map((l) => {
    const mine = cards.filter((c) => c.lang === l);
    const due = mine.filter((c) => !isNew(c) && c.due <= now).length;
    const fresh = mine.filter(isNew).length;
    return h("li", null, h("strong", null, langName(l)), h("span", { class: "muted" }, `${due} fällig · ${fresh} neu · ${mine.length / 2 | 0} Vokabeln`));
  });

  root.append(
    h("h1", null, "Heute"),
    h("p", { class: "big" }, session.length === 0 ? "Alles erledigt 🎉" : `${session.length} Karten`),
    h("button", { class: "primary", disabled: session.length === 0, onClick: () => ctx.go("study") }, "Lernen"),
    h("ul", { class: "list" }, ...rows),
    h("p", { class: "muted" }, `${concepts} Vokabeln insgesamt · ${budget} neue Karten heute noch möglich`),
    h("div", { class: "row" },
      h("button", { onClick: () => ctx.go("import") }, "📷 Seite fotografieren"),
      h("button", { onClick: () => ctx.go("vocab") }, "Vokabeln"),
    ),
  );
  if (!ctx.ai) root.append(notice("Kein KI-Zugang eingerichtet: Foto-Import und KI-Auswertung sind aus. Aufdecken und Lernen gehen trotzdem."));
};
