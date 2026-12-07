import { mean } from "./estimation";
import type { ParsedVision } from "./vision/parse";
import type { MenuItem, TrayLine, TrayRecord, TraySource } from "../types";

export const WEIGHT_METHOD =
  "Each line is a fill fraction times the standard portion weight from the menu. Edible weight is that result times the edible share of what is left. Peel, core, and packaging stay in the inedible share. The reading estimates the fractions. It does not estimate ounces.";

export function makeId(prefix: string): string {
  const time = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${time}-${rand}`;
}

export function trayFromVision(input: {
  result: ParsedVision;
  menu: MenuItem[];
  serviceDate: string;
  source: TraySource;
  provider: TrayRecord["provider"];
  imageId: string | null;
  photoDataUrl: string | null;
  sample: boolean;
}): TrayRecord {
  const lines: TrayLine[] = [];
  for (const raw of input.result.items) {
    const item = input.menu.find((candidate) => candidate.id === raw.menuItemId);
    if (!item) continue;
    lines.push({
      menuItemId: item.id,
      itemName: item.name,
      category: item.category,
      fillFraction: raw.fillFraction,
      edibleFraction: raw.edibleFraction,
      portionWeightOz: item.portionWeightOz,
      confidence: raw.confidence,
      note: raw.note,
    });
  }
  const providerNote =
    input.provider === "demo"
      ? "This reading is pre-measured for a bundled photograph, so it does not call a vision API."
      : "A vision model estimated the fill fraction, the edible share, and the confidence.";
  return {
    id: makeId("tray"),
    serviceDate: input.serviceDate,
    capturedAt: new Date().toISOString(),
    source: input.source,
    imageId: input.imageId,
    photoDataUrl: input.photoDataUrl,
    lines,
    overallConfidence:
      input.result.overallConfidence || mean(lines.map((line) => line.confidence)) || 0,
    provider: input.provider,
    methodSummary: `${WEIGHT_METHOD} ${providerNote}`,
    sample: input.sample,
    notes: input.result.notes,
  };
}

export function trayPhotoSrc(tray: Pick<TrayRecord, "photoDataUrl" | "imageId">): string | null {
  if (tray.photoDataUrl) return tray.photoDataUrl;
  if (tray.imageId) return `/samples/${tray.imageId}.jpg`;
  return null;
}
