import { clamp01 } from "../estimation.js";

export interface ParsedVisionItem {
  menuItemId: string;
  fillFraction: number;
  edibleFraction: number;
  confidence: number;
  note: string;
}

export interface ParsedVision {
  items: ParsedVisionItem[];
  notes: string;
  overallConfidence: number;
}

export class VisionParseError extends Error {
  readonly code = "invalid_response";
  constructor(message: string) {
    super(message);
    this.name = "VisionParseError";
  }
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = (fenced ? fenced[1] : trimmed).trim();
  try {
    return JSON.parse(body) as unknown;
  } catch {
    const start = body.indexOf("{");
    const end = body.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(body.slice(start, end + 1)) as unknown;
      } catch {
        throw new VisionParseError("Vision response was not JSON.");
      }
    }
    throw new VisionParseError("Vision response was not JSON.");
  }
}

export function parseVisionResult(raw: unknown, allowedIds: readonly string[]): ParsedVision {
  if (!raw || typeof raw !== "object") {
    throw new VisionParseError("Vision response was not an object.");
  }
  const record = raw as Record<string, unknown>;
  if (!Array.isArray(record.items)) {
    throw new VisionParseError("Vision response did not include items.");
  }
  const allowed = new Set(allowedIds);
  const best = new Map<string, ParsedVisionItem>();
  for (const entry of record.items) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as Record<string, unknown>;
    const menuItemId = typeof row.menuItemId === "string" ? row.menuItemId : "";
    if (!allowed.has(menuItemId)) continue;
    const fill = numberOrNull(row.fillFraction);
    const edible = numberOrNull(row.edibleFraction);
    const confidence = numberOrNull(row.confidence);
    if (fill === null || edible === null || confidence === null) continue;
    const item: ParsedVisionItem = {
      menuItemId,
      fillFraction: clamp01(fill),
      edibleFraction: clamp01(edible),
      confidence: clamp01(confidence),
      note: typeof row.note === "string" ? row.note.slice(0, 280) : "",
    };
    const existing = best.get(menuItemId);
    if (!existing || item.confidence >= existing.confidence) best.set(menuItemId, item);
  }
  const items = [...best.values()];
  const overall = numberOrNull(record.overallConfidence);
  const fallback =
    items.length === 0 ? 0 : items.reduce((sum, item) => sum + item.confidence, 0) / items.length;
  return {
    items,
    notes: typeof record.notes === "string" ? record.notes.slice(0, 500) : "",
    overallConfidence: overall === null ? fallback : clamp01(overall),
  };
}
