import { useMemo } from "react";
import { CategoryMeters, WasteBars } from "../components/Charts";
import { EmptyState, PageHeader } from "../components/States";
import { formatLongDate, formatShortDate, weekdayOf } from "../lib/dates";
import { confidenceLabel, formatConfidence, formatLb, formatOzPrecise, formatPct } from "../lib/format";
import { rollupDays } from "../lib/ledger";
import { useRouter } from "../router";
import { useStore } from "../store";
import { CATEGORY_LABEL } from "../types";

export function DashboardPage() {
  const { navigate, searchParams } = useRouter();
  const { state, updateServiceDay, toggleRunout } = useStore();
  const days = useMemo(() => rollupDays(state), [state]);
  const requested = searchParams.get("date");
  const selected = days.some((day) => day.date === requested) ? requested : days[days.length - 1]?.date;
  const day = days.find((item) => item.date === selected);

  if (!day) {
    return (
      <div className="page">
        <PageHeader eyebrow="Kitchen" title="Kitchen board" />
        <EmptyState title="No trays logged yet" body="Log a tray to see the day’s totals, or restore the sample cafeteria in Menu setup.">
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
  const weekday = weekdayOf(day.date);
  const offered = weekday ? state.menu.filter((item) => item.plannedBatches[weekday] > 0) : [];
  const { waste } = day;

  return (
    <div className="page">
      <PageHeader
        eyebrow="Kitchen"
        title="Kitchen board"
        lede="See how much food came back. TrayLine estimates the day’s totals from the trays you logged and the number of meals served."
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
          <strong>{waste ? formatLb(waste.edibleLb) : "—"}</strong>
          <span>Edible waste</span>
        </article>
        <article className="kpi">
          <strong>{waste ? formatLb(waste.inedibleLb) : "—"}</strong>
          <span>Inedible waste</span>
        </article>
        <article className="kpi">
          <strong>{waste ? formatOzPrecise(waste.edibleOzPerMeal) : "—"}</strong>
          <span>Edible waste per meal</span>
        </article>
        <article className="kpi">
          <strong>
            {day.traysSampled}
            <small> / {day.mealsServed}</small>
          </strong>
          <span>Trays logged / meals served</span>
        </article>
      </div>
      <p className="quiet">
        {waste
          ? `${confidenceLabel(waste.confidence)} confidence · ${formatConfidence(waste.confidence)}. The estimate assumes the logged trays are typical of the ${day.mealsServed} meals served.`
          : "Log a tray to estimate waste for this service date."}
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

      {offered.length > 0 ? (
        <section className="section">
          <h2>What ran out?</h2>
          <p className="quiet">Mark each item that ran out on this service date. Tap it again to clear the mark.</p>
          <div className="capture-actions">
            {offered.map((item) => {
              const marked = state.runouts?.some((mark) => mark.date === day.date && mark.menuItemId === item.id) ?? false;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={marked ? "btn primary" : "btn ghost"}
                  aria-pressed={marked}
                  onClick={() => toggleRunout(day.date, item.id)}
                >
                  {item.name}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="section">
        <h2>{formatLongDate(day.date)} by category</h2>
        <CategoryMeters day={day} />
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Leftover rate</th>
                <th>Edible waste</th>
                <th>Readings</th>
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
          The leftover rate is the average share of a portion left in that category today. The cook plan looks at all matching weekdays. Heavier portions contribute more to the total weight.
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
                <th>Edible waste</th>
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
                  <td>{item.waste ? formatLb(item.waste.edibleLb) : "—"}</td>
                  <td>{item.waste ? formatOzPrecise(item.waste.edibleOzPerMeal) : "—"}</td>
                  <td>{item.traysSampled}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <button type="button" className="btn primary" onClick={() => navigate("/plan")}>
        See the cook plan
      </button>
    </div>
  );
}
