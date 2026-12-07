import { weekdayOf } from "./dates";
import { binaryFills, distributeFill, mean } from "./estimation";
import type {
  AppState,
  MenuItem,
  MenuSettings,
  TrayLine,
  TrayRecord,
  Weekday,
} from "../types";

export const SAMPLE_METHOD =
  "Sample history uses a fixed fill fraction for each counted tray. Weight is that fraction times the menu portion. Edible weight multiplies by the edible share. These trays are a fictional cafeteria, not a weighed service.";

export const DEFAULT_SETTINGS: MenuSettings = {
  targetLeftoverRate: 0.08,
  defaultMealsServed: 310,
};

const NONE = { mon: 0, tue: 0, wed: 0, thu: 0, fri: 0 };

export const DEFAULT_MENU: MenuItem[] = [
  {
    id: "pizza",
    name: "Pizza",
    category: "pizza",
    portionWeightOz: 5,
    batchUnit: "pan",
    servingsPerBatch: 20,
    plannedBatches: { ...NONE, fri: 14 },
  },
  {
    id: "tenders",
    name: "Chicken tenders",
    category: "entree",
    portionWeightOz: 4.5,
    batchUnit: "hotel pan",
    servingsPerBatch: 25,
    plannedBatches: { ...NONE, mon: 12 },
  },
  {
    id: "pasta",
    name: "Pasta",
    category: "entree",
    portionWeightOz: 8,
    batchUnit: "hotel pan",
    servingsPerBatch: 20,
    plannedBatches: { ...NONE, tue: 10 },
  },
  {
    id: "tacos",
    name: "Soft tacos",
    category: "entree",
    portionWeightOz: 6,
    batchUnit: "hotel pan",
    servingsPerBatch: 24,
    plannedBatches: { ...NONE, wed: 11 },
  },
  {
    id: "sandwich",
    name: "Turkey sandwich",
    category: "grain",
    portionWeightOz: 5.5,
    batchUnit: "tray",
    servingsPerBatch: 16,
    plannedBatches: { ...NONE, thu: 10 },
  },
  {
    id: "vegetables",
    name: "Steamed vegetables",
    category: "vegetables",
    portionWeightOz: 3,
    batchUnit: "hotel pan",
    servingsPerBatch: 30,
    plannedBatches: { mon: 8, tue: 8, wed: 9, thu: 8, fri: 7 },
  },
  {
    id: "fruit",
    name: "Fresh fruit",
    category: "fruit",
    portionWeightOz: 4,
    batchUnit: "case",
    servingsPerBatch: 40,
    plannedBatches: { mon: 8, tue: 8, wed: 8, thu: 8, fri: 8 },
  },
  {
    id: "milk",
    name: "Milk",
    category: "milk",
    portionWeightOz: 8,
    batchUnit: "crate",
    servingsPerBatch: 50,
    plannedBatches: { mon: 6, tue: 6, wed: 6, thu: 6, fri: 6 },
  },
  {
    id: "cookie",
    name: "Cookie",
    category: "dessert",
    portionWeightOz: 1.5,
    batchUnit: "sheet",
    servingsPerBatch: 48,
    plannedBatches: { ...NONE, fri: 4 },
  },
];

/** Weekdays only. Thursday Nov 26 is omitted on purpose: no service that day. */
export const SAMPLE_DATES = [
  "2026-11-09",
  "2026-11-10",
  "2026-11-11",
  "2026-11-12",
  "2026-11-13",
  "2026-11-16",
  "2026-11-17",
  "2026-11-18",
  "2026-11-19",
  "2026-11-20",
  "2026-11-23",
  "2026-11-24",
  "2026-11-25",
  "2026-11-27",
  "2026-11-30",
  "2026-12-01",
  "2026-12-02",
  "2026-12-03",
  "2026-12-04",
] as const;

const MEALS_SERVED = [308, 296, 318, 287, 332, 314, 301, 325, 292, 340, 280, 274, 266, 250, 305, 299, 322, 290, 318];

const PIZZA_FILL: Record<string, number> = {
  "2026-11-13": 0.24,
  "2026-11-20": 0.23,
  "2026-11-27": 0.22,
  "2026-12-04": 0.19,
};

const VEG_FILL: Record<Weekday, number> = {
  mon: 0.13,
  tue: 0.13,
  wed: 0.4,
  thu: 0.13,
  fri: 0.12,
};

interface ItemSpec {
  menuItemId: string;
  trays: number;
  meanFill: number;
  edibleFraction: number;
  confidence: number;
  pattern: "spread" | "binary";
  fullCount?: number;
}

