import { lazy } from "react";

export const OperationsDashboard = lazy(() =>
  import("../components/OperationsDashboard.tsx").then((m) => ({ default: m.OperationsDashboard })),
);
export const TriageQueue = lazy(() =>
  import("../components/TriageQueue.tsx").then((m) => ({ default: m.TriageQueue })),
);
export const MessageIntake = lazy(() =>
  import("../components/MessageIntake.tsx").then((m) => ({ default: m.MessageIntake })),
);
export const VerificationCenter = lazy(() =>
  import("../components/VerificationCenter.tsx").then((m) => ({ default: m.VerificationCenter })),
);
export const ResourcePlanningView = lazy(() =>
  import("../components/ResourcePlanningView.tsx").then((m) => ({ default: m.ResourcePlanningView })),
);
export const VerifiedMapView = lazy(() =>
  import("../components/VerifiedMapView.tsx").then((m) => ({ default: m.VerifiedMapView })),
);
export const TrustQualityPanel = lazy(() =>
  import("../components/TrustQualityPanel.tsx").then((m) => ({ default: m.TrustQualityPanel })),
);
export const SimulateNightView = lazy(() =>
  import("../components/SimulateNightView.tsx").then((m) => ({ default: m.SimulateNightView })),
);
export const SettingsHealthView = lazy(() =>
  import("../components/SettingsHealthView.tsx").then((m) => ({ default: m.SettingsHealthView })),
);
export const IncidentDetailPanel = lazy(() =>
  import("../components/IncidentDetailPanel.tsx").then((m) => ({ default: m.IncidentDetailPanel })),
);
export const EditIncidentModal = lazy(() =>
  import("../components/EditIncidentModal.tsx").then((m) => ({ default: m.EditIncidentModal })),
);
