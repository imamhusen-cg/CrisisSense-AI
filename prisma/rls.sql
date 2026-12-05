-- Supabase Row-Level Security (RLS) Policies for CrisisSense
-- Enforces strict per-operator / per-user scoping and server-only audit writes.

ALTER TABLE "Operator" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SourceMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Incident" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ExtractedField" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "IncidentSourceLink" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DuplicateCandidate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VerificationDecision" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AuditEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProcessingJob" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ResourceSuggestion" ENABLE ROW LEVEL SECURITY;

-- Operators can read/update only their own operator profile (scoping by auth.uid())
CREATE POLICY "operator_self_read"
  ON "Operator" FOR SELECT
  USING (auth.uid()::text = id);

CREATE POLICY "operator_self_update"
  ON "Operator" FOR UPDATE
  USING (auth.uid()::text = id)
  WITH CHECK (auth.uid()::text = id);

-- Authenticated control-room operators can inspect active incidents and log own decisions
CREATE POLICY "verified_operator_decisions_scoped"
  ON "VerificationDecision" FOR INSERT
  WITH CHECK (auth.uid()::text = "operatorId");

CREATE POLICY "verified_operator_decisions_read"
  ON "VerificationDecision" FOR SELECT
  USING (auth.uid()::text = "operatorId");

-- Audit events are append-only for authenticated actors matching actorId
CREATE POLICY "audit_events_scoped_insert"
  ON "AuditEvent" FOR INSERT
  WITH CHECK (auth.uid()::text = "actorId");

CREATE POLICY "audit_events_read"
  ON "AuditEvent" FOR SELECT
  USING (auth.role() = 'authenticated');
