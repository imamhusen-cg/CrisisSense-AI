import type { GeoCoordinate } from "../../shared/schemas.js";

interface GazetteerEntry {
  canonicalKey: string;
  sector: string;
  aliases: string[];
  lat: number;
  lng: number;
  xPct: number;
  yPct: number;
}

/**
 * Verified coastal Bengal / Haldia sector coordinates used strictly for:
 * 1) Normalizing explicitly extracted locations for deduplication.
 * 2) Plotting ONLY verified reports whose extracted location resolves to a real sector.
 *
 * IMPORTANT: Never used to infer or hallucinate a location when none was extracted.
 */
const HALDIA_GAZETTEER: GazetteerEntry[] = [
  {
    canonicalKey: "durgachak",
    sector: "Durgachak Sector, Haldia",
    aliases: [
      "durgachak",
      "durgachak market",
      "durgachak bazar",
      "durgachak colony",
      "durgachak more",
      "durgachak station",
      "दुर्गाचक",
      "দুর্গাচক",
    ],
    lat: 22.0667,
    lng: 88.1333,
    xPct: 68,
    yPct: 38,
  },
  {
    canonicalKey: "haldia_township",
    sector: "Haldia Township / Ward 12",
    aliases: [
      "haldia township",
      "township",
      "ward 12",
      "haldia ward 12",
      "ranichak",
      "kshudiram nagar",
      "हल्दिया टाउनशिप",
      "হলদিয়া টাউনশিপ",
    ],
    lat: 22.0257,
    lng: 88.0583,
    xPct: 38,
    yPct: 54,
  },
  {
    canonicalKey: "haldia_hospital_road",
    sector: "Haldia Sub-Divisional Hospital Rd",
    aliases: [
      "haldia hospital road",
      "hospital road",
      "hospital more",
      "haldia hospital",
      "sd hospital",
      "अस्पताल रोड",
      "হাসপাতাল রোড",
    ],
    lat: 22.0412,
    lng: 88.0815,
    xPct: 48,
    yPct: 47,
  },
  {
    canonicalKey: "chiranjibpur",
    sector: "Chiranjibpur / Port Dock Gate",
    aliases: [
      "chiranjibpur",
      "haldia dock",
      "port gate",
      "dock complex",
      "oil jetty",
      "चिरंजीबपुर",
      "চিরঞ্জীবপুর",
    ],
    lat: 22.0185,
    lng: 88.0882,
    xPct: 54,
    yPct: 69,
  },
  {
    canonicalKey: "city_centre_haldia",
    sector: "City Centre / Debhog",
    aliases: [
      "city centre",
      "city center",
      "debhog",
      "haldia municipality",
      "manjushree",
      "सिटी सेंटर",
      "সিটি সেন্টার",
    ],
    lat: 22.0544,
    lng: 88.1062,
    xPct: 58,
    yPct: 42,
  },
  {
    canonicalKey: "sutahata",
    sector: "Sutahata Block & Bridge",
    aliases: [
      "sutahata",
      "sutahata bazar",
      "sutahata bridge",
      "bhabanipur",
      "सुताहाटा",
      "সুতাহাটা",
    ],
    lat: 22.1045,
    lng: 88.1142,
    xPct: 62,
    yPct: 22,
  },
  {
    canonicalKey: "mahishadal",
    sector: "Mahishadal / Geonkhali Ghat",
    aliases: [
      "mahishadal",
      "geonkhali",
      "geonkhali ferry",
      "geonkhali ghat",
      "गेओंखाली",
      "গেঁওখালি",
    ],
    lat: 22.1812,
    lng: 87.9912,
    xPct: 21,
    yPct: 25,
  },
  {
    canonicalKey: "nandigram",
    sector: "Nandigram Riverbank Sector",
    aliases: [
      "nandigram",
      "nandigram bazar",
      "tekhlai",
      "reyapara",
      "नंदीग्राम",
      "নন্দীগ্রাম",
    ],
    lat: 21.9995,
    lng: 87.9885,
    xPct: 19,
    yPct: 76,
  },
  {
    canonicalKey: "kukrahati",
    sector: "Kukrahati Ferry Crossing",
    aliases: ["kukrahati", "kukrahati ghat", "kukrahati jetty"],
    lat: 22.1541,
    lng: 88.1642,
    xPct: 81,
    yPct: 19,
  },
  {
    canonicalKey: "balughata",
    sector: "Balughata Coastal Embankment",
    aliases: ["balughata", "balughata ghat", "balughata embankment"],
    lat: 22.0112,
    lng: 88.0422,
    xPct: 31,
    yPct: 66,
  },
];

export const SECTOR_OPTIONS = HALDIA_GAZETTEER.map((entry) => ({
  canonicalKey: entry.canonicalKey,
  sector: entry.sector,
}));

export function normalizeLocationKey(location: string | null): string | null {
  if (!location || !location.trim()) return null;
  const lower = location
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!lower) return null;

  for (const entry of HALDIA_GAZETTEER) {
    for (const alias of entry.aliases) {
      if (lower.includes(alias)) {
        return entry.canonicalKey;
      }
    }
  }

  // Fallback normalized token without common filler words for non-gazetteer places
  const stripped = lower
    .replace(/\b(?:near|at|in|ke paas|er kache|market|bazar|road|rd|ward)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return stripped || lower;
}

export function resolveGazetteerCoordinates(
  location: string | null,
): GeoCoordinate | null {
  if (!location || !location.trim()) return null;
  const lower = location.toLowerCase();

  for (const entry of HALDIA_GAZETTEER) {
    if (
      entry.sector.toLowerCase() === lower.trim() ||
      entry.aliases.some((alias) => lower.includes(alias))
    ) {
      return {
        sector: entry.sector,
        lat: entry.lat,
        lng: entry.lng,
        xPct: entry.xPct,
        yPct: entry.yPct,
      };
    }
  }
  return null;
}
