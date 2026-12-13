/** Holt das JSON-Objekt aus einer Modellantwort (auch wenn Text oder ```-Zäune darum stehen). */
export function parseJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("Die KI hat kein JSON geliefert.");
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw new Error("Die KI-Antwort war kein gültiges JSON.");
  }
}

export const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Kurzer, bereinigter Text oder undefined. */
export function str(v: unknown, max = 300): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim().replace(/\s+/g, " ").slice(0, max);
  return s || undefined;
}
