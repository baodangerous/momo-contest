import { GoogleGenerativeAI, type Part } from "@google/generative-ai";

const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
];

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && !key.includes("your_gemini") ? key : null;
}

function getGeminiModelCandidates(): string[] {
  const preferred = (process.env.GEMINI_MODEL ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return Array.from(new Set([...preferred, ...DEFAULT_GEMINI_MODELS]));
}

export async function geminiGenerateJSON(
  apiKey: string,
  parts: Array<string | Part>
): Promise<{ data: unknown; model: string }> {
  const genAI = new GoogleGenerativeAI(apiKey);
  let lastError: unknown = null;
  for (const modelName of getGeminiModelCandidates()) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: { responseMimeType: "application/json" },
      });
      const res = await model.generateContent(parts);
      const rawText = res.response.text().trim();
      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      return { data: JSON.parse(cleaned), model: modelName };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error("Không gọi được model Gemini nào");
}

export async function geminiChat(
  apiKey: string,
  systemInstruction: string,
  contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>
): Promise<{ text: string; model: string }> {
  const genAI = new GoogleGenerativeAI(apiKey);
  let lastError: unknown = null;
  for (const modelName of getGeminiModelCandidates()) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction,
      });
      const res = await model.generateContent({ contents });
      const text = res.response.text().trim();
      if (text) return { text, model: modelName };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error("Không gọi được model Gemini nào");
}

export async function geminiChatStream(
  apiKey: string,
  systemInstruction: string,
  contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>
): Promise<{ model: string; stream: AsyncIterable<string> }> {
  const genAI = new GoogleGenerativeAI(apiKey);
  let lastError: unknown = null;
  for (const modelName of getGeminiModelCandidates()) {
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction,
      });
      const result = await model.generateContentStream({ contents });
      const iter = result.stream[Symbol.asyncIterator]();
      const first = await iter.next();
      if (first.done) continue;
      async function* wrapped(): AsyncGenerator<string> {
        const t0 = first.value.text();
        if (t0) yield t0;
        while (true) {
          const next = await iter.next();
          if (next.done) break;
          const t = next.value.text();
          if (t) yield t;
        }
      }
      return { model: modelName, stream: wrapped() };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error("Không stream được model Gemini nào");
}
