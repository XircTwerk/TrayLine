import { formatWeekSpan, mondayOf, weekdayOf } from "./dates";
import {
  ediblePoundsFromPortions,
  extrapolateServiceWaste,
  leftoverRate,
  sumWeights,
} from "./estimation";
import type {
  AppState,
  DiversionEntry,
  FoodCategory,
  MenuItem,
  ProductionRecord,
  TrayRecord,
} from "../types";
import { CATEGORY_ORDER } from "../types";

export interface CategoryDay {
  category: FoodCategory;
  edibleOz: number;
  inedibleOz: number;
  edibleLb: number;
  leftoverRate: number | null;
  trays: number;
}

export interface DayRollup {
  date: string;
  sample: boolean;
  mealsServed: number;
  traysSampled: number;
  edibleOzSampled: number;
  inedibleOzSampled: number;
  grossOzSampled: number;
  edibleOzPerMeal: number;
  inedibleOzPerMeal: number;
  edibleLb: number;
  inedibleLb: number;
  grossLb: number;
  confidence: number;
  categories: CategoryDay[];
}

export function rollupDay(input: {
  date: string;
  mealsServed: number;
  sample: boolean;
  trays: TrayRecord[];
}): DayRollup {
  const trays = input.trays.filter((tray) => tray.serviceDate === input.date);
  const weights = trays.map((tray) => sumWeights(tray.lines));
  const edibleOzSampled = weights.reduce((sum, weight) => sum + weight.edibleOz, 0);
  const inedibleOzSampled = weights.reduce((sum, weight) => sum + weight.inedibleOz, 0);
  const grossOzSampled = weights.reduce((sum, weight) => sum + weight.grossOz, 0);
  const scaled = extrapolateServiceWaste({
    edibleOzSampled,
    inedibleOzSampled,
    grossOzSampled,
    traysSampled: trays.length,
    mealsServed: input.mealsServed,
  });
  const confidence =
    trays.length === 0
      ? 0
      : trays.reduce((sum, tray) => sum + tray.overallConfidence, 0) / trays.length;

  const categories: CategoryDay[] = CATEGORY_ORDER.map((category) => {
    const lines = trays.flatMap((tray) => tray.lines).filter((line) => line.category === category);
    const lineWeights = sumWeights(lines);
    const scale = trays.length === 0 || input.mealsServed === 0 ? 0 : input.mealsServed / trays.length / 16;
    return {
      category,
      edibleOz: lineWeights.edibleOz,
      inedibleOz: lineWeights.inedibleOz,
      edibleLb: lineWeights.edibleOz * scale,
      leftoverRate: leftoverRate(lines.map((line) => line.fillFraction)),
      trays: lines.length,
    };
  }).filter((category) => category.trays > 0 || category.edibleOz > 0);

  return {
    date: input.date,
    sample: input.sample,
    mealsServed: input.mealsServed,
    traysSampled: trays.length,
    edibleOzSampled,
    inedibleOzSampled,
    grossOzSampled,
    edibleOzPerMeal: scaled.edibleOzPerMeal,
    inedibleOzPerMeal: scaled.inedibleOzPerMeal,
    edibleLb: scaled.edibleLb,
    inedibleLb: scaled.inedibleLb,
    grossLb: scaled.grossLb,
    confidence,
    categories,
  };
}

export function rollupDays(state: Pick<AppState, "days" | "trays">): DayRollup[] {
  return [...state.days]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((day) =>
      rollupDay({
        date: day.date,
        mealsServed: day.mealsServed,
        sample: day.sample,
        trays: state.trays,
      }),
    );
}

export interface CookDownLine {
  date: string;
  menuItemId: string;
  name: string;
  batchUnit: string;
  batchesNotCooked: number;
  leftoverRate: number;
  edibleLb: number;
  method: string;
}

export const COOK_DOWN_METHOD =
  "TrayLine estimates the edible waste avoided from the batches you skipped and the portions in each batch. It uses the same leftover rate, edible share, and portion weight as the food served that day.";

