import { z } from "zod";
import { UrgencyLevelSchema } from "../../shared/schemas.js";

export const SingleTriageRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  channel: z.string().max(40).optional(),
  idempotencyKey: z.string().max(128).optional(),
  useDemoRuleEngine: z.boolean().optional(),
  simulateApiFailure: z.boolean().optional(),
  timestampOverride: z.string().optional(),
  isSyntheticDemo: z.boolean().optional(),
  existingIncidents: z.array(z.any()).optional(),
});

export const BulkTriageRequestSchema = z.object({
  messages: z
    .array(
      z.union([
        z.string().min(1).max(2000),
        z.object({
          message: z.string().min(1).max(2000),
          channel: z.string().max(40).optional(),
        }),
      ]),
    )
    .min(1)
    .max(50),
  useDemoRuleEngine: z.boolean().optional(),
  simulateApiFailure: z.boolean().optional(),
  isSyntheticDemo: z.boolean().optional(),
  existingIncidents: z.array(z.any()).optional(),
});

export const CsvImportRequestSchema = z.object({
  csvText: z.string().min(1).max(120000),
  useDemoRuleEngine: z.boolean().optional(),
  simulateApiFailure: z.boolean().optional(),
  existingIncidents: z.array(z.any()).optional(),
});

export const OperatorVerifyRequestSchema = z.object({
  action: z.enum(["confirm", "edit", "reject", "request_info", "stage_plan"]),
  location: z.string().max(200).nullable().optional(),
  sectorKey: z.string().max(64).nullable().optional(),
  peopleCount: z.number().int().min(0).max(9999).nullable().optional(),
  injuries: z.array(z.string().max(120)).max(15).optional(),
  resourcesNeeded: z.array(z.string().max(80)).max(15).optional(),
  urgency: UrgencyLevelSchema.optional(),
  operatorNote: z.string().max(400).nullable().optional(),
  operatorLabel: z.string().max(100).optional(),
  incident: z.any().optional(),
});

export const MergeRequestSchema = z.object({
  sourceIncidentId: z.string().min(1),
  targetIncidentId: z.string().min(1),
  operatorLabel: z.string().max(100).optional(),
});

export const UnmergeRequestSchema = z.object({
  incidentId: z.string().min(1),
  linkId: z.string().min(1),
  operatorLabel: z.string().max(100).optional(),
});
