import { useState } from "react";
import { EmptyState, PageHeader } from "../components/States";
import { toISODate } from "../lib/dates";
import { pluralUnit } from "../lib/format";
import { productionWeekday } from "../lib/production";
import { useRouter } from "../router";
import { useStore } from "../store";
import type { MenuItem } from "../types";

export function ProductionPage() {
  const { navigate } = useRouter();
  const { state, recordProduction } = useStore();
  const [serviceDate, setServiceDate] = useState(() => toISODate(new Date()));
  const weekday = productionWeekday(serviceDate);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Production"
        title="Record batches cooked"
        lede="Save what the kitchen actually cooked for a service date. The ledger uses these counts alongside tray readings to estimate waste avoided."
      />

      <div className="capture-actions">
        <button type="button" className="btn ghost" onClick={() => navigate("/plan")}>
          Back to plan
        </button>
      </div>

      <section className="section">
        <label className="inline-field">
          Service date
          <input type="date" value={serviceDate} onChange={(event) => setServiceDate(event.target.value)} />
        </label>
        <p className="quiet">Enter 0 if you cooked none. To remove a saved count, clear the field and save.</p>
      </section>

      {state.menu.length === 0 ? (
        <EmptyState title="No menu items" body="Add items in Menu setup to record what you cook.">
          <button type="button" className="btn primary" onClick={() => navigate("/menu")}>
            Menu setup
          </button>
        </EmptyState>
      ) : weekday ? (
        <div className="menu-list">
          {state.menu.map((item) => (
            <ProductionCount
              key={`${serviceDate}:${item.id}`}
              item={item}
              usualCount={item.plannedBatches[weekday]}
              savedCount={state.production.find((record) =>
                record.date === serviceDate && record.menuItemId === item.id
              )?.batchesCooked}
              onSave={(count) => recordProduction(serviceDate, item.id, count)}
            />
          ))}
        </div>
      ) : (
        <p className="note">Choose a weekday service date to record batches.</p>
      )}
    </div>
  );
}

function ProductionCount({
  item,
  usualCount,
  savedCount,
  onSave,
}: {
  item: MenuItem;
  usualCount: number;
  savedCount: number | undefined;
  onSave: (count: number | null) => void;
}) {
  const savedValue = savedCount?.toString() ?? "";
  const [count, setCount] = useState(savedValue);
  const [message, setMessage] = useState("");

  return (
    <form
      className="section"
      onSubmit={(event) => {
        event.preventDefault();
        const nextCount = count === "" ? null : Number(count);
        if (nextCount !== null && (!Number.isSafeInteger(nextCount) || nextCount < 0)) {
          setMessage("Enter a whole number of batches.");
          return;
        }
        onSave(nextCount);
        setCount(nextCount?.toString() ?? "");
        setMessage(nextCount === null ? "Count cleared." : "Count updated.");
      }}
    >
      <h2>{item.name}</h2>
      <p className="quiet">Usually {usualCount} {pluralUnit(item.batchUnit, usualCount)}.</p>
      <div className="capture-actions">
        <label className="inline-field">
          Batches cooked
          <input
            type="number"
            min={0}
            step={1}
            inputMode="numeric"
            aria-label={`Batches cooked for ${item.name}`}
            placeholder="Not recorded"
            value={count}
            onChange={(event) => {
              setCount(event.target.value);
              setMessage("");
            }}
          />
        </label>
        <button type="submit" className="btn primary" disabled={count === savedValue} aria-label={`Save count for ${item.name}`}>
          Save count
        </button>
      </div>
      <p className={message ? "quiet" : "sr-only"} role="status">{message}</p>
    </form>
  );
}
