export const CATEGORIES = [
  "pizza",
  "entree",
  "vegetables",
  "fruit",
  "milk",
  "grain",
  "dessert",
] as const;

export type FoodCategory = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<FoodCategory, string> = {
  pizza: "Pizza",
  entree: "Entree",
  vegetables: "Vegetables",
  fruit: "Fruit",
  milk: "Milk",
  grain: "Grain",
  dessert: "Dessert",
};

export const CATEGORY_ORDER: FoodCategory[] = [
  "pizza",
  "entree",
  "grain",
  "vegetables",
  "fruit",
  "milk",
  "dessert",
];

export const CATEGORY_COLOR: Record<FoodCategory, string> = {
  pizza: "#c46a2f",
  entree: "#b6402c",
  grain: "#8a6a3b",
  vegetables: "#2f7d4a",
  fruit: "#b8891d",
  milk: "#3d6f8f",
  dessert: "#8d4d73",
};

export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export interface MenuItem {
  id: string;
  name: string;
  category: FoodCategory;
  /** Standard served portion, in ounces. */
  portionWeightOz: number;
  /** What the kitchen calls one batch: pan, hotel pan, crate. */
  batchUnit: string;
  servingsPerBatch: number;
  /** Habitual production by weekday. Zero means the item is not offered. */
  plannedBatches: Record<Weekday, number>;
}

export interface MenuSettings {
  /** Leftover rate the kitchen keeps as a buffer, from 0 to 1. */
  targetLeftoverRate: number;
  /** Headcount used when a new service date has no count of its own. */
  defaultMealsServed: number;
}

export interface ServiceDay {
  date: string;
  mealsServed: number;
  /** True when this day was generated as fictional sample history. */
  sample: boolean;
}

export interface ServiceRunout {
  date: string;
  menuItemId: string;
}

export interface ProductionRecord {
  date: string;
  menuItemId: string;
  batchesCooked: number;
}

export interface TrayLine {
  menuItemId: string;
  itemName: string;
  category: FoodCategory;
  /** Share of the standard portion still on the tray, from 0 to 1. */
  fillFraction: number;
  /**
   * Of the food still on the tray, the share that is edible.
   * A banana peel scores low. An uneaten slice scores high.
   */
  edibleFraction: number;
  portionWeightOz: number;
  /** Confidence in this line, from 0 to 1. */
  confidence: number;
  note: string;
  /** True after a person moves the fill or edible-share control. */
  adjusted?: boolean;
}

export type TraySource = "sample" | "demo-photo" | "camera" | "upload";
export type AnalysisProvider = "demo" | "openai";

export interface TrayRecord {
  id: string;
  serviceDate: string;
  capturedAt: string;
  source: TraySource;
  /** Bundled sample image id, when this tray has a generated photograph. */
  imageId: string | null;
  /** Compressed data URL for a photo taken in this browser. */
  photoDataUrl: string | null;
  lines: TrayLine[];
  overallConfidence: number;
  provider: AnalysisProvider;
  methodSummary: string;
  /** True for fictional sample history and pre-measured photographs. */
  sample: boolean;
  notes: string;
}

export type DiversionKind = "share-table" | "donation";

export interface DiversionEntry {
  id: string;
  date: string;
  pounds: number;
  kind: DiversionKind;
  note: string;
  sample: boolean;
}

export interface AppState {
  menu: MenuItem[];
  settings: MenuSettings;
  days: ServiceDay[];
  production: ProductionRecord[];
  runouts?: ServiceRunout[];
  trays: TrayRecord[];
  diversions: DiversionEntry[];
  /** True while the fictional multi-week history is loaded. */
  sampleHistory: boolean;
}
