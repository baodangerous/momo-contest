/**
 * Groq (OpenAI-compatible API) — AI thay thế khi không dùng được Gemini.
 * - Văn bản: model chat (mặc định openai/gpt-oss-120b, dự phòng openai/gpt-oss-20b)
 * - Ảnh: model vision (mặc định qwen/qwen3.8-27b)
 * - Ghi âm: Whisper chuyển thành chữ trước, rồi mới che PII và bóc đơn như văn bản
 * Danh sách model đổi được qua GROQ_TEXT_MODEL / GROQ_VISION_MODEL (nhiều model cách nhau dấu phẩy)
 * và GROQ_AUDIO_MODEL.
 */

const GROQ_BASE = "https://api.groq.com/openai/v1";
const REQUEST_TIMEOUT_MS = 20_000;

const DEFAULT_TEXT_MODELS = [
  "llama-3.3-70b-versatile",
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
];
const DEFAULT_VISION_MODELS = ["qwen/qwen3.8-27b"];
const DEFAULT_AUDIO_MODEL = "whisper-large-v3-turbo";

export function getGroqApiKey(): string | null {
  const key = process.env.GROQ_API_KEY?.trim();
  return key && !key.includes("your_groq") ? key : null;
}

function modelList(envValue: string | undefined, defaults: string[]): string[] {
  const fromEnv = (envValue ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return fromEnv.length > 0 ? fromEnv : defaults;
}

export class GroqError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

type ChatContent =
  | string
  | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;

/**
 * Gọi chat completion ở chế độ JSON, thử lần lượt từng model trong danh sách.
 * Sai key (401) thì dừng luôn. Hết lượt (429, gói miễn phí giới hạn token/phút theo từng model)
 * hoặc model không tồn tại / bị gỡ thì thử model kế tiếp.
 */
async function chatJSON(apiKey: string, models: string[], content: ChatContent): Promise<unknown> {
  let lastError: unknown = null;
  for (const model of models) {
    try {
      const res = await fetch(`${GROQ_BASE}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: "json_object" },
          // gpt-oss là model suy luận: để mức thấp cho nhanh và tốn ít token (gói miễn phí ~8.000 token/phút)
          ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
          messages: [{ role: "user", content }],
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (res.ok) {
        const data = await res.json();
        const text: string = data?.choices?.[0]?.message?.content ?? "";
        return JSON.parse(text);
      }

      const detail = await res.text().catch(() => "");
      lastError = new GroqError(`Groq ${model} trả lỗi ${res.status}: ${detail.slice(0, 300)}`, res.status);
      if (res.status === 401) throw lastError;
    } catch (err) {
      if (err instanceof GroqError && err.status === 401) throw err;
      lastError = err;
    }
  }
  throw lastError ?? new Error("Không có model Groq nào để gọi");
}

/** Groq JSON mode bắt buộc trả về object, nên mảng đơn được bọc trong khóa "orders". */
const OBJECT_WRAPPER_RULE =
  '\n\nMỗi bình luận ĐẶT MÓN của một khách là MỘT đơn riêng: không gộp các bình luận khác nhau, không bỏ sót bình luận đặt món; NHƯNG PHẢI BỎ QUA hoàn toàn bình luận không phải đặt món (câu hỏi giá/ship/còn hàng không, khen ngon, tag bạn bè, câu trả lời của chủ quán). Nếu không có bình luận nào đặt món, trả về {"orders": []}.' +
  '\nĐỊNH DẠNG BẮT BUỘC: trả về một JSON object duy nhất dạng {"orders": [...]}, trong đó "orders" là mảng đơn đúng cấu trúc ở trên. Không viết thêm chữ nào ngoài JSON.';

function unwrapOrders(result: unknown): unknown[] {
  if (Array.isArray(result)) return result;
  if (result && typeof result === "object") {
    const obj = result as Record<string, unknown>;
    if (Array.isArray(obj.orders)) return obj.orders;
    const firstArray = Object.values(obj).find(Array.isArray);
    if (firstArray) return firstArray as unknown[];
  }
  return [];
}

export async function groqParseJSON(
  apiKey: string,
  prompt: string
): Promise<unknown> {
  return chatJSON(
    apiKey,
    modelList(process.env.GROQ_TEXT_MODEL, DEFAULT_TEXT_MODELS),
    prompt
  );
}

export async function groqParseOrders(
  apiKey: string,
  prompt: string,
  image?: { base64: string; mimeType: string }
): Promise<unknown[]> {
  const fullPrompt = prompt + OBJECT_WRAPPER_RULE;
  if (image) {
    const result = await chatJSON(
      apiKey,
      modelList(process.env.GROQ_VISION_MODEL, DEFAULT_VISION_MODELS),
      [
        { type: "text", text: fullPrompt },
        { type: "image_url", image_url: { url: `data:${image.mimeType};base64,${image.base64}` } },
      ]
    );
    return unwrapOrders(result);
  }
  const result = await chatJSON(
    apiKey,
    modelList(process.env.GROQ_TEXT_MODEL, DEFAULT_TEXT_MODELS),
    fullPrompt
  );
  return unwrapOrders(result);
}

const AUDIO_EXT: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/m4a": "m4a",
  "audio/flac": "flac",
};

/** Chuyển ghi âm tiếng Việt thành chữ bằng Whisper. */
export async function groqTranscribe(
  apiKey: string,
  base64: string,
  mimeType: string,
  vocabularyHint?: string
): Promise<string> {
  const bytes = Buffer.from(base64, "base64");
  const ext = AUDIO_EXT[mimeType.toLowerCase()] ?? "webm";
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: mimeType }), `ghi-am.${ext}`);
  form.append("model", process.env.GROQ_AUDIO_MODEL || DEFAULT_AUDIO_MODEL);
  form.append("language", "vi");
  form.append("response_format", "json");
  // Gợi ý từ vựng (tên món, điểm nhận) giúp Whisper viết đúng "Sảnh S2" thay vì "sảnh sở 2"
  if (vocabularyHint) form.append("prompt", vocabularyHint.slice(0, 400));

  const res = await fetch(`${GROQ_BASE}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new GroqError(`Groq Whisper trả lỗi ${res.status}: ${detail.slice(0, 300)}`, res.status);
  }
  const data = await res.json();
  return String(data?.text ?? "").trim();
}

export interface ChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
}

/**
 * Hội thoại văn bản thường (không JSON) cho Trợ lý hỏi đáp.
 * Thử lần lượt các model văn bản; sai key (401) thì dừng, hết lượt (429) / lỗi model thì thử model kế.
 */
export async function groqChat(
  apiKey: string,
  messages: ChatTurn[],
  opts: { maxTokens?: number } = {}
): Promise<{ text: string; model: string }> {
  let lastError: unknown = null;
  for (const model of modelList(process.env.GROQ_TEXT_MODEL, DEFAULT_TEXT_MODELS)) {
    try {
      const res = await fetch(`${GROQ_BASE}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          max_tokens: opts.maxTokens ?? 900,
          ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
          messages,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (res.ok) {
        const data = await res.json();
        const text: string = (data?.choices?.[0]?.message?.content ?? "").trim();
        if (text) return { text, model };
        lastError = new GroqError(`Groq ${model} trả về rỗng`, 502);
        continue;
      }
      const detail = await res.text().catch(() => "");
      lastError = new GroqError(`Groq ${model} trả lỗi ${res.status}: ${detail.slice(0, 300)}`, res.status);
      if (res.status === 401) throw lastError;
    } catch (err) {
      if (err instanceof GroqError && err.status === 401) throw err;
      lastError = err;
    }
  }
  throw lastError ?? new Error("Không có model Groq nào để gọi");
}

/**
 * Hội thoại văn bản dạng streaming (SSE) cho Trợ lý Tin Ting.
 * Thử lần lượt các model văn bản; khi kết nối thành công trả về AsyncGenerator từng mảnh text.
 */
export async function groqChatStream(
  apiKey: string,
  messages: ChatTurn[],
  opts: { maxTokens?: number; signal?: AbortSignal } = {}
): Promise<{ model: string; stream: AsyncGenerator<string, void, unknown> }> {
  let lastError: unknown = null;
  for (const model of modelList(process.env.GROQ_TEXT_MODEL, DEFAULT_TEXT_MODELS)) {
    const signals: AbortSignal[] = [AbortSignal.timeout(REQUEST_TIMEOUT_MS)];
    if (opts.signal) signals.push(opts.signal);
    const signal = signals.length > 1 ? AbortSignal.any(signals) : signals[0];

    const res = await fetch(`${GROQ_BASE}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: true,
        temperature: 0.3,
        max_tokens: opts.maxTokens ?? 900,
        ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
        messages,
      }),
      signal,
    });

    if (res.ok && res.body) {
      const body = res.body;
      async function* parseSSE(): AsyncGenerator<string, void, unknown> {
        const reader = body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let nl = buffer.indexOf("\n");
            while (nl !== -1) {
              const line = buffer.slice(0, nl).trim();
              buffer = buffer.slice(nl + 1);
              if (line.startsWith("data:")) {
                const payload = line.slice(5).trim();
                if (payload === "[DONE]") return;
                if (payload) {
                  try {
                    const json = JSON.parse(payload);
                    const delta: unknown = json?.choices?.[0]?.delta?.content;
                    if (typeof delta === "string" && delta.length > 0) {
                      yield delta;
                    }
                  } catch {
                    // Bỏ qua frame không hợp lệ / keepalive
                  }
                }
              }
              nl = buffer.indexOf("\n");
            }
          }
        } finally {
          reader.releaseLock();
        }
      }
      return { model, stream: parseSSE() };
    }

    const detail = await res.text().catch(() => "");
    lastError = new GroqError(`Groq ${model} trả lỗi ${res.status}: ${detail.slice(0, 300)}`, res.status);
    if (res.status === 401) throw lastError;
  }
  throw lastError ?? new Error("Không có model Groq nào để gọi");
}
