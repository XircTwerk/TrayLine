import { useMemo } from "react";
import { CategoryMeters, WasteBars } from "../components/Charts";
import { EmptyState, PageHeader } from "../components/States";
import { formatLongDate, formatShortDate } from "../lib/dates";
import { confidenceLabel, formatConfidence, formatLb, formatOzPrecise, formatPct } from "../lib/format";
import { rollupDays } from "../lib/ledger";
import { useRouter } from "../router";
import { useStore } from "../store";
import { CATEGORY_LABEL } from "../types";

export function DashboardPage() {
  const { navigate, searchParams } = useRouter();
  const { state, updateServiceDay } = useStore();
  const days = useMemo(() => rollupDays(state), [state]);
  const requested = searchParams.get("date");
  const selected = days.some((day) => day.date === requested) ? requested : days[days.length - 1]?.date;
  const day = days.find((item) => item.date === selected);

  if (!day) {
    return (
      <div className="page">
        <PageHeader eyebrow="Kitchen" title="Kitchen board" lede="The day totals show up after the first tray is counted." />
        <EmptyState title="No service days yet" body="Log a tray, or restore the sample cafeteria from Menu setup.">
          <button type="button" className="btn primary" onClick={() => navigate("/")}>
            Log a tray
          </button>
          <button type="button" className="btn ghost" onClick={() => navigate("/menu")}>
            Menu setup
          </button>
        </EmptyState>
      </div>
    );
  }

  const index = days.findIndex((item) => item.date === day.date);
  const earlier = index > 0 ? days[index - 1] : null;
  const later = index < days.length - 1 ? days[index + 1] : null;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Kitchen"
        title="Kitchen board"
        lede="Edible waste is the photographed trays, scaled to the meals served. Inedible peel and core are kept separate."
      />

      <div className="date-row">
        <button type="button" className="btn ghost" disabled={!earlier} onClick={() => earlier && navigate(`/today?date=${earlier.date}`)}>
          Previous
        </button>
        <label>
          Service date
          <select value={day.date} onChange={(event) => navigate(`/today?date=${event.target.value}`)}>
            {[...days].reverse().map((item) => (
              <option key={item.date} value={item.date}>
                {formatLongDate(item.date)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn ghost" disabled={!later} onClick={() => later && navigate(`/today?date=${later.date}`)}>
          Next
        </button>
      </div>

      <div className="kpis">
        <article className="kpi waste">
          <strong>{formatLb(day.edibleLb)}</strong>
          <span>Edible waste</span>
        </article>
        <article className="kpi">
          <strong>{formatLb(day.inedibleLb)}</strong>
          <span>Inedible</span>
        </article>
        <article className="kpi">
          <strong>{formatOzPrecise(day.edibleOzPerMeal)}</strong>
          <span>Edible per meal</span>
        </article>
        <article className="kpi">
          <strong>
            {day.traysSampled}
            <small> / {day.mealsServed}</small>
          </strong>
          <span>Trays / meals</span>
        </article>
      </div>
      <p className="quiet">
        {confidenceLabel(day.confidence)} confidence · {formatConfidence(day.confidence)}. Assumption: the photographed trays are a fair sample of the {day.mealsServed} meals.
      </p>
      <label className="inline-field">
        Meals served
        <input
          type="number"
          min={1}
          max={5000}
          step={1}
          value={day.mealsServed}
          onChange={(event) => updateServiceDay(day.date, Number(event.target.value))}
        />
      </label>

      <section className="section">
        <h2>{formatLongDate(day.date)} by category</h2>
        <CategoryMeters day={day} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Leftover rate</th>
                <th>Edible</th>
                <th>Lines</th>
              </tr>
            </thead>
            <tbody>
              {day.categories.map((category) => (
                <tr key={category.category}>
                  <td>{CATEGORY_LABEL[category.category]}</td>
                  <td>{category.leftoverRate === null ? "—" : formatPct(category.leftoverRate)}</td>
                  <td>{formatLb(category.edibleLb)}</td>
                  <td>{category.trays}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="quiet">
          Leftover rate is this service only: the average fill fraction where that category was present. The cook plan averages every matching weekday. Pounds differ from the rate because a full milk carton weighs more than a full vegetable portion.
        </p>
      </section>

      <section className="section">
        <h2>Edible waste by day</h2>
        <WasteBars days={days} />
        <div className="table-wrap">
          <table>
            <caption className="sr-only">Edible waste by service day</caption>
            <thead>
              <tr>
                <th>Date</th>
                <th>Edible</th>
                <th>Per meal</th>
                <th>Trays</th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((item) => (
                <tr key={item.date} className={item.date === day.date ? "is-selected" : undefined}>
                  <td>
                    <button type="button" className="linkish" onClick={() => navigate(`/today?date=${item.date}`)}>
                      {formatShortDate(item.date)}
                    </button>
                  </td>
                  <td>{formatLb(item.edibleLb)}</td>
                  <td>{formatOzPrecise(item.edibleOzPerMeal)}</td>
                  <td>{item.traysSampled}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <button type="button" className="btn primary" onClick={() => navigate("/plan")}>
        See the next cook
      </button>
    </div>
  );
}
