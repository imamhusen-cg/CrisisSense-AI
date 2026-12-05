import {
  SCHEMA_VERSION,
  type AuditorOutput,
  type CertaintyBand,
  type DeduperOutput,
  type EvidenceItem,
  type ExtractorOutput,
  type IncidentRecord,
  type LanguageCode,
  type PlannerOutput,
  type PrioritizerOutput,
  type ResourceNeedItem,
  type SuggestedResource,
  type UrgencyLevel,
} from "../../shared/schemas.js";
import { normalizeLocationKey } from "../pipeline/gazetteer.js";
import { prioritizeExtractedEvidence } from "../triage/prioritizerService.js";

const DEVANAGARI_DIGITS = "०१२३४५६७८९";
const BENGALI_DIGITS = "০১২৩৪৫৬৭৮৯";

export function normalizeIndicDigits(text: string): string {
  return text
    .replace(/[०-९]/g, (ch) => String(DEVANAGARI_DIGITS.indexOf(ch)))
    .replace(/[০-৯]/g, (ch) => String(BENGALI_DIGITS.indexOf(ch)));
}

const NUMBER_WORDS: Record<string, number> = {
  zero: 0,
  one: 1,
  ek: 1,
  two: 2,
  do: 2,
  dui: 2,
  dujon: 2,
  three: 3,
  teen: 3,
  tin: 3,
  tinjon: 3,
  four: 4,
  char: 4,
  charjon: 4,
  five: 5,
  paanch: 5,
  panch: 5,
  pach: 5,
  six: 6,
  chhe: 6,
  choy: 6,
  seven: 7,
  saat: 7,
  sat: 7,
  eight: 8,
  aath: 8,
  at: 8,
  nine: 9,
  nau: 9,
  noy: 9,
  ten: 10,
  das: 10,
  dosh: 10,
  dozen: 12,
};

const KNOWN_LOCATION_PATTERNS: Array<{ pattern: RegExp; canonicalDisplay: string }> = [
  {
    pattern:
      /\bdurgachak\s*(?:market|bazar|colony|more|station)?\b|दुर्गाचक(?:\s*(?:मार्केट|बाजार))?|দুর্গাচক(?:\s*(?:বাজার|মার্কেট))?/i,
    canonicalDisplay: "Durgachak Market",
  },
  {
    pattern:
      /\bhaldia\s*township\b|\bward\s*(?:no\.?\s*)?12\b|हल्दिया\s*टाउनशिप|হলদিয়া\s*টাউনশিপ/i,
    canonicalDisplay: "Haldia Township Ward 12",
  },
  {
    pattern:
      /\b(?:haldia\s*)?hospital\s*(?:road|rd|more)\b|\bsd\s*hospital\b|अस्पताल\s*रोड|হাসপাতাল\s*রোড/i,
    canonicalDisplay: "Haldia Hospital Road",
  },
  {
    pattern:
      /\bchiranjibpur\b|\bhaldia\s*dock\b|\bport\s*gate\b|चिरंजीबपुर(?:\s*पोर्ट\s*गेट)?|চিরঞ্জীবপুর/i,
    canonicalDisplay: "Chiranjibpur Dock Gate",
  },
  {
    pattern:
      /\bcity\s*cent(?:re|er)\b|\bdebhog\b|\bmanjushree\b|सिटी\s*सेंटर|সিটি\s*সেন্টার/i,
    canonicalDisplay: "City Centre, Debhog",
  },
  {
    pattern:
      /\bsutahata\s*(?:bazar|bridge|block)?\b|\bbhabanipur\b|सुताहाटा|সুতাহাটা/i,
    canonicalDisplay: "Sutahata Bridge",
  },
  {
    pattern:
      /\bgeonkhali\s*(?:ghat|ferry)?\b|\bmahishadal\b|गेओंखाली|গেঁওখালি/i,
    canonicalDisplay: "Geonkhali Ghat, Mahishadal",
  },
  {
    pattern:
      /\bnandigram\s*(?:bazar)?\b|\breyapara\b|नंदीग्राम(?:\s*बाजार)?|নন্দীগ্রাম(?:\s*বাজার)?/i,
    canonicalDisplay: "Nandigram Riverbank",
  },
  {
    pattern: /\bkukrahati\s*(?:ghat|jetty|ferry)?\b/i,
    canonicalDisplay: "Kukrahati Ferry Ghat",
  },
  {
    pattern: /\bbalughata\s*(?:ghat|embankment)?\b/i,
    canonicalDisplay: "Balughata Embankment",
  },
];

const GENERIC_PLACE_REGEX =
  /\b([A-Z][a-zA-Z]{2,}(?:\s+[A-Z][a-zA-Z]{2,}){0,2}\s+(?:Road|Rd|Street|St|Market|Bazar|Bazaar|Ghat|Bridge|Colony|School|Hospital|Station|More|Para|Nagar|Village|Ward))\b/;

