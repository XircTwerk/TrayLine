import { useState } from "react";
import { PageHeader } from "../components/States";
import { WEEKDAY_NAME, WEEKDAY_SHORT } from "../lib/dates";
import { useLiveStatus } from "../lib/live";
import { useStore } from "../store";
import { CATEGORIES, CATEGORY_LABEL, WEEKDAYS, type FoodCategory, type MenuItem, type Weekday } from "../types";

export function MenuPage() {
  const { state, updateSettings, updateMenuItem, addMenuItem, deleteMenuItem, restoreSample, clearHistory } = useStore();
  const { status, error } = useLiveStatus();
  const [pendingItem, setPendingItem] = useState<string | null>(null);
  const [pendingClear, setPendingClear] = useState(false);
  const [pendingRestore, setPendingRestore] = useState(false);
  const bufferPercent = Math.round(state.settings.targetLeftoverRate * 100);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Setup"
        title="Menu and portions"
        lede="Set your portion weights and usual weekday batches. New trays use these weights. Trays you’ve already logged keep their saved weights."
      />

      <section className="section">
        <h2>Buffer and meals served</h2>
        <div className="menu-grid">
          <label>
            Leftover buffer (%)
            <input
              type="number"
              min={0}
              max={50}
              step={1}
              value={bufferPercent}
              onChange={(event) => updateSettings({ targetLeftoverRate: Number(event.target.value) / 100 })}
            />
          </label>
          <label>
            Default meals served
            <input
              type="number"
              min={1}
              max={5000}
              step={1}
              value={state.settings.defaultMealsServed}
              onChange={(event) => updateSettings({ defaultMealsServed: Number(event.target.value) })}
            />
          </label>
        </div>
        <p className="quiet">
          The buffer is how much food you’re comfortable having left over. New service dates start with the default meal count.
        </p>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Menu items</h2>
          <button type="button" className="btn ghost" onClick={addMenuItem}>
            Add item
          </button>
        </div>
        <div className="menu-list">
          {state.menu.map((item) => (
            <article key={item.id} className="menu-card">
              <div className="menu-grid">
                <label>
                  Name
                  <input
                    value={item.name}
                    onChange={(event) => updateMenuItem({ ...item, name: event.target.value })}
                  />
                </label>
                <label>
                  Category
                  <select
                    value={item.category}
                    onChange={(event) =>
                      updateMenuItem({ ...item, category: event.target.value as FoodCategory })
                    }
                  >
                    {CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {CATEGORY_LABEL[category]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Portion weight (oz)
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={item.portionWeightOz}
                    onChange={(event) => updateMenuItem({ ...item, portionWeightOz: Number(event.target.value) })}
                  />
                </label>
                <label>
                  Batch unit (for example, pan)
                  <input
                    value={item.batchUnit}
                    onChange={(event) => updateMenuItem({ ...item, batchUnit: event.target.value })}
                  />
                </label>
                <label>
                  Portions per batch
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={item.servingsPerBatch}
                    onChange={(event) => updateMenuItem({ ...item, servingsPerBatch: Number(event.target.value) })}
                  />
                </label>
              </div>
              <fieldset>
                <legend>Usual batches by weekday</legend>
                <div className="batch-grid">
                  {WEEKDAYS.map((day) => (
                    <label key={day}>
                      {WEEKDAY_SHORT[day]}
                      <input
                        aria-label={`${item.name} ${WEEKDAY_NAME[day]} batches`}
                        type="number"
                        min={0}
                        step={1}
                        value={item.plannedBatches[day]}
                        onChange={(event) => updateBatches(item, day, Number(event.target.value), updateMenuItem)}
                      />
                    </label>
                  ))}
                </div>
              </fieldset>
              {pendingItem === item.id ? (
                <div className="confirm">
                  <p>Remove {item.name}? Trays you’ve already logged keep their readings.</p>
                  <button
                    type="button"
                    className="btn danger"
                    onClick={() => {
                      deleteMenuItem(item.id);
                      setPendingItem(null);
                    }}
                  >
                    Remove
                  </button>
                  <button type="button" className="btn ghost" onClick={() => setPendingItem(null)}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button type="button" className="btn danger" onClick={() => setPendingItem(item.id)}>
                  Remove item
                </button>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>Live photo analysis</h2>
        <p className={status?.liveAnalysis ? "status-pill on" : "status-pill"}>
          {error
            ? "We couldn’t check live photo analysis. You can still log a sample tray."
            : status === null
              ? "Checking live photo analysis…"
              : status.liveAnalysis
                ? `Live photo analysis is on. TrayLine sends photos to ${status.model} for a reading.`
                : "Live photo analysis is off. You can still log a sample tray."}
        </p>
      </section>

      <section className="method">
        <h2>How TrayLine reads a tray</h2>
        <ol>
          <li>TrayLine estimates how much of one portion is left on the tray.</li>
          <li>It multiplies that share by the portion weight you set here to estimate the weight left.</li>
          <li>It uses the edible share to estimate edible waste. Peels and cores count as inedible waste.</li>
          <li>The kitchen board uses logged trays to estimate waste across all meals served. The cook plan compares a weekday’s leftover rate with your buffer to suggest how many batches to cook.</li>
        </ol>
      </section>

      <section className="section">
        <h2>Sample cafeteria</h2>
        <p className="quiet">
          Restore the sample cafeteria to replace this browser’s menu, settings, and history with four weeks of sample data. Clear history to keep your menu and settings.
        </p>
        <div className="capture-actions">
          <button type="button" className="btn primary" onClick={() => setPendingRestore(true)}>
            Restore sample cafeteria
          </button>
          <button type="button" className="btn danger" onClick={() => setPendingClear(true)}>
            Clear history
          </button>
        </div>
        {pendingRestore ? (
          <div className="confirm">
            <p>Replace this browser’s menu, settings, and history with the sample cafeteria?</p>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                restoreSample();
                setPendingRestore(false);
              }}
            >
              Restore
            </button>
            <button type="button" className="btn ghost" onClick={() => setPendingRestore(false)}>
              Cancel
            </button>
          </div>
        ) : null}
        {pendingClear ? (
          <div className="confirm">
            <p>Clear logged trays, service days, food recovery, and cook records from this browser?</p>
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                clearHistory();
                setPendingClear(false);
              }}
            >
              Clear
            </button>
            <button type="button" className="btn ghost" onClick={() => setPendingClear(false)}>
              Cancel
            </button>
          </div>
        ) : null}
      </section>

      <p className="footer-credit">
        The sample tray photos were generated for the demo.
      </p>
    </div>
  );
}

function updateBatches(
  item: MenuItem,
  day: Weekday,
  value: number,
  update: (item: MenuItem) => void,
) {
  update({
    ...item,
    plannedBatches: {
      ...item.plannedBatches,
      [day]: Number.isFinite(value) ? value : 0,
    },
  });
}
