import { useState } from "react";
import { EmptyState, PageHeader } from "../components/States";
import { TrayScaleCheck } from "../components/TrayScaleCheck";
import { formatLongDate, formatWeekdayDate } from "../lib/dates";
import { demoPhotoById } from "../lib/demoPhotos";
import { estimateLineWeight, sumWeights } from "../lib/estimation";
import { confidenceLabel, formatConfidence, formatOzPrecise, formatPct } from "../lib/format";
import { trayPhotoSrc } from "../lib/tray";
import { useRouter } from "../router";
import { useStore } from "../store";
import { CATEGORY_LABEL, type TrayLine } from "../types";

export function TrayPage({ id }: { id: string | null }) {
  const { navigate } = useRouter();
  const { state, updateTrayLine, deleteTray } = useStore();
  const [confirming, setConfirming] = useState(false);
  const tray = state.trays.find((item) => item.id === id);

  if (!tray) {
    return (
      <div className="page">
        <EmptyState title="This tray is not in the ledger" body="It may have been deleted, or the link is out of date.">
          <button type="button" className="btn primary" onClick={() => navigate("/")}>
            Back to capture
          </button>
        </EmptyState>
      </div>
    );
  }

  const weights = sumWeights(tray.lines);
  const photo = trayPhotoSrc(tray);
  const pizzaLines = photo ? tray.lines.filter((line) => line.category === "pizza") : [];
  const samplePhoto = tray.imageId ? demoPhotoById(tray.imageId) : null;
  const photoAlt = tray.photoDataUrl
    ? `Tray photo for ${formatLongDate(tray.serviceDate)}`
    : samplePhoto?.alt ?? "Sample tray photo";
  const edibleShare = weights.grossOz > 0 ? weights.edibleOz / weights.grossOz : 0;
  const adjusted = tray.lines.some((line) => line.adjusted);

  return (
    <div className="page tray-reading">
      <PageHeader
        eyebrow={providerLabel(tray.provider, tray.imageId)}
        title={samplePhoto?.title ?? "Tray reading"}
        lede={`${formatLongDate(tray.serviceDate)}. Confidence ${confidenceLabel(tray.overallConfidence).toLowerCase()}, ${formatConfidence(tray.overallConfidence)}.`}
      />

      <div className="tray-photo">
        <div className={pizzaLines.length ? "photo-frame with-pizza-formula" : "photo-frame"}>
          {photo ? (
            <img src={photo} alt={photoAlt} />
          ) : (
            <div className="placeholder">
              <p>No photograph stored for this counted tray.</p>
              <p>The weight still comes from the saved fill fractions.</p>
            </div>
          )}
        </div>
        {pizzaLines.length > 0 && (
          <section className="section pizza-formula" aria-labelledby="pizza-formula-title">
            <h2 id="pizza-formula-title">Pizza formula</h2>
            {pizzaLines.map((line) => (
              <div key={line.menuItemId}>
                {pizzaLines.length > 1 && <h3>{line.itemName}</h3>}
                <LineFormula line={line} />
              </div>
            ))}
          </section>
        )}
      </div>

      <section className="summary-card" aria-label="Tray totals">
        <div className="kpis">
          <article className="kpi">
            <strong>{formatOzPrecise(weights.edibleOz)}</strong>
            <span>Edible</span>
          </article>
          <article className="kpi">
            <strong>{formatOzPrecise(weights.inedibleOz)}</strong>
            <span>Inedible</span>
          </article>
          <article className="kpi">
            <strong>{formatOzPrecise(weights.grossOz)}</strong>
            <span>Total</span>
          </article>
        </div>
        {weights.grossOz > 0 ? (
          <div className="split-bar" aria-hidden="true">
            <span className="split-edible" style={{ width: `${edibleShare * 100}%` }} />
            <span className="split-inedible" style={{ width: `${(1 - edibleShare) * 100}%` }} />
          </div>
        ) : (
          <p className="quiet">Nothing measurable left on this tray.</p>
        )}
        <p className="quiet">
          Edible is food a student could still have eaten. Peel, core, and packaging stay in the inedible share.
        </p>
      </section>

      <TrayScaleCheck key={tray.id} estimatedOz={weights.grossOz} />

      <section className="section">
        <h2>By category</h2>
        {tray.lines.length === 0 ? (
          <p className="quiet">Nothing on this tray matched the menu.</p>
        ) : (
          <div className="line-list">
            {tray.lines.map((line) => (
              <article key={line.menuItemId} className="line-card">
                <header>
                  <h3>{line.itemName}</h3>
                  <span className="pill">{CATEGORY_LABEL[line.category]}</span>
                </header>
                <LineFormula line={line} className={photo && line.category === "pizza" ? "pizza-formula-inline" : ""} />
                {line.note ? <p className="quiet">{line.note}</p> : null}
                <label>
                  Fill fraction
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={line.fillFraction}
                    aria-valuetext={formatPct(line.fillFraction)}
                    onChange={(event) =>
                      updateTrayLine(tray.id, line.menuItemId, { fillFraction: Number(event.target.value) })
                    }
                  />
                </label>
                <label>
                  Edible share of what is left
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={line.edibleFraction}
                    aria-valuetext={formatPct(line.edibleFraction)}
                    onChange={(event) =>
                      updateTrayLine(tray.id, line.menuItemId, { edibleFraction: Number(event.target.value) })
                    }
                  />
                </label>
                <p className="quiet">
                  {confidenceLabel(line.confidence)} confidence · {formatConfidence(line.confidence)}
                  {line.adjusted ? " · adjusted by hand" : ""}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="method">
        <h2>How this weight was made</h2>
        <p>{tray.methodSummary}</p>
        {adjusted ? <p>A person moved a slider after the reading. That line’s confidence is set to 0.95.</p> : null}
        {tray.notes ? <p>{tray.notes}</p> : null}
      </section>

      <div className="capture-actions">
        <button type="button" className="btn ghost" onClick={() => navigate(`/today?date=${tray.serviceDate}`)}>
          {formatWeekdayDate(tray.serviceDate)} on the board
        </button>
        <button type="button" className="btn danger" onClick={() => setConfirming(true)}>
          Remove this tray
        </button>
      </div>
      {confirming ? (
        <div className="confirm">
          <p>Remove this tray from the ledger? The day total will change.</p>
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              deleteTray(tray.id);
              navigate(`/today?date=${tray.serviceDate}`);
            }}
          >
            Remove
          </button>
          <button type="button" className="btn ghost" onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      ) : null}
    </div>
  );
}

function LineFormula({ line, className = "" }: { line: TrayLine; className?: string }) {
  const weight = estimateLineWeight(line);
  return (
    <p className={className ? `formula ${className}` : "formula"}>
      {formatPct(line.fillFraction)} fill × {line.portionWeightOz.toFixed(1)} oz portion ={" "}
      {formatOzPrecise(weight.grossOz)} on the tray. × {formatPct(line.edibleFraction)} edible ={" "}
      <strong>{formatOzPrecise(weight.edibleOz)} edible</strong>
      {weight.inedibleOz >= 0.05 ? `, ${formatOzPrecise(weight.inedibleOz)} inedible` : ""}.
    </p>
  );
}

function providerLabel(provider: string, imageId: string | null): string {
  if (provider === "openai") return "OpenAI vision";
  if (imageId) return "Pre-measured sample";
  return "Sample count";
}