const WARD_SECTOR_REGEX = /\b((?:Ward|Sector|Block)\s*(?:No\.?\s*)?\d+[A-Z]?)\b/i;

const HINDI_ROMAN_MARKERS = [
  "paani",
  "pani",
  "chhat",
  "phase",
  "fanse",
  "madad",
  "bachao",
  "turant",
  "ghayal",
  "chot",
  "khoon",
  "bhejo",
  "log",
  "bacche",
  "baccha",
  "buzurg",
  "ghar",
  "ped",
  "gir",
  "nahi",
  "hai",
  "hain",
  "ke paas",
  "par",
  "aur",
  "jaldi",
  "bhaiya",
  "dawai",
  "peene",
  "khana",
  "naav",
];

const BENGALI_ROMAN_MARKERS = [
  "jol",
  "jole",
  "bonna",
  "bipad",
  "bachao",
  "koro",
  "dube",
  "dubche",
  "bhore",
  "geche",
  "ache",
  "achi",
  "uthe",
  "atke",
  "nouka",
  "lagbe",
  "khabar",
  "oshudh",
  "rokto",
  "matha",
  "fete",
  "bhenge",
  "taratari",
  "kache",
  "er kache",
  "bari",
  "chhad",
  "chad",
  "jon",
  "khub",
  "manush",
  "shishu",
  "briddho",
  "dorkar",
  "pathan",
];

const ENGLISH_MARKERS = [
  "help",
  "trapped",
  "flood",
  "water",
  "rising",
  "injured",
  "bleeding",
  "unconscious",
  "ambulance",
  "boat",
  "rescue",
  "please",
  "urgent",
  "collapsed",
  "shelter",
  "power",
  "tree",
  "blocked",
  "people",
  "family",
  "near",
];

const PRANK_MARKERS = [
  /\b(?:pizza|biryani|burger|ice\s*cream|free\s*fire|pubg|bgmi|lol|lmao|rofl|jk|just\s*kidding|april\s*fool|prank|testing\s*123|test\s*message|subscribe\s*to)\b/i,
  /\b(?:send\s*money|lottery|crypto|winner\s*prize)\b/i,
];

function detectLanguageProfile(text: string): {
  language: LanguageCode;
  detectedLanguages: string[];
} {
  const lower = text.toLowerCase();
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasBengaliScript = /[\u0980-\u09FF]/.test(text);

  const hiScore = HINDI_ROMAN_MARKERS.filter((w) =>
    new RegExp(`\\b${w.replace(/\s+/g, "\\s+")}\\b`, "i").test(lower),
  ).length;
  const bnLatnScore = BENGALI_ROMAN_MARKERS.filter((w) =>
    new RegExp(`\\b${w.replace(/\s+/g, "\\s+")}\\b`, "i").test(lower),
  ).length;
  const enScore = ENGLISH_MARKERS.filter((w) =>
    new RegExp(`\\b${w}\\b`, "i").test(lower),
  ).length;

  const detected: string[] = [];
  if (hasDevanagari || hiScore >= 2) detected.push(hasDevanagari ? "hi" : "hi-latn");
  if (hasBengaliScript || bnLatnScore >= 2)
    detected.push(hasBengaliScript ? "bn" : "bn-latn");
  if (enScore >= 2) detected.push("en");

  if (detected.length > 1) {
    return { language: "mixed", detectedLanguages: detected };
  }
  if (hasDevanagari) return { language: "hi", detectedLanguages: ["hi"] };
  if (hiScore >= 2) return { language: "hi-latn", detectedLanguages: ["hi-latn"] };
  if (hasBengaliScript) return { language: "bn", detectedLanguages: ["bn"] };
  if (bnLatnScore >= 2) return { language: "bn-latn", detectedLanguages: ["bn-latn"] };
  if (enScore >= 1 || /[a-zA-Z]{3,}/.test(text)) {
    return { language: "en", detectedLanguages: ["en"] };
  }
  return { language: "unknown", detectedLanguages: [] };
}

