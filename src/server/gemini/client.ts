import { GoogleGenAI } from "@google/genai";
import type { z } from "zod";

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function isGeminiConfigured(): boolean {
  if (process.env.FORCE_FALLBACK_MODE === "true") {
    return false;
  }
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 10);
}

export function getGeminiModelName(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-3.1-flash-lite";
}

function getClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || process.env.FORCE_FALLBACK_MODE === "true") {
    return null;
  }
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({ apiKey: key });
    cachedKey = key;
  }
  return cachedClient;
}

export interface GeminiStructuredCallOptions<T> {
  systemPrompt: string;
  userPrompt: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T>;
  temperature?: number;
  timeoutMs?: number;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Gemini request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    promise
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Invokes Gemini on the server only with strict JSON-Schema output and Zod validation.
 * Any failure throws cleanly so the orchestrator can engage the resilient fallback engine.
 */
export async function callGeminiStructured<T>(
  options: GeminiStructuredCallOptions<T>,
): Promise<T> {
  const client = getClient();
  if (!client) {
    throw new Error("GEMINI_API_KEY not configured on server");
  }

  const {
    systemPrompt,
    userPrompt,
    jsonSchema,
    zodSchema,
    temperature = 0.1,
    timeoutMs = 20000,
  } = options;

  const response = await withTimeout(
    client.models.generateContent({
      model: getGeminiModelName(),
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        temperature,
        responseMimeType: "application/json",
        responseJsonSchema: jsonSchema,
      },
    }),
    timeoutMs,
  );

  const rawText = response.text;
  if (!rawText) {
    throw new Error("Gemini returned empty text");
  }

  const parsedJson = JSON.parse(rawText);
  return zodSchema.parse(parsedJson);
}
