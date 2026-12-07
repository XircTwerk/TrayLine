import { describe, expect, it } from "vitest";
import {
  binaryFills,
  distributeFill,
  ediblePoundsFromPortions,
  estimateLineWeight,
  extrapolateServiceWaste,
  leftoverRate,
  sumWeights,
} from "../src/lib/estimation";

describe("estimateLineWeight", () => {
  it("multiplies fill fraction by the portion, then splits edible and inedible", () => {
    const weight = estimateLineWeight({
      fillFraction: 0.22,
      edibleFraction: 0.95,
      portionWeightOz: 5,
    });
    expect(weight.grossOz).toBeCloseTo(1.1, 5);
    expect(weight.edibleOz).toBeCloseTo(1.045, 5);
    expect(weight.inedibleOz).toBeCloseTo(0.055, 5);
    expect(weight.edibleOz + weight.inedibleOz).toBeCloseTo(weight.grossOz, 8);
  });

  it("treats a full unopened carton as the whole edible portion", () => {
    const weight = estimateLineWeight({
      fillFraction: 1,
      edibleFraction: 1,
      portionWeightOz: 8,
    });
    expect(weight).toEqual({ grossOz: 8, edibleOz: 8, inedibleOz: 0 });
  });

  it("keeps a banana peel in the inedible share", () => {
    const weight = estimateLineWeight({
      fillFraction: 0.35,
      edibleFraction: 0.05,
      portionWeightOz: 4,
    });
    expect(weight.grossOz).toBeCloseTo(1.4, 5);
    expect(weight.edibleOz).toBeCloseTo(0.07, 5);
    expect(weight.inedibleOz).toBeGreaterThan(weight.edibleOz);
  });

  it("clamps fractions and ignores a negative portion", () => {
    expect(
      estimateLineWeight({ fillFraction: 1.4, edibleFraction: -0.2, portionWeightOz: -3 }),
    ).toEqual({ grossOz: 0, edibleOz: 0, inedibleOz: 0 });
    expect(
      estimateLineWeight({ fillFraction: 2, edibleFraction: 2, portionWeightOz: 4 }).grossOz,
    ).toBe(4);
  });

  it("treats non-numeric input as zero", () => {
    expect(
      estimateLineWeight({ fillFraction: Number.NaN, edibleFraction: 1, portionWeightOz: 5 }),
    ).toEqual({ grossOz: 0, edibleOz: 0, inedibleOz: 0 });
  });
});

describe("sumWeights", () => {
  it("adds lines without dropping the inedible share", () => {
    const total = sumWeights([
      { fillFraction: 0.5, edibleFraction: 1, portionWeightOz: 4 },
      { fillFraction: 0.25, edibleFraction: 0, portionWeightOz: 4 },
    ]);
    expect(total.edibleOz).toBeCloseTo(2, 5);
    expect(total.inedibleOz).toBeCloseTo(1, 5);
    expect(total.grossOz).toBeCloseTo(3, 5);
  });
});

describe("extrapolateServiceWaste", () => {
  it("scales the sample to meals served", () => {
    const scaled = extrapolateServiceWaste({
      edibleOzSampled: 64,
      inedibleOzSampled: 16,
      grossOzSampled: 80,
      traysSampled: 32,
      mealsServed: 320,
    });
    expect(scaled.edibleOzPerMeal).toBeCloseTo(2, 5);
    expect(scaled.edibleLb).toBeCloseTo(40, 5);
    expect(scaled.inedibleLb).toBeCloseTo(10, 5);
    expect(scaled.grossLb).toBeCloseTo(50, 5);
  });

  it("returns zeros when no trays were photographed", () => {
    expect(
      extrapolateServiceWaste({
        edibleOzSampled: 10,
        inedibleOzSampled: 1,
        grossOzSampled: 11,
        traysSampled: 0,
        mealsServed: 300,
      }).edibleLb,
    ).toBe(0);
  });
});

describe("leftoverRate", () => {
  it("averages fill fractions and returns null when nothing was observed", () => {
    expect(leftoverRate([0.2, 0.24, 0.22])).toBeCloseTo(0.22, 8);
    expect(leftoverRate([])).toBeNull();
  });
});

describe("ediblePoundsFromPortions", () => {
  it("converts uncooked portions at the observed leftover rate into pounds", () => {
    const pounds = ediblePoundsFromPortions({
      portions: 40,
      leftoverRate: 0.19,
      portionWeightOz: 5,
      edibleFraction: 0.95,
    });
    expect(pounds).toBeCloseTo(2.25625, 5);
  });
});

describe("fill distributions", () => {
  it("keeps the requested mean inside the unit interval", () => {
    for (const mean of [0, 0.08, 0.19, 0.22, 0.4, 1]) {
      const values = distributeFill(30, mean);
      expect(values).toHaveLength(30);
      expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...values)).toBeLessThanOrEqual(1);
      const actual = values.reduce((sum, value) => sum + value, 0) / values.length;
      expect(actual).toBeCloseTo(mean, 8);
    }
  });

  it("builds full-or-empty milk with an exact count", () => {
    const values = binaryFills(30, 6);
    expect(values.filter((value) => value === 1)).toHaveLength(6);
    expect(values.reduce((sum, value) => sum + value, 0) / values.length).toBeCloseTo(0.2, 8);
  });
});
