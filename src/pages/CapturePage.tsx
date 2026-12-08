import { useRef, useState } from "react";
import { EmptyState, ErrorNote, LoadingNote, PageHeader } from "../components/States";
import { WEEKDAY_NAME, formatWeekdayDate, toISODate, weekdayOf } from "../lib/dates";
import { DEMO_PHOTOS, SAMPLE_CREDIT, demoPhotoById, type DemoPhoto } from "../lib/demoPhotos";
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
  const { status } = useLiveStatus();
  const cameraRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const [serviceDate, setServiceDate] = useState(() => initialDate(state.days.map((day) => day.date)));
  const [pending, setPending] = useState<null | { dataUrl: string; base64: string; source: "camera" | "upload" }>(null);
  const [phase, setPhase] = useState<"idle" | "loading">("idle");
  const [error, setError] = useState("");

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
    setError("");
    setPhase("loading");
    try {
      const provider = createDemoProvider(DEMO_PHOTOS);
      const result = await provider.analyze({
        imageBase64: "",
        mimeType: "image/jpeg",
        imageId: photo.id,
        menu: state.menu.map((item) => ({ id: item.id, name: item.name, category: item.category })),
      });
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
      setPhase("idle");
      navigate(`/tray/${encodeURIComponent(tray.id)}`);
    } catch (reason) {
      setPhase("idle");
      setError(reason instanceof Error ? reason.message : "The sample tray could not be logged.");
    }
  }

  async function onFile(file: File | undefined, source: "camera" | "upload") {
    if (!file) return;
    setError("");
    try {
      const compressed = await fileToJpeg(file);
      setPending({ ...compressed, source });
    } catch (reason) {
      setPending(null);
      setError(reason instanceof Error ? reason.message : "Could not read that photo.");
    }
  }

  async function analyzePending() {
    if (!pending) return;
    setPhase("loading");
    setError("");
    try {
      let live = status?.liveAnalysis ?? false;
      if (!status) {
        const fresh = await fetch("/api/status")
          .then(async (response) => (response.ok ? ((await response.json()) as { liveAnalysis?: boolean }) : null))
          .catch(() => null);
        live = Boolean(fresh?.liveAnalysis);
      }
      if (!live) {
        throw new Error("Live analysis needs OPENAI_API_KEY on the server. Sample trays work without a key.");
      }
      const result = await analyzeLivePhoto({
        imageBase64: pending.base64,
        mimeType: "image/jpeg",
        menu: state.menu,
      });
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
      setPhase("idle");
      navigate(`/tray/${encodeURIComponent(tray.id)}`);
    } catch (reason) {
      setPhase("idle");
      setError(reason instanceof Error ? reason.message : "The photo could not be analyzed.");
    }
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Scrap station"
        title="Log a tray"
        lede="Photograph what comes back. TrayLine splits it by category, keeps the edible share, and estimates the weight from the menu portion."
      />

      <section className="section demo-entry">
        <div>
          <h2>Judge walkthrough</h2>
          <p className="quiet">Follow a pizza tray from photo to Friday’s cook plan in about a minute.</p>
        </div>
        <button type="button" className="btn primary" onClick={() => navigate("/demo")}>
          Start walkthrough
        </button>
      </section>

      <div className="date-row">
        <label>
          Service date
          <input type="date" value={serviceDate} onChange={(event) => setServiceDate(event.target.value)} />
        </label>
        {lastFriday && serviceDate !== lastFriday ? (
          <button type="button" className="btn ghost" onClick={() => setServiceDate(lastFriday)}>
            Use last Friday
          </button>
        ) : null}
      </div>
      {!weekdayOf(serviceDate) ? (
        <p className="note">This date is not a weekday service. The cook plan reads Monday through Friday.</p>
      ) : (
        <p className="quiet">Logging onto {formatWeekdayDate(serviceDate)}.</p>
      )}

      <div className="capture-actions">
        <button type="button" className="btn primary" onClick={() => cameraRef.current?.click()} disabled={phase === "loading"}>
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
      <p className="quiet">
        {status === null
          ? "Checking whether live analysis is configured. Sample trays do not need it."
          : status.liveAnalysis
            ? `Live photos use ${status.model}. The key stays on the server.`
            : "Live photos need an API key on the server. The sample trays below do not."}
      </p>

      {pending ? (
        <section className="preview">
          <img src={pending.dataUrl} alt="Tray waiting to be analyzed" />
          <div className="capture-actions">
            <button type="button" className="btn primary" onClick={() => void analyzePending()} disabled={phase === "loading"}>
              Analyze tray
            </button>
            <button type="button" className="btn ghost" onClick={() => setPending(null)} disabled={phase === "loading"}>
              Retake
            </button>
          </div>
        </section>
      ) : null}
      {phase === "loading" ? <LoadingNote label="Reading the tray…" /> : null}
      {error ? <ErrorNote message={error} /> : null}

      <section className="section">
        <div className="section-head">
          <h2>Sample trays</h2>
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
          Logging the Friday pizza sample adds a tray to the ledger and can change Friday’s cook plan.
          The walkthrough above leaves it intact. {SAMPLE_CREDIT}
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
      </section>

      <section className="section">
        <h2>This service date</h2>
        {dayTrays.length === 0 || !rollup ? (
          <EmptyState
            title="No trays on this date"
            body="Log a sample tray or take a photo. The kitchen board fills in once a tray is counted."
          />
        ) : (
          <div className="day-summary">
            <p>
              <strong>{dayTrays.length} trays counted.</strong> Estimated edible waste {formatLb(rollup.edibleLb)}, about{" "}
              {formatOzPrecise(rollup.edibleOzPerMeal)} per meal.
            </p>
            <button type="button" className="btn ghost" onClick={() => navigate(`/today?date=${serviceDate}`)}>
              Open this day
            </button>
            {photos.length > 0 ? (
              <ul className="tray-list">
                {photos.map((tray) => (
                  <li key={tray.id}>
                    <button type="button" className="tray-link" onClick={() => navigate(`/tray/${encodeURIComponent(tray.id)}`)}>
                      {tray.imageId ? (demoPhotoById(tray.imageId)?.title ?? "Photograph") : "Camera tray"} ·{" "}
                      {formatOzPrecise(edibleOunces(tray.lines))} edible
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="quiet">The sample count has no photograph on each tray. Open the kitchen board for the day total.</p>
            )}
          </div>
        )}
      </section>
    </div>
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
