import { WEEKDAY_NAME, weekdayOf } from "./dates";
import {
  clamp01,
  ediblePoundsFromPortions,
  leftoverRate,
  mean,
} from "./estimation";
import { countWord, formatPct, pluralUnit } from "./format";
import type { FoodCategory, MenuItem, MenuSettings, ProductionRecord, TrayRecord, Weekday } from "../types";

export const MIN_TRAYS_FOR_PLAN = 8;

export const COOK_PLAN_METHOD =
  "Leftover rate is the average fill fraction on trays where that item was present. Fill fraction is the share of one standard portion still on the tray. Batches to cut equal the habitual batch count times the rate above the buffer, rounded to a whole batch. A tie at half a batch rounds toward cooking less. The plan keeps at least one batch. Avoided weight assumes the uncooked batches would have come back at the same leftover rate and edible share.";

export interface BatchCut {
  recommendedBatches: number;
  batchesFewer: number;
  excessRate: number;
  rawCut: number;
}

/**
 * How many habitual batches to drop so expected leftovers move to the buffer.
 * Example: 14 pans, 22% leftover, 8% buffer → 14 × 14% = 1.96, which rounds to 2 fewer pans.
 */
export function batchesToCut(input: {
  plannedBatches: number;
  leftoverRate: number;
  targetRate: number;
  minBatches?: number;
}): BatchCut {
  const planned = Number.isFinite(input.plannedBatches) ? Math.max(0, input.plannedBatches) : 0;
  const floor = input.minBatches ?? (planned > 0 ? 1 : 0);
  const minBatches = Math.min(planned, Math.max(0, floor));
  const excessRate = Math.max(0, clamp01(input.leftoverRate) - clamp01(input.targetRate));
  const rawCut = planned * excessRate;
  const rounded = Math.round(rawCut);
  const batchesFewer = Math.min(Math.max(0, rounded), Math.max(0, planned - minBatches));
  return {
    recommendedBatches: planned - batchesFewer,
    batchesFewer,
    excessRate,
    rawCut,
  };
}

export function sampleConfidence(trays: number, meanLineConfidence: number): number {
  const sampleFactor = trays >= 30 ? 1 : trays >= 15 ? 0.85 : trays >= MIN_TRAYS_FOR_PLAN ? 0.7 : 0.45;
  return clamp01(meanLineConfidence * sampleFactor);
}

export function batchAction(unit: string): "Cook" | "Set out" {
  if (unit === "crate" || unit === "case" || unit === "tray") return "Set out";
  return "Cook";
}

export interface CookRecommendation {
  menuItemId: string;
  name: string;
  category: FoodCategory;
  batchUnit: string;
  servingsPerBatch: number;
  weekday: Weekday;
  weekdayName: string;
  forDate: string;
  leftoverRate: number | null;
  traysWithItem: number;
  meanConfidence: number;
  meanEdibleFraction: number;
  portionWeightOz: number;
  habitualBatches: number;
  lastCookedBatches: number | null;
  lastCookedDate: string | null;
  recommendedBatches: number;
  batchesFewer: number;
  targetRate: number;
  excessRate: number;
  rawCut: number;
  confidence: number;
  ready: boolean;
  avoidedEdibleLb: number;
  headline: string;
  reasoning: string;
}

export function planHeadline(rec: {
  name: string;
  weekdayName: string;
  batchUnit: string;
  leftoverRate: number | null;
  habitualBatches: number;
  batchesFewer: number;
  ready: boolean;
}): string {
  if (!rec.ready || rec.leftoverRate === null) {
    return `${rec.name} needs more trays before the plan changes.`;
  }
  const percent = formatPct(rec.leftoverRate);
  const name = rec.name.toLowerCase();
  if (rec.batchesFewer === 0) {
    return `${rec.weekdayName} ${name} leftovers were ${percent}. Keep ${rec.habitualBatches} ${pluralUnit(rec.batchUnit, rec.habitualBatches)}.`;
  }
  const verb = batchAction(rec.batchUnit);
  return `${rec.weekdayName} ${name} leftovers were ${percent}. ${verb} ${countWord(rec.batchesFewer)} fewer ${pluralUnit(rec.batchUnit, rec.batchesFewer)}.`;
}

