import { type Endpoint, type LLM, LLMError, postJson, trimSlash } from "./llm.ts";

/** Adapter für die Anthropic-Messages-API. */
export function anthropic(ep: Endpoint): LLM {
  return {
    async complete({ system, user, image, maxTokens }) {
      const content = [
        ...(image ? [{ type: "image", source: { type: "base64", media_type: image.mediaType, data: image.base64 } }] : []),
        { type: "text", text: user },
      ];
      const data = (await postJson(
        `${trimSlash(ep.baseUrl)}/v1/messages`,
        {
          "x-api-key": ep.apiKey,
          "anthropic-version": "2023-06-01",
          // Nötig, damit Anthropic Aufrufe direkt aus dem Browser zulässt (Schlüssel gehört dem Nutzer).
          "anthropic-dangerous-direct-browser-access": "true",
        },
        { model: ep.model, max_tokens: maxTokens ?? 4000, system, messages: [{ role: "user", content }] },
      )) as { content?: { type?: string; text?: string }[] };
      const out = data.content?.find((c) => c.type === "text")?.text;
      if (!out) throw new LLMError("Leere Antwort vom KI-Anbieter.");
      return out;
    },
  };
}
