const COUNT_WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];

export function formatOz(ounces: number): string {
  if (!Number.isFinite(ounces)) return "0 oz";
  const digits = Math.abs(ounces) >= 10 ? 0 : 1;
  return `${ounces.toFixed(digits)} oz`;
}

export function formatOzPrecise(ounces: number): string {
  if (!Number.isFinite(ounces)) return "0.00 oz";
  return `${ounces.toFixed(2)} oz`;
}

export function formatLb(pounds: number): string {
  if (!Number.isFinite(pounds)) return "0 lb";
  const digits = Math.abs(pounds) >= 100 ? 0 : 1;
  return `${pounds.toFixed(digits)} lb`;
}

export function formatPct(rate: number): string {
  if (!Number.isFinite(rate)) return "0%";
  return `${Math.round(rate * 100)}%`;
}

export function formatConfidence(value: number): string {
  if (!Number.isFinite(value)) return "0.00";
  return value.toFixed(2);
}

export function confidenceLabel(value: number): "High" | "Moderate" | "Low" {
  if (value >= 0.8) return "High";
  if (value >= 0.6) return "Moderate";
  return "Low";
}

export function countWord(count: number): string {
  if (Number.isInteger(count) && count >= 0 && count < COUNT_WORDS.length) {
    return COUNT_WORDS[count];
  }
  return String(count);
}

export function pluralUnit(unit: string, count: number): string {
  if (count === 1) return unit;
  if (unit === "hotel pan") return "hotel pans";
  return unit.endsWith("s") ? unit : `${unit}s`;
}

export function signedDelta(value: number, suffix: string, digits = 1): string {
  if (!Number.isFinite(value)) return "flat";
  const magnitude = Math.abs(value).toFixed(digits);
  if (Number(magnitude) === 0) return "flat";
  const arrow = value < 0 ? "down" : "up";
  return `${arrow} ${magnitude} ${suffix}`;
}
