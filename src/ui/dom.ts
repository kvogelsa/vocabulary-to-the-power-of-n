type Child = Node | string | null | false | undefined;
type Props = Record<string, unknown>;

/**
 * Kleiner DOM-Helfer. Texte werden immer als Text eingesetzt, nie als HTML.
 * Damit können Inhalte aus KI-Antworten keinen Code einschleusen.
 */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props?: Props | null,
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, val] of Object.entries(props ?? {})) {
    if (val === undefined || val === null || val === false) continue;
    if (key.startsWith("on") && typeof val === "function") {
      el.addEventListener(key.slice(2).toLowerCase(), val as EventListener);
    } else if (key === "class") {
      el.className = String(val);
    } else if (key in el) {
      (el as unknown as Props)[key] = val;
    } else {
      el.setAttribute(key, val === true ? "" : String(val));
    }
  }
  for (const c of children) if (c) el.append(c);
  return el;
}

export function clear(el: HTMLElement) {
  el.replaceChildren();
}

/** Kurze Meldung, die einen Fehler oder Hinweis zeigt. */
export function notice(text: string, kind: "error" | "info" | "ok" = "info"): HTMLElement {
  return h("p", { class: `notice ${kind}`, role: kind === "error" ? "alert" : "status" }, text);
}