export function planReasoning(rec: {
  name: string;
  weekdayName: string;
  batchUnit: string;
  leftoverRate: number | null;
  traysWithItem: number;
  habitualBatches: number;
  recommendedBatches: number;
  batchesFewer: number;
  targetRate: number;
  excessRate: number;
  rawCut: number;
  ready: boolean;
}): string {
  if (!rec.ready || rec.leftoverRate === null) {
    return `Only ${rec.traysWithItem} trays included ${rec.name.toLowerCase()}. TrayLine waits for ${MIN_TRAYS_FOR_PLAN} before it changes production.`;
  }
  const observed = `${rec.weekdayName} trays with ${rec.name.toLowerCase()}: ${rec.traysWithItem}. Mean fill fraction ${formatPct(rec.leftoverRate)}. Buffer ${formatPct(rec.targetRate)}.`;
  const math = `${rec.habitualBatches} ${pluralUnit(rec.batchUnit, rec.habitualBatches)} × ${formatPct(rec.excessRate)} above the buffer = ${rec.rawCut.toFixed(2)}.`;
  if (rec.batchesFewer === 0) {
    return `${observed} ${math} That rounds to no change. Keep ${rec.habitualBatches} ${pluralUnit(rec.batchUnit, rec.habitualBatches)}.`;
  }
  return `${observed} ${math} That rounds to ${rec.batchesFewer} fewer ${pluralUnit(rec.batchUnit, rec.batchesFewer)}. ${batchAction(rec.batchUnit)} ${rec.recommendedBatches}.`;
}

function historyDatesFor(dates: string[], weekday: Weekday, before: string): string[] {
  return dates.filter((date) => date < before && weekdayOf(date) === weekday).sort();
}

export function buildCookPlan(input: {
  menu: MenuItem[];
  trays: TrayRecord[];
  production: ProductionRecord[];
  settings: MenuSettings;
  dates: string[];
  historyDates: string[];
}): CookRecommendation[] {
  const targetRate = clamp01(input.settings.targetLeftoverRate);
  const recommendations: CookRecommendation[] = [];

  for (const forDate of input.dates) {
    const weekday = weekdayOf(forDate);
    if (!weekday) continue;
    const weekdayName = WEEKDAY_NAME[weekday];
    const priorDates = historyDatesFor(input.historyDates, weekday, forDate);
    const lastDate = priorDates.length > 0 ? priorDates[priorDates.length - 1] : null;

    for (const item of input.menu) {
      const habitualBatches = item.plannedBatches[weekday] ?? 0;
      if (habitualBatches <= 0) continue;

      const lines = input.trays
        .filter((tray) => weekdayOf(tray.serviceDate) === weekday && tray.serviceDate < forDate)
        .flatMap((tray) => tray.lines)
        .filter((line) => line.menuItemId === item.id);

      const rate = leftoverRate(lines.map((line) => line.fillFraction));
      const traysWithItem = lines.length;
      const ready = traysWithItem >= MIN_TRAYS_FOR_PLAN && rate !== null;
      const cut = batchesToCut({
        plannedBatches: habitualBatches,
        leftoverRate: ready && rate !== null ? rate : 0,
        targetRate,
      });
      const applied = ready ? cut : { ...cut, recommendedBatches: habitualBatches, batchesFewer: 0, excessRate: 0, rawCut: 0 };
      const meanConfidence = mean(lines.map((line) => line.confidence)) ?? 0;
      const meanEdible = mean(lines.map((line) => line.edibleFraction)) ?? 1;
      const portionWeightOz = mean(lines.map((line) => line.portionWeightOz)) ?? item.portionWeightOz;
      const lastRecord = lastDate
        ? input.production.find((record) => record.date === lastDate && record.menuItemId === item.id)
        : undefined;
      const draft = {
        name: item.name,
        weekdayName,
        batchUnit: item.batchUnit,
        leftoverRate: rate,
        traysWithItem,
        habitualBatches,
        recommendedBatches: applied.recommendedBatches,
        batchesFewer: applied.batchesFewer,
        targetRate,
        excessRate: applied.excessRate,
        rawCut: applied.rawCut,
        ready,
      };

      recommendations.push({
        menuItemId: item.id,
        name: item.name,
        category: item.category,
        batchUnit: item.batchUnit,
        servingsPerBatch: item.servingsPerBatch,
        weekday,
        weekdayName,
        forDate,
        leftoverRate: rate,
        traysWithItem,
        meanConfidence,
        meanEdibleFraction: meanEdible,
        portionWeightOz,
        habitualBatches,
        lastCookedBatches: lastDate ? (lastRecord?.batchesCooked ?? habitualBatches) : null,
        lastCookedDate: lastDate,
        recommendedBatches: applied.recommendedBatches,
        batchesFewer: applied.batchesFewer,
        targetRate,
        excessRate: applied.excessRate,
        rawCut: applied.rawCut,
        confidence: sampleConfidence(traysWithItem, meanConfidence || 0.5),
        ready,
        avoidedEdibleLb: ediblePoundsFromPortions({
          portions: applied.batchesFewer * item.servingsPerBatch,
          leftoverRate: rate ?? 0,
          portionWeightOz,
          edibleFraction: meanEdible,
        }),
        headline: planHeadline(draft),
        reasoning: planReasoning(draft),
      });
    }
  }

  return recommendations;
}
