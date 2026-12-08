import type { IncomingMessage, ServerResponse } from "node:http";
import { openAIVisionProvider, safeProviderMessage } from "../src/lib/vision/openai.js";
import type { MenuBrief } from "../src/lib/vision/provider";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BASE64_CHARS = 2_800_000;

export interface LiveStatus {
  liveAnalysis: boolean;
  provider: "openai";
  model: string;
}

export function statusPayload(): LiveStatus {
  return {
    liveAnalysis: (process.env.OPENAI_API_KEY?.trim() ?? "").length > 0,
    provider: "openai",
    model: process.env.OPENAI_VISION_MODEL?.trim() || "gpt-4o-mini",
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function menuBriefs(value: unknown): MenuBrief[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 40) return null;
  const briefs: MenuBrief[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") return null;
    const row = entry as Record<string, unknown>;
    if (typeof row.id !== "string" || typeof row.name !== "string" || typeof row.category !== "string") {
      return null;
    }
    const id = row.id.trim().slice(0, 60);
    if (!id) return null;
    briefs.push({
      id,
      name: row.name.trim().slice(0, 80) || "Item",
      category: row.category.trim().slice(0, 40) || "entree",
    });
  }
  return briefs;
}

export async function handleAnalyze(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send a JSON body.", code: "bad_request" }, 400);
  }
  if (!body || typeof body !== "object") {
    return json({ error: "Send a JSON body.", code: "bad_request" }, 400);
  }
  const record = body as Record<string, unknown>;
  const mimeType = typeof record.mimeType === "string" ? record.mimeType : "";
  const imageBase64 = typeof record.imageBase64 === "string" ? record.imageBase64 : "";
  if (!ALLOWED_TYPES.has(mimeType)) {
    return json({ error: "Use a JPEG, PNG, or WebP photo.", code: "bad_image" }, 400);
  }
  if (imageBase64.length === 0 || imageBase64.length > MAX_BASE64_CHARS) {
    return json({ error: "That photo is too large. Try again after it is compressed.", code: "bad_image" }, 400);
  }
  const menu = menuBriefs(record.menu);
  if (!menu) {
    return json({ error: "Include the menu items to look for.", code: "bad_request" }, 400);
  }
  const apiKey = process.env.OPENAI_API_KEY?.trim() ?? "";
  if (!apiKey) {
    return json(
      {
        error: "Live analysis needs OPENAI_API_KEY on the server. Sample trays work without it.",
        code: "missing_key",
      },
      503,
    );
  }
  try {
    const provider = openAIVisionProvider({
      apiKey,
      model: statusPayload().model,
    });
    const result = await provider.analyze({ imageBase64, mimeType, menu });
    return json(result);
  } catch (error) {
    const message = error instanceof Error ? safeProviderMessage(error.message) : "The vision provider failed.";
    return json({ error: message, code: "upstream" }, 502);
  }
}

export function handleStatus(): Response {
  return json(statusPayload());
}

export async function readRequestBody(req: IncomingMessage, limit = 3_500_000): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > limit) throw new Error("body_too_large");
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function writeNodeResponse(res: ServerResponse, response: Response): Promise<void> {
  res.statusCode = response.status;
  const type = response.headers.get("content-type");
  if (type) res.setHeader("content-type", type);
  res.end(await response.text());
}
