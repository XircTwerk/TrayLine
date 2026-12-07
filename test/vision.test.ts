import { describe, expect, it } from "vitest";
import { DEMO_PHOTOS } from "../src/lib/demoPhotos";
import { createDemoProvider } from "../src/lib/vision/provider";
import { extractJson, parseVisionResult, VisionParseError } from "../src/lib/vision/parse";
import { analyzeWithOpenAI, safeProviderMessage } from "../src/lib/vision/openai";
import { DEFAULT_MENU } from "../src/lib/seed";
import { estimateLineWeight } from "../src/lib/estimation";

describe("vision response parsing", () => {
  const ids = ["pizza", "milk", "fruit"];

  it("strips a json fence and clamps fractions", () => {
    const raw = extractJson('```json\n{"notes":"slice","overallConfidence":1.4,"items":[{"menuItemId":"pizza","fillFraction":1.2,"edibleFraction":0.9,"confidence":0.8,"note":"slice"}]}\n```');
    const parsed = parseVisionResult(raw, ids);
    expect(parsed.items).toEqual([
      {
        menuItemId: "pizza",
        fillFraction: 1,
        edibleFraction: 0.9,
        confidence: 0.8,
        note: "slice",
      },
    ]);
    expect(parsed.overallConfidence).toBe(1);
    expect(parsed.notes).toBe("slice");
  });

  it("drops unknown menu ids and keeps the more confident duplicate", () => {
    const parsed = parseVisionResult(
      {
        notes: "",
        items: [
          { menuItemId: "napkin", fillFraction: 1, edibleFraction: 0, confidence: 0.9, note: "not food" },
          { menuItemId: "milk", fillFraction: 0.2, edibleFraction: 1, confidence: 0.4, note: "low" },
          { menuItemId: "milk", fillFraction: 1, edibleFraction: 1, confidence: 0.85, note: "sealed" },
        ],
      },
      ids,
    );
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0]?.fillFraction).toBe(1);
    expect(parsed.items[0]?.note).toBe("sealed");
  });

  it("rejects a response without items", () => {
    expect(() => parseVisionResult({ notes: "nope" }, ids)).toThrow(VisionParseError);
    expect(() => extractJson("not json")).toThrow(VisionParseError);
  });

  it("redacts provider errors that echo a key", () => {
    expect(safeProviderMessage("bad key sk-abcDEF123456")).toContain("[redacted]");
    expect(safeProviderMessage("bad key sk-abcDEF123456")).not.toContain("sk-abc");
    expect(safeProviderMessage("Invalid API key provided")).toBe("The vision provider rejected the request.");
  });
});

describe("providers", () => {
  it("returns the pre-measured pizza tray from the demo provider", async () => {
    const provider = createDemoProvider(DEMO_PHOTOS);
    const result = await provider.analyze({
      imageBase64: "",
      mimeType: "image/jpeg",
      imageId: "pizza-heavy",
      menu: DEFAULT_MENU.map((item) => ({ id: item.id, name: item.name, category: item.category })),
    });
    const pizza = result.items.find((item) => item.menuItemId === "pizza");
    expect(provider.id).toBe("demo");
    expect(pizza?.fillFraction).toBe(0.86);
    const portion = DEFAULT_MENU.find((item) => item.id === "pizza");
    const weight = estimateLineWeight({
      fillFraction: pizza?.fillFraction ?? 0,
      edibleFraction: pizza?.edibleFraction ?? 0,
      portionWeightOz: portion?.portionWeightOz ?? 0,
    });
    expect(weight.edibleOz).toBeGreaterThan(4);
    await expect(provider.analyze({ imageBase64: "", mimeType: "image/jpeg", menu: [] })).rejects.toThrow(
      /sample id/,
    );
  });

  it("sends the image to the OpenAI provider and parses the JSON reading", async () => {
    const calls: Array<{ url: string; auth: string }> = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      const headers = new Headers(init?.headers);
      calls.push({ url: String(input), auth: headers.get("authorization") ?? "" });
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  notes: "crust",
                  overallConfidence: 0.8,
                  items: [
                    {
                      menuItemId: "pizza",
                      fillFraction: 0.2,
                      edibleFraction: 0.9,
                      confidence: 0.77,
                      note: "crust",
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };
    const result = await analyzeWithOpenAI({
      apiKey: "sk-test-secret",
      model: "gpt-4o-mini",
      imageBase64: "aaaa",
      mimeType: "image/jpeg",
      menu: [{ id: "pizza", name: "Pizza", category: "pizza" }],
      fetchImpl,
    });
    expect(result.items[0]?.fillFraction).toBe(0.2);
    expect(calls[0]?.url).toContain("/v1/chat/completions");
    expect(calls[0]?.auth).toBe("Bearer sk-test-secret");
    const body = JSON.stringify(result);
    expect(body).not.toContain("sk-test");
  });
});
