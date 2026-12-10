import { useId, useMemo, useState } from "react";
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
  const chartDescriptionId = useId();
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
        <PageHeader eyebrow="Ledger" title="Waste ledger" />
        <EmptyState title="The ledger is empty" body="Log a tray or share-table food in Capture, or restore the sample cafeteria for four weeks of waste and recovery data.">
          <button type="button" className="btn primary" onClick={() => navigate("/menu")}>
            Menu setup
          </button>
        </EmptyState>
      </div>
    );
  }

  const sampledWeeks = weeks.weeks.flatMap((week) => week.waste ? [{ ...week, waste: week.waste }] : []);
  const first = sampledWeeks[0];
  const last = sampledWeeks[sampledWeeks.length - 1];
  const diversions = [...state.diversions].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="page">
      <PageHeader
        eyebrow="Ledger"
        title="Waste ledger"
        lede="Compare edible waste per meal across weeks, and see how much food was recovered or saved by cooking less."
      />

      {first && last && sampledWeeks.length > 1 ? (
        <section className="hero">
          <p className="eyebrow">
            {first.label} to {last.label}
          </p>
          <h2>{formatOzPrecise(last.waste.ozPerMeal)} of edible waste per meal in the latest week with logged trays</h2>
          <p>
            The first week averaged {formatOzPrecise(first.waste.ozPerMeal)} per meal. The change was {signedDelta(displayedOzDelta(last.waste.ozPerMeal, first.waste.ozPerMeal) ?? 0, "oz", 2)} per meal. That week had {formatLb(last.divertedLb)} of food diverted, including {formatLb(last.recoveredLb)} recovered and an estimated {formatLb(last.cookDownLb)} saved by cooking less.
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
                <th>Edible waste</th>
                <th>Per meal</th>
                <th>Per student</th>
                <th>Change per meal</th>
                <th>Diverted</th>
              </tr>
            </thead>
            <tbody>
              {weeks.weeks.map((week, index) => {
                const prior = weeks.weeks[index - 1];
                const delta = displayedOzDelta(week.waste?.ozPerMeal, prior?.waste?.ozPerMeal);
                return (
                  <tr key={week.start}>
                    <td>
                      {week.label}
                      {week.shortWeek ? <small className="sub"> Short week</small> : null}
                    </td>
                    <td>
                      {week.serviceDays}
                      {week.sampledDays < week.serviceDays ? <small className="sub">{week.sampledDays} with trays</small> : null}
                    </td>
                    <td>{week.waste ? formatLb(week.waste.edibleLb) : "—"}</td>
                    <td>{week.waste ? formatOzPrecise(week.waste.ozPerMeal) : "—"}</td>
                    <td>{week.waste ? formatLb(week.waste.lbPerStudent) : "—"}</td>
                    <td className={deltaClass(delta)}>
                      {delta === null ? "—" : signedDelta(delta, "oz", 2)}
                    </td>
                    <td>
                      {formatLb(week.divertedLb)}
                      <span className="sr-only">
                        {", including "}{formatLb(week.recoveredLb)} recovered and {formatLb(week.cookDownLb)} estimated from cooking less.
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="quiet">
          Waste estimates cover days with logged trays. The per-student estimate adds up the daily averages on those days. Compare ounces per meal when weeks have different numbers of days with trays.
        </p>
      </section>

      <p id={chartDescriptionId} hidden>
        The Week over week table gives the values for edible waste per meal and the breakdown of pounds diverted.
      </p>

      <section className="section">
        <h2>Edible ounces per meal</h2>
        {sampledWeeks.length === 0 ? (
          <p className="quiet">Log a tray to see waste per meal.</p>
        ) : (
          <TrendLine
            label="Edible ounces per meal by week"
            suffix=" oz"
            descriptionId={chartDescriptionId}
            points={sampledWeeks.map((week) => ({ label: formatShortDate(week.start), value: week.waste.ozPerMeal }))}
          />
        )}
      </section>

      <section className="section">
        <h2>Pounds diverted</h2>
        <DiversionBars weeks={weeks.weeks} descriptionId={chartDescriptionId} />
        <ul className="legend">
          <li>
            <span className="swatch recovered" /> Recovered
          </li>
          <li>
            <span className="swatch cookdown" /> Estimated from cooking less
          </li>
        </ul>
      </section>

      <section className="section">
        <h2>Recovered food</h2>
        <p className="quiet">
          This food was set aside for the share table or for donation before trays were photographed.
        </p>
        {diversions.length === 0 ? (
          <p className="quiet">No recovered food logged yet.</p>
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
        <h2>Food saved by cooking less</h2>
        <p className="quiet">{COOK_DOWN_METHOD}</p>
        {weeks.cookDown.length === 0 ? (
          <p className="quiet">No services with fewer batches than planned are logged here.</p>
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
                  {entry.batchesNotCooked === 1 ? "" : "s"} fewer than planned. The leftover rate was {Math.round(entry.leftoverRate * 100)}%.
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
      <h2>Comparing weeks</h2>
      <p>
        To see whether a cook plan helped, compare edible tray waste before and after the change.
      </p>
      {open ? (
        <p>
          Try comparing four weeks before the change with four weeks on the same menu cycle afterward. Pounds diverted include recovered food and the estimated savings from cooking less.
        </p>
      ) : null}
      <button type="button" className="btn ghost" onClick={() => setOpen((value) => !value)}>
        {open ? "Hide comparison tips" : "Show comparison tips"}
      </button>
    </section>
  );
}

function displayedOzDelta(current?: number, previous?: number): number | null {
  if (current === undefined || previous === undefined) return null;
  return Number(current.toFixed(2)) - Number(previous.toFixed(2));
}

function deltaClass(delta: number | null): string {
  if (delta === null || Math.abs(delta) < 0.005) return "";
  return delta < 0 ? "delta down" : "delta up";
}
