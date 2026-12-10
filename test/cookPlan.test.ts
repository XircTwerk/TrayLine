import { describe, expect, it } from "vitest";
import { batchesToCut, buildCookPlan, planHeadline, COOK_PLAN_METHOD } from "../src/lib/cookPlan";
import { nextServiceDates, weekdayOf } from "../src/lib/dates";
import { createSampleState } from "../src/lib/seed";
import type { MenuItem, TrayRecord } from "../src/types";

describe("batchesToCut", () => {
  it("turns a 22 percent leftover on 14 pans into two fewer pans", () => {
    const cut = batchesToCut({
      plannedBatches: 14,
      leftoverRate: 0.22,
      targetRate: 0.08,
    });
    expect(cut.excessRate).toBeCloseTo(0.14, 8);
    expect(cut.rawCut).toBeCloseTo(1.96, 8);
    expect(cut.batchesFewer).toBe(2);
    expect(cut.recommendedBatches).toBe(12);
  });

  it("keeps the habitual plan when the excess rounds to zero", () => {
    const cut = batchesToCut({
      plannedBatches: 8,
      leftoverRate: 0.13,
      targetRate: 0.08,
    });
    expect(cut.rawCut).toBeCloseTo(0.4, 8);
    expect(cut.batchesFewer).toBe(0);
    expect(cut.recommendedBatches).toBe(8);
  });

  it("rounds half a batch toward cooking less", () => {
    const cut = batchesToCut({
      plannedBatches: 10,
      leftoverRate: 0.13,
      targetRate: 0.08,
    });
    expect(cut.rawCut).toBeCloseTo(0.5, 8);
    expect(cut.batchesFewer).toBe(1);
  });

  it("never drops the last batch", () => {
    const cut = batchesToCut({
      plannedBatches: 2,
      leftoverRate: 0.9,
      targetRate: 0.08,
    });
    expect(cut.batchesFewer).toBe(1);
    expect(cut.recommendedBatches).toBe(1);
  });

  it("does nothing when the item is not on the plan", () => {
    expect(
      batchesToCut({ plannedBatches: 0, leftoverRate: 0.5, targetRate: 0.08 }).recommendedBatches,
    ).toBe(0);
  });
});

function tray(date: string, fills: number[], item: MenuItem): TrayRecord {
  return {
    id: `t-${date}-${fills.length}`,
    serviceDate: date,
    capturedAt: `${date}T16:00:00`,
    source: "sample",
    imageId: null,
    photoDataUrl: null,
    lines: fills.map((fillFraction) => ({
      menuItemId: item.id,
      itemName: item.name,
      category: item.category,
      fillFraction,
      edibleFraction: 0.95,
      portionWeightOz: item.portionWeightOz,
      confidence: 0.9,
      note: "",
    })),
    overallConfidence: 0.9,
    provider: "demo",
    methodSummary: "test",
    sample: true,
    notes: "",
  };
}

describe("plan headlines", () => {
  it("states the Friday pizza recommendation in kitchen language", () => {
    const pizza: MenuItem = {
      id: "pizza",
      name: "Pizza",
      category: "pizza",
      portionWeightOz: 5,
      batchUnit: "pan",
      servingsPerBatch: 20,
      plannedBatches: { mon: 0, tue: 0, wed: 0, thu: 0, fri: 14 },
    };
    const dates = ["2026-11-13", "2026-11-20", "2026-11-27", "2026-12-04"];
    const fills = [0.24, 0.23, 0.22, 0.19];
    const trays = dates.map((date, index) => tray(date, Array.from({ length: 30 }, () => fills[index]), pizza));
    const [recommendation] = buildCookPlan({
      menu: [pizza],
      trays,
      production: [{ date: "2026-12-04", menuItemId: "pizza", batchesCooked: 13 }],
      settings: { targetLeftoverRate: 0.08, defaultMealsServed: 310 },
      dates: ["2026-12-11"],
      historyDates: dates,
    });
    expect(recommendation.leftoverRate).toBeCloseTo(0.22, 5);
    expect(recommendation.batchesFewer).toBe(2);
    expect(recommendation.recommendedBatches).toBe(12);
    expect(recommendation.lastCookedBatches).toBe(13);
    expect(recommendation.headline).toBe("Friday pizza leftovers were 22%. Cook two fewer pans.");
    expect(recommendation.reasoning).toContain("1.96");
    expect(recommendation.ready).toBe(true);
    expect(COOK_PLAN_METHOD.length).toBeGreaterThan(40);
  });

  it("holds the plan when fewer than eight trays include the item", () => {
    const pasta: MenuItem = {
      id: "pasta",
      name: "Pasta",
      category: "entree",
      portionWeightOz: 8,
      batchUnit: "hotel pan",
      servingsPerBatch: 20,
      plannedBatches: { mon: 0, tue: 10, wed: 0, thu: 0, fri: 0 },
    };
    const [recommendation] = buildCookPlan({
      menu: [pasta],
      trays: [tray("2026-12-01", [0.5, 0.5, 0.5], pasta)],
      production: [],
      settings: { targetLeftoverRate: 0.08, defaultMealsServed: 300 },
      dates: ["2026-12-08"],
      historyDates: ["2026-12-01"],
    });
    expect(recommendation.ready).toBe(false);
    expect(recommendation.batchesFewer).toBe(0);
    expect(recommendation.recommendedBatches).toBe(10);
    expect(recommendation.headline).toContain("needs more trays");
  });

  it("uses the batch unit when the cut is not a pan", () => {
    expect(
      planHeadline({
        name: "Milk",
        weekdayName: "Monday",
        batchUnit: "crate",
        leftoverRate: 0.2,
        habitualBatches: 6,
        batchesFewer: 1,
        ready: true,
      }),
    ).toBe("Monday milk leftovers were 20%. Set out one fewer crate.");
  });
});

