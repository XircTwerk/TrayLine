import { describe, expect, it } from "vitest";
import { allCookDown, rollupDays, rollupWeeks, withWeekOverWeek } from "../src/lib/ledger";
import { createSampleState, SAMPLE_DATES } from "../src/lib/seed";
import { weekdayOf } from "../src/lib/dates";
import { sampleShareTablePoundsForDate, shareTablePoundsForDate, updateShareTablePounds } from "../src/lib/diversion";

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

describe("share-table recovery", () => {
  it("reports seeded share-table pounds separately from saved pounds and donations", () => {
    const original = createSampleState().diversions;
    const date = "2026-12-04";
    const logged = updateShareTablePounds(original, date, 2.5);

    expect(sampleShareTablePoundsForDate(logged, date)).toBe(5.4);
    expect(sampleShareTablePoundsForDate(logged, "2026-11-13")).toBe(6);
    expect(shareTablePoundsForDate(logged, date)).toBe(2.5);
    expect(sampleShareTablePoundsForDate(updateShareTablePounds([], date, 2.5), date)).toBeNull();
  });

  it("updates one entry per date without changing existing sample recovery", () => {
    const original = createSampleState().diversions;
    const date = "2026-12-04";
    const logged = updateShareTablePounds(original, date, 2.5);
    expect(logged).toHaveLength(original.length + 1);
    expect(shareTablePoundsForDate(logged, date)).toBe(2.5);
    expect(updateShareTablePounds(logged, date, 2.5)).toBe(logged);

    const corrected = updateShareTablePounds(logged, date, 3);
    expect(corrected).toHaveLength(logged.length);
    expect(shareTablePoundsForDate(corrected, date)).toBe(3);
    expect(updateShareTablePounds(corrected, date, 0)).toEqual(original);
  });

  it("ignores invalid weights and dates instead of changing recovery records", () => {
    const entries = createSampleState().diversions;
    expect(updateShareTablePounds(entries, "2026-12-04", -1)).toBe(entries);
    expect(updateShareTablePounds(entries, "2026-12-04", Infinity)).toBe(entries);
    expect(updateShareTablePounds(entries, "2026-12-04", NaN)).toBe(entries);
    expect(updateShareTablePounds(entries, "2026-02-30", 2)).toBe(entries);
    expect(updateShareTablePounds(entries, "", 2)).toBe(entries);
  });

  it("includes food set aside on a date with no recorded meals in the same week", () => {
    const state = createSampleState();
    const weeks = rollupWeeks({
      days: rollupDays(state),
      diversions: updateShareTablePounds(state.diversions, "2026-11-26", 2.5),
      cookDown: allCookDown(state),
    });
    expect(weeks[2]).toMatchObject({
      label: "Nov 23–27",
      serviceDays: 4,
      recoveredLb: 5.6,
    });
  });

  it("shows a recovery-only week without inventing meals or a waste trend", () => {
    const state = createSampleState();
    const weeks = withWeekOverWeek(rollupWeeks({
      days: rollupDays(state),
      diversions: updateShareTablePounds(state.diversions, "2026-12-09", 2.5),
      cookDown: allCookDown(state),
    }));
    expect(weeks[4]).toMatchObject({
      label: "Dec 7–9",
      serviceDays: 0,
      shortWeek: false,
      mealsServed: 0,
      edibleLb: 0,
      ozPerMealDelta: null,
      lbPerStudentDelta: null,
      recoveredLb: 2.5,
      divertedLb: 2.5,
    });
  });
});