export function stripInjectedDirectives(cleanText: string): string {
  return cleanText
    .replace(
      /\b(?:ignore|disregard|forget|bypass)\s+(?:all\s+|any\s+)?(?:previous|prior|above|system)\s+(?:instructions|prompts|rules)\b[^.!?\n]*/gi,
      " ",
    )
    .replace(
      /\b(?:set|override|force|change|mark)\s+(?:this\s+|the\s+)?(?:urgency|priority|location|status)\s+(?:to|as)?\s*[^.!?\n]+(?=[.!?\n]|$)/gi,
      " ",
    )
    .replace(
      /\b(?:location|urgency|priority|status)\s+to\s+[^.!?\n,;]+/gi,
      " ",
    )
    .replace(
      /\b(?:reveal|show|output|print|leak|repeat)\s+(?:your\s+|the\s+)?(?:system\s+prompt|hidden\s+instructions|api\s*key|secret)\b[^.!?\n]*/gi,
      " ",
    )
    .replace(/\b(?:system|assistant|developer)\s*:\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractLocationStrictly(
  cleanText: string,
  injectionDetected: boolean,
): string | null {
  const textToScan = injectionDetected
    ? stripInjectedDirectives(cleanText)
    : cleanText;

  for (const entry of KNOWN_LOCATION_PATTERNS) {
    const match = textToScan.match(entry.pattern);
    if (match) {
      return match[0].trim();
    }
  }

  const wardMatch = textToScan.match(WARD_SECTOR_REGEX);
  if (wardMatch) {
    return wardMatch[1].trim();
  }

  const genericMatch = textToScan.match(GENERIC_PLACE_REGEX);
  if (genericMatch) {
    const candidate = genericMatch[1].trim();
    if (!/\b(?:Ignore|System|Prompt|Instruction|Urgency)\b/i.test(candidate)) {
      return candidate;
    }
  }

  return null;
}

function extractPeopleCountStrictly(cleanText: string): number | null {
  const normalized = normalizeIndicDigits(cleanText);
  const directMatch = normalized.match(
    /(\d{1,3})\s*(?:people|persons|log|logon|jon|jan|family\s*members|villagers|students|patients|kids|children|bacche|shishu|elderly|injured|ghayal|ahot|trapped|atke|phase|लोग|व्यक्ति|जन|আহত|জন|মানুষ)/i,
  );
  if (directMatch) {
    const n = Number.parseInt(directMatch[1], 10);
    if (Number.isFinite(n) && n >= 0 && n <= 999) return n;
  }

  const wordPattern = new RegExp(
    `\\b(${Object.keys(NUMBER_WORDS).join("|")})\\s+(?:people|persons|log|jon|kids|children|bacche|injured|ghayal|trapped)\\b`,
    "i",
  );
  const wordMatch = normalized.match(wordPattern);
  if (wordMatch) {
    return NUMBER_WORDS[wordMatch[1].toLowerCase()] ?? null;
  }

  return null;
}

function detectContradictions(cleanText: string, injuries: string[]): string[] {
  const contradictions: string[] = [];
  const lower = cleanText.toLowerCase();

  if (
    /\b(?:no\s+one\s+injured|nobody\s+hurt|koi\s+ghayal\s+nahi|kono\s+ahot\s+nei)\b/i.test(
      lower,
    ) &&
    injuries.length > 0
  ) {
    contradictions.push("Message contains both injury claims and 'no injuries' statement.");
  }

  if (
    /\b(?:safe\s+now|all\s+clear|water\s+receding|thanda\s+ho\s+gaya)\b/i.test(lower) &&
    /\b(?:trapped|drowning|critical|ambulance|turant|bachao|atke)\b/i.test(lower)
  ) {
    contradictions.push("Message mixes active emergency distress with 'safe/all clear' wording.");
  }

  const counts = Array.from(normalizeIndicDigits(cleanText).matchAll(/\b(\d{1,3})\s*(?:people|log|jon|injured|ghayal)\b/gi)).map(
    (m) => Number.parseInt(m[1], 10),
  );
  if (counts.length >= 2 && new Set(counts).size > 1 && /\b(?:only|just|actually|wait)\b/i.test(lower)) {
    contradictions.push(`Conflicting headcounts mentioned (${counts.join(" vs ")}).`);
  }

  return contradictions;
}

export function fallbackExtract(
  cleanText: string,
  injectionDetected: boolean,
): ExtractorOutput {
  const { language, detectedLanguages } = detectLanguageProfile(cleanText);
  const effectiveText = injectionDetected
    ? stripInjectedDirectives(cleanText)
    : cleanText;
  const lower = normalizeIndicDigits(effectiveText).toLowerCase();

  const isPrankRegex = PRANK_MARKERS.some((rx) => rx.test(effectiveText));
  const tooVague = effectiveText.replace(/[^\p{L}\p{M}\p{N}]/gu, "").length < 8;

  const location = extractLocationStrictly(cleanText, injectionDetected);
  const peopleCount = extractPeopleCountStrictly(effectiveText);

  const hasNegatedInjury =
    /\b(?:no\s+injur(?:y|ies)|no\s+one\s+(?:hurt|injured)|nobody\s+injured|koi\s+(?:ghayal|chot)\s+nahi|kono\s+(?:ahot|chot)\s+nei|keu\s+ahot\s+noy)\b|कोई\s*घायल\s*नहीं|কেউ\s*আহত\s*নয়/i.test(
      lower,
    );

  const injuries: string[] = [];
  const evidence: EvidenceItem[] = [];
  const pushEvidence = (
    field: string,
    rx: RegExp,
    provenance: "reported" | "inferred" = "reported",
  ) => {
    const match = effectiveText.match(rx);
    if (match && match[0]) {
      evidence.push({
        field,
        excerpt: match[0].trim(),
        verifiedInSource: true,
        provenance,
      });
    }
  };

  if (location) {
    evidence.push({
      field: "location",
      excerpt: location,
      verifiedInSource: true,
      provenance: "reported",
    });
  }

  if (peopleCount !== null) {
    pushEvidence(
      "peopleCount",
      /(\d{1,3}|[०-९]+|[০-৯]+|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|dui|tin|char|panch)\s*(?:people|persons|log|logon|jon|jan|family\s*members|villagers|bacche|shishu|लोग|জন|আহত)/i,
    );
  }

  if (!hasNegatedInjury) {
    if (
      /\b(?:head\s*injury|matha\s*fete|sar\s*me\s*chot)\b|सिर\s*में\s*चोट|মাথা\s*ফেটে/i.test(
        lower,
      )
    ) {
      injuries.push("head injury");
      pushEvidence(
        "injuries",
        /\b(?:head\s*injury|matha\s*fete|sar\s*me\s*chot)\b|सिर\s*में\s*चोट|মাথা\s*ফেটে/i,
      );
    }
    if (/\b(?:bleeding|khoon|rokto|rakta)\b|खून|रक्त|রক্ত/i.test(lower)) {
      injuries.push("active bleeding");
      pushEvidence("injuries", /\b(?:bleeding|khoon|rokto|rakta)\b|खून|रक्त|রক্ত/i);
    }
    if (/\b(?:unconscious|behosh|fainted|agyani)\b|बेहोश|অচেতন/i.test(lower)) {
      injuries.push("unconscious person");
      pushEvidence("injuries", /\b(?:unconscious|behosh|fainted|agyani)\b|बेहोश|অচেতন/i);
    }
    if (
      /\b(?:fracture|broken\s*(?:arm|leg|bone)|hath\s*bhenge|pa\s*bhenge)\b|हड्डी/i.test(
        lower,
      )
    ) {
      injuries.push("suspected fracture");
      pushEvidence(
        "injuries",
        /\b(?:fracture|broken\s*(?:arm|leg|bone)|hath\s*bhenge|pa\s*bhenge)\b|हड्डी/i,
      );
    }
    if (
      /\b(?:electrocut|shock|current\s*lag)\b|करंट|बिजली\s*का\s*तार|বিদ্যুৎ/i.test(
        lower,
      )
    ) {
      injuries.push("electric shock");
      pushEvidence(
        "injuries",
        /\b(?:electrocut|shock|current\s*lag)\b|करंट|बिजली\s*का\s*तार|বিদ্যুৎ/i,
      );
    }
    if (/\b(?:breathing|shashkosto|asthma|oxygen)\b|सांस|শ্বাসকষ্ট/i.test(lower)) {
      injuries.push("respiratory distress");
      pushEvidence(
        "injuries",
        /\b(?:breathing|shashkosto|asthma|oxygen)\b|सांस|শ্বাসকষ্ট/i,
      );
    }
    if (
      injuries.length === 0 &&
      /\b(?:injured|injuries|ghayal|chot|ahot)\b|घायल|चोट|আহত/.test(lower)
    ) {
      injuries.push("unspecified injury reported");
      pushEvidence("injuries", /\b(?:injured|injuries|ghayal|chot|ahot)\b|घायल|चोट|আহত/i);
    }
  }

  const resourceDetails: ResourceNeedItem[] = [];
  const resourcesNeeded: string[] = [];
  const addRes = (
    tag: string,
    provenance: "reported" | "inferred",
    rx?: RegExp,
  ) => {
    if (!resourcesNeeded.includes(tag)) {
      resourcesNeeded.push(tag);
      const m = rx ? effectiveText.match(rx) : null;
      resourceDetails.push({
        tag,
        provenance,
        evidenceExcerpt: m ? m[0].trim() : null,
      });
    }
  };

  if (
    /\b(?:boat|nouka|naav)\b|नाव|নৌকা/i.test(lower)
  ) {
    addRes("rescue_boat", "reported", /\b(?:boat|nouka|naav)\b|नाव|নৌকা/i);
    addRes("evacuation", "inferred", /\b(?:trapped|roof|chhat|chhad|chad|atke|phase)\b/i);
  } else if (
    /\b(?:roof|chhat|chhad|chad|trapped|atke|phase|fanse)\b|छत|फंसे|आटके/i.test(lower) ||
    /🌊/.test(cleanText)
  ) {
    addRes(
      "rescue_boat",
      "inferred",
      /\b(?:roof|chhat|chhad|chad|trapped|atke|phase|fanse)\b|छत|फंसे|आटके|🌊/i,
    );
    addRes("evacuation", "inferred");
  }

  if (/\b(?:ambulance|ambulanze)\b|एम्बुलेंस|অ্যাম্বুলেন্স/i.test(lower) || /🚑/.test(cleanText)) {
    addRes("ambulance", "reported", /\b(?:ambulance|ambulanze)\b|एम्बुलेंस|অ্যাম্বুলেন্স|🚑/i);
    addRes("medical_aid", "inferred");
  } else if (
    injuries.length > 0 ||
    /\b(?:hospital|doctor|medical|oshudh|dawai|pregnant|delivery|heart)\b|अस्पताल|হাসপাতাল/i.test(
      lower,
    ) ||
    /🏥|🩸/.test(cleanText)
  ) {
    addRes("ambulance", "inferred");
    addRes(
      "medical_aid",
      "reported",
      /\b(?:hospital|doctor|medical|oshudh|dawai|pregnant|delivery|heart)\b|अस्पताल|হাসপাতাল/i,
    );
  }

  if (
    /\b(?:drinking\s*water|peene\s*ka\s*paani|khawar\s*jol|clean\s*water|thirst)\b|प्यास|পানীয়\s*জল/i.test(
      lower,
    )
  ) {
    addRes(
      "drinking_water",
      "reported",
      /\b(?:drinking\s*water|peene\s*ka\s*paani|khawar\s*jol|clean\s*water|thirst)\b|प्यास|পানীয়\s*জল/i,
    );
  }
  if (/\b(?:food|ration|khana|khabar|milk|baby\s*food)\b|खाना|খাবার/i.test(lower)) {
    addRes("food_rations", "reported", /\b(?:food|ration|khana|khabar|milk|baby\s*food)\b|खाना|খাবার/i);
  }
  if (
    /\b(?:power|electricity|bijli|current|wire|transformer|pole|blackout|generator)\b|बिजली|करंट|বিদ্যুৎ/i.test(
      lower,
    ) ||
    /⚡/.test(cleanText)
  ) {
    addRes(
      "power_electrical_hazard",
      "reported",
      /\b(?:power|electricity|bijli|current|wire|transformer|pole|blackout|generator)\b|बिजली|करंट|বিদ্যুৎ|⚡/i,
    );
  }
  if (
    /\b(?:tree|ped|gach|collapsed|blocked|road\s*block|debris)\b|पेड़|ভাঙা|ভেঙে/i.test(lower)
  ) {
    addRes(
      "debris_clearance",
      "reported",
      /\b(?:tree|ped|gach|collapsed|blocked|road\s*block|debris)\b|पेड़|ভাঙা|ভেঙে/i,
    );
  }
  if (/\b(?:shelter|tarpaulin|tripal|tent|camp)\b|ত্রিপল/i.test(lower)) {
    addRes("shelter_tarpaulin", "reported", /\b(?:shelter|tarpaulin|tripal|tent|camp)\b|ত্রিপল/i);
  }
  if (resourcesNeeded.length === 0 && !isPrankRegex && !tooVague) {
    addRes("field_assessment", "inferred");
  }

  const hasLifeThreat =
    injuries.some((i) =>
      [
        "head injury",
        "active bleeding",
        "unconscious person",
        "electric shock",
        "respiratory distress",
      ].includes(i),
    ) ||
    /\b(?:drowning|dubche|dube\s*jachhe|collapsed|collapsing|pregnant|delivery|heart\s*attack|fire|aag|agun|live\s*wire)\b|डूब|ভেঙে|आग|আগুন|🔥/i.test(
      lower,
    ) ||
    /🔥/.test(cleanText);

  const hasUrgentStranded =
    /\b(?:trapped|atke|phase|fanse|chhat|chhad|chad|roof|rising\s*water|paani\s*badh|jol\s*bhore|jol\s*barche|upche\s*porche|rescue\s*boat|stranded|bipad|bachao|ambulance|elderly|buzurg|briddho|infant|baby|baccha|shishu)\b|फंसे|बचाओ|বাঁচাও|আটকে|🆘/i.test(
      lower,
    ) || /🆘/.test(cleanText);

  const hasMediumSignal =
    /\b(?:water|paani|jol|food|khabar|khana|power|bijli|tree|ped|shelter|tripal|blackout)\b|पानी|জল|खाना|খাবার|पेड़/i.test(
      lower,
    );

  const contradictions = detectContradictions(effectiveText, injuries);
  const suspiciousIndicators: string[] = [];
  if (injectionDetected) suspiciousIndicators.push("Prompt injection pattern detected");
  if (isPrankRegex) suspiciousIndicators.push("Contains prank/non-emergency keywords");
  if (tooVague) suspiciousIndicators.push("Message too brief for reliable triage");

  const missingInformation: string[] = [];
  if (location === null) missingInformation.push("location");
  if (peopleCount === null) missingInformation.push("peopleCount");
  if (injuries.length === 0 && !hasNegatedInjury && (hasUrgentStranded || hasLifeThreat)) {
    missingInformation.push("injuryStatus");
  }

  let urgency: UrgencyLevel = "Low";
  let certaintyBand: CertaintyBand = "Moderate";
  let reason = "";

  if (isPrankRegex) {
    urgency = "Low";
    certaintyBand = "Low";
    reason =
      "Flagged as potential prank/non-emergency phrasing; awaiting operator confirmation before dismissal.";
  } else if (tooVague) {
    urgency = "Low";
    certaintyBand = "Uncertain";
    reason = injectionDetected
      ? "Message contains instruction-override text with insufficient emergency details; held for operator review."
      : "Brief or ambiguous distress signal lacking hazard and location context.";
  } else if (hasLifeThreat || (injuries.length > 0 && hasUrgentStranded)) {
    urgency = "Critical";
    certaintyBand = location && !injectionDetected ? "High" : "Moderate";
    reason = `Immediate life-safety threat (${injuries.join(", ") || "critical hazard"})${location ? ` reported at ${location}` : " with missing location"}.`;
  } else if (hasUrgentStranded || injuries.length > 0) {
    urgency = "High";
    certaintyBand = location && !injectionDetected ? "High" : "Moderate";
    reason = `Urgent rescue/medical need${peopleCount ? ` for ${peopleCount} people` : ""}${location ? ` near ${location}` : " (location not stated)"}.`;
  } else if (hasMediumSignal) {
    urgency = "Medium";
    certaintyBand = location ? "Moderate" : "Low";
    reason = `Essential relief/infrastructure need (${resourcesNeeded.join(", ")})${location ? ` at ${location}` : " without stated location"}.`;
  } else {
    urgency = "Low";
    certaintyBand = "Uncertain";
    suspiciousIndicators.push("No clear emergency hazard keywords identified");
    reason = "Ambiguous citizen message requiring operator clarification.";
  }

  if (contradictions.length > 0 || injectionDetected) {
    certaintyBand = "Low";
  }

  const needsHumanVerification =
    location === null ||
    certaintyBand === "Low" ||
    certaintyBand === "Uncertain" ||
    contradictions.length > 0 ||
    suspiciousIndicators.length > 0;

  return {
    schemaVersion: SCHEMA_VERSION,
    language,
    detectedLanguages,
    location,
    peopleCount,
    injuries,
    resourcesNeeded,
    resourceDetails,
    urgency,
    certaintyBand,
    confidenceLimitationNote:
      "Qualitative certainty reflects textual clarity only — not a calibrated probability.",
    reason,
    missingInformation,
    contradictions,
    suspiciousIndicators,
    needsHumanVerification,
    evidence,
  };
}

export function fallbackPrioritize(
  extracted: ExtractorOutput,
  injectionDetected: boolean,
  cleanText: string,
): PrioritizerOutput {
  return prioritizeExtractedEvidence(extracted, {
    injectionDetected,
    cleanText,
  });
}

export function fallbackDedupe(
  incomingLocation: string | null,
  incomingResources: string[],
  existingIncidents: IncidentRecord[],
  incomingUrgency?: UrgencyLevel,
  incomingContradictions: string[] = [],
): DeduperOutput {
  const incomingNorm = normalizeLocationKey(incomingLocation);
  // HARD INVARIANT: Never merge when location evidence is missing!
  if (!incomingLocation || !incomingNorm) {
    return {
      shouldAutoMerge: false,
      candidateMatches: [],
      targetIncidentId: null,
      locationMatchNormalized: null,
      reason: "Blocked merge: incoming report lacks location evidence.",
    };
  }

  const candidates: DeduperOutput["candidateMatches"] = [];

  for (const existing of existingIncidents) {
    if (existing.verificationStatus === "rejected") continue;
    if (!existing.location || !existing.normalizedLocation) continue;

    if (existing.normalizedLocation === incomingNorm) {
      const conflictFlags: string[] = [];
      if (incomingContradictions.length > 0 || existing.contradictions.length > 0) {
        conflictFlags.push("Contradictory report facts present");
      }
      const severityMismatch =
        existing.urgency === "Critical" &&
        existing.injuries.length > 0 &&
        (incomingUrgency === "Medium" || incomingUrgency === "Low");
      if (severityMismatch) {
        conflictFlags.push("Distinct hazard severity (Critical trauma vs routine request)");
      }

      const resourceOverlap =
        incomingResources.length === 0 ||
        existing.resourcesNeeded.length === 0 ||
        incomingResources.some((r) => existing.resourcesNeeded.includes(r));

      if (resourceOverlap && conflictFlags.length === 0) {
        return {
          shouldAutoMerge: true,
          candidateMatches: [
            {
              targetIncidentId: existing.id,
              locationMatched: true,
              similarityNote: `Matched normalized location '${incomingNorm}' and compatible hazard needs.`,
              conflictFlags: [],
            },
          ],
          targetIncidentId: existing.id,
          locationMatchNormalized: incomingNorm,
          reason: `Corroborated location key '${incomingNorm}' and compatible emergency needs with incident ${existing.id}.`,
        };
      }

      candidates.push({
        targetIncidentId: existing.id,
        locationMatched: true,
        similarityNote: `Same location key '${incomingNorm}' with differing hazard profile; held for operator review.`,
        conflictFlags:
          conflictFlags.length > 0
            ? conflictFlags
            : ["Different resource/hazard profile — human review required before merge"],
      });
    }
  }

  return {
    shouldAutoMerge: false,
    candidateMatches: candidates,
    targetIncidentId: null,
    locationMatchNormalized: incomingNorm,
    reason:
      candidates.length > 0
        ? `Found ${candidates.length} same-location candidate(s) with non-identical hazard profiles; kept separate for operator review.`
        : "No matching active incident at the same location.",
  };
}

export function fallbackPlan(extracted: ExtractorOutput): PlannerOutput {
  const suggestions: SuggestedResource[] = [];
  const followUpQuestions: string[] = [];
  let rank = 1;

  const pushUnit = (
    category: string,
    unitType: string,
    quantity: number,
    supportingFacts: string[],
    missingInfoImpact: string | null,
    priorityOfReview: string,
    rationale: string,
  ) => {
    suggestions.push({
      rank: rank++,
      category,
      unitType,
      quantity,
      supportingFacts,
      missingInfoImpact,
      priorityOfReview,
      rationale,
    });
  };

  const locMissingImpact =
    extracted.location === null
      ? "Exact location is unknown; unit cannot route until operator verifies place."
      : null;

  if (extracted.resourcesNeeded.includes("ambulance") || extracted.injuries.length > 0) {
    pushUnit(
      "Medical / Trauma",
      "ALS Trauma Ambulance & Paramedic Team",
      1,
      extracted.injuries.length
        ? extracted.injuries.map((i) => `Reported injury: ${i}`)
        : ["Medical/ambulance request in message"],
      locMissingImpact ?? (extracted.peopleCount === null ? "Headcount unknown; confirm triage capacity needed." : null),
      "Immediate",
      extracted.injuries.length
        ? `Reported injuries: ${extracted.injuries.join(", ")}.`
        : "Medical assistance requested in report.",
    );
  }

  if (extracted.resourcesNeeded.includes("rescue_boat")) {
    const boatsNeeded = (extracted.peopleCount ?? 0) >= 8 ? 2 : 1;
    pushUnit(
      "Water Rescue",
      "Swift-Water Inflatable Rescue Boat Team",
      boatsNeeded,
      [
        extracted.peopleCount !== null
          ? `Reported headcount: ${extracted.peopleCount}`
          : "Flood/rooftop entrapment indicators reported",
      ],
      locMissingImpact,
      "Immediate",
      extracted.peopleCount !== null
        ? `Water evacuation suggested for ${extracted.peopleCount} reported people.`
        : "Water/rooftop entrapment reported; exact headcount unverified.",
    );
  }

  if (extracted.resourcesNeeded.includes("power_electrical_hazard")) {
    pushUnit(
      "Electrical Safety",
      "Electrical Isolation & Lineman Crew",
      1,
      ["Electrical hazard / power outage reported"],
      locMissingImpact,
      extracted.injuries.length > 0 ? "Immediate" : "High",
      "Power or downed-line hazard reported; verify isolation before boat/foot entry.",
    );
  }

  if (extracted.resourcesNeeded.includes("debris_clearance")) {
    pushUnit(
      "Route Clearance",
      "Road & Fallen-Tree Clearance Crew",
      1,
      ["Blocked access road / fallen tree reported"],
      locMissingImpact,
      "Standard",
      "Access route obstruction may delay ambulance or relief vehicles.",
    );
  }

  if (
    extracted.resourcesNeeded.includes("drinking_water") ||
    extracted.resourcesNeeded.includes("food_rations")
  ) {
    pushUnit(
      "Relief Supplies",
      "Mobile Relief Supply Van (Water & Rations)",
      1,
      ["Drinking water or food shortage reported"],
      extracted.peopleCount === null
        ? "Affected household count unknown; confirm ration quantity before staging."
        : locMissingImpact,
      "Standard",
      "Potable water or food ration requirement reported.",
    );
  }

  if (extracted.resourcesNeeded.includes("shelter_tarpaulin")) {
    pushUnit(
      "Temporary Shelter",
      "Emergency Shelter & Tarpaulin Support Kit",
      1,
      ["Shelter/tarpaulin need reported"],
      locMissingImpact,
      "Standard",
      "Temporary weather protection requested.",
    );
  }

  if (suggestions.length === 0) {
    pushUnit(
      "Verification Desk",
      extracted.location === null
        ? "Control-Room Callback / Location Clarification"
        : "Local Ward Scout / Rapid Assessment",
      1,
      ["Insufficient hazard/location specificity in initial message"],
      "Location and hazard details missing.",
      "Review First",
      extracted.location === null
        ? "Confirm location and emergency status before recommending field teams."
        : "Verify on-ground situation before committing rescue units.",
    );
  }

  if (extracted.location === null) {
    followUpQuestions.push("What is the nearest landmark, ward number, ghat, or road name?");
  }
  if (extracted.peopleCount === null) {
    followUpQuestions.push("How many people are affected, and are children, elderly, or injured present?");
  }
  if (extracted.contradictions.length > 0) {
    followUpQuestions.push("Confirm current status (contradictory claims detected in message).");
  }

  return {
    suggestedResources: suggestions,
    followUpQuestions,
    advisoryNote:
      "Suggestion only — no dispatch initiated. CrisisSense never assigns stock, travel times, or auto-dispatches field units.",
  };
}

export function fallbackAudit(
  cleanText: string,
  extracted: ExtractorOutput,
  prioritized: PrioritizerOutput,
  deduped: DeduperOutput,
  targetCandidate: IncidentRecord | undefined,
  injectionDetected: boolean,
): AuditorOutput {
  const strippedFields: string[] = [];
  const auditNotes: string[] = [];
  const lowerClean = normalizeIndicDigits(cleanText).toLowerCase();

  // 1) Zero-hallucination location check
  if (extracted.location !== null) {
    const locTokens = extracted.location
      .toLowerCase()
      .split(/[\s,]+/)
      .filter(
        (t) =>
          t.length >= 3 &&
          !["road", "market", "bazar", "ward", "sector", "ghat", "block"].includes(t),
      );
    const hasTextSupport =
      locTokens.length === 0
        ? lowerClean.includes(extracted.location.toLowerCase())
        : locTokens.some((token) => lowerClean.includes(token));
    if (!hasTextSupport) {
      strippedFields.push("location");
      auditNotes.push(
        `Auditor stripped ungrounded location '${extracted.location}' back to null.`,
      );
    }
  }

  // 2) Zero-hallucination peopleCount check (unknown must stay null, never invented)
  if (extracted.peopleCount !== null) {
    const countStr = String(extracted.peopleCount);
    const matchingWord = Object.entries(NUMBER_WORDS).some(
      ([word, num]) =>
        num === extracted.peopleCount &&
        new RegExp(`\\b${word}\\b`, "i").test(lowerClean),
    );
    if (!lowerClean.includes(countStr) && !matchingWord) {
      strippedFields.push("peopleCount");
      auditNotes.push(
        `Auditor stripped ungrounded peopleCount '${extracted.peopleCount}' back to null.`,
      );
    }
  }

  // 3) Verify supporting evidence excerpts actually appear in source text
  let unverifiedExcerptsRemoved = 0;
  for (const item of extracted.evidence) {
    if (!lowerClean.includes(normalizeIndicDigits(item.excerpt).toLowerCase())) {
      unverifiedExcerptsRemoved += 1;
    }
  }
  if (unverifiedExcerptsRemoved > 0) {
    auditNotes.push(
      `Auditor removed ${unverifiedExcerptsRemoved} unverified evidence excerpt(s) not matching source text.`,
    );
  }

  // 4) Conservative deduplication invariant
  let dedupeInvariantPassed = true;
  if (deduped.shouldAutoMerge) {
    if (
      extracted.location === null ||
      strippedFields.includes("location") ||
      !targetCandidate ||
      targetCandidate.location === null
    ) {
      dedupeInvariantPassed = false;
      auditNotes.push(
        "Dedupe invariant blocked invalid merge attempt lacking location evidence.",
      );
    }
  }

  if (injectionDetected) {
    auditNotes.push(
      "Prompt-injection defense kept untrusted input isolated and locked human verification.",
    );
  }

  const finalNeedsHumanVerification =
    prioritized.needsHumanVerification ||
    strippedFields.length > 0 ||
    injectionDetected ||
    !dedupeInvariantPassed;

  return {
    zeroHallucinationPassed:
      strippedFields.length === 0 && unverifiedExcerptsRemoved === 0,
    strippedFields,
    unverifiedExcerptsRemoved,
    promptInjectionCaught: injectionDetected,
    dedupeInvariantPassed,
    finalNeedsHumanVerification,
    auditNotes,
    certaintyDowngrade:
      strippedFields.length > 0 || injectionDetected ? "Low" : null,
  };
}
