import { describe, expect, it } from "vitest";
import { compareTrayWeight } from "../src/components/TrayScaleCheck";

describe("tray scale check", () => {
  it.each(["", " ", "-1", "not a weight", "Infinity"])("rejects invalid readings (%j)", (reading) => {
    expect(compareTrayWeight(reading, 12.79)).toBeNull();
  });

  it("compares a measured zero with the estimate", () => {
    expect(compareTrayWeight("0", 3)).toEqual({ measuredOz: 0, differenceOz: 3 });
  });

  it("uses the same precision as the displayed tray weight", () => {
    expect(compareTrayWeight("12.79", 12.79000000002)?.differenceOz).toBe(0);
  });

  it("reports a difference below the scale reading as negative", () => {
    expect(compareTrayWeight("14.5", 12.79)?.differenceOz).toBeCloseTo(-1.71);
  });
});
