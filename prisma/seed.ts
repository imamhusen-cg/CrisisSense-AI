import { PrismaClient } from "@prisma/client";
import crypto from "node:crypto";

const prisma = new PrismaClient();

/**
 * Seeds PostgreSQL with synthetic, non-PII demonstration records and prompt
 * version metadata. Safe to run idempotently in local/staging environments.
 */
async function main() {
  await prisma.operator.upsert({
    where: { handle: "demo-operator" },
    update: {},
    create: {
      handle: "demo-operator",
      displayName: "Control Room Operator (Demo Identity)",
      role: "triage_operator",
      isDemo: true,
    },
  });

  const promptSpecs = [
    { agentName: "Extractor", version: "extractor@2.0.0", modelName: "gemini-3.1-flash-lite" },
    { agentName: "Prioritizer", version: "prioritizer@2.0.0", modelName: "deterministic+gemini" },
    { agentName: "Deduper", version: "deduper@2.0.0", modelName: "conservative-rules+gemini" },
    { agentName: "Planner", version: "planner@2.0.0", modelName: "advisory-rules+gemini" },
    { agentName: "Auditor", version: "auditor@2.0.0", modelName: "invariant-gate+gemini" },
  ];

  for (const spec of promptSpecs) {
    await prisma.promptConfigVersion.upsert({
      where: {
        agentName_version: {
          agentName: spec.agentName,
          version: spec.version,
        },
      },
      update: { active: true, modelName: spec.modelName },
      create: {
        agentName: spec.agentName,
        version: spec.version,
        modelName: spec.modelName,
        systemPromptHash: crypto.createHash("sha256").update(spec.version).digest("hex").slice(0, 16),
        active: true,
      },
    });
  }

  console.log("CrisisSense PostgreSQL seed completed.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
