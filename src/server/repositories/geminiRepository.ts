import { GoogleGenAI } from "@google/genai";
import type { z } from "zod";

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

/**
 * Checks whether live Gemini API calls are enabled via server-side environment variables.
 * @returns True if GEMINI_API_KEY is configured and fallback override is inactive.
 */
export function isGeminiConfigured(): boolean {
  if (process.env.FORCE_FALLBACK_MODE === "true") {
    return false;
  }
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 10);
}

/**
 * Returns the configured Gemini model identifier.
 * @returns Model name string defaulting to gemini-3.1-flash-lite.
 */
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
 * Invokes Google Gemini on the server using strict JSON Schema output and Zod runtime validation.
 * @param options - Prompt, JSON schema, Zod parser, and timeout settings.
 * @returns Zod-validated typed response from Gemini.
 * @throws {Error} When key is missing, request times out, or JSON fails Zod validation.
 */
export async function callGeminiStructured<T>(options: GeminiStructuredCallOptions<T>): Promise<T> {
  const client = getClient();
  if (!client) {
    throw new Error("GEMINI_API_KEY not configured on server");
  }

  const response = await withTimeout(
    client.models.generateContent({
      model: getGeminiModelName(),
      contents: options.userPrompt,
      config: {
        systemInstruction: options.systemPrompt,
        temperature: options.temperature ?? 0.1,
        responseMimeType: "application/json",
        responseJsonSchema: options.jsonSchema,
      },
    }),
    options.timeoutMs ?? 20000,
  );

  if (!response.text) {
    throw new Error("Gemini returned empty text");
  }
  return options.zodSchema.parse(JSON.parse(response.text));
}
