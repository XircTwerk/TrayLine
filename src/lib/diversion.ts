import { isISODate } from "./dates";
import type { DiversionEntry } from "../types";

function shareTableId(date: string): string {
  return `share-table-${date}`;
}

export function shareTablePoundsForDate(entries: DiversionEntry[], date: string): number | null {
  return entries.find((entry) => entry.id === shareTableId(date))?.pounds ?? null;
}

export function sampleShareTablePoundsForDate(entries: DiversionEntry[], date: string): number | null {
  const sampleEntries = entries.filter((entry) => entry.date === date && entry.kind === "share-table" && entry.sample);
  return sampleEntries.length > 0 ? sampleEntries.reduce((total, entry) => total + entry.pounds, 0) : null;
}

export function updateShareTablePounds(entries: DiversionEntry[], date: string, pounds: number): DiversionEntry[] {
  if (!isISODate(date) || !Number.isFinite(pounds) || pounds < 0) return entries;

  const id = shareTableId(date);
  const saved = shareTablePoundsForDate(entries, date);
  if (saved === pounds || (pounds === 0 && saved === null)) return entries;

  const otherEntries = entries.filter((entry) => entry.id !== id);
  if (pounds === 0) return otherEntries;

  return [
    ...otherEntries,
    { id, date, kind: "share-table", pounds, note: "Food set aside at the share table.", sample: false },
  ];
}
