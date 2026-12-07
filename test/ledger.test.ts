import { describe, expect, it } from "vitest";
import { allCookDown, rollupDays, rollupWeeks, withWeekOverWeek } from "../src/lib/ledger";
import { createSampleState, SAMPLE_DATES } from "../src/lib/seed";
import { weekdayOf } from "../src/lib/dates";

describe("sample ledger", () => {
  const state = createSampleState();
  const days = rollupDays(state);
  const cookDown = allCookDown(state);
  const weeks = withWeekOverWeek(
    rollupWeeks({ days, diversions: state.diversions, cookDown }),
  );

  it("covers four service weeks and skips the Thursday with no service", () => {
    expect(SAMPLE_DATES).toHaveLength(19);
    expect(SAMPLE_DATES).not.toContain("2026-11-26");
    for (const date of SAMPLE_DATES) {
      const weekday = weekdayOf(date);
      expect(weekday).not.toBeNull();
    }
    expect(weeks).toHaveLength(4);
    expect(weeks.map((week) => week.serviceDays)).toEqual([5, 5, 4, 5]);
    expect(weeks[2]?.shortWeek).toBe(true);
    expect(weeks[2]?.label).toBe("Nov 23–27");
    expect(weeks[3]?.label).toBe("Nov 30–Dec 4");
  });

  it("estimates cook-down only where the kitchen cooked under the habitual plan", () => {
    expect(cookDown).toHaveLength(1);
    expect(cookDown[0]?.date).toBe("2026-12-04");
    expect(cookDown[0]?.menuItemId).toBe("pizza");
    expect(cookDown[0]?.batchesNotCooked).toBe(1);
    expect(cookDown[0]?.leftoverRate).toBeCloseTo(0.19, 5);
    expect(cookDown[0]?.edibleLb).toBeCloseTo(1.128, 2);
    expect(weeks[3]?.cookDownLb).toBeCloseTo(1.128, 2);
    expect(weeks[0]?.cookDownLb).toBe(0);
  });

  it("keeps diverted pounds separate from tray waste and shows a week-over-week change", () => {
    expect(weeks[0]?.recoveredLb).toBeCloseTo(6, 5);
    expect(weeks[3]?.recoveredLb).toBeCloseTo(7.4, 5);
    expect(weeks[3]?.divertedLb).toBeCloseTo(weeks[3]!.recoveredLb + weeks[3]!.cookDownLb, 5);
    expect(weeks[0]?.ozPerMealDelta).toBeNull();
    expect(weeks[1]?.ozPerMealDelta).not.toBeNull();
    expect(weeks.every((week) => week.edibleLb > 0)).toBe(true);
    expect(weeks.every((week) => week.lbPerStudent > 0)).toBe(true);
    const lastFriday = days.find((day) => day.date === "2026-12-04");
    expect(lastFriday?.traysSampled).toBe(30);
    expect(lastFriday?.categories.some((category) => category.category === "pizza")).toBe(true);
  });

  it("does not treat the short week as five days of waste per student", () => {
    const short = weeks[2];
    expect(short).toBeDefined();
    if (!short) return;
    expect(short.lbPerStudent).toBeCloseTo((short.ozPerMeal * short.serviceDays) / 16, 8);
    expect(short.serviceDays).toBe(4);
  });
});
