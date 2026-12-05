import type { EvidenceItem, ResourceNeedItem } from "../../shared/types.js";
import { INJURY_RULES } from "./ruleDictionaries.js";

/**
 * Extracts injury descriptors and explicit negative assertions grounded in text.
 */
export function extractInjuries(effectiveText: string, lower: string, evidence: EvidenceItem[]) {
  const negated =
    /\b(?:no\s+injur(?:y|ies)|no\s+one\s+(?:hurt|injured)|nobody\s+injured|koi\s+(?:ghayal|chot)\s+nahi|kono\s+(?:ahot|chot)\s+nei|keu\s+ahot\s+noy)\b|कोई\s*घायल\s*नहीं|কেউ\s*আহত\s*নয়/i.test(
      lower,
    );
  if (negated) return { injuries: [] as string[], negated: true };

  const injuries: string[] = [];
  for (const rule of INJURY_RULES) {
    const m = effectiveText.match(rule.regex);
    if (m) {
      injuries.push(rule.label);
      evidence.push({ field: "injuries", excerpt: m[0].trim(), verifiedInSource: true, provenance: "reported" });
    }
  }
  if (injuries.length === 0) {
    const gen = effectiveText.match(/\b(?:injured|injuries|ghayal|chot|ahot)\b|घायल|चोट|আহত/i);
    if (gen) {
      injuries.push("unspecified injury reported");
      evidence.push({ field: "injuries", excerpt: gen[0].trim(), verifiedInSource: true, provenance: "reported" });
    }
  }
  return { injuries, negated: false };
}

/**
 * Extracts reported and safely inferred relief resources with source provenance tags.
 */
export function extractResources(
  effectiveText: string,
  cleanText: string,
  lower: string,
  injuries: string[],
  isPrank: boolean,
  tooVague: boolean,
) {
  const resourceDetails: ResourceNeedItem[] = [];
  const resourcesNeeded: string[] = [];
  const add = (tag: string, provenance: "reported" | "inferred", rx?: RegExp) => {
    if (resourcesNeeded.includes(tag)) return;
    resourcesNeeded.push(tag);
    const m = rx ? effectiveText.match(rx) : null;
    resourceDetails.push({ tag, provenance, evidenceExcerpt: m ? m[0].trim() : null });
  };

  if (/\b(?:boat|nouka|naav)\b|नाव|নৌকা/i.test(lower)) {
    add("rescue_boat", "reported", /\b(?:boat|nouka|naav)\b|नाव|নৌকা/i);
    add("evacuation", "inferred");
  } else if (/\b(?:roof|chhat|chhad|chad|trapped|atke|phase|fanse)\b|छत|फंसे|आटके/i.test(lower) || /🌊/.test(cleanText)) {
    add("rescue_boat", "inferred");
    add("evacuation", "inferred");
  }
  if (/\b(?:ambulance|ambulanze)\b|एम्बुलेंस|অ্যাম্বুলেন্স/i.test(lower) || /🚑/.test(cleanText)) {
    add("ambulance", "reported", /\b(?:ambulance|ambulanze)\b|एम्बुलेंस|অ্যাম্বুলেন্স|🚑/i);
    add("medical_aid", "inferred");
  } else if (
    injuries.length > 0 ||
    /\b(?:hospital|doctor|medical|oshudh|dawai|pregnant|delivery|heart)\b|अस्पताल|হাসপাতাল/i.test(lower)
  ) {
    add("ambulance", "inferred");
    add("medical_aid", "reported");
  }
  if (/\b(?:drinking\s*water|peene\s*ka\s*paani|khawar\s*jol|clean\s*water|thirst)\b|प्यास|পানীয়\s*জল/i.test(lower))
    add("drinking_water", "reported");
  if (/\b(?:food|ration|khana|khabar|milk|baby\s*food)\b|खाना|খাবার/i.test(lower)) add("food_rations", "reported");
  if (
    /\b(?:power|electricity|bijli|current|wire|transformer|pole|blackout|generator)\b|बिजली|करंट|বিদ্যুৎ/i.test(lower) ||
    /⚡/.test(cleanText)
  )
    add("power_electrical_hazard", "reported");
  if (/\b(?:tree|ped|gach|collapsed|blocked|road\s*block|debris)\b|पेड़|ভাঙা|ভেঙে/i.test(lower))
    add("debris_clearance", "reported");
  if (/\b(?:shelter|tarpaulin|tripal|tent|camp)\b|ত্রিপল/i.test(lower)) add("shelter_tarpaulin", "reported");
  if (resourcesNeeded.length === 0 && !isPrank && !tooVague) add("field_assessment", "inferred");

  return { resourcesNeeded, resourceDetails };
}
