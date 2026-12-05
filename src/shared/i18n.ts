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
  en: {
    appName: "CrisisSense",
    subtitle: "AI Emergency Triage Command Center",
    disclaimerBanner:
      "Decision-support prototype only — not a live or official emergency dispatch service. Never auto-dispatches; every AI output requires operator verification.",
    disclaimerFooter:
      "Prototype notice: Suggestions are advisory only. Do not rely on this prototype for real-life emergency response.",
    navDashboard: "Operations Dashboard",
    navQueue: "Triage Queue",
    navIntake: "Message Intake",
    navVerification: "Verification Center",
    navPlanning: "Resource Planning",
    navMap: "Verified Map",
    navTrust: "Trust & Quality",
    navSimulation: "Simulate Night",
    navSettings: "Settings & Health",
    processIncomingCta: "Process Incoming Messages",
    demoModeBadge: "Demo Mode (Rule Engine)",
    liveGeminiBadge: "Gemini Live Connected",
    manualPendingBadge: "API Unavailable — Manual Review",
    priorityCritical: "Critical",
    priorityHigh: "High",
    priorityMedium: "Medium",
    priorityLow: "Low",
    needsVerificationBadge: "Needs human verification",
    needsMoreInfoBadge: "Needs more info",
    verifiedBadge: "Operator verified",
    rejectedBadge: "Rejected",
    locationUnknown: "Unknown (not stated)",
    peopleUnknown: "Unknown",
    confirmAction: "Confirm",
    editAction: "Edit",
    rejectAction: "Reject",
    requestInfoAction: "Request Info",
    neverAutoDispatchNote: "Suggestion only — no dispatch initiated",
  },
  hi: {
    appName: "क्राइसिससेंस",
    subtitle: "एआई आपातकालीन ट्रायज कमांड सेंटर",
    disclaimerBanner:
      "यह केवल निर्णय-सहायता प्रोटोटाइप है — वास्तविक आपातकालीन सेवा नहीं। ऑटो-डिस्पैच कभी नहीं होता; हर एआई आउटपुट के लिए ऑपरेटर सत्यापन आवश्यक है।",
    disclaimerFooter:
      "प्रोटोटाइप सूचना: सभी सुझाव केवल सहायता के लिए हैं। वास्तविक आपातकालीन सेवा में उपयोग न करें।",
    navDashboard: "संचालन डैशबोर्ड",
    navQueue: "ट्रायज कतार",
    navIntake: "संदेश इनपुट",
    navVerification: "सत्यापन केंद्र",
    navPlanning: "संसाधन योजना",
    navMap: "सत्यापित मानचित्र",
    navTrust: "विश्वसनीयता और गुणवत्ता",
    navSimulation: "नाइट सिमुलेशन",
    navSettings: "सेटिंग्स और स्वास्थ्य",
    processIncomingCta: "आने वाले संदेश प्रोसेस करें",
    demoModeBadge: "डेमो मोड (नियम इंजन)",
    liveGeminiBadge: "जेमिनी लाइव सक्रिय",
    manualPendingBadge: "एपीआई अनुपलब्ध — मानव समीक्षा",
    priorityCritical: "अति गंभीर",
    priorityHigh: "उच्च",
    priorityMedium: "मध्यम",
    priorityLow: "कम",
    needsVerificationBadge: "मानव सत्यापन आवश्यक",
    needsMoreInfoBadge: "अधिक जानकारी आवश्यक",
    verifiedBadge: "ऑपरेटर सत्यापित",
    rejectedBadge: "अस्वीकृत",
    locationUnknown: "अज्ञात (संदेश में नहीं)",
    peopleUnknown: "अज्ञात",
    confirmAction: "पुष्टि करें",
    editAction: "संपादित करें",
    rejectAction: "अस्वीकार करें",
    requestInfoAction: "जानकारी मांगें",
    neverAutoDispatchNote: "केवल सुझाव — कोई डिस्पैच नहीं किया गया",
  },
  bn: {
    appName: "ক্রাইসিসসেন্স",
    subtitle: "এআই জরুরি ট্রায়াজ কমান্ড সেন্টার",
    disclaimerBanner:
      "এটি শুধুমাত্র সিদ্ধান্ত-সহায়ক প্রোটোটাইপ — কোনো সরকারি বা বাস্তব জরুরি সেবা নয়। কখনোই স্বয়ংক্রিয় ডিসপ্যাচ হয় না; প্রতিটি এআই ফলাফলে অপারেটরের যাচাই আবশ্যক।",
    disclaimerFooter:
      "প্রোটোটাইপ বিজ্ঞপ্তি: সমস্ত পরামর্শ কেবল সহায়তার জন্য। বাস্তব জরুরি পরিষেবায় ব্যবহার করবেন না।",
    navDashboard: "অপারেশন ড্যাশবোর্ড",
    navQueue: "ট্রায়াজ কিউ",
    navIntake: "বার্তা ইনপুট",
    navVerification: "যাচাই কেন্দ্র",
    navPlanning: "রিসোর্স পরিকল্পনা",
    navMap: "যাচাইকৃত মানচিত্র",
    navTrust: "বিশ্বাসযোগ্যতা ও মান",
    navSimulation: "নাইট সিমুলেশন",
    navSettings: "সেটিংস ও স্বাস্থ্য",
    processIncomingCta: "আগত বার্তা বিশ্লেষণ করুন",
    demoModeBadge: "ডেমো মোড (নিয়ম ইঞ্জিন)",
    liveGeminiBadge: "জেমিনি লাইভ সংযুক্ত",
    manualPendingBadge: "এপিআই অনুপলব্ধ — মানব পর্যালোচনা",
    priorityCritical: "অতি জরুরি",
    priorityHigh: "উচ্চ",
    priorityMedium: "মাঝারি",
    priorityLow: "নিম্ন",
    needsVerificationBadge: "মানব যাচাই প্রয়োজন",
    needsMoreInfoBadge: "আরও তথ্য প্রয়োজন",
    verifiedBadge: "অপারেটর যাচাইকৃত",
    rejectedBadge: "বাতিলকৃত",
    locationUnknown: "অজানা (বার্তায় উল্লেখ নেই)",
    peopleUnknown: "অজানা",
    confirmAction: "নিশ্চিত করুন",
    editAction: "সম্পাদনা",
    rejectAction: "বাতিল করুন",
    requestInfoAction: "তথ্য চান",
    neverAutoDispatchNote: "শুধুমাত্র পরামর্শ — কোনো ডিসপ্যাচ করা হয়নি",
  },
};
