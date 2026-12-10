import { updateProductionCount } from "./lib/production";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { updateShareTablePounds } from "./lib/diversion";
import { clamp01, mean } from "./lib/estimation";
import { makeId } from "./lib/tray";
import { createSampleState } from "./lib/seed";
import { loadState, saveState, type SaveStatus } from "./lib/storage";
import { WEEKDAYS, type AppState, type FoodCategory, type MenuItem, type MenuSettings, type TrayRecord, type Weekday } from "./types";

interface StoreValue {
  state: AppState;
  saveStatus: SaveStatus;
  retrySave: () => void;
  logTray: (tray: TrayRecord) => void;
  setShareTablePounds: (date: string, pounds: number) => void;
  updateTrayLine: (
    trayId: string,
    menuItemId: string,
    patch: { fillFraction?: number; edibleFraction?: number },
  ) => void;
  deleteTray: (trayId: string) => void;
  updateServiceDay: (date: string, mealsServed: number) => void;
  recordProduction: (date: string, menuItemId: string, batchesCooked: number | null) => void;
  toggleRunout: (date: string, menuItemId: string) => void;
  updateSettings: (patch: Partial<MenuSettings>) => void;
  updateMenuItem: (item: MenuItem) => void;
  addMenuItem: () => void;
  deleteMenuItem: (id: string) => void;
  restoreSample: () => void;
  clearHistory: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

function sanitizeItem(item: MenuItem): MenuItem {
  const plannedBatches = {} as Record<Weekday, number>;
  for (const day of WEEKDAYS) {
    const value = item.plannedBatches?.[day];
    plannedBatches[day] = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  }
  const categories: FoodCategory[] = ["pizza", "entree", "vegetables", "fruit", "milk", "grain", "dessert"];
  const category = categories.includes(item.category) ? item.category : "entree";
  return {
    id: item.id.trim().slice(0, 60) || makeId("item"),
    name: item.name.trim().slice(0, 60) || "Untitled item",
    category,
    portionWeightOz: Number.isFinite(item.portionWeightOz) ? Math.max(0, Math.min(80, item.portionWeightOz)) : 0,
    batchUnit: item.batchUnit.trim().slice(0, 24) || "pan",
    servingsPerBatch: Number.isFinite(item.servingsPerBatch)
      ? Math.max(1, Math.min(500, Math.round(item.servingsPerBatch)))
      : 1,
    plannedBatches,
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState());

  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const retrySave = useCallback(() => {
    setSaveStatus(saveState(state));
  }, [state]);

  useEffect(retrySave, [retrySave]);

  const value = useMemo<StoreValue>(() => {
    return {
      state,
      saveStatus,
      retrySave,
      logTray(tray) {
        setState((current) => {
          const exists = current.days.some((day) => day.date === tray.serviceDate);
          const days = exists
            ? current.days
            : [
                ...current.days,
                {
                  date: tray.serviceDate,
                  mealsServed: current.settings.defaultMealsServed,
                  sample: false,
                },
              ].sort((a, b) => a.date.localeCompare(b.date));
          return { ...current, days, trays: [tray, ...current.trays] };
        });
      },
      setShareTablePounds(date, pounds) {
        setState((current) => {
          const diversions = updateShareTablePounds(current.diversions, date, pounds);
          return diversions === current.diversions ? current : { ...current, diversions };
        });
      },
      updateTrayLine(trayId, menuItemId, patch) {
        setState((current) => ({
          ...current,
          trays: current.trays.map((tray) => {
            if (tray.id !== trayId) return tray;
            const lines = tray.lines.map((line) => {
              if (line.menuItemId !== menuItemId) return line;
              return {
                ...line,
                fillFraction: patch.fillFraction === undefined ? line.fillFraction : clamp01(patch.fillFraction),
                edibleFraction:
                  patch.edibleFraction === undefined ? line.edibleFraction : clamp01(patch.edibleFraction),
                adjusted: true,
                confidence: 0.95,
                note: line.adjusted ? line.note : `${line.note} Adjusted by hand.`.trim(),
              };
            });
            return {
              ...tray,
              lines,
              overallConfidence: mean(lines.map((line) => line.confidence)) ?? tray.overallConfidence,
            };
          }),
        }));
      },
      deleteTray(trayId) {
        setState((current) => ({
          ...current,
          trays: current.trays.filter((tray) => tray.id !== trayId),
        }));
      },
      updateServiceDay(date, mealsServed) {
        const meals = Number.isFinite(mealsServed) ? Math.max(1, Math.min(5000, Math.round(mealsServed))) : 1;
        setState((current) => ({
          ...current,
          days: current.days.map((day) => (day.date === date ? { ...day, mealsServed: meals } : day)),
        }));
      },
      recordProduction(date, menuItemId, batchesCooked) {
        setState((current) => {
          if (!current.menu.some((item) => item.id === menuItemId)) return current;
          const production = updateProductionCount(current.production, date, menuItemId, batchesCooked);
          return production === current.production ? current : { ...current, production };
        });
      },
      toggleRunout(date, menuItemId) {
        setState((current) => {
          if (!current.days.some((day) => day.date === date) || !current.menu.some((item) => item.id === menuItemId)) {
            return current;
          }
          const marks = current.runouts ?? [];
          const remaining = marks.filter((mark) => mark.date !== date || mark.menuItemId !== menuItemId);
          const runouts = remaining.length === marks.length ? [...remaining, { date, menuItemId }] : remaining;
          return { ...current, runouts };
        });
      },
      updateSettings(patch) {
        setState((current) => {
          const target = patch.targetLeftoverRate ?? current.settings.targetLeftoverRate;
          const meals = patch.defaultMealsServed ?? current.settings.defaultMealsServed;
          return {
            ...current,
            settings: {
              targetLeftoverRate: clamp01(Number.isFinite(target) ? target : current.settings.targetLeftoverRate),
              defaultMealsServed: Number.isFinite(meals)
                ? Math.max(1, Math.min(5000, Math.round(meals)))
                : current.settings.defaultMealsServed,
            },
          };
        });
      },
      updateMenuItem(item) {
        const next = sanitizeItem(item);
        setState((current) => ({
          ...current,
          menu: current.menu.map((existing) => (existing.id === item.id ? next : existing)),
        }));
      },
      addMenuItem() {
        const item: MenuItem = sanitizeItem({
          id: makeId("item"),
          name: "New item",
          category: "entree",
          portionWeightOz: 4,
          batchUnit: "hotel pan",
          servingsPerBatch: 20,
          plannedBatches: { mon: 0, tue: 0, wed: 0, thu: 0, fri: 0 },
        });
        setState((current) => ({ ...current, menu: [...current.menu, item] }));
      },
      deleteMenuItem(id) {
        setState((current) => ({
          ...current,
          menu: current.menu.filter((item) => item.id !== id),
        }));
      },
      restoreSample() {
        setState(createSampleState());
      },
      clearHistory() {
        setState((current) => ({
          ...current,
          days: [],
          trays: [],
          diversions: [],
          production: [],
          runouts: [],
          sampleHistory: false,
        }));
      },
    };
  }, [state, saveStatus, retrySave]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error("Store is unavailable");
  return value;
}
