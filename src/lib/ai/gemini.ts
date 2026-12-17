import "server-only";

/**
 * Thin client for the Gemini REST API (no SDK: one fetch, easy to read and
 * to swap). Tries the primary model, then each fallback, on rate limits,
 * server errors or timeouts. The key is read from the environment only.
 */

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const TIMEOUT_MS = 20_000;

export type GeminiMessage = { role: "user" | "model"; parts: { text: string }[] };

export type GeminiResult<T> = { data: T; model: string; latencyMs: number; attempts: string[] };

export class AiUnavailableError extends Error {
  constructor(public attempts: string[]) {
    super(`All models failed: ${attempts.join("; ")}`);
  }
}

export function modelChain(): string[] {
  const primary = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
  const fallbacks = (process.env.GEMINI_FALLBACK_MODELS || "gemini-flash-lite-latest,gemini-3.5-flash-lite")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set([primary, ...fallbacks])];
}

export async function generateJson<T>(opts: {
  system: string;
  messages: GeminiMessage[];
  schema: Record<string, unknown>;
}): Promise<GeminiResult<T>> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiUnavailableError(["GEMINI_API_KEY is not set"]);

  const attempts: string[] = [];
  const started = Date.now();

  for (const model of modelChain()) {
    try {
      const res = await fetch(`${ENDPOINT}/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: opts.system }] },
          contents: opts.messages,
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 800,
            responseMimeType: "application/json",
            responseSchema: opts.schema,
          },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (!res.ok) {
        attempts.push(`${model}: HTTP ${res.status}`);
        if (res.status === 429) {
          await new Promise((r) => setTimeout(r, 1500));
          continue;
        }
        if (res.status >= 500 || res.status === 404) continue;
        break; // 400/401/403: a config problem, other models will fail the same way
      }

      const body = await res.json();
      const text: string | undefined = body?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text ?? "")
        .join("");
      if (!text) {
        attempts.push(`${model}: empty response (${body?.candidates?.[0]?.finishReason ?? "no candidate"})`);
        continue;
      }
      attempts.push(`${model}: ok`);
      return { data: JSON.parse(text) as T, model, latencyMs: Date.now() - started, attempts };
    } catch (err) {
      attempts.push(`${model}: ${err instanceof Error ? err.name : "error"}`);
    }
  }
  throw new AiUnavailableError(attempts);
}
