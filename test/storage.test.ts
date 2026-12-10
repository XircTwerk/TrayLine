import { afterEach, describe, expect, it, vi } from "vitest";
import { createSampleState } from "../src/lib/seed";
import { loadState, saveState, storageKey } from "../src/lib/storage";
import type { AppState } from "../src/types";

const photo = "data:image/jpeg;base64,example";

function stateWithPhoto(): AppState {
  const state = createSampleState();
  const firstTray = { ...state.trays[0], photoDataUrl: photo };
  return { ...state, trays: [firstTray, ...state.trays.slice(1)] };
}

function storage(initialValue: string | null = null) {
  let value = initialValue;
  const getItem = vi.fn(() => value);
  const setItem = vi.fn((_key: string, next: string) => {
    value = next;
  });
  vi.stubGlobal("localStorage", { getItem, setItem });
  return setItem;
}

afterEach(() => vi.unstubAllGlobals());

describe("saving tray history", () => {
  it("persists the full state when the browser has space", () => {
    const setItem = storage();
    const state = stateWithPhoto();

    expect(saveState(state)).toBe("saved");
    expect(setItem).toHaveBeenCalledOnce();
    expect(setItem.mock.calls[0][0]).toBe(storageKey());
    expect(loadState()).toEqual(state);
  });

  it("reports the fallback when readings are saved without uploaded photos", () => {
    const setItem = storage();
    setItem.mockImplementationOnce(() => {
      throw new DOMException("Storage quota exceeded", "QuotaExceededError");
    });
    const state = stateWithPhoto();

    expect(saveState(state)).toBe("saved-without-photos");
    const saved = loadState();
    expect(saved.trays[0]).toEqual({ ...state.trays[0], photoDataUrl: null });
    expect(saved.trays.slice(1)).toEqual(state.trays.slice(1));
    expect(state.trays[0].photoDataUrl).toBe(photo);
  });

  it("reports a failed write and keeps the last saved snapshot", () => {
    const saved = createSampleState();
    const setItem = storage(JSON.stringify(saved));
    setItem.mockImplementation(() => {
      throw new DOMException("Storage blocked", "SecurityError");
    });

    expect(saveState(stateWithPhoto())).toBe("not-saved");
    expect(loadState()).toEqual(saved);
  });

  it("does not warn about missing photos if a retry saves a photo-free state", () => {
    const setItem = storage();
    setItem.mockImplementationOnce(() => {
      throw new DOMException("Write interrupted");
    });
    const state = createSampleState();

    expect(saveState(state)).toBe("saved");
    expect(loadState()).toEqual(state);
  });
});
