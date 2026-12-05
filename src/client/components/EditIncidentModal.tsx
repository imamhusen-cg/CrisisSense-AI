import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { UiStrings } from "../../shared/i18n.ts";
import type { IncidentRecord, UrgencyLevel } from "../../shared/schemas.ts";

interface EditIncidentModalProps {
  t: UiStrings;
  incident: IncidentRecord | null;
  sectors: Array<{ canonicalKey: string; sector: string }>;
  onClose: () => void;
  onSave: (
    incident: IncidentRecord,
    updates: {
      location: string | null;
      sectorKey: string | null;
      peopleCount: number | null;
      injuries: string[];
      resourcesNeeded: string[];
      urgency: UrgencyLevel;
      operatorNote: string | null;
    },
  ) => void;
}

export function EditIncidentModal({
  t,
  incident,
  sectors,
  onClose,
  onSave,
}: EditIncidentModalProps) {
  const [location, setLocation] = useState("");
  const [sectorKey, setSectorKey] = useState("");
  const [peopleCount, setPeopleCount] = useState("");
  const [injuriesText, setInjuriesText] = useState("");
  const [resourcesText, setResourcesText] = useState("");
  const [urgency, setUrgency] = useState<UrgencyLevel>("High");
  const [operatorNote, setOperatorNote] = useState("");

  useEffect(() => {
    if (!incident) return;
    setLocation(incident.location ?? "");
    setSectorKey("");
    setPeopleCount(
      incident.peopleCount !== null ? String(incident.peopleCount) : "",
    );
    setInjuriesText(incident.injuries.join(", "));
    setResourcesText(incident.resourcesNeeded.join(", "));
    setUrgency(incident.urgency);
    setOperatorNote(incident.operatorNote ?? "");
  }, [incident]);

  useEffect(() => {
    if (!incident) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [incident, onClose]);

  if (!incident) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPeople =
      peopleCount.trim() === ""
        ? null
        : Math.max(0, Number.parseInt(peopleCount, 10) || 0);
    onSave(incident, {
      location: location.trim() || null,
      sectorKey: sectorKey || null,
      peopleCount: parsedPeople,
      injuries: injuriesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      resourcesNeeded: resourcesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      urgency,
      operatorNote: operatorNote.trim() || null,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-incident-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#2B3950] bg-[#151F33] p-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#2B3950] pb-3">
          <h2 id="edit-incident-title" className="text-sm font-semibold text-[#F4F7FC]">
            Operator Field Edit & Verification ·{" "}
            <span className="font-mono text-[#38BDF8]">{incident.id}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel edit"
            className="rounded p-1 text-[#A7B4C8] hover:bg-[#1C2940] hover:text-[#F4F7FC]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <p className="mt-3 rounded-lg border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#A7B4C8]">
          Original report: <span className="text-[#F4F7FC]">{incident.maskedMessage}</span>
        </p>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
          <div>
            <label
              htmlFor="edit-sector-select"
              className="mb-1 block text-xs font-medium text-[#A7B4C8]"
            >
              Verify & Pin Known Sector (for Verified Map)
            </label>
            <select
              id="edit-sector-select"
              value={sectorKey}
              onChange={(e) => setSectorKey(e.target.value)}
              className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
            >
              <option value="">Verify reported location text / keep unmapped</option>
              {sectors.map((s) => (
                <option key={s.canonicalKey} value={s.canonicalKey}>
                  {s.sector}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-location-input"
                className="mb-1 block text-xs font-medium text-[#A7B4C8]"
              >
                Reported / Verified Location
              </label>
              <input
                id="edit-location-input"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Leave blank if unknown"
                className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-urgency-select"
                className="mb-1 block text-xs font-medium text-[#A7B4C8]"
              >
                Operator Urgency
              </label>
              <select
                id="edit-urgency-select"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-people-input"
                className="mb-1 block text-xs font-medium text-[#A7B4C8]"
              >
                People Count (blank = unknown)
              </label>
              <input
                id="edit-people-input"
                type="number"
                min={0}
                value={peopleCount}
                onChange={(e) => setPeopleCount(e.target.value)}
                placeholder="Unknown"
                className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-injuries-input"
                className="mb-1 block text-xs font-medium text-[#A7B4C8]"
              >
                Injuries (comma separated)
              </label>
              <input
                id="edit-injuries-input"
                type="text"
                value={injuriesText}
                onChange={(e) => setInjuriesText(e.target.value)}
                className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-resources-input"
              className="mb-1 block text-xs font-medium text-[#A7B4C8]"
            >
              Resources Needed (comma separated)
            </label>
            <input
              id="edit-resources-input"
              type="text"
              value={resourcesText}
              onChange={(e) => setResourcesText(e.target.value)}
              className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
            />
          </div>

          <div>
            <label
              htmlFor="edit-note-input"
              className="mb-1 block text-xs font-medium text-[#A7B4C8]"
            >
              Verification Note
            </label>
            <input
              id="edit-note-input"
              type="text"
              value={operatorNote}
              onChange={(e) => setOperatorNote(e.target.value)}
              placeholder="e.g., Confirmed sector via operator callback"
              className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
            />
          </div>

          <div className="mt-2 flex justify-end gap-2 border-t border-[#2B3950] pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#2B3950] bg-[#1C2940] px-3 py-1.5 text-xs font-medium text-[#A7B4C8] hover:text-[#F4F7FC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#34D399] px-3.5 py-1.5 text-xs font-semibold text-[#0B1020] hover:bg-[#6EE7B7]"
            >
              Save & {t.confirmAction}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
