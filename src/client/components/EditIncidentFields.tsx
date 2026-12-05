import type { UrgencyLevel } from "../../shared/types.ts";

interface EditIncidentFieldsProps {
  sectors: Array<{ canonicalKey: string; sector: string }>;
  sectorKey: string;
  onSectorKeyChange: (val: string) => void;
  location: string;
  onLocationChange: (val: string) => void;
  urgency: UrgencyLevel;
  onUrgencyChange: (val: UrgencyLevel) => void;
  peopleCount: string;
  onPeopleCountChange: (val: string) => void;
  injuriesText: string;
  onInjuriesTextChange: (val: string) => void;
  resourcesText: string;
  onResourcesTextChange: (val: string) => void;
  operatorNote: string;
  onOperatorNoteChange: (val: string) => void;
}

/**
 * Form field group inside EditIncidentModal allowing sector pinning and entity verification.
 * @param props - EditIncidentFieldsProps.
 */
export function EditIncidentFields(props: EditIncidentFieldsProps) {
  return (
    <>
      <div>
        <label htmlFor="edit-sector-select" className="mb-1 block text-xs font-medium text-[#A7B4C8]">
          Verify & Pin Known Sector (for Verified Map)
        </label>
        <select
          id="edit-sector-select"
          value={props.sectorKey}
          onChange={(e) => props.onSectorKeyChange(e.target.value)}
          className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
        >
          <option value="">Verify reported location text / keep unmapped</option>
          {props.sectors.map((s) => (
            <option key={s.canonicalKey} value={s.canonicalKey}>
              {s.sector}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="edit-location-input" className="mb-1 block text-xs font-medium text-[#A7B4C8]">
            Reported / Verified Location
          </label>
          <input
            id="edit-location-input"
            type="text"
            value={props.location}
            onChange={(e) => props.onLocationChange(e.target.value)}
            placeholder="Leave blank if unknown"
            className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
          />
        </div>
        <div>
          <label htmlFor="edit-urgency-select" className="mb-1 block text-xs font-medium text-[#A7B4C8]">
            Operator Urgency
          </label>
          <select
            id="edit-urgency-select"
            value={props.urgency}
            onChange={(e) => props.onUrgencyChange(e.target.value as UrgencyLevel)}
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
          <label htmlFor="edit-people-input" className="mb-1 block text-xs font-medium text-[#A7B4C8]">
            People Count (blank = unknown)
          </label>
          <input
            id="edit-people-input"
            type="number"
            min={0}
            value={props.peopleCount}
            onChange={(e) => props.onPeopleCountChange(e.target.value)}
            placeholder="Unknown"
            className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
          />
        </div>
        <div>
          <label htmlFor="edit-injuries-input" className="mb-1 block text-xs font-medium text-[#A7B4C8]">
            Injuries (comma separated)
          </label>
          <input
            id="edit-injuries-input"
            type="text"
            value={props.injuriesText}
            onChange={(e) => props.onInjuriesTextChange(e.target.value)}
            className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
          />
        </div>
      </div>

      <div>
        <label htmlFor="edit-resources-input" className="mb-1 block text-xs font-medium text-[#A7B4C8]">
          Resources Needed (comma separated)
        </label>
        <input
          id="edit-resources-input"
          type="text"
          value={props.resourcesText}
          onChange={(e) => props.onResourcesTextChange(e.target.value)}
          className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
        />
      </div>

      <div>
        <label htmlFor="edit-note-input" className="mb-1 block text-xs font-medium text-[#A7B4C8]">
          Verification Note
        </label>
        <input
          id="edit-note-input"
          type="text"
          value={props.operatorNote}
          onChange={(e) => props.onOperatorNoteChange(e.target.value)}
          placeholder="e.g., Confirmed sector via operator callback"
          className="w-full rounded-md border border-[#2B3950] bg-[#0B1020] px-3 py-2 text-xs text-[#F4F7FC]"
        />
      </div>
    </>
  );
}
