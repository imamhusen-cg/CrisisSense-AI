import DOMPurify from "dompurify";
import type { IncidentRecord } from "../../shared/types.ts";

const CACHE_KEY = "crisissense:swr:incidents:v2";

/**
 * Reads cached incidents from localStorage for 0ms SWR hydration on startup.
 * @returns Cached IncidentRecord array or empty array if absent/corrupt.
 */
export function readCachedIncidents(): IncidentRecord[] {
  try {
    if (typeof window === "undefined" || !window.localStorage) return [];
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as IncidentRecord[]) : [];
  } catch {
    return [];
  }
}

/**
 * Persists the latest incident snapshot into localStorage for instant SWR reloads.
 * @param incidents - Current sorted incident records.
 */
export function writeCachedIncidents(incidents: IncidentRecord[]): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(incidents.slice(0, 60)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

/**
 * Strips any HTML tags from untrusted text via DOMPurify before display.
 * @param text - Raw or masked string.
 * @returns Plain-text sanitized string.
 */
export function sanitizeDisplayText(text: string): string {
  try {
    return DOMPurify.sanitize(text, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
  } catch {
    return text.replace(/[<>]/g, "");
  }
}
