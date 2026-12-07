import { useMemo } from "react";
import { EmptyState, PageHeader } from "../components/States";
import { buildCookPlan, COOK_PLAN_METHOD, type CookRecommendation } from "../lib/cookPlan";
import { formatWeekdayDate, nextServiceDates } from "../lib/dates";
import { confidenceLabel, formatConfidence, formatLb, formatPct, pluralUnit } from "../lib/format";
import { useRouter } from "../router";
import { useStore } from "../store";

export function PlanPage() {
  const { navigate } = useRouter();
  const { state } = useStore();
  const dates = useMemo(() => nextServiceDates(new Date(), 5), []);
  const plan = useMemo(
    () =>
      buildCookPlan({
        menu: state.menu,
        trays: state.trays,
        production: state.production,
        settings: state.settings,
        dates,
        historyDates: state.days.map((day) => day.date),
      }),
    [state, dates],
  );
  const cuts = plan.filter((item) => item.ready && item.batchesFewer > 0);
  const pizza = cuts.find((item) => item.menuItemId === "pizza");
  const biggest = [...cuts].sort((a, b) => b.avoidedEdibleLb - a.avoidedEdibleLb)[0];
  const hero = pizza ?? biggest;

  if (plan.length === 0) {
    return (
      <div className="page">
        <PageHeader
          eyebrow="Production"
          title="Next cook"
          lede="Recommendations appear when a menu item has a weekday batch count."
        />
        <EmptyState title="Nothing is on the plan" body="Add portions and weekday batches in Menu setup, or restore the sample cafeteria.">
          <button type="button" className="btn primary" onClick={() => navigate("/menu")}>
            Menu setup
          </button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Production"
        title="Next cook"
        lede={`The next service is ${dates[0] ? formatWeekdayDate(dates[0]) : "the next weekday"}. Recommendations use the leftover rate for that weekday. The buffer is ${formatPct(state.settings.targetLeftoverRate)}.`}
      />

      {hero ? (
        <section className="hero">
          <p className="eyebrow">{hero.weekdayName}</p>
          <h2>{hero.headline}</h2>
          <p>{hero.reasoning}</p>
          <p className="hero-aside">
            About {formatLb(hero.avoidedEdibleLb)} edible not prepared, if those batches would have come back at the same rate.
            {hero.lastCookedBatches !== null && hero.lastCookedDate && hero.lastCookedBatches !== hero.habitualBatches
              ? ` Last ${hero.weekdayName} cooked ${hero.lastCookedBatches} ${pluralUnit(hero.batchUnit, hero.lastCookedBatches)}, under the habitual ${hero.habitualBatches}.`
              : ""}
          </p>
        </section>
      ) : (
        <section className="hero quiet-hero">
          <h2>No batch cuts this week.</h2>
          <p>Every item with enough trays is inside the buffer, or the excess rounds to less than one batch.</p>
        </section>
      )}

      {biggest && hero && biggest.menuItemId !== hero.menuItemId ? (
        <p className="callout">
          Largest cut by weight: {biggest.headline} About {formatLb(biggest.avoidedEdibleLb)} edible.
        </p>
      ) : null}

      {dates.map((date) => {
        const items = plan
          .filter((item) => item.forDate === date)
          .sort((a, b) => b.batchesFewer - a.batchesFewer || b.avoidedEdibleLb - a.avoidedEdibleLb);
        return (
          <section key={date} className="section">
            <h2>{formatWeekdayDate(date)}</h2>
            <div className="plan-list">
              {items.map((item) => (
                <PlanCard key={`${item.forDate}-${item.menuItemId}`} item={item} />
              ))}
            </div>
          </section>
        );
      })}

      <section className="method">
        <h2>How a recommendation is made</h2>
        <p>{COOK_PLAN_METHOD}</p>
        <p>The plan does not add batches. It only cuts. A line that runs out has to be recorded before TrayLine will cook more.</p>
      </section>
    </div>
  );
}

function PlanCard({ item }: { item: CookRecommendation }) {
  return (
    <article className={item.batchesFewer > 0 ? "plan-card cut" : "plan-card"}>
      <header>
        <h3>{item.name}</h3>
        <p className="headline">{item.headline}</p>
      </header>
      <dl className="stats">
        <div>
          <dt>Leftover rate</dt>
          <dd>{item.leftoverRate === null ? "—" : formatPct(item.leftoverRate)}</dd>
        </div>
        <div>
          <dt>Trays</dt>
          <dd>{item.traysWithItem}</dd>
        </div>
        <div>
          <dt>Habitual</dt>
          <dd>
            {item.habitualBatches} {pluralUnit(item.batchUnit, item.habitualBatches)}
          </dd>
        </div>
        <div>
          <dt>Recommend</dt>
          <dd>
            {item.recommendedBatches} {pluralUnit(item.batchUnit, item.recommendedBatches)}
          </dd>
        </div>
        <div>
          <dt>Confidence</dt>
          <dd>
            {confidenceLabel(item.confidence)} · {formatConfidence(item.confidence)}
          </dd>
        </div>
      </dl>
      <p className="reasoning">{item.reasoning}</p>
      {item.batchesFewer > 0 ? (
        <p className="quiet">About {formatLb(item.avoidedEdibleLb)} edible avoided on this service.</p>
      ) : null}
    </article>
  );
}
