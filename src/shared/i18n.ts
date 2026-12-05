import { BN_STRINGS } from "./i18n/bn.js";
import { EN_STRINGS } from "./i18n/en.js";
import { HI_STRINGS } from "./i18n/hi.js";

export type UiLocale = "en" | "hi" | "bn";

export interface UiStrings {
  appName: string;
  subtitle: string;
  disclaimerBanner: string;
  disclaimerFooter: string;
  navDashboard: string;
  navQueue: string;
  navIntake: string;
  navVerification: string;
  navPlanning: string;
  navMap: string;
  navTrust: string;
  navSimulation: string;
  navSettings: string;
  processIncomingCta: string;
  demoModeBadge: string;
  liveGeminiBadge: string;
  manualPendingBadge: string;
  priorityCritical: string;
  priorityHigh: string;
  priorityMedium: string;
  priorityLow: string;
  needsVerificationBadge: string;
  needsMoreInfoBadge: string;
  verifiedBadge: string;
  rejectedBadge: string;
  locationUnknown: string;
  peopleUnknown: string;
  confirmAction: string;
  editAction: string;
  rejectAction: string;
  requestInfoAction: string;
  neverAutoDispatchNote: string;
}

export const UI_STRINGS: Record<UiLocale, UiStrings> = {
  en: EN_STRINGS,
  hi: HI_STRINGS,
  bn: BN_STRINGS,
};
