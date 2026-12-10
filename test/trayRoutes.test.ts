import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App";
import { createSampleState } from "../src/lib/seed";

const sample = createSampleState();

function renderPath(path: string, state = sample) {
  vi.stubGlobal("window", { location: new URL(path, "http://trayline.local") });
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(state) });
  return renderToStaticMarkup(createElement(App));
}

afterEach(() => vi.unstubAllGlobals());

describe("tray links", () => {
  it.each(["/tray/%", "/tray/%E0%A4%A", "/tray/missing"])("%s opens the missing-tray screen", (path) => {
    const page = renderPath(path);
    expect(page).toContain("This tray is not in the ledger");
    expect(page).toContain("Back to capture");
  });

  it("looks up a properly encoded tray ID", () => {
    const tray = { ...sample.trays[0], id: "tray +/%" };
    const page = renderPath(`/tray/${encodeURIComponent(tray.id)}`, { ...sample, trays: [tray] });
    expect(page).toContain("Tray reading</h1>");
    expect(page).not.toContain("This tray is not in the ledger");
  });

  it("still opens Capture from the home route", () => {
    expect(renderPath("/")).toContain("Log the Friday pizza sample");
  });
});
