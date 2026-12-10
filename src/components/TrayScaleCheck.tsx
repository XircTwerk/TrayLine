import { useId, useState } from "react";
import { formatOzPrecise } from "../lib/format";

export function TrayScaleCheck({ estimatedOz }: { estimatedOz: number }) {
  const [scaleWeight, setScaleWeight] = useState("");
  const instructionsId = useId();
  const comparison = compareTrayWeight(scaleWeight, estimatedOz);
  const invalid = scaleWeight.trim() !== "" && comparison === null;

  return (
    <details className="section scale-check">
      <summary>Compare with a scale</summary>
      <div className="scale-check-body">
        <p id={instructionsId} className="quiet">
          Set the scale to ounces and tare an empty container. Weigh only the edible and inedible leftovers
          included in this reading.
        </p>
        <label className="inline-field">
          Net leftover weight (oz)
          <input
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            aria-describedby={instructionsId}
            aria-invalid={invalid || undefined}
            value={scaleWeight}
            onChange={(event) => setScaleWeight(event.target.value)}
          />
        </label>
        <p className="quiet">Use the difference as a reference when reviewing portion weights in Menu setup.</p>
        <div role="status" aria-atomic="true">
          {invalid ? <p>Enter an ounce value of zero or more.</p> : null}
          {comparison ? (
            <p>
              TrayLine estimates <strong>{formatOzPrecise(estimatedOz)}</strong>. The scale reads{" "}
              <strong>{formatOzPrecise(comparison.measuredOz)}</strong>.{" "}
              {comparison.differenceOz === 0
                ? "The weights match to the nearest hundredth of an ounce."
                : `The estimate is ${formatOzPrecise(Math.abs(comparison.differenceOz))} ${comparison.differenceOz > 0 ? "higher" : "lower"} than the scale reading.`}
            </p>
          ) : null}
        </div>
      </div>
    </details>
  );
}

export function compareTrayWeight(scaleWeight: string, estimatedOz: number) {
  const measuredOz = Number(scaleWeight);
  if (scaleWeight.trim() === "" || !Number.isFinite(measuredOz) || measuredOz < 0) return null;

  return {
    measuredOz,
    differenceOz: Number(estimatedOz.toFixed(2)) - Number(measuredOz.toFixed(2)),
  };
}
