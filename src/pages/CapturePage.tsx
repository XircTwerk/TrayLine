import { useLayoutEffect, useRef, useState } from "react";
import { EmptyState, ErrorNote, LoadingNote, PageHeader } from "../components/States";
import { WEEKDAY_NAME, formatLongDate, isISODate, toISODate, weekdayOf } from "../lib/dates";
import { DEMO_PHOTOS, SAMPLE_CREDIT, demoPhotoById, type DemoPhoto } from "../lib/demoPhotos";
import { sampleShareTablePoundsForDate, shareTablePoundsForDate } from "../lib/diversion";
import { formatLb, formatOzPrecise } from "../lib/format";
import { fileToJpeg } from "../lib/imageFile";
import { rollupDay } from "../lib/ledger";
import { analyzeLivePhoto, useLiveStatus } from "../lib/live";
import { latestServiceDate } from "../lib/seed";
import { trayFromVision } from "../lib/tray";
import { createDemoProvider } from "../lib/vision/provider";
import { useRouter } from "../router";
import { useStore } from "../store";
import type { TrayLine } from "../types";

export function CapturePage() {
  const { navigate } = useRouter();
  const { state, logTray } = useStore();
  const { status, error: statusError } = useLiveStatus();
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const photoControlsRef = useRef<HTMLButtonElement>(null);
  const sampleHeadingRef = useRef<HTMLHeadingElement>(null);
  const activeRead = useRef<AbortController | null>(null);
  const [serviceDate, setServiceDate] = useState(() => initialDate(state.days.map((day) => day.date)));
  const [pending, setPending] = useState<null | { dataUrl: string; base64: string; source: "camera" | "upload" }>(null);
  const [phase, setPhase] = useState<"idle" | "loading">("idle");
  const [error, setError] = useState<{ kind: "photo" | "sample"; message: string } | null>(null);

  useLayoutEffect(() => () => {
    activeRead.current?.abort();
    activeRead.current = null;
  }, []);

  function startRead(): AbortController | null {
    if (activeRead.current) return null;
    const read = new AbortController();
    activeRead.current = read;
    setPhase("loading");
    setError(null);
    return read;
  }

  function finishRead(read: AbortController) {
    if (activeRead.current !== read) return;
    activeRead.current = null;
    setPhase("idle");
  }

  const service = state.days.find((day) => day.date === serviceDate);
  const dayTrays = state.trays.filter((tray) => tray.serviceDate === serviceDate);
  const rollup = service
    ? rollupDay({
        date: serviceDate,
        mealsServed: service.mealsServed,
        sample: service.sample,
        trays: state.trays,
      })
    : null;
  const photos = dayTrays.filter((tray) => tray.imageId || tray.photoDataUrl).slice(0, 6);
  const lastFriday = latestServiceDate(
    state.days.map((day) => day.date),
    "fri",
  );

  async function logSample(photo: DemoPhoto, date = serviceDate) {
    const read = startRead();
    if (!read) return;
    try {
      const provider = createDemoProvider(DEMO_PHOTOS);
      const result = await provider.analyze({
        imageBase64: "",
        mimeType: "image/jpeg",
        imageId: photo.id,
        menu: state.menu.map((item) => ({ id: item.id, name: item.name, category: item.category })),
      });
      if (read.signal.aborted) return;
      const tray = trayFromVision({
        result,
        menu: state.menu,
        serviceDate: date,
        source: "demo-photo",
        provider: "demo",
        imageId: photo.id,
        photoDataUrl: null,
        sample: true,
      });
      logTray(tray);
      navigate(`/tray/${encodeURIComponent(tray.id)}`);
    } catch (reason) {
      if (!read.signal.aborted) {
        setError({
          kind: "sample",
          message: reason instanceof Error ? reason.message : "We couldn’t log that sample tray. Try again in a moment.",
        });
      }
    } finally {
      finishRead(read);
    }
  }

  async function onFile(file: File | undefined, source: "camera" | "upload") {
    if (!file) return;
    const read = startRead();
    if (!read) return;
    setPending(null);
    try {
      const compressed = await fileToJpeg(file);
      if (!read.signal.aborted) setPending({ ...compressed, source });
    } catch (reason) {
      if (!read.signal.aborted) {
        setError({
          kind: "photo",
          message: reason instanceof Error ? reason.message : "We couldn’t open that photo. Try a JPEG.",
        });
      }
    } finally {
      finishRead(read);
    }
  }

  async function analyzePending() {
    if (!pending) return;
    const read = startRead();
    if (!read) return;
    try {
      let live = status?.liveAnalysis ?? false;
      if (!status) {
        const fresh = await fetch("/api/status", { signal: read.signal })
          .then(async (response) => (response.ok ? ((await response.json()) as { liveAnalysis?: boolean }) : null))
          .catch(() => null);
        if (read.signal.aborted) return;
        live = Boolean(fresh?.liveAnalysis);
      }
      if (!live) {
        setError({ kind: "photo", message: "Live photo analysis is off." });
        return;
      }
      const result = await analyzeLivePhoto({
        imageBase64: pending.base64,
        mimeType: "image/jpeg",
        menu: state.menu,
        signal: read.signal,
      });
      if (read.signal.aborted) return;
      const tray = trayFromVision({
        result,
        menu: state.menu,
        serviceDate,
        source: pending.source,
        provider: "openai",
        imageId: null,
        photoDataUrl: pending.dataUrl,
        sample: false,
      });
      logTray(tray);
      setPending(null);
      navigate(`/tray/${encodeURIComponent(tray.id)}`);
    } catch {
      if (!read.signal.aborted) {
        setError({ kind: "photo", message: "We couldn’t read that photo. You can try again." });
      }
    } finally {
      finishRead(read);
    }
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Scrap station"
        title="Log a tray"
        lede="Take a photo of what came back. TrayLine uses your menu portions to estimate what’s left and how much is edible."
      />

      <section className="section demo-entry">
        <div>
          <h2>Judge walkthrough</h2>
          <p className="quiet">See how a pizza tray photo helps the kitchen plan Friday’s cook.</p>
        </div>
        <button type="button" className="btn primary" onClick={() => navigate("/demo")}>
          Start walkthrough
        </button>
      </section>

      <section className="section capture-form" aria-label="Tray photo">
        <div className="date-row">
          <label>
            Service date
            <input
              type="date"
              value={serviceDate}
              disabled={phase === "loading"}
              onChange={(event) => {
                const date = event.target.value;
                if (isISODate(date)) setServiceDate(date);
              }}
            />
          </label>
          {lastFriday && serviceDate !== lastFriday ? (
            <button
              type="button"
              className="btn ghost"
              onClick={() => setServiceDate(lastFriday)}
              disabled={phase === "loading"}
            >
              Use last Friday
            </button>
          ) : null}
        </div>
        {!weekdayOf(serviceDate) ? (
          <p className="note">The cook plan uses trays from Monday through Friday.</p>
        ) : null}

        <div className="capture-actions">
          <button
            ref={photoControlsRef}
            type="button"
            className="btn primary"
            onClick={() => cameraRef.current?.click()}
            disabled={phase === "loading"}
          >
            Take a photo
          </button>
          <button type="button" className="btn ghost" onClick={() => uploadRef.current?.click()} disabled={phase === "loading"}>
            Upload a photo
          </button>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(event) => {
              void onFile(event.target.files?.[0], "camera");
              event.target.value = "";
            }}
          />
          <input
            ref={uploadRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(event) => {
              void onFile(event.target.files?.[0], "upload");
              event.target.value = "";
            }}
          />
        </div>
        {error?.kind !== "photo" ? (
          <p className="quiet">
            {statusError
              ? "We couldn’t check live photo analysis. You can still log a sample tray."
              : status === null
                ? "Checking live photo analysis…"
                : status.liveAnalysis
                  ? "Live photo analysis is on."
                  : "Live photo analysis is off. You can still log a sample tray."}
          </p>
        ) : null}

        {pending ? (
          <section className="preview">
            <img src={pending.dataUrl} alt={pending.source === "camera" ? "Tray photo you just took" : "Tray photo you selected for upload"} />
            <div className="capture-actions">
              <button type="button" className="btn primary" onClick={() => void analyzePending()} disabled={phase === "loading"}>
                Read tray photo
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setPending(null);
                  setError(null);
                }}
                disabled={phase === "loading"}
              >
                Remove photo
              </button>
            </div>
          </section>
        ) : null}
        {phase === "loading" ? <LoadingNote label="Reading the tray…" /> : null}
        {error ? (
          <ErrorNote
            message={error.kind === "photo" ? `${error.message} You can still log a sample tray below.` : error.message}
          >
            <div className="capture-actions">
              {error.kind === "photo" ? (
                <button type="button" className="btn" onClick={() => sampleHeadingRef.current?.focus()}>
                  See sample trays
                </button>
              ) : null}
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setError(null);
                  photoControlsRef.current?.focus();
                }}
              >
                Clear error
              </button>
            </div>
          </ErrorNote>
        ) : null}
        <ShareTableRecovery key={serviceDate} date={serviceDate} />
      </section>

      <section className="section">
        <div className="section-head">
          <h2 ref={sampleHeadingRef} tabIndex={-1}>Sample trays</h2>
          <button
            type="button"
            className="btn primary"
            disabled={phase === "loading"}
            onClick={() => {
              const photo = demoPhotoById("pizza-heavy");
              const date = lastFriday ?? serviceDate;
              setServiceDate(date);
              if (photo) void logSample(photo, date);
            }}
          >
            Log the Friday pizza sample
          </button>
        </div>
        <p className="quiet">
          Logging the Friday pizza sample adds it to your ledger and can change Friday’s plan.
          Start the walkthrough to see the original plan.
        </p>
        <div className="sample-grid">
          {DEMO_PHOTOS.map((photo) => (
            <button
              key={photo.id}
              type="button"
              className="sample-card"
              disabled={phase === "loading"}
              onClick={() => void logSample(photo)}
            >
              <img src={photo.src} alt="" />
              <span>
                {photo.featured ? <em>Start here</em> : null}
                <strong>{photo.title}</strong>
                <small>{photo.caption}</small>
                <small>{photo.looksLike ? `Looks like ${WEEKDAY_NAME[photo.looksLike]}` : "Any service day"}</small>
              </span>
            </button>
          ))}
        </div>
        <p className="footer-credit">{SAMPLE_CREDIT}</p>
      </section>

      <section className="section">
        <h2>This service date</h2>
        {dayTrays.length === 0 || !rollup ? (
          <EmptyState
            title="No trays on this date"
            body="Take a photo or log a sample tray to see totals for this day."
          />
        ) : (
          <div className="day-summary">
            <p>
              <strong>{dayTrays.length} {dayTrays.length === 1 ? "tray" : "trays"} logged.</strong>{" "}
              We estimate {formatLb(rollup.edibleLb)} of edible waste, about {formatOzPrecise(rollup.edibleOzPerMeal)} per meal.
            </p>
            <button type="button" className="btn ghost" onClick={() => navigate(`/today?date=${serviceDate}`)}>
              See the day’s totals
            </button>
            {photos.length > 0 ? (
              <ul className="tray-list">
                {photos.map((tray) => (
                  <li key={tray.id}>
                    <button type="button" className="tray-link" onClick={() => navigate(`/tray/${encodeURIComponent(tray.id)}`)}>
                      {tray.imageId ? (demoPhotoById(tray.imageId)?.title ?? "Tray photo") : "Tray photo"} ·{" "}
                      {formatOzPrecise(edibleOunces(tray.lines))} edible
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="quiet">These trays were logged without photos. You can still see the day’s totals.</p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function ShareTableRecovery({ date }: { date: string }) {
  const { state, setShareTablePounds } = useStore();
  const saved = shareTablePoundsForDate(state.diversions, date);
  const samplePounds = sampleShareTablePoundsForDate(state.diversions, date);
  const dateLabel = formatLongDate(date);
  const [draft, setDraft] = useState(saved === null ? "" : String(saved));
  const pounds = draft.trim() === "" ? NaN : Number(draft);
  const canSave = Number.isFinite(pounds) && pounds >= 0 && pounds !== (saved ?? 0);

  return (
    <details className="share-table-recovery">
      <summary>Log share-table food</summary>
      {samplePounds !== null ? (
        <p className="quiet">Sample history already includes {formatLb(samplePounds)} of share-table food for this date.</p>
      ) : null}
      <form
        className="capture-actions"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSave) return;
          setShareTablePounds(date, pounds);
          if (pounds === 0) setDraft("");
        }}
      >
        <label>
          {samplePounds === null ? "Share-table weight (lb)" : "Additional share-table weight (lb)"}
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
        </label>
        <button type="submit" className="btn ghost" disabled={!canSave}>
          Save share-table weight
        </button>
      </form>
      <p className="quiet" role="status">
        {saved === null
          ? `Enter the ${samplePounds === null ? "total" : "additional"} share-table weight for ${dateLabel}.`
          : `${formatLb(saved)} of ${samplePounds === null ? "" : "additional "}share-table food logged for ${dateLabel}. Save a new weight to replace it, or enter 0 to clear your entry.`}
      </p>
    </details>
  );
}

function initialDate(dates: string[]): string {
  const today = toISODate(new Date());
  if (weekdayOf(today)) return today;
  return latestServiceDate(dates, "fri") ?? latestServiceDate(dates) ?? today;
}

function edibleOunces(lines: TrayLine[]): number {
  return lines.reduce((sum, line) => sum + line.fillFraction * line.edibleFraction * line.portionWeightOz, 0);
}
