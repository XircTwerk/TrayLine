import { useEffect, useMemo, useRef } from "react";
import { EmptyState } from "../components/States";
import { buildCookPlan } from "../lib/cookPlan";
import { nextServiceDates, parseISODate } from "../lib/dates";
import { demoPhotoById } from "../lib/demoPhotos";
import { estimateLineWeight } from "../lib/estimation";
import { formatOzPrecise, formatPct, pluralUnit } from "../lib/format";
import { createSampleState, DEFAULT_MENU, latestServiceDate } from "../lib/seed";
import { useRouter } from "../router";

const steps = [
  { id: "tray", label: "Sample tray" },
  { id: "formula", label: "Weight formula" },
  { id: "plan", label: "Cook plan" },
];

export function DemoPage() {
  const { searchParams, navigate } = useRouter();
  const step = steps.find(({ id }) => id === searchParams.get("step")) ?? steps[0];
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const photo = demoPhotoById("pizza-heavy");
  const pizza = photo?.lines.find((line) => line.menuItemId === "pizza");
  const portion = DEFAULT_MENU.find((item) => item.id === "pizza");
  if (!photo || !pizza || !portion) {
    return <EmptyState title="Sample tray unavailable" body="You can still use Capture to view the other sample trays." />;
  }

  const weight = estimateLineWeight({ ...pizza, portionWeightOz: portion.portionWeightOz });

  return (
    <div className="page demo-page">
      <header className="page-head">
        <h1 ref={heading} tabIndex={-1}>{step.label}</h1>
      </header>
      <ol className="demo-steps" aria-label="Judge walkthrough steps">
        {steps.map((item) => (
          <li key={item.id} aria-current={item === step ? "step" : undefined}>{item.label}</li>
        ))}
      </ol>

      {step.id === "tray" && (
        <section className="section demo-card">
          <img className="demo-photo" src={photo.src} alt="Sample lunch tray with a mostly uneaten pizza slice, green beans, and a sealed carton" />
          <h2>Friday pizza tray</h2>
          <p>{photo.caption} See how TrayLine turns the pizza left on this tray into ounces.</p>
          <button type="button" className="btn primary" onClick={() => navigate("/demo?step=formula")}>
            See the pizza formula
          </button>
        </section>
      )}

      {step.id === "formula" && (
        <section className="section demo-card">
          <h2>What was left on this tray?</h2>
          <dl className="demo-calculation">
            <div>
              <dt>{formatPct(pizza.fillFraction)} of a {portion.portionWeightOz.toFixed(1)} oz portion</dt>
              <dd>{formatOzPrecise(weight.grossOz)} left</dd>
            </div>
            <div>
              <dt>{formatPct(pizza.edibleFraction)} of those leftovers were edible</dt>
              <dd>{formatOzPrecise(weight.edibleOz)} edible</dd>
            </div>
          </dl>
          <p className="quiet">The cook plan uses the average fill across four sample Fridays.</p>
          <button type="button" className="btn primary" onClick={() => navigate("/demo?step=plan")}>
            See the Friday cook plan
          </button>
          <button type="button" className="btn ghost" onClick={() => navigate("/demo")}>
            Back to the sample tray
          </button>
        </section>
      )}

      {step.id === "plan" && <DemoPlan />}
    </div>
  );
}

function DemoPlan() {
  const { navigate } = useRouter();
  const pizza = useMemo(() => {
    const sample = createSampleState();
    const historyDates = sample.days.map((day) => day.date);
    const friday = latestServiceDate(historyDates, "fri");
    if (!friday) return undefined;

    return buildCookPlan({
      ...sample,
      dates: nextServiceDates(parseISODate(friday), 5),
      historyDates,
    }).find((item) => item.menuItemId === "pizza" && item.weekday === "fri");
  }, []);

  if (!pizza) {
    return <EmptyState title="Sample plan unavailable" body="The pizza recommendation needs the sample Friday history." />;
  }

  return (
    <section className="hero demo-card">
      <h2>{pizza.headline}</h2>
      <p>{pizza.reasoning}</p>
      <dl className="stats demo-plan-stats">
        <div>
          <dt>Usual cook</dt>
          <dd>{pizza.habitualBatches} {pluralUnit(pizza.batchUnit, pizza.habitualBatches)}</dd>
        </div>
        <div>
          <dt>Next Friday</dt>
          <dd>{pizza.recommendedBatches} {pluralUnit(pizza.batchUnit, pizza.recommendedBatches)}</dd>
        </div>
      </dl>
      <button type="button" className="btn primary" onClick={() => navigate("/")}>
        Back to Capture
      </button>
      <button type="button" className="btn ghost" onClick={() => navigate("/demo")}>
        Replay walkthrough
      </button>
    </section>
  );
}
