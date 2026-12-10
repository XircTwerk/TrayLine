import { describe, expect, it } from "vitest";
import { buildCookPlan } from "../src/lib/cookPlan";
import { createSampleState } from "../src/lib/seed";
import type { ServiceRunout } from "../src/types";

function fridayPizza(runouts?: ServiceRunout[]) {
  const state = createSampleState();
  return buildCookPlan({
    menu: state.menu,
    trays: state.trays,
    production: state.production,
    settings: state.settings,
    dates: ["2026-12-11"],
    historyDates: state.days.map((day) => day.date),
    runouts,
  }).find((item) => item.menuItemId === "pizza");
}

describe("last service run-outs", () => {
  it("keeps the usual batch count and suggests a review after a matching run-out", () => {
    const result = fridayPizza([{ date: "2026-12-04", menuItemId: "pizza" }]);
    expect(result).toMatchObject({
      lastServiceRanOut: true,
      recommendedBatches: 14,
      batchesFewer: 0,
      avoidedEdibleLb: 0,
    });
    expect(result?.headline).toContain("ran out of pizza last Friday");
    expect(result?.reasoning).toContain("Consider preparing more");
  });

  it.each([
    undefined,
    [{ date: "2026-11-27", menuItemId: "pizza" }],
    [{ date: "2026-12-03", menuItemId: "pizza" }],
    [{ date: "2026-12-04", menuItemId: "milk" }],
    [{ date: "2026-12-11", menuItemId: "pizza" }],
  ])("keeps the seeded recommendation with no relevant run-out %j", (runouts) => {
    const result = fridayPizza(runouts);
    expect(result).toMatchObject({
      lastServiceRanOut: false,
      recommendedBatches: 12,
      headline: "Friday pizza leftovers were 22%. Cook two fewer pans.",
    });
  });
});
