import { useEffect, useState } from "react";
import type { ParsedVision } from "./vision/parse";
import { parseVisionResult } from "./vision/parse";
import type { MenuItem } from "../types";

export interface LiveStatus {
  liveAnalysis: boolean;
  provider: "openai";
  model: string;
}

export function useLiveStatus(): { status: LiveStatus | null; error: string } {
  const [status, setStatus] = useState<LiveStatus | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/status")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not reach the analysis service. Sample trays still work.");
        return (await response.json()) as LiveStatus;
      })
      .then((next) => {
        if (!cancelled) setStatus(next);
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "Could not reach the analysis service.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { status, error };
}

export async function analyzeLivePhoto(input: {
  imageBase64: string;
  mimeType: string;
  menu: MenuItem[];
  signal?: AbortSignal;
}): Promise<ParsedVision> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    signal: input.signal,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      imageBase64: input.imageBase64,
      mimeType: input.mimeType,
      menu: input.menu.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
      })),
    }),
  });
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  if (!response.ok) {
    const message =
      body && typeof body === "object" && "error" in body && typeof body.error === "string"
        ? body.error
        : "The photo could not be analyzed.";
    throw new Error(message);
  }
  return parseVisionResult(
    body,
    input.menu.map((item) => item.id),
  );
}
