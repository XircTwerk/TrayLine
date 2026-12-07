/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { PreviewServer } from "vite";

function traylineApi(): Plugin {
  const attach = (middlewares: ViteDevServer["middlewares"] | PreviewServer["middlewares"]) => {
    middlewares.use("/api/status", (req, res, next) => {
      if (req.method !== "GET") return next();
      void serve(req, res, async () => {
        const { handleStatus } = await import("./server/http");
        return handleStatus();
      });
    });
    middlewares.use("/api/analyze", (req, res, next) => {
      if (req.method !== "POST") return next();
      void serve(req, res, async () => {
        const { handleAnalyze, readRequestBody } = await import("./server/http");
        const body = await readRequestBody(req);
        return handleAnalyze(
          new Request("http://trayline.local/api/analyze", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body,
          }),
        );
      });
    });
  };
  return {
    name: "trayline-api",
    configureServer(server) {
      attach(server.middlewares);
    },
    configurePreviewServer(server) {
      attach(server.middlewares);
    },
  };
}

async function serve(
  _req: IncomingMessage,
  res: ServerResponse,
  run: () => Promise<Response>,
): Promise<void> {
  try {
    const { writeNodeResponse } = await import("./server/http");
    await writeNodeResponse(res, await run());
  } catch (error) {
    const tooLarge = error instanceof Error && error.message === "body_too_large";
    res.statusCode = tooLarge ? 413 : 500;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: tooLarge ? "That photo is too large." : "The analysis service failed.", code: "upstream" }));
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  if (env.OPENAI_API_KEY && !process.env.OPENAI_API_KEY) {
    process.env.OPENAI_API_KEY = env.OPENAI_API_KEY;
  }
  if (env.OPENAI_VISION_MODEL && !process.env.OPENAI_VISION_MODEL) {
    process.env.OPENAI_VISION_MODEL = env.OPENAI_VISION_MODEL;
  }
  return {
    plugins: [react(), traylineApi()],
    server: {
      host: "127.0.0.1",
      port: 5173,
    },
    test: {
      environment: "node",
      include: ["test/**/*.test.ts"],
    },
  };
});
