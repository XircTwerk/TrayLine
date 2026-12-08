import type { IncomingMessage, ServerResponse } from "node:http";
import { handleAnalyze, readRequestBody, writeNodeResponse } from "../server/http.js";

type NodeRequest = IncomingMessage & { body?: unknown };

export default async function handler(req: NodeRequest, res: ServerResponse): Promise<void> {
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: "Use POST", code: "bad_request" }));
    return;
  }
  try {
    const raw = bodyText(req);
    const response = await handleAnalyze(
      new Request("http://trayline.local/api/analyze", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: raw ?? (await readRequestBody(req)),
      }),
    );
    await writeNodeResponse(res, response);
  } catch (error) {
    const tooLarge = error instanceof Error && error.message === "body_too_large";
    res.statusCode = tooLarge ? 413 : 500;
    res.setHeader("content-type", "application/json");
    res.end(
      JSON.stringify({
        error: tooLarge ? "That photo is too large." : "The analysis service failed.",
        code: "upstream",
      }),
    );
  }
}

function bodyText(req: NodeRequest): string | null {
  if (typeof req.body === "string") return req.body;
  if (req.body && typeof req.body === "object") return JSON.stringify(req.body);
  return null;
}
