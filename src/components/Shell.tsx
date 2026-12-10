import { useEffect, useRef, type ReactNode } from "react";
import { useRouter } from "../router";
import { useStore } from "../store";
import { ErrorNote } from "./States";

const LINKS = [
  { href: "/", label: "Capture" },
  { href: "/today", label: "Today" },
  { href: "/plan", label: "Plan" },
  { href: "/ledger", label: "Ledger" },
];

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#1b5c3a" />
      <rect x="6" y="8" width="20" height="16" rx="3" fill="none" stroke="#f6f1e7" strokeWidth="1.7" />
      <path d="M6 14.5h20M16 8v16" stroke="#f6f1e7" strokeWidth="1.4" />
    </svg>
  );
}

function Icon({ name }: { name: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (name === "Capture") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 7.5h1.6L10.6 6h2.8l1 1.5H16a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z" {...common} />
        <circle cx="12" cy="13" r="2.6" {...common} />
      </svg>
    );
  }
  if (name === "Today") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 19V10M10 19V6M15 19v-7M20 19V8" {...common} />
      </svg>
    );
  }
  if (name === "Plan") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 4.5h8v3H8zM7 7.5h10v12H7zM9.5 12h5M9.5 15.5h5" {...common} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 5.5h12v14H6zM9 9h6M9 12.5h6M9 16h4" {...common} />
    </svg>
  );
}

function isActive(path: string, href: string): boolean {
  if (href === "/") return path === "/" || path.startsWith("/tray/");
  if (href === "/plan") return path === "/plan" || path === "/production";
  return path === href;
}

export function Shell({ children }: { children: ReactNode }) {
  const { path, navigate } = useRouter();
  const { state, saveStatus, retrySave } = useStore();
  const mainRef = useRef<HTMLElement>(null);
  const previousPath = useRef(path);
  const sampleTrays = state.trays.some((tray) => tray.sample) || state.diversions.some((entry) => entry.sample);

  useEffect(() => {
    const titles: Record<string, string> = {
      "/demo": "Judge walkthrough",
      "/today": "Kitchen board",
      "/plan": "Next cook",
      "/production": "Record batches cooked",
      "/ledger": "Waste ledger",
      "/menu": "Menu and portions",
    };
    const section = path.startsWith("/tray/") ? "Tray reading" : titles[path];
    document.title = section ? `${section} · TrayLine` : "TrayLine";

    // Actions inside the old page can disappear during navigation.
    if (previousPath.current !== path && document.activeElement === document.body) {
      mainRef.current?.focus({ preventScroll: true });
    }
    previousPath.current = path;
  }, [path]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <header className="topbar">
        <button type="button" className="brand" onClick={() => navigate("/")}>
          <Mark />
          <span>
            <strong>TrayLine</strong>
            <small>Cook from the tray</small>
          </span>
        </button>
        <button
          type="button"
          className={path === "/menu" ? "menu-link active" : "menu-link"}
          onClick={() => navigate("/menu")}
        >
          Menu setup
        </button>
      </header>
      <div className="sample-banner" role="status">
        {path === "/demo" ? (
          <p><strong>Sample data.</strong> The walkthrough uses fictional trays and leaves your ledger alone.</p>
        ) : state.sampleHistory ? (
          <p>
            <strong>Sample data.</strong> Four weeks of a fictional cafeteria, so the demo runs with no API key and no real service.
          </p>
        ) : sampleTrays ? (
          <p>
            <strong>Sample trays.</strong> Pre-measured photographs are mixed into this browser’s ledger.
          </p>
        ) : (
          <p>
            <strong>This browser only.</strong> TrayLine stores readings in this browser.
          </p>
        )}
      </div>
      <nav className="bottom-nav" aria-label="Primary">
        <button type="button" className="rail-brand" onClick={() => navigate("/")}>
          <Mark />
          <span>
            <strong>TrayLine</strong>
            <small>Cook from the tray</small>
          </span>
        </button>
        {LINKS.map((link) => (
          <button
            key={link.href}
            type="button"
            className={isActive(path, link.href) ? "nav-btn active" : "nav-btn"}
            aria-current={isActive(path, link.href) ? "page" : undefined}
            onClick={() => navigate(link.href)}
          >
            <Icon name={link.label} />
            {link.label}
          </button>
        ))}
        <button
          type="button"
          className={path === "/menu" ? "nav-btn rail-only active" : "nav-btn rail-only"}
          aria-current={path === "/menu" ? "page" : undefined}
          onClick={() => navigate("/menu")}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 7h14M5 12h14M5 17h10" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
          Menu
        </button>
      </nav>
      <main ref={mainRef} id="content" className="main" tabIndex={-1}>
        {saveStatus !== "saved" ? (
          <div className="storage-notice">
            <ErrorNote
              message={saveStatus === "saved-without-photos"
                ? "Tray readings were saved. Uploaded photos are available in this tab until you reload."
                : "This browser couldn’t save your changes. Keep this tab open and try saving again."}
              onRetry={retrySave}
            />
          </div>
        ) : null}
        {children}
      </main>
    </div>
  );
}
