import type { LLM } from "./llm.ts";
import { anthropic } from "./anthropic.ts";
import { openaiCompatible } from "./openai.ts";
import { makeAI } from "./tasks.ts";
import type { AIProvider } from "./provider.ts";

export type Kind = "openai" | "anthropic";

export interface AIConfig {
  kind: Kind;
  baseUrl: string;
  model: string;
  apiKey: string;
}

/**
 * Voreinstellungen zum Antippen. Adresse und Modell bleiben frei änderbar,
 * weil Modellnamen sich ändern. Neuer Anbieter = eine Zeile mehr.
 */
export const PRESETS: { id: string; label: string; kind: Kind; baseUrl: string; model: string }[] = [
  { id: "anthropic", label: "Anthropic (Claude)", kind: "anthropic", baseUrl: "https://api.anthropic.com", model: "claude-sonnet-5-5" },
  { id: "openai", label: "OpenAI", kind: "openai", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  { id: "gemini", label: "Google Gemini", kind: "openai", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.0-flash" },
  { id: "mistral", label: "Mistral", kind: "openai", baseUrl: "https://api.mistral.ai/v1", model: "pixtral-12b-2409" },
  { id: "openrouter", label: "OpenRouter", kind: "openai", baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini" },
  { id: "ollama", label: "Ollama (lokal)", kind: "openai", baseUrl: "http://localhost:11434/v1", model: "llava" },
  { id: "custom", label: "Eigener (OpenAI-kompatibel)", kind: "openai", baseUrl: "", model: "" },
];

export const EMPTY_CONFIG: AIConfig = { kind: "openai", baseUrl: "", model: "", apiKey: "" };

export function createLLM(c: AIConfig): LLM {
  return c.kind === "anthropic" ? anthropic(c) : openaiCompatible(c);
}

/** Liefert die KI oder null, wenn nichts eingerichtet ist (lokale Ollama-Instanzen brauchen keinen Schlüssel). */
export function createAI(c: AIConfig | undefined): AIProvider | null {
  if (!c || !c.baseUrl || !c.model) return null;
  if (!c.apiKey && !/^https?:\/\/(localhost|127\.0\.0\.1)/.test(c.baseUrl)) return null;
  return makeAI(createLLM(c));
}