function itemsFor(date: string, weekday: Weekday): ItemSpec[] {
  const entree: Record<Weekday, ItemSpec> = {
    mon: spec("tenders", 30, 0.09, 1, 0.86),
    tue: spec("pasta", 30, 0.16, 1, 0.86),
    wed: spec("tacos", 30, 0.08, 1, 0.86),
    thu: spec("sandwich", 30, 0.11, 1, 0.84),
    fri: spec("pizza", 30, PIZZA_FILL[date] ?? 0.22, 0.95, 0.88),
  };
  const items: ItemSpec[] = [
    entree[weekday],
    spec("vegetables", 28, VEG_FILL[weekday], 1, 0.86),
    spec("fruit", 26, 0.1, 0.72, 0.8),
    { ...spec("milk", 30, 0.2, 1, 0.92), pattern: "binary", fullCount: 6 },
  ];
  if (weekday === "fri") items.push(spec("cookie", 22, 0.18, 1, 0.84));
  return items;
}

function spec(
  menuItemId: string,
  trays: number,
  meanFill: number,
  edibleFraction: number,
  confidence: number,
): ItemSpec {
  return { menuItemId, trays, meanFill, edibleFraction, confidence, pattern: "spread" };
}

function fillsFor(item: ItemSpec): number[] {
  if (item.pattern === "binary") return binaryFills(item.trays, item.fullCount ?? 0);
  return distributeFill(item.trays, item.meanFill);
}

function buildDayTrays(date: string, menu: MenuItem[]): TrayRecord[] {
  const weekday = weekdayOf(date);
  if (!weekday) return [];
  const traysSampled = 30;
  const buckets: TrayLine[][] = Array.from({ length: traysSampled }, () => []);
  for (const item of itemsFor(date, weekday)) {
    const menuItem = menu.find((candidate) => candidate.id === item.menuItemId);
    if (!menuItem) continue;
    const fills = fillsFor(item);
    fills.forEach((fillFraction, index) => {
      buckets[index]?.push({
        menuItemId: menuItem.id,
        itemName: menuItem.name,
        category: menuItem.category,
        fillFraction,
        edibleFraction: item.edibleFraction,
        portionWeightOz: menuItem.portionWeightOz,
        confidence: item.confidence,
        note: "",
      });
    });
  }
  return buckets.map((lines, index) => ({
    id: `sample-${date}-${String(index + 1).padStart(2, "0")}`,
    serviceDate: date,
    capturedAt: `${date}T16:40:00`,
    source: "sample" as const,
    imageId: null,
    photoDataUrl: null,
    lines,
    overallConfidence: mean(lines.map((line) => line.confidence)) ?? 0.8,
    provider: "demo" as const,
    methodSummary: SAMPLE_METHOD,
    sample: true,
    notes: "",
  }));
}

export function createSampleState(): AppState {
  const menu = DEFAULT_MENU.map((item) => ({
    ...item,
    plannedBatches: { ...item.plannedBatches },
  }));
  const trays = SAMPLE_DATES.flatMap((date) => buildDayTrays(date, menu));
  return {
    menu,
    settings: { ...DEFAULT_SETTINGS },
    days: SAMPLE_DATES.map((date, index) => ({
      date,
      mealsServed: MEALS_SERVED[index] ?? DEFAULT_SETTINGS.defaultMealsServed,
      sample: true,
    })),
    production: [{ date: "2026-12-04", menuItemId: "pizza", batchesCooked: 13 }],
    trays,
    diversions: [
      {
        id: "div-1113-milk",
        date: "2026-11-13",
        pounds: 4.2,
        kind: "share-table",
        note: "Unopened milk moved to the share table before trays were photographed.",
        sample: true,
      },
      {
        id: "div-1113-fruit",
        date: "2026-11-13",
        pounds: 1.8,
        kind: "share-table",
        note: "Whole fruit set aside at the share table.",
        sample: true,
      },
      {
        id: "div-1120-milk",
        date: "2026-11-20",
        pounds: 3.6,
        kind: "share-table",
        note: "Unopened milk moved to the share table.",
        sample: true,
      },
      {
        id: "div-1120-donation",
        date: "2026-11-20",
        pounds: 2.4,
        kind: "donation",
        note: "Wrapped sandwiches the line did not serve, set aside for donation.",
        sample: true,
      },
      {
        id: "div-1125-milk",
        date: "2026-11-25",
        pounds: 3.1,
        kind: "share-table",
        note: "Unopened milk moved to the share table.",
        sample: true,
      },
      {
        id: "div-1204-share",
        date: "2026-12-04",
        pounds: 5.4,
        kind: "share-table",
        note: "Unopened milk and whole fruit pulled at the share table.",
        sample: true,
      },
      {
        id: "div-1204-donation",
        date: "2026-12-04",
        pounds: 2,
        kind: "donation",
        note: "Unserved pizza slices boxed while still hot.",
        sample: true,
      },
    ],
    sampleHistory: true,
  };
}

export function latestServiceDate(dates: string[], weekday?: Weekday): string | null {
  const matches = dates.filter((date) => (weekday ? weekdayOf(date) === weekday : true)).sort();
  return matches.length > 0 ? matches[matches.length - 1] : null;
}
