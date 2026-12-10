import { parseISODate, toISODate, weekdayOf } from "./dates";
import type { ProductionRecord } from "../types";

export function productionWeekday(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || toISODate(parseISODate(date)) !== date) return null;
  return weekdayOf(date);
}

export function updateProductionCount(
  records: ProductionRecord[],
  date: string,
  menuItemId: string,
  batchesCooked: number | null,
): ProductionRecord[] {
  if (!productionWeekday(date) || (batchesCooked !== null && (!Number.isSafeInteger(batchesCooked) || batchesCooked < 0))) {
    return records;
  }

  const otherRecords = records.filter((record) => record.date !== date || record.menuItemId !== menuItemId);
  return batchesCooked === null ? otherRecords : [...otherRecords, { date, menuItemId, batchesCooked }];
}
