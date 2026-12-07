export interface WeightEstimate {
  grossOz: number;
  edibleOz: number;
  inedibleOz: number;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/**
 * Weight left on a tray.
 * Gross ounces = fill fraction × standard portion weight.
 * Edible ounces = gross × edible share of what remains.
 * Inedible ounces are the rest (peel, core, bone, or a wrapper that was weighed as food).
 */
export function estimateLineWeight(line: {
  fillFraction: number;
  edibleFraction: number;
  portionWeightOz: number;
}): WeightEstimate {
  const fill = clamp01(line.fillFraction);
  const edible = clamp01(line.edibleFraction);
  const portion = Math.max(0, line.portionWeightOz);
  const grossOz = fill * portion;
  const edibleOz = grossOz * edible;
  return {
    grossOz,
    edibleOz,
    inedibleOz: grossOz - edibleOz,
  };
}

export function sumWeights(
  lines: Array<{ fillFraction: number; edibleFraction: number; portionWeightOz: number }>,
): WeightEstimate {
  return lines.reduce<WeightEstimate>(
    (total, line) => {
      const weight = estimateLineWeight(line);
      return {
        grossOz: total.grossOz + weight.grossOz,
        edibleOz: total.edibleOz + weight.edibleOz,
        inedibleOz: total.inedibleOz + weight.inedibleOz,
      };
    },
    { grossOz: 0, edibleOz: 0, inedibleOz: 0 },
  );
}

export function ouncesToPounds(ounces: number): number {
  return ounces / 16;
}

export interface ServiceWaste {
  edibleLb: number;
  inedibleLb: number;
  grossLb: number;
  edibleOzPerMeal: number;
  inedibleOzPerMeal: number;
}

/**
 * Scale a sample of trays to the meals served.
 * Assumption, stated in the product: photographed trays are a fair sample of the service.
 * Per-meal ounces = ounces on the photographed trays / trays photographed.
 * Service pounds = per-meal ounces × meals served / 16.
 * Zero trays yields zeros rather than a divide-by-zero.
 */
export function extrapolateServiceWaste(input: {
  edibleOzSampled: number;
  inedibleOzSampled: number;
  grossOzSampled: number;
  traysSampled: number;
  mealsServed: number;
}): ServiceWaste {
  const trays = Math.max(0, input.traysSampled);
  const meals = Math.max(0, input.mealsServed);
  if (trays === 0 || meals === 0) {
    return {
      edibleLb: 0,
      inedibleLb: 0,
      grossLb: 0,
      edibleOzPerMeal: 0,
      inedibleOzPerMeal: 0,
    };
  }
  const edibleOzPerMeal = input.edibleOzSampled / trays;
  const inedibleOzPerMeal = input.inedibleOzSampled / trays;
  const grossOzPerMeal = input.grossOzSampled / trays;
  return {
    edibleOzPerMeal,
    inedibleOzPerMeal,
    edibleLb: ouncesToPounds(edibleOzPerMeal * meals),
    inedibleLb: ouncesToPounds(inedibleOzPerMeal * meals),
    grossLb: ouncesToPounds(grossOzPerMeal * meals),
  };
}

/**
 * Leftover rate for cook planning: the mean fill fraction on trays where the item was present.
 * A result of 0.22 means 22% of a standard portion was still on the tray.
 */
export function leftoverRate(fillFractions: number[]): number | null {
  if (fillFractions.length === 0) return null;
  return mean(fillFractions.map((value) => clamp01(value)));
}

/**
 * Edible pounds implied by a number of portions coming back at a leftover rate.
 * Used for "cook fewer batches" and for cook-down already taken.
 */
export function ediblePoundsFromPortions(input: {
  portions: number;
  leftoverRate: number;
  portionWeightOz: number;
  edibleFraction: number;
}): number {
  const ounces =
    Math.max(0, input.portions) *
    clamp01(input.leftoverRate) *
    Math.max(0, input.portionWeightOz) *
    clamp01(input.edibleFraction);
  return ouncesToPounds(ounces);
}

/**
 * Spread values around `mean` without changing the mean.
 * Mass only moves between pairs, and only when both results stay inside 0–1.
 */
export function distributeFill(count: number, meanFill: number): number[] {
  if (count <= 0) return [];
  const target = clamp01(meanFill);
  const values = Array.from({ length: count }, () => target);
  const amplitude = Math.min(target, 1 - target, 0.15);
  for (let index = 0; index + 1 < count; index += 2) {
    const direction = index % 4 === 0 ? 1 : -1;
    const delta = amplitude * (0.45 + (index % 5) * 0.1) * direction;
    const left = values[index] + delta;
    const right = values[index + 1] - delta;
    if (left >= 0 && left <= 1 && right >= 0 && right <= 1) {
      values[index] = left;
      values[index + 1] = right;
    }
  }
  return values;
}

/** `fullCount` trays at 1 and the rest at 0. Used for milk, which comes back full or empty. */
export function binaryFills(count: number, fullCount: number): number[] {
  const full = Math.min(Math.max(0, count), Math.max(0, Math.round(fullCount)));
  return Array.from({ length: Math.max(0, count) }, (_, index) => (index < full ? 1 : 0));
}
