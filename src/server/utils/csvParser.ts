export interface ParsedCsvRow {
  rowNumber: number;
  message: string;
  channel: string;
}

export interface CsvParseError {
  rowNumber: number;
  error: string;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes && ch === '"' && line[i + 1] === '"') {
      current += '"';
      i += 1;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

/**
 * Parses and validates an uploaded CSV string requiring a `message` column.
 * @param csvText - Raw CSV file text (max 50 data rows processed).
 * @returns Valid parsed rows alongside row-level validation errors.
 */
export function parseCsvRows(csvText: string): {
  rows: ParsedCsvRow[];
  parseErrors: CsvParseError[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      rows: [],
      parseErrors: [{ rowNumber: 1, error: "CSV must contain header row and at least one message row." }],
    };
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const msgIdx = headers.indexOf("message");
  const channelIdx = headers.indexOf("channel");

  if (msgIdx < 0) {
    return {
      rows: [],
      parseErrors: [
        {
          rowNumber: 1,
          error: "Unsupported CSV schema: required column 'message' not found in header.",
        },
      ],
    };
  }

  const rows: ParsedCsvRow[] = [];
  const parseErrors: CsvParseError[] = [];

  for (let i = 1; i < lines.length && i <= 50; i++) {
    const cols = splitCsvLine(lines[i]);
    const msg = cols[msgIdx] ?? "";
    if (!msg || msg.length > 2000) {
      parseErrors.push({
        rowNumber: i + 1,
        error: msg ? "Message exceeds 2000 characters" : "Empty message field",
      });
      continue;
    }
    const channel = channelIdx >= 0 && cols[channelIdx] ? cols[channelIdx] : "csv_import";
    rows.push({ rowNumber: i + 1, message: msg, channel });
  }

  return { rows, parseErrors };
}
