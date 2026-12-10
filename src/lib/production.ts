import { isISODate, weekdayOf } from "./dates";
import type { ProductionRecord } from "../types";

export function productionWeekday(date: string) {
  return isISODate(date) ? weekdayOf(date) : null;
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
