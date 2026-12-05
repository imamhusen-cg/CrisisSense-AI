import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapPin, ShieldCheck, ShieldOff } from "lucide-react";
import { useEffect, useRef } from "react";
import type { IncidentRecord, UrgencyLevel } from "../../shared/types.ts";

interface VerifiedMapViewProps {
  incidents: IncidentRecord[];
  onReviewInVerification: () => void;
  onEditIncident: (inc: IncidentRecord) => void;
}

const PIN_COLOR: Record<UrgencyLevel, string> = {
  Critical: "#F87171",
  High: "#FB923C",
  Medium: "#FACC15",
  Low: "#34D399",
};

function getExclusionReason(inc: IncidentRecord): string {
  if (inc.verificationStatus === "rejected") return "Rejected";
  if (inc.location === null) return "Location missing (null)";
  if (inc.verificationStatus !== "verified") return "Awaiting operator verification";
  return "Unmapped text (pin sector to plot)";
}

/**
 * Interactive Leaflet OpenStreetMap panel strictly plotting ONLY operator-verified
 * incidents with confirmed coordinates.
 * @param props - VerifiedMapViewProps.
 */
export function VerifiedMapView({ incidents, onReviewInVerification, onEditIncident }: VerifiedMapViewProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);

  const verifiedPins = incidents.filter(
    (inc) =>
      inc.locationVerified === true &&
      inc.verificationStatus === "verified" &&
      inc.coordinates !== null &&
      (inc.locationSource === "gazetteer_verified" || inc.locationSource === "operator_pinned"),
  );
  const excluded = incidents.filter((inc) => !verifiedPins.some((v) => v.id === inc.id));

  useEffect(() => {
    if (!mapRef.current || instanceRef.current) return;
    const map = L.map(mapRef.current, { center: [22.055, 88.08], zoom: 11, zoomControl: true });
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}", {
      attribution: "Tiles &copy; Esri &mdash; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);
    const group = L.layerGroup().addTo(map);
    instanceRef.current = map;
    groupRef.current = group;
    return () => {
      map.remove();
      instanceRef.current = null;
      groupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    group.clearLayers();
    for (const inc of verifiedPins) {
      if (!inc.coordinates) continue;
      const marker = L.circleMarker([inc.coordinates.lat, inc.coordinates.lng], {
        radius: 9,
        color: "#0B1020",
        weight: 2,
        fillColor: PIN_COLOR[inc.urgency],
        fillOpacity: 0.92,
      });
      const popupEl = document.createElement("div");
      popupEl.style.color = "#0B1020";
      popupEl.style.fontSize = "12px";
      popupEl.style.maxWidth = "220px";
      const demoTag = inc.isSyntheticDemo ? "Synthetic Demo" : "Verified";
      const title = document.createElement("div");
      title.style.fontWeight = "700";
      title.textContent = `${inc.id} · ${inc.urgency} (${demoTag})`;
      popupEl.appendChild(title);
      const sec = document.createElement("div");
      sec.textContent = `${inc.coordinates.sector} (${inc.locationSource})`;
      popupEl.appendChild(sec);
      const msg = document.createElement("div");
      msg.style.marginTop = "4px";
      msg.textContent = inc.maskedMessage;
      popupEl.appendChild(msg);
      marker.bindPopup(popupEl);
      marker.addTo(group);
    }
  }, [verifiedPins]);

  return (
    <section aria-label="Verified Incident Map" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
        <div>
          <h1 className="text-base font-semibold text-[#F4F7FC]">Verified Incident Map (Leaflet + OpenStreetMap)</h1>
          <p className="text-xs text-[#A7B4C8]">
            Plots ONLY operator-verified incidents with trusted coordinates. AI-inferred or missing locations are never
            plotted.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#34D399]/40 bg-[#34D399]/10 px-2.5 py-1 text-xs font-medium text-[#34D399]">
          <ShieldCheck className="h-3.5 w-3.5" /> Verified-Only Gate Active ({verifiedPins.length} plotted)
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="relative overflow-hidden rounded-xl border border-[#2B3950] bg-[#151F33] p-3 xl:col-span-2">
          <div ref={mapRef} className="h-[420px] w-full rounded-lg border border-[#2B3950]" />
          {verifiedPins.length === 0 && (
            <div className="pointer-events-none absolute inset-3 flex items-center justify-center">
              <div className="pointer-events-auto max-w-sm rounded-xl border border-[#2B3950] bg-[#0B1020]/95 p-4 text-center shadow-lg">
                <MapPin className="mx-auto h-6 w-6 text-[#A7B4C8]" />
                <p className="mt-2 text-xs font-semibold text-[#F4F7FC]">No Verified Coordinates Plotted Yet</p>
                <p className="mt-1 text-[11px] text-[#A7B4C8]">
                  Confirm or pin a located report in the Human Verification Center to plot it.
                </p>
                <button
                  type="button"
                  onClick={onReviewInVerification}
                  className="mt-3 rounded-md bg-[#38BDF8] px-3 py-1.5 text-xs font-semibold text-[#0B1020]"
                >
                  Open Verification Center
                </button>
              </div>
            </div>
          )}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A7B4C8]">
            <div className="flex flex-wrap gap-3">
              {(["Critical", "High", "Medium", "Low"] as const).map((lvl) => (
                <span key={lvl} className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PIN_COLOR[lvl] }} />
                  {lvl}
                </span>
              ))}
            </div>
            <span>OSM tiles subject to network availability</span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 rounded-xl border border-[#2B3950] bg-[#151F33] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F7FC]">
            <ShieldOff className="h-4 w-4 text-[#FB923C]" />
            <span>Excluded From Map ({excluded.length})</span>
          </div>
          <p className="text-[11px] text-[#A7B4C8]">
            Reports missing locations, pending verification, or unmapped landmarks never appear on the map.
          </p>
          <div className="flex max-h-[380px] flex-col gap-2 overflow-y-auto pr-1">
            {excluded.length === 0 && (
              <p className="rounded border border-[#2B3950] bg-[#0B1020] py-6 text-center text-xs text-[#A7B4C8]">
                No excluded reports.
              </p>
            )}
            {excluded.map((inc) => (
              <div key={inc.id} className="rounded-lg border border-[#2B3950] bg-[#0B1020] p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[#F4F7FC]">
                    {inc.id} · {inc.urgency}
                  </span>
                  <span className="rounded bg-[#1C2940] px-1.5 py-0.5 text-[10px] text-[#FACC15]">
                    {getExclusionReason(inc)}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[#A7B4C8]">{inc.maskedMessage}</p>
                {inc.verificationStatus !== "rejected" && (
                  <button
                    type="button"
                    onClick={() => onEditIncident(inc)}
                    className="mt-2 rounded border border-[#2B3950] bg-[#151F33] px-2 py-1 text-[11px] text-[#38BDF8] hover:border-[#38BDF8]"
                  >
                    Verify / Pin Sector
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
