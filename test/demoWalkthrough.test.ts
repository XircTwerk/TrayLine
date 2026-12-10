import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DemoPage } from "../src/pages/DemoPage";
import { useRouter } from "../src/router";

vi.mock("../src/router", () => ({ useRouter: vi.fn() }));

function renderWalkthrough(query = "") {
  vi.mocked(useRouter).mockReturnValue({
    path: "/demo",
    searchParams: new URLSearchParams(query),
    navigate: vi.fn(),
  });
  return renderToStaticMarkup(createElement(DemoPage));
}

describe("Friday pizza walkthrough", () => {
  it.each(["", "step=unknown"])("starts with the sample tray for query %j", (query) => {
    const page = renderWalkthrough(query);
    expect(page).toContain("Friday pizza tray");
    expect(page).toContain("See the pizza formula");
    expect(page).not.toContain("See the Friday cook plan");
  });

  it("shows the portion calculation and the next step", () => {
    const page = renderWalkthrough("step=formula");
    expect(page).toContain("86% of a 5.0 oz portion");
    expect(page).toContain("4.30 oz left");
    expect(page).toContain("4.13 oz edible");
    expect(page).toContain("See the Friday cook plan");
  });

  it("shows the seeded Friday recommendation without a tray store", () => {
    const page = renderWalkthrough("step=plan");
    expect(page).toContain("Friday pizza leftovers were 22%. Cook two fewer pans.");
    expect(page).toContain("The plan uses a buffer of 8%.");
    expect(page).toContain("14 pans");
    expect(page).toContain("12 pans");
  });
});
