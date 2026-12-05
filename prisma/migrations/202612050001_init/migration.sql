-- CrisisSense Initial PostgreSQL Schema Migration
-- Generated for Supabase / PostgreSQL with Prisma ORM

CREATE TABLE "Operator" (
    "id" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'operator',
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Operator_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Operator_handle_key" ON "Operator"("handle");

CREATE TABLE "ProcessingJob" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "jobType" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "totalCount" INTEGER NOT NULL DEFAULT 0,
    "succeededCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "errorSummary" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),
    CONSTRAINT "ProcessingJob_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ProcessingJob_idempotencyKey_key" ON "ProcessingJob"("idempotencyKey");
CREATE INDEX "ProcessingJob_status_createdAt_idx" ON "ProcessingJob"("status", "createdAt");

CREATE TABLE "SourceMessage" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "originalText" TEXT NOT NULL,
    "maskedText" TEXT NOT NULL,
    "piiMaskCount" INTEGER NOT NULL DEFAULT 0,
    "piiTypesMasked" TEXT[],
    "languageDetected" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'web',
    "processingState" TEXT NOT NULL DEFAULT 'processed',
    "failureReason" TEXT,
    "receivedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "batchJobId" TEXT,
    CONSTRAINT "SourceMessage_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "SourceMessage_batchJobId_fkey" FOREIGN KEY ("batchJobId") REFERENCES "ProcessingJob"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "SourceMessage_idempotencyKey_key" ON "SourceMessage"("idempotencyKey");
CREATE INDEX "SourceMessage_receivedAt_idx" ON "SourceMessage"("receivedAt");
CREATE INDEX "SourceMessage_processingState_idx" ON "SourceMessage"("processingState");

CREATE TABLE "Incident" (
    "id" TEXT NOT NULL,
    "displayCode" TEXT NOT NULL,
    "processingStatus" TEXT NOT NULL DEFAULT 'processed',
    "urgency" TEXT NOT NULL,
    "modelProposedUrgency" TEXT NOT NULL,
    "priorityScore" INTEGER NOT NULL,
    "certaintyBand" TEXT NOT NULL,
    "needsHumanVerification" BOOLEAN NOT NULL DEFAULT true,
    "verificationStatus" TEXT NOT NULL DEFAULT 'needs_human_verification',
    "verificationReasons" TEXT[],
    "locationText" TEXT,
    "normalizedLocation" TEXT,
    "locationVerified" BOOLEAN NOT NULL DEFAULT false,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "locationSource" TEXT,
    "peopleCount" INTEGER,
    "injuries" TEXT[],
    "resourcesNeeded" TEXT[],
    "missingInformation" TEXT[],
    "contradictions" TEXT[],
    "suspiciousIndicators" TEXT[],
    "reason" TEXT NOT NULL,
    "modelReason" TEXT NOT NULL,
    "aiSchemaVersion" TEXT NOT NULL DEFAULT '2.0.0',
    "promptVersionsJson" JSONB NOT NULL,
    "mergedIntoId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Incident_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Incident_mergedIntoId_fkey" FOREIGN KEY ("mergedIntoId") REFERENCES "Incident"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Incident_displayCode_key" ON "Incident"("displayCode");
CREATE INDEX "Incident_urgency_verificationStatus_idx" ON "Incident"("urgency", "verificationStatus");
CREATE INDEX "Incident_normalizedLocation_idx" ON "Incident"("normalizedLocation");
CREATE INDEX "Incident_locationVerified_idx" ON "Incident"("locationVerified");

CREATE TABLE "ExtractedField" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "fieldName" TEXT NOT NULL,
    "fieldValueJson" JSONB NOT NULL,
    "provenance" TEXT NOT NULL,
    "evidenceExcerpt" TEXT,
    "verifiedInSource" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExtractedField_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ExtractedField_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ExtractedField_incidentId_fieldName_key" ON "ExtractedField"("incidentId", "fieldName");

CREATE TABLE "IncidentSourceLink" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "sourceMessageId" TEXT NOT NULL,
    "linkType" TEXT NOT NULL DEFAULT 'primary',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "mergedByOperatorId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unmergedAt" TIMESTAMPTZ(3),
    CONSTRAINT "IncidentSourceLink_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "IncidentSourceLink_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "IncidentSourceLink_sourceMessageId_fkey" FOREIGN KEY ("sourceMessageId") REFERENCES "SourceMessage"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "IncidentSourceLink_incidentId_sourceMessageId_key" ON "IncidentSourceLink"("incidentId", "sourceMessageId");
CREATE INDEX "IncidentSourceLink_active_idx" ON "IncidentSourceLink"("active");

CREATE TABLE "DuplicateCandidate" (
    "id" TEXT NOT NULL,
    "sourceIncidentId" TEXT NOT NULL,
    "targetIncidentId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending_review',
    "locationMatched" BOOLEAN NOT NULL DEFAULT false,
    "similarityNote" TEXT NOT NULL,
    "conflictFlags" TEXT[],
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMPTZ(3),
    CONSTRAINT "DuplicateCandidate_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DuplicateCandidate_sourceIncidentId_fkey" FOREIGN KEY ("sourceIncidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DuplicateCandidate_targetIncidentId_fkey" FOREIGN KEY ("targetIncidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "DuplicateCandidate_status_idx" ON "DuplicateCandidate"("status");

CREATE TABLE "VerificationDecision" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "operatorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "beforeJson" JSONB,
    "afterJson" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VerificationDecision_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "VerificationDecision_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "VerificationDecision_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "Operator"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "VerificationDecision_incidentId_createdAt_idx" ON "VerificationDecision"("incidentId", "createdAt");

CREATE TABLE "AuditEvent" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT,
    "actorId" TEXT,
    "actorLabel" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "detailsJson" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AuditEvent_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AuditEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "Operator"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "AuditEvent_createdAt_idx" ON "AuditEvent"("createdAt");
CREATE INDEX "AuditEvent_incidentId_idx" ON "AuditEvent"("incidentId");

CREATE TABLE "PromptConfigVersion" (
    "id" TEXT NOT NULL,
    "agentName" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "modelName" TEXT NOT NULL,
    "systemPromptHash" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PromptConfigVersion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PromptConfigVersion_agentName_version_key" ON "PromptConfigVersion"("agentName", "version");

CREATE TABLE "ResourceSuggestion" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "category" TEXT NOT NULL,
    "unitType" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "supportingFacts" TEXT[],
    "missingInfoImpact" TEXT,
    "priorityOfReview" TEXT NOT NULL,
    "advisoryNote" TEXT NOT NULL,
    "operatorStaged" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ResourceSuggestion_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ResourceSuggestion_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ResourceSuggestion_incidentId_rank_idx" ON "ResourceSuggestion"("incidentId", "rank");

CREATE TABLE "EvaluationRun" (
    "id" TEXT NOT NULL,
    "datasetVersion" TEXT NOT NULL,
    "sampleSize" INTEGER NOT NULL,
    "modeUsed" TEXT NOT NULL,
    "metricsJson" JSONB NOT NULL,
    "caseResultsJson" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EvaluationRun_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EvaluationRun_createdAt_idx" ON "EvaluationRun"("createdAt");

CREATE TABLE "SimulationSession" (
    "id" TEXT NOT NULL,
    "scenarioId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'idle',
    "currentWaveIndex" INTEGER NOT NULL DEFAULT 0,
    "totalWaves" INTEGER NOT NULL,
    "eventsJson" JSONB NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),
    CONSTRAINT "SimulationSession_pkey" PRIMARY KEY ("id")
);
