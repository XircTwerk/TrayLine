import { createSampleState } from "./seed";
import type { AppState } from "../types";

const KEY = "trayline.v1";

function isAppState(value: unknown): value is AppState {
  if (!value || typeof value !== "object") return false;
  const state = value as AppState;
  return (
    Array.isArray(state.menu) &&
    Array.isArray(state.trays) &&
    Array.isArray(state.days) &&
    Array.isArray(state.diversions) &&
    Array.isArray(state.production) &&
    !!state.settings &&
    typeof state.settings.targetLeftoverRate === "number" &&
    typeof state.settings.defaultMealsServed === "number"
  );
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return createSampleState();
    const parsed: unknown = JSON.parse(raw);
    if (!isAppState(parsed)) return createSampleState();
    return parsed;
  } catch {
    return createSampleState();
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    const slim: AppState = {
      ...state,
      trays: state.trays.map((tray) => ({ ...tray, photoDataUrl: null })),
    };
    try {
      localStorage.setItem(KEY, JSON.stringify(slim));
    } catch {
      // Keep the visit in memory when storage is full or blocked.
    }
  }
}

export function storageKey(): string {
  return KEY;
}