describe("sample cafeteria cook plan", () => {
  const state = createSampleState();
  const upcoming = nextServiceDates(new Date(2026, 11, 5), 5);

  it("plans the week after Saturday, Dec 5 2026", () => {
    expect(upcoming).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"]);
    expect(weekdayOf("2026-12-04")).toBe("fri");
    expect(weekdayOf("2026-11-26")).toBe("thu");
  });

  it("uses actual counts from a service without tray readings", () => {
    const date = "2026-12-11";
    const forDate = "2026-12-18";
    const historyDates = state.days.map((day) => day.date);
    const plan = buildCookPlan({
      ...state,
      production: [
        { date, menuItemId: "pizza", batchesCooked: 0 },
        ...state.production,
        { date: "2026-12-14", menuItemId: "pizza", batchesCooked: 9 },
        { date, menuItemId: "milk", batchesCooked: 5 },
        { date: forDate, menuItemId: "pizza", batchesCooked: 10 },
      ],
      dates: [forDate],
      historyDates,
    });

    expect(historyDates).not.toContain(date);
    expect(plan.find((item) => item.menuItemId === "pizza")).toMatchObject({
      lastCookedDate: date,
      lastCookedBatches: 0,
      recommendedBatches: 12,
    });
    expect(plan.find((item) => item.menuItemId === "milk")).toMatchObject({
      lastCookedDate: date,
      lastCookedBatches: 5,
    });
    expect(plan.find((item) => item.menuItemId === "fruit")).toMatchObject({
      lastCookedDate: null,
      lastCookedBatches: null,
    });
  });

  it("recommends two fewer pizza pans from the seeded Fridays", () => {
    const plan = buildCookPlan({
      menu: state.menu,
      trays: state.trays,
      production: state.production,
      settings: state.settings,
      dates: upcoming,
      historyDates: state.days.map((day) => day.date),
    });
    const pizza = plan.find((item) => item.menuItemId === "pizza" && item.forDate === "2026-12-11");
    expect(pizza?.headline).toBe("Friday pizza leftovers were 22%. Cook two fewer pans.");
    expect(pizza?.traysWithItem).toBe(120);
    expect(pizza?.lastCookedBatches).toBe(13);

    const vegetables = plan.find((item) => item.menuItemId === "vegetables" && item.forDate === "2026-12-09");
    expect(vegetables?.batchesFewer).toBe(3);
    expect(vegetables?.headline).toBe(
      "Wednesday steamed vegetables leftovers were 40%. Cook three fewer hotel pans.",
    );

    const milk = plan.find((item) => item.menuItemId === "milk" && item.forDate === "2026-12-07");
    expect(milk?.batchesFewer).toBe(1);
    expect(milk?.headline).toBe("Monday milk leftovers were 20%. Set out one fewer crate.");

    const pasta = plan.find((item) => item.menuItemId === "pasta");
    expect(pasta?.batchesFewer).toBe(1);

    const tenders = plan.find((item) => item.menuItemId === "tenders");
    expect(tenders?.batchesFewer).toBe(0);
  });
});
