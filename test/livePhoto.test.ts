import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeLivePhoto } from "../src/lib/live";

afterEach(() => vi.unstubAllGlobals());

describe("live tray photo request", () => {
  const photo = { imageBase64: "AAAA", mimeType: "image/jpeg", menu: [] };

  it("passes cancellation to the same-origin analysis request", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn((_url: string, options: RequestInit) =>
      new Promise<Response>((_, reject) => {
        options.signal?.addEventListener("abort", () => reject(options.signal?.reason), { once: true });
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const reading = analyzeLivePhoto({ ...photo, signal: controller.signal });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/analyze",
      expect.objectContaining({ method: "POST", signal: controller.signal }),
    );

    const rejection = expect(reading).rejects.toHaveProperty("name", "AbortError");
    controller.abort();
    await rejection;
  });

  it("still reads a successful response", async () => {
    const fetchMock = vi.fn(async () => Response.json({ items: [], notes: "Empty tray", overallConfidence: 0.9 }));
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();

    await expect(analyzeLivePhoto({ ...photo, signal: controller.signal })).resolves.toEqual({
      items: [],
      notes: "Empty tray",
      overallConfidence: 0.9,
    });
  });
});
