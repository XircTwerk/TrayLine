import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";
import { createSampleState } from "../src/lib/seed";
import type { AppState } from "../src/types";

const sample = createSampleState();
const service = { date: "2026-12-04", mealsServed: 120, sample: false };
const tray = sample.trays[0];
const zeroWasteTray = {
  ...tray,
  serviceDate: service.date,
  lines: tray.lines.map((line) => ({ ...line, fillFraction: 0 })),
};

function renderPath(path: string, state: AppState) {
  vi.stubGlobal("window", { location: new URL(path, "http://trayline.local") });
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(state) });
  return renderToStaticMarkup(createElement(App));
}

afterEach(() => vi.unstubAllGlobals());

describe("displaying waste after the last tray is deleted", () => {
  it("keeps the date and meal count on Today and shows zero only for a logged tray", () => {
    const state = { ...sample, days: [service], trays: [] };
    const unsampled = renderPath("/today", state);
    expect(unsampled).toContain("Log a tray to estimate waste for this service date.");
    expect(unsampled).toContain('value="120"');
    expect(unsampled).toContain("<td>—</td><td>—</td><td>0</td>");
    expect(unsampled).not.toContain('aria-label="Edible waste in pounds by service day and food category"');

    const zero = renderPath("/today", { ...state, trays: [zeroWasteTray] });
    expect(zero).toContain("<td>0.0 lb</td><td>0.00 oz</td><td>1</td>");
    expect(zero).toContain('aria-label="Edible waste in pounds by service day and food category"');
  });

  it("keeps the week and recovery in Ledger without plotting waste that was never measured", () => {
    const diversions = sample.diversions.filter((entry) => entry.date === service.date);
    const state = { ...sample, days: [service], trays: [], diversions };
    const page = renderPath("/ledger", state);
    expect(page).toContain('1<small class="sub">0 with trays</small>');
    expect(page).toContain("<td>—</td><td>—</td><td>—</td>");
    expect(page).toContain("Log a tray to see waste per meal.");
    expect(page).not.toContain('aria-label="Edible ounces per meal by week"');
    expect(page).toContain("Recovered food");
    expect(page).toContain("Share table");
  });
});
