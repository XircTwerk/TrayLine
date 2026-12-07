import { useMemo, useState } from "react";
import { DiversionBars, TrendLine } from "../components/Charts";
import { EmptyState, PageHeader } from "../components/States";
import { formatShortDate } from "../lib/dates";
import { formatLb, formatOzPrecise, signedDelta } from "../lib/format";
import { allCookDown, COOK_DOWN_METHOD, rollupDays, rollupWeeks, withWeekOverWeek } from "../lib/ledger";
import { useRouter } from "../router";
import { useStore } from "../store";

const KIND_LABEL = {
  "share-table": "Share table",
  donation: "Donation",
} as const;

export function LedgerPage() {
  const { navigate } = useRouter();
  const { state } = useStore();
  const weeks = useMemo(() => {
    const days = rollupDays(state);
    const cookDown = allCookDown(state);
    return {
      cookDown,
      weeks: withWeekOverWeek(rollupWeeks({ days, diversions: state.diversions, cookDown })),
    };
  }, [state]);

  if (weeks.weeks.length === 0) {
    return (
      <div className="page">
        <PageHeader
          eyebrow="Ledger"
          title="Waste ledger"
          lede="Pounds wasted and pounds diverted, week over week."
        />
        <EmptyState title="The ledger is empty" body="Count a service, or restore the sample cafeteria to see four weeks of trend.">
          <button type="button" className="btn primary" onClick={() => navigate("/menu")}>
            Restore from menu setup
          </button>
        </EmptyState>
      </div>
    );
  }

  const first = weeks.weeks[0];
  const last = weeks.weeks[weeks.weeks.length - 1];
  const diversions = [...state.diversions].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="page">
      <PageHeader
        eyebrow="Ledger"
        title="Waste ledger"
        lede="The comparable trend is edible ounces per meal. Pounds per student assume a student who ate every service day that week."
      />

      {first && last && weeks.weeks.length > 1 ? (
        <section className="hero">
          <p className="eyebrow">
            {first.label} to {last.label}
          </p>
          <h2>Latest week: {formatOzPrecise(last.ozPerMeal)} edible per meal.</h2>
          <p>
            The first week was {formatOzPrecise(first.ozPerMeal)} per meal, {signedDelta(displayedOzDelta(last.ozPerMeal, first.ozPerMeal) ?? 0, "oz", 2)}. A student who ate every day of the latest week accounts for about {formatLb(last.lbPerStudent)}. Diverted food that week is {formatLb(last.divertedLb)}: {formatLb(last.recoveredLb)} recovered and {formatLb(last.cookDownLb)} estimated cook-down. Milk dominates the weight, because an unopened carton is a full 8 oz portion.
          </p>
        </section>
      ) : null}

      <section className="section">
        <h2>Week over week</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Week</th>
                <th>Days</th>
                <th>Edible</th>
                <th>Per meal</th>
                <th>Per student</th>
                <th>Vs prior meal</th>
                <th>Diverted</th>
              </tr>
            </thead>
            <tbody>
              {weeks.weeks.map((week, index) => {
                const prior = index > 0 ? weeks.weeks[index - 1].ozPerMeal : null;
                const delta = displayedOzDelta(week.ozPerMeal, prior);
                return (
                  <tr key={week.start}>
                    <td>
                      {week.label}
                      {week.shortWeek ? <small className="sub"> Short week</small> : null}
                    </td>
                    <td>{week.serviceDays}</td>
                    <td>{formatLb(week.edibleLb)}</td>
                    <td>{formatOzPrecise(week.ozPerMeal)}</td>
                    <td>{formatLb(week.lbPerStudent)}</td>
                    <td className={deltaClass(delta)}>
                      {delta === null ? "—" : signedDelta(delta, "oz", 2)}
                    </td>
                    <td>{formatLb(week.divertedLb)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="quiet">
          Per student is the average edible ounces per meal, times the service days that week, divided by 16. A short week is lower partly because a day is missing. Compare ounces per meal when weeks have different lengths.
        </p>
      </section>

      <section className="section">
        <h2>Edible ounces per meal</h2>
        <TrendLine
          label="Edible ounces per meal by week"
          suffix=" oz"
          points={weeks.weeks.map((week) => ({ label: formatShortDate(week.start), value: week.ozPerMeal }))}
        />
      </section>

      <section className="section">
        <h2>Pounds diverted</h2>
        <DiversionBars weeks={weeks.weeks} />
        <ul className="legend">
          <li>
            <span className="swatch recovered" /> Recovered
          </li>
          <li>
            <span className="swatch cookdown" /> Estimated cook-down
          </li>
        </ul>
      </section>

      <section className="section">
        <h2>Recovered food</h2>
        <p className="quiet">
          Logged at the share table or set aside for donation before the scrap photo. These pounds are not also counted as tray waste.
        </p>
        {diversions.length === 0 ? (
          <p className="quiet">No recovery has been logged.</p>
        ) : (
          <ul className="entry-list">
            {diversions.map((entry) => (
              <li key={entry.id}>
                <div>
                  <strong>{KIND_LABEL[entry.kind]}</strong>
                  <span>{formatShortDate(entry.date)}</span>
                </div>
                <b>{formatLb(entry.pounds)}</b>
                <p>{entry.note}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section">
        <h2>Estimated cook-down</h2>
        <p className="quiet">{COOK_DOWN_METHOD}</p>
        {weeks.cookDown.length === 0 ? (
          <p className="quiet">No service in this ledger cooked under the habitual plan.</p>
        ) : (
          <ul className="entry-list">
            {weeks.cookDown.map((entry) => (
              <li key={`${entry.date}-${entry.menuItemId}`}>
                <div>
                  <strong>{entry.name}</strong>
                  <span>{formatShortDate(entry.date)}</span>
                </div>
                <b>{formatLb(entry.edibleLb)}</b>
                <p>
                  {entry.batchesNotCooked} {entry.batchUnit}
                  {entry.batchesNotCooked === 1 ? "" : "s"} not cooked, at a {Math.round(entry.leftoverRate * 100)}% leftover rate.
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <MetricNote />
    </div>
  );
}

function MetricNote() {
  const [open, setOpen] = useState(true);
  return (
    <section className="method">
      <h2>The measure</h2>
      <p>
        Edible tray waste per student per week is the number a pilot should move. It is the average edible ounces on a photographed tray, times the service days that week, converted to pounds.
      </p>
      {open ? (
        <p>
          A 4-week baseline, then a 4-week pilot on the same menu cycle, shows whether the cook changes worked. Keep ounces per meal beside it so a short week is not mistaken for progress. Diverted pounds are the second number: food recovered, plus food never cooked because the plan was followed.
        </p>
      ) : null}
      <button type="button" className="btn ghost" onClick={() => setOpen((value) => !value)}>
        {open ? "Hide the pilot note" : "How a pilot would read this"}
      </button>
    </section>
  );
}

function displayedOzDelta(current: number, previous: number | null): number | null {
  if (previous === null) return null;
  return Number(current.toFixed(2)) - Number(previous.toFixed(2));
}

function deltaClass(delta: number | null): string {
  if (delta === null || Math.abs(delta) < 0.005) return "";
  return delta < 0 ? "delta down" : "delta up";
}
