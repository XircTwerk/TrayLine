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
    expect(weeks.every((week) => (week.waste?.edibleLb ?? 0) > 0)).toBe(true);
    expect(weeks.every((week) => (week.waste?.lbPerStudent ?? 0) > 0)).toBe(true);
    const lastFriday = days.find((day) => day.date === "2026-12-04");
    expect(lastFriday?.traysSampled).toBe(30);
    expect(lastFriday?.categories.some((category) => category.category === "pizza")).toBe(true);
  });

  it("does not treat the short week as five days of waste per student", () => {
    const short = weeks[2];
    expect(short?.waste).toBeTruthy();
    if (!short?.waste) return;
    expect(short.waste.lbPerStudent).toBeCloseTo((short.waste.ozPerMeal * short.serviceDays) / 16, 8);
    expect(short.serviceDays).toBe(4);
  });
});

describe("service dates without tray readings", () => {
  it("preserves a deleted tray's service count and still counts a measured zero", () => {
    const state = createSampleState();
    const measured = { date: "2026-11-09", mealsServed: 20, sample: true };
    const unsampled = { date: "2026-11-10", mealsServed: 400, sample: false };
    const zero = { date: "2026-11-11", mealsServed: 30, sample: true };
    const tray = state.trays[0];
    const line = { ...tray.lines[0], fillFraction: 1, edibleFraction: 2 / 3, portionWeightOz: 6 };
    const days = rollupDays({
      days: [measured, unsampled, zero],
      trays: [
        { ...tray, serviceDate: measured.date, lines: [line] },
        { ...tray, serviceDate: zero.date, lines: [{ ...line, fillFraction: 0 }] },
      ],
    });
    expect(days[1]).toMatchObject({ ...unsampled, traysSampled: 0, waste: null });
    expect(days[2]).toMatchObject({ traysSampled: 1, waste: { edibleOzPerMeal: 0, edibleLb: 0 } });

    const [week] = rollupWeeks({ days, diversions: [], cookDown: [] });
    expect(week).toMatchObject({
      serviceDays: 3,
      mealsServed: 450,
      sampledDays: 2,
      waste: { edibleLb: 5, inedibleLb: 2.5, ozPerMeal: 2, lbPerStudent: 0.25 },
    });
  });

  it("shows an entirely unsampled service week without a waste trend or lost recovery", () => {
    const state = createSampleState();
    state.trays = state.trays.filter((tray) => tray.serviceDate < "2026-11-16" || tray.serviceDate > "2026-11-20");
    const weekly = withWeekOverWeek(rollupWeeks({
      days: rollupDays(state),
      diversions: updateShareTablePounds(state.diversions, "2026-11-18", 2.5),
      cookDown: allCookDown(state),
    }));
    expect(weekly[1]).toMatchObject({
      serviceDays: 5,
      mealsServed: state.days.slice(5, 10).reduce((sum, day) => sum + day.mealsServed, 0),
      sampledDays: 0,
      shortWeek: false,
      waste: null,
      ozPerMealDelta: null,
      lbPerStudentDelta: null,
      divertedLb: weekly[1].recoveredLb,
      cookDownLb: 0,
    });
    expect(weekly[1].recoveredLb).toBeGreaterThanOrEqual(2.5);
    expect(weekly[2].waste).not.toBeNull();
    expect(weekly[2].ozPerMealDelta).toBeNull();
    expect(weekly[2].lbPerStudentDelta).toBeNull();
    expect(weekly[3].cookDownLb).toBeCloseTo(1.128, 2);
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
      sampledDays: 0,
      waste: null,
      ozPerMealDelta: null,
      lbPerStudentDelta: null,
      recoveredLb: 2.5,
      divertedLb: 2.5,
    });
  });
});
