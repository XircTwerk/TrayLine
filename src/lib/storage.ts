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

export type SaveStatus = "saved" | "saved-without-photos" | "not-saved";

export function saveState(state: AppState): SaveStatus {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return "saved";
  } catch {
    const hasPhotos = state.trays.some((tray) => tray.photoDataUrl);
    const fallback: AppState = hasPhotos
      ? { ...state, trays: state.trays.map((tray) => tray.photoDataUrl ? { ...tray, photoDataUrl: null } : tray) }
      : state;
    try {
      localStorage.setItem(KEY, JSON.stringify(fallback));
      return hasPhotos ? "saved-without-photos" : "saved";
    } catch {
      return "not-saved";
    }
  }
}

export function storageKey(): string {
  return KEY;
}
