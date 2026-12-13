import { type Endpoint, type LLM, LLMError, postJson, trimSlash } from "./llm.ts";

/**
 * Adapter für das Chat-Completions-Format. Es wird von sehr vielen Anbietern
 * gesprochen: OpenAI, Gemini, Mistral, Groq, OpenRouter, DeepSeek, xAI,
 * Ollama, LM Studio, vLLM usw.
 */
export function openaiCompatible(ep: Endpoint): LLM {
  return {
    async complete({ system, user, image, maxTokens }) {
      const content = image
        ? [
            { type: "text", text: user },
            { type: "image_url", image_url: { url: `data:${image.mediaType};base64,${image.base64}` } },
          ]
        : user;
      const data = (await postJson(
        `${trimSlash(ep.baseUrl)}/chat/completions`,
        ep.apiKey ? { authorization: `Bearer ${ep.apiKey}` } : {},
        {
          model: ep.model,
          max_tokens: maxTokens ?? 4000,
          temperature: 0,
          messages: [
            { role: "system", content: system },
            { role: "user", content },
          ],
        },
      )) as { choices?: { message?: { content?: unknown } }[] };
      const out = data.choices?.[0]?.message?.content;
      if (typeof out !== "string" || !out) throw new LLMError("Leere Antwort vom KI-Anbieter.");
      return out;
    },
  };
}
