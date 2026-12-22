import { normalizeVector } from "@/lib/ai/chunks";
import { EMBEDDING_DIMENSIONS } from "@/lib/ai/types";

const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const EMBEDDING_MODEL = "gemini-embedding-001";

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Missing GEMINI_API_KEY in .env.local. Add it on the server (never with NEXT_PUBLIC_) and restart the dev server.",
    );
  }
  const chatModel = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  return { apiKey, chatModel };
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * Generates a normalized 768-dimension embedding vector for one piece of text.
 * Server-only — never call this from a Client Component.
 */
export async function embedText(
  text: string,
  taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY",
): Promise<number[]> {
  const { apiKey } = getGeminiConfig();

  const response = await fetch(
    `${GEMINI_BASE_URL}/models/${EMBEDDING_MODEL}:embedContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        model: `models/${EMBEDDING_MODEL}`,
        content: { parts: [{ text }] },
        taskType,
        outputDimensionality: EMBEDDING_DIMENSIONS,
      }),
    },
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Embedding request failed (${response.status}): ${errText}`);
  }

  const json = (await response.json()) as {
    embedding?: { values?: number[] };
  };

  const values = json.embedding?.values;
  if (!Array.isArray(values) || values.length !== EMBEDDING_DIMENSIONS) {
    throw new Error("Embedding response did not return a 768-dim vector.");
  }

  return normalizeVector(values);
}

type GenerateOptions = {
  systemInstruction: string;
  prompt: string;
  jsonSchema?: Record<string, unknown>;
  temperature?: number;
};

/**
 * Calls Gemini generateContent from the server only.
 * Optionally enforces a strict JSON schema for structured outputs.
 */
export async function generateText({
  systemInstruction,
  prompt,
  jsonSchema,
  temperature = 0.2,
}: GenerateOptions): Promise<string> {
  const { apiKey, chatModel } = getGeminiConfig();

  const generationConfig: Record<string, unknown> = {
    temperature,
  };

  if (jsonSchema) {
    generationConfig.responseMimeType = "application/json";
    generationConfig.responseSchema = jsonSchema;
  }

  const response = await fetch(
    `${GEMINI_BASE_URL}/models/${chatModel}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig,
      }),
    },
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`AI request failed (${response.status}): ${errText}`);
  }

  const json = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = json.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) {
    throw new Error("The AI returned an empty response. Please try again.");
  }

  return text;
}
