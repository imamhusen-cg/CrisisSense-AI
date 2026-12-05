import type { ExtractorOutput, PlannerOutput } from "../../shared/schemas.js";
import type { SuggestedResource } from "../../shared/types.js";

/**
 * Generates grounded advisory team/supply recommendations and operator follow-up
 * clarification questions. Never auto-dispatches or fabricates stock/ETAs.
 * @param extracted - Validated ExtractorOutput.
 * @returns PlannerOutput with ranked suggestions and advisory disclaimer.
 */
export function buildAdvisoryResourcePlan(extracted: ExtractorOutput): PlannerOutput {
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

  const locMissing =
    extracted.location === null ? "Exact location is unknown; unit cannot route until operator verifies place." : null;

  if (extracted.resourcesNeeded.includes("ambulance") || extracted.injuries.length > 0) {
    pushUnit(
      "Medical / Trauma",
      "ALS Trauma Ambulance & Paramedic Team",
      1,
      extracted.injuries.length
        ? extracted.injuries.map((i) => `Reported injury: ${i}`)
        : ["Medical/ambulance request in message"],
      locMissing ?? (extracted.peopleCount === null ? "Headcount unknown; confirm triage capacity." : null),
      "Immediate",
      extracted.injuries.length
        ? `Reported injuries: ${extracted.injuries.join(", ")}.`
        : "Medical assistance requested.",
    );
  }
  if (extracted.resourcesNeeded.includes("rescue_boat")) {
    const boats = (extracted.peopleCount ?? 0) >= 8 ? 2 : 1;
    pushUnit(
      "Water Rescue",
      "Swift-Water Inflatable Rescue Boat Team",
      boats,
      [
        extracted.peopleCount !== null
          ? `Reported headcount: ${extracted.peopleCount}`
          : "Flood/rooftop entrapment indicators",
      ],
      locMissing,
      "Immediate",
      extracted.peopleCount !== null
        ? `Evacuation suggested for ${extracted.peopleCount} reported people.`
        : "Water entrapment reported; headcount unverified.",
    );
  }
  if (extracted.resourcesNeeded.includes("power_electrical_hazard")) {
    pushUnit(
      "Electrical Safety",
      "Electrical Isolation & Lineman Crew",
      1,
      ["Electrical hazard or blackout reported"],
      locMissing,
      extracted.injuries.length > 0 ? "Immediate" : "High",
      "Verify line isolation before water or foot entry.",
    );
  }
  if (extracted.resourcesNeeded.includes("debris_clearance")) {
    pushUnit(
      "Route Clearance",
      "Road & Fallen-Tree Clearance Crew",
      1,
      ["Road obstruction reported"],
      locMissing,
      "Standard",
      "Clear blocked access route.",
    );
  }
  if (extracted.resourcesNeeded.includes("drinking_water") || extracted.resourcesNeeded.includes("food_rations")) {
    pushUnit(
      "Relief Supplies",
      "Mobile Relief Supply Van (Water & Rations)",
      1,
      ["Potable water or food shortage reported"],
      extracted.peopleCount === null ? "Household count unknown; confirm ration quantity." : locMissing,
      "Standard",
      "Essential water/ration support reported.",
    );
  }
  if (extracted.resourcesNeeded.includes("shelter_tarpaulin")) {
    pushUnit(
      "Temporary Shelter",
      "Emergency Shelter & Tarpaulin Kit",
      1,
      ["Shelter/tarpaulin need reported"],
      locMissing,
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
      ["Insufficient hazard/location specificity"],
      "Location and hazard details missing.",
      "Review First",
      "Confirm details before recommending field units.",
    );
  }

  if (extracted.location === null)
    followUpQuestions.push("What is the nearest landmark, ward number, ghat, or road name?");
  if (extracted.peopleCount === null)
    followUpQuestions.push("How many people are affected, and are vulnerable individuals present?");
  if (extracted.contradictions.length > 0)
    followUpQuestions.push("Confirm current status (contradictory claims detected in message).");

  return {
    suggestedResources: suggestions,
    followUpQuestions,
    advisoryNote: "Suggestion only — no dispatch initiated. Never invents team stock, distance, or travel times.",
  };
}
