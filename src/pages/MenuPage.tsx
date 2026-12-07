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
        lede="Portion weight is the only scale TrayLine uses. Change it here and new trays, plus the forward cook plan, pick it up. Trays already counted keep the weight they were logged with."
      />

      <section className="section">
        <h2>Buffer and headcount</h2>
        <div className="menu-grid">
          <label>
            Leftover buffer, percent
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
          The buffer is the leftover rate the kitchen accepts. Sample days keep their own meal counts. A new date uses the default.
        </p>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Items</h2>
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
                  Portion ounces
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={item.portionWeightOz}
                    onChange={(event) => updateMenuItem({ ...item, portionWeightOz: Number(event.target.value) })}
                  />
                </label>
                <label>
                  Batch unit
                  <input
                    value={item.batchUnit}
                    onChange={(event) => updateMenuItem({ ...item, batchUnit: event.target.value })}
                  />
                </label>
                <label>
                  Servings per batch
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
                <legend>Habitual batches</legend>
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
                  <p>Remove {item.name}? Past trays keep their saved readings.</p>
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
        <h2>Live analysis</h2>
        {error ? <p className="note">{error}</p> : null}
        <p className={status?.liveAnalysis ? "status-pill on" : "status-pill"}>
          {status?.liveAnalysis
            ? `On. Camera photos go to ${status.model}. The key stays on the server.`
            : "Off. Add OPENAI_API_KEY on the server to analyze new photos. Sample trays do not need it."}
        </p>
      </section>

      <section className="method">
        <h2>How a number is made</h2>
        <ol>
          <li>The reading estimates a fill fraction: how much of one standard portion is still on the tray.</li>
          <li>Gross ounces are that fraction times the portion weight on this screen.</li>
          <li>Edible ounces are the gross weight times the edible share of what remains. A peel is leftover weight, not edible waste.</li>
          <li>A service total scales the photographed trays to meals served. The cook plan compares the weekday leftover rate with the buffer and rounds to whole batches.</li>
        </ol>
      </section>

      <section className="section">
        <h2>Sample cafeteria</h2>
        <p className="quiet">
          Restoring replaces the ledger in this browser with the fictional four-week history. Clearing keeps the menu and drops the history.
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
            <p>Replace the current ledger with the sample cafeteria?</p>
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
            <p>Clear trays, diversions, and service days from this browser?</p>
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
        Sample tray photographs were generated for this demo. They are not a real cafeteria. Credits are in the README.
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
