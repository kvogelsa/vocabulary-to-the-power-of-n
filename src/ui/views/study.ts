import { GRADES, Rating, type Grade, formatInterval, isNew, preview, review } from "../../core/scheduler.ts";
import { buildSession } from "../../core/session.ts";
import { localCheck } from "../../core/grading.ts";
import { langName } from "../../core/languages.ts";
import { type Card, type Concept, type Entry, NATIVE } from "../../core/types.ts";
import { h, notice } from "../dom.ts";
import type { View } from "../context.ts";

const GRADE_LABEL: Record<Grade, string> = {
  [Rating.Again]: "Nochmal",
  [Rating.Hard]: "Schwer",
  [Rating.Good]: "Gut",
  [Rating.Easy]: "Leicht",
};

interface Faces {
  promptText: string;
  label: string;
  expected: Entry;
  foreign: Entry;
}

function faces(card: Card, concept: Concept): Faces | null {
  const de = concept.entries[NATIVE];
  const foreign = concept.entries[card.lang];
  if (!de || !foreign) return null;
  return card.direction === "fromNative"
    ? { promptText: de.text, label: `Deutsch → ${langName(card.lang)}`, expected: foreign, foreign }
    : { promptText: foreign.text, label: `${langName(card.lang)} → Deutsch`, expected: de, foreign };
}

export const studyView: View = async (ctx, root) => {
  const { db, settings, ai } = ctx;
  const [cards, concepts] = await Promise.all([db.cards.toArray(), db.concepts.toArray()]);
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const queue = buildSession(cards, settings, { newBudget: await db.newRemaining(settings) }).filter((c) => {
    const k = byId.get(c.conceptId);
    return k && faces(c, k);
  });
  const total = queue.length;
  let done = 0;
  let stage: "ask" | "answered" = "ask";
  let reveal: (() => void) | null = null;
  let gradeKey: ((g: Grade) => void) | null = null;

  const useAI = settings.answerMode === "type" && ai !== null;

  const onKey = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement) return;
    if (stage === "ask" && (e.key === " " || e.key === "Enter")) {
      e.preventDefault();
      reveal?.();
    } else if (stage === "answered" && ["1", "2", "3", "4"].includes(e.key)) {
      gradeKey?.(GRADES[Number(e.key) - 1]!);
    }
  };
  document.addEventListener("keydown", onKey);

  function finished() {
    root.replaceChildren(
      h("h1", null, "Geschafft 🎉"),
      h("p", null, `${done} Karten gelernt.`),
      h("button", { class: "primary", onClick: () => ctx.go("home") }, "Zurück"),
    );
  }

  function show() {
    stage = "ask";
    const first = queue[0];
    if (!first) return finished();
    const card: Card = first;
    const concept = byId.get(card.conceptId)!;
    const f = faces(card, concept)!;
    const needGrammar = card.direction === "fromNative" && settings.checkGrammar[card.lang] === true && !!f.expected.grammar;

    const body = h("div", { class: "card-body" });
    const input = h("input", {
      type: "text",
      autocomplete: "off",
      autocapitalize: "off",
      spellcheck: false,
      placeholder: needGrammar ? "Antwort mit Grammatik (z. B. Genitiv)" : "Deine Antwort",
    });
    const actions = h("div", { class: "actions" });

    const progress = h("progress", { max: total, value: done });
    root.replaceChildren(
      progress,
      h("p", { class: "muted center" }, f.label, concept.tag ? ` · ${concept.tag}` : ""),
      h("p", { class: "prompt" }, f.promptText),
      body,
      actions,
    );

    function showAnswer(verdict?: { correct: boolean; feedback: string }) {
      stage = "answered";
      reveal = null;
      const answer: HTMLElement[] = [h("p", { class: "answer" }, f.expected.text)];
      if (card.direction === "toNative" && f.foreign.grammar) answer.push(h("p", { class: "muted" }, f.foreign.grammar));
      if (card.direction === "fromNative" && f.expected.grammar) answer.push(h("p", { class: "muted" }, f.expected.grammar));
      const ex = f.foreign.example;
      if (ex) answer.push(h("p", { class: "example" }, ex.text, ex.de ? h("br") : null, ex.de ? h("span", { class: "muted" }, ex.de) : null));
      body.replaceChildren(
        ...(verdict ? [notice(`${verdict.correct ? "✓ Richtig" : "✗ Nicht richtig"}${verdict.feedback ? ` – ${verdict.feedback}` : ""}`, verdict.correct ? "ok" : "error")] : []),
        ...answer,
      );
      const p = preview(card);
      const now = new Date();
      const suggested = verdict ? (verdict.correct ? Rating.Good : Rating.Again) : undefined;
      actions.replaceChildren(
        ...GRADES.map((g, i) =>
          h("button", { class: `grade g${g}${suggested === g ? " suggested" : ""}`, onClick: () => grade(g) },
            h("span", null, `${i + 1} ${GRADE_LABEL[g]}`), h("small", null, formatInterval(now, p[g]))),
        ),
      );
      gradeKey = grade;
    }

    async function grade(g: Grade) {
      gradeKey = null;
      const updated = review(card, g);
      if (isNew(card)) await db.markNewDone();
      await db.cards.put(updated);
      queue.shift();
      if (g === Rating.Again) queue.push(updated);
      else done++;
      show();
    }

    if (useAI) {
      const check = async () => {
        const answer = input.value.trim();
        if (!answer) return showAnswer();
        checkBtn.disabled = true;
        checkBtn.textContent = "Prüfe …";
        if (localCheck(answer, f.expected, needGrammar) === "correct") return showAnswer({ correct: true, feedback: "" });
        try {
          const v = await ai!.grade({ prompt: f.promptText, answer, expected: f.expected, lang: card.direction === "fromNative" ? card.lang : NATIVE, needGrammar });
          showAnswer(v);
        } catch (e) {
          showAnswer();
          body.prepend(notice(`KI-Prüfung nicht möglich: ${e instanceof Error ? e.message : e}`, "error"));
        }
      };
      const checkBtn = h("button", { class: "primary", onClick: check }, "Prüfen");
      input.addEventListener("keydown", (e) => e.key === "Enter" && check());
      body.append(input);
      actions.append(checkBtn, h("button", { onClick: () => showAnswer() }, "Weiß ich nicht"));
      input.focus();
    } else {
      reveal = () => showAnswer();
      actions.append(h("button", { class: "primary", onClick: () => showAnswer() }, "Antwort zeigen"));
    }
  }

  if (queue.length === 0) {
    root.append(h("h1", null, "Nichts zu lernen"), h("button", { onClick: () => ctx.go("home") }, "Zurück"));
  } else {
    show();
  }
  return () => document.removeEventListener("keydown", onKey);
};
