import type { Image } from "./provider.ts";

/** Kleinster gemeinsamer Nenner aller Sprachmodelle: Text (und Bild) rein, Text raus. */
export interface LLM {
  complete(req: { system: string; user: string; image?: Image; maxTokens?: number }): Promise<string>;
}

export class LLMError extends Error {}

export interface Endpoint {
  baseUrl: string;
  model: string;
  apiKey: string;
}

const TIMEOUT_MS = 90_000;

/** Gemeinsame HTTP-Hilfe: Fehler werden lesbar, der Schlüssel taucht nie in Meldungen auf. */
export async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    throw new LLMError(`Keine Verbindung zum KI-Anbieter (${e instanceof Error ? e.message : "Fehler"}). Internet, Adresse und CORS prüfen.`);
  }
  const text = await res.text();
  if (!res.ok) {
    const hint = res.status === 401 || res.status === 403 ? " (Schlüssel ungültig?)" : res.status === 429 ? " (Limit erreicht)" : "";
    throw new LLMError(`KI-Anbieter antwortet mit Fehler ${res.status}${hint}: ${text.slice(0, 300)}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new LLMError("Antwort des KI-Anbieters ist kein JSON.");
  }
}

export function trimSlash(url: string): string {
  return url.trim().replace(/\/+$/, "");
}
