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
        runouts: state.runouts,
      }),
    [state, dates],
  );
  const cuts = plan.filter((item) => item.ready && item.batchesFewer > 0);
  const pizza = cuts.find((item) => item.menuItemId === "pizza");
  const biggest = [...cuts].sort((a, b) => b.avoidedEdibleLb - a.avoidedEdibleLb)[0];
  const hero = pizza ?? biggest;
  const sampleNote = state.sampleHistory
    ? "Sample data. This cook plan uses fictional tray readings."
    : state.trays.some((tray) => tray.sample)
      ? "This cook plan includes sample tray readings."
      : null;

  if (plan.length === 0) {
    return (
      <div className="page plan-page">
        <PageHeader eyebrow="Production" title="Next cook" />
        {sampleNote ? <p className="plan-print-note">{sampleNote}</p> : null}
        <EmptyState title="No batches planned yet" body="Enter your usual batches by weekday in Menu setup, or restore the sample cafeteria to try a plan.">
          <button type="button" className="btn ghost" onClick={() => navigate("/production")}>
            Record batches cooked
          </button>
          <button type="button" className="btn primary" onClick={() => navigate("/menu")}>
            Menu setup
          </button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="page plan-page">
      <PageHeader
        eyebrow="Production"
        title="Next cook"
        lede={`The next service is ${dates[0] ? formatWeekdayDate(dates[0]) : "the next weekday"}. The plan uses what usually comes back on that weekday, with a leftover buffer of ${formatPct(state.settings.targetLeftoverRate)}.`}
      />
      {sampleNote ? <p className="plan-print-note">{sampleNote}</p> : null}

      <div className="capture-actions">
        <button type="button" className="btn ghost" onClick={() => navigate("/production")}>
          Record batches cooked
        </button>
      </div>

      {hero ? (
        <section className="hero">
          <p className="eyebrow">{hero.weekdayName}</p>
          <h2>{hero.headline}</h2>
          <p>{hero.reasoning}</p>
          <p className="hero-aside">
            Cooking less could prevent about {formatLb(hero.avoidedEdibleLb)} of edible waste if the extra batches would come back at the same rate.
            {hero.lastCookedBatches !== null && hero.lastCookedDate && hero.lastCookedBatches !== hero.habitualBatches
              ? ` Last ${hero.weekdayName}, the kitchen cooked ${hero.lastCookedBatches} ${pluralUnit(hero.batchUnit, hero.lastCookedBatches)}. The usual plan is ${hero.habitualBatches}.`
              : ""}
          </p>
        </section>
      ) : (
        <section className="hero quiet-hero">
          <h2>No batch cuts in this plan</h2>
          <p>For items with enough trays, leftovers are within the buffer or too small to suggest cutting a whole batch.</p>
        </section>
      )}

      {biggest && hero && biggest.menuItemId !== hero.menuItemId ? (
        <p className="callout">
          {biggest.headline} That’s the largest estimated reduction at about {formatLb(biggest.avoidedEdibleLb)} of edible waste.
        </p>
      ) : null}

      {plan.some((item) => item.lastServiceRanOut) ? (
        <section className="callout">
          <p>A line ran out at the last matching service. Review the item before setting the next batch count.</p>
          <button type="button" className="btn ghost" onClick={() => navigate("/menu")}>
            Review usual batches
          </button>
        </section>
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
        <h2>How TrayLine plans a cook</h2>
        <p>{COOK_PLAN_METHOD}</p>
        <p>TrayLine keeps or reduces your usual batch count.</p>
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
          <dt>Usual batches</dt>
          <dd>
            {item.habitualBatches} {pluralUnit(item.batchUnit, item.habitualBatches)}
          </dd>
        </div>
        <div>
          <dt>Suggested batches</dt>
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
        <p className="quiet">About {formatLb(item.avoidedEdibleLb)} less edible waste for this service.</p>
      ) : null}
    </article>
  );
}
