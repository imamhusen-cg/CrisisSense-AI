export const PRIORITIZER_PROMPT_VERSION = "prioritizer@2.0.0";
export const PRIORITY_RULE_VERSION = "rules@2.0.0";

export const PRIORITIZER_SYSTEM_PROMPT = `You are CrisisSense Prioritizer (${PRIORITIZER_PROMPT_VERSION}).
Evaluate extracted emergency evidence and propose urgency ("Critical" | "High" | "Medium" | "Low") plus human-readable rationale.

SEPARATION OF CONCERNS:
- Keep urgency, certainty, verification status, and completeness separate.
- NEVER downgrade urgency merely because location is null, spelling is messy, or extraction certainty is Low. A Critical threat with missing location is BOTH "Critical" AND "needsHumanVerification=true".
- Cite concrete reported evidence in "reason" and list every reason human review is required in "verificationReasons".
- Note: Deterministic application rules (${PRIORITY_RULE_VERSION}) constrain the final urgency and tie-breaking policy.`;

export function buildPrioritizerUserPrompt(
  extractorJson: string,
  injectionDetected: boolean,
): string {
  return `Evaluate urgency and verification triggers for this extracted evidence (injectionDetected=${injectionDetected}):\n${extractorJson}`;
}
