/**
 * Stateless, synchronous Gemini Interactions. Never follow provider-supplied
 * URLs or treat echoed user_input, thought or tool steps as model output.
 * https://ai.google.dev/gemini-api/docs/interactions-overview
 */
export const IMAGE_MODEL = "gemini-nano-banana-3";
export const REVIEW_MODEL = "gemini-helium";
export const VIDEO_MODEL = "gemini-omni-1.2-flash";

export type Part = { text?: string; inlineData?: { mimeType: string; data: string } };
type Output = { type: string; mime_type?: string; data?: string; text?: string };
type Interaction = {
  status?: string;
  steps?: { type: string; content?: Output[] }[];
  usage?: { total_input_tokens?: number; total_output_tokens?: number };
};

export function interactionOptions(apiKey: string, signal: AbortSignal, body: string): RequestInit {
  return {
    method: "POST",
    signal,
    body,
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
      "Api-Revision": "2026-05-20",
    },
  };
}

export function interactionBody(model: string, parts: Part[], format: Record<string, string>): string {
  return JSON.stringify({
    model,
    store: false,
    stream: false,
    background: false,
    input: parts.map(({ text, inlineData }) =>
      inlineData
        ? { type: "image", mime_type: inlineData.mimeType, data: inlineData.data }
        : { type: "text", text },
    ),
    response_format: format,
    ...(model === IMAGE_MODEL ? { generation_config: { thinking_level: "high" } } : {}),
  });
}

export function readInteraction(text: string, type: "image" | "video" | "text") {
  const response = JSON.parse(text) as Interaction;
  if (response.status !== "completed") throw new Error("Incomplete Gemini interaction");
  const output = response.steps
    ?.filter((s) => s.type === "model_output")
    .flatMap((s) => s.content ?? [])
    .find((p) => p.type === type);
  if (!output) throw new Error("Gemini returned no matching model output");
  return { output, usage: response.usage };
}

export function reviewBody(model: string, parts: Part[]): string {
  return model === REVIEW_MODEL
    ? interactionBody(model, parts, { type: "text", mime_type: "application/json" })
    : JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: { responseMimeType: "application/json", temperature: 0 },
      });
}

/** Keep the same images, prompt and deadlines if a configured review model is retired. */
export async function requestReview(base: string, primary: string, apiKey: string, parts: Part[], signal: AbortSignal) {
  const fallback = "gemini-3.1-pro-preview";
  const request = (model: string) => sendReview(base, model, apiKey, reviewBody(model, parts), signal);
  const res = await request(primary);
  if (res.status !== 404 || primary === fallback) return { res, model: primary };
  await res.body?.cancel();
  signal.throwIfAborted();
  return { res: await request(fallback), model: fallback };
}

function sendReview(base: string, model: string, apiKey: string, body: string, signal: AbortSignal) {
  return model === REVIEW_MODEL
    ? fetch(`${base}/interactions`, interactionOptions(apiKey, signal, body))
    : fetch(`${base}/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body,
        signal,
      });
}
