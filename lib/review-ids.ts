// Small input helpers for the review routes, with no imports so tests can load them.

/** A finding's id in the API: "<report uuid>.<position>". */
export const findingId = (reportId: string, position: number) => `${reportId}.${position}`;

export function parseFindingId(id: string): { reportId: string; position: number } | null {
  const match = /^([0-9a-f-]{36})\.(\d{1,4})$/i.exec(id);
  return match ? { reportId: match[1], position: Number(match[2]) } : null;
}

/** A string field: "" when missing, null when longer than max (the caller answers 400). */
export const text = (value: unknown, max: number): string | null =>
  value === undefined || value === null ? "" : typeof value === "string" && value.length <= max ? value : null;