export function cookDownForDay(input: {
  date: string;
  menu: MenuItem[];
  trays: TrayRecord[];
  production: ProductionRecord[];
}): CookDownLine[] {
  const weekday = weekdayOf(input.date);
  if (!weekday) return [];
  const lines: CookDownLine[] = [];
  for (const record of input.production) {
    if (record.date !== input.date) continue;
    const item = input.menu.find((candidate) => candidate.id === record.menuItemId);
    if (!item) continue;
    const habitual = item.plannedBatches[weekday] ?? 0;
    const batchesNotCooked = habitual - record.batchesCooked;
    if (batchesNotCooked <= 0) continue;
    const itemLines = input.trays
      .filter((tray) => tray.serviceDate === input.date)
      .flatMap((tray) => tray.lines)
      .filter((line) => line.menuItemId === item.id);
    const rate = leftoverRate(itemLines.map((line) => line.fillFraction));
    if (rate === null || itemLines.length === 0) continue;
    const edibleFraction =
      itemLines.reduce((sum, line) => sum + line.edibleFraction, 0) / itemLines.length;
    const portionWeightOz =
      itemLines.reduce((sum, line) => sum + line.portionWeightOz, 0) / itemLines.length;
    const edibleLb = ediblePoundsFromPortions({
      portions: batchesNotCooked * item.servingsPerBatch,
      leftoverRate: rate,
      portionWeightOz,
      edibleFraction,
    });
    lines.push({
      date: input.date,
      menuItemId: item.id,
      name: item.name,
      batchUnit: item.batchUnit,
      batchesNotCooked,
      leftoverRate: rate,
      edibleLb,
      method: COOK_DOWN_METHOD,
    });
  }
  return lines;
}

export function allCookDown(state: Pick<AppState, "menu" | "trays" | "production" | "days">): CookDownLine[] {
  return state.days.flatMap((day) =>
    cookDownForDay({
      date: day.date,
      menu: state.menu,
      trays: state.trays,
      production: state.production,
    }),
  );
}

export interface WeekRollup {
  start: string;
  end: string;
  label: string;
  serviceDays: number;
  shortWeek: boolean;
  mealsServed: number;
  edibleLb: number;
  inedibleLb: number;
  ozPerMeal: number;
  /** Edible pounds for a student who ate every service day that week. */
  lbPerStudent: number;
  recoveredLb: number;
  cookDownLb: number;
  divertedLb: number;
}

export function rollupWeeks(input: {
  days: DayRollup[];
  diversions: DiversionEntry[];
  cookDown: CookDownLine[];
}): WeekRollup[] {
  const groups = new Map<string, { days: DayRollup[]; end: string; recoveredLb: number }>();
  function weekFor(date: string) {
    const start = mondayOf(date);
    const week = groups.get(start) ?? { days: [], end: date, recoveredLb: 0 };
    if (date > week.end) week.end = date;
    groups.set(start, week);
    return week;
  }

  for (const day of input.days) {
    if (day.traysSampled === 0 && day.mealsServed === 0) continue;
    weekFor(day.date).days.push(day);
  }
  for (const entry of input.diversions) {
    weekFor(entry.date).recoveredLb += entry.pounds;
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([start, { days, end, recoveredLb }]) => {
      const mealsServed = days.reduce((sum, day) => sum + day.mealsServed, 0);
      const edibleLb = days.reduce((sum, day) => sum + day.edibleLb, 0);
      const inedibleLb = days.reduce((sum, day) => sum + day.inedibleLb, 0);
      const ozPerMeal =
        days.length === 0 ? 0 : days.reduce((sum, day) => sum + day.edibleOzPerMeal, 0) / days.length;
      const dates = new Set(days.map((day) => day.date));
      const cookDownLb = input.cookDown
        .filter((entry) => dates.has(entry.date))
        .reduce((sum, entry) => sum + entry.edibleLb, 0);
      return {
        start,
        end,
        label: formatWeekSpan(start, end),
        serviceDays: days.length,
        shortWeek: days.length > 0 && days.length < 5,
        mealsServed,
        edibleLb,
        inedibleLb,
        ozPerMeal,
        lbPerStudent: (ozPerMeal * days.length) / 16,
        recoveredLb,
        cookDownLb,
        divertedLb: recoveredLb + cookDownLb,
      };
    });
}

export interface WeekTrend extends WeekRollup {
  ozPerMealDelta: number | null;
  lbPerStudentDelta: number | null;
  divertedDelta: number | null;
}

export function withWeekOverWeek(weeks: WeekRollup[]): WeekTrend[] {
  return weeks.map((week, index) => {
    const previous = index > 0 ? weeks[index - 1] : null;
    const comparable = previous && previous.serviceDays > 0 && week.serviceDays > 0;
    return {
      ...week,
      ozPerMealDelta: comparable ? week.ozPerMeal - previous.ozPerMeal : null,
      lbPerStudentDelta: comparable ? week.lbPerStudent - previous.lbPerStudent : null,
      divertedDelta: previous ? week.divertedLb - previous.divertedLb : null,
    };
  });
}
