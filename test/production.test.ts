import { describe, expect, it } from "vitest";
import { cookDownForDay } from "../src/lib/ledger";
import { productionWeekday, updateProductionCount } from "../src/lib/production";
import { createSampleState } from "../src/lib/seed";

const FRIDAY = "2026-12-04";
const THURSDAY = "2026-12-03";

describe("production counts", () => {
  it("records a weekday without creating a service day", () => {
    const state = createSampleState();
    const newDate = "2026-12-09";
    expect(updateProductionCount(state.production, newDate, "pizza", 14)).toContainEqual({
      date: newDate,
      menuItemId: "pizza",
      batchesCooked: 14,
    });
    expect(state.days.some((day) => day.date === newDate)).toBe(false);
  });

  it("replaces only the same date and item, preserves zero, and clears a blank count", () => {
    const otherDate = { date: THURSDAY, menuItemId: "pizza", batchesCooked: 9 };
    const otherItem = { date: FRIDAY, menuItemId: "milk", batchesCooked: 4 };
    const original = [...createSampleState().production, otherDate, otherItem];
    const updated = updateProductionCount(original, FRIDAY, "pizza", 0);

    expect(updated).toEqual([otherDate, otherItem, { date: FRIDAY, menuItemId: "pizza", batchesCooked: 0 }]);
    expect(updateProductionCount(updated, FRIDAY, "pizza", null)).toEqual([otherDate, otherItem]);
  });

  it("rejects invalid service dates and counts", () => {
    const original = createSampleState().production;

    expect(productionWeekday("2026-11-31")).toBe(null);
    expect(productionWeekday("2026-12-05")).toBe(null);
    expect(productionWeekday("")).toBe(null);
    expect(productionWeekday(FRIDAY)).toBe("fri");
    expect(updateProductionCount(original, FRIDAY, "pizza", -1)).toBe(original);
    expect(updateProductionCount(original, FRIDAY, "pizza", 1.5)).toBe(original);
    expect(updateProductionCount(original, "2026-12-05", "pizza", 5)).toBe(original);
  });

  it("feeds recorded batches into cook-down when the service has tray readings", () => {
    const state = createSampleState();
    const production = updateProductionCount(state.production, FRIDAY, "pizza", 12);
    const lines = cookDownForDay({ date: FRIDAY, menu: state.menu, trays: state.trays, production });
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ menuItemId: "pizza", batchesNotCooked: 2 });

    const productionOnlyDate = "2026-12-09";
    const withoutTrays = cookDownForDay({
      date: productionOnlyDate,
      menu: state.menu,
      trays: state.trays,
      production: updateProductionCount(production, productionOnlyDate, "pizza", 1),
    });
    expect(withoutTrays).toEqual([]);
  });
});
