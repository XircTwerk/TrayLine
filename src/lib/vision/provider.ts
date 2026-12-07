import type { DemoPhoto } from "../demoPhotos";
import type { ParsedVision } from "./parse";

export interface MenuBrief {
  id: string;
  name: string;
  category: string;
}

export interface VisionRequest {
  imageBase64: string;
  mimeType: string;
  menu: MenuBrief[];
  /** Set for a bundled sample. Live photos omit it. */
  imageId?: string;
}

export interface VisionProvider {
  readonly id: string;
  analyze(request: VisionRequest): Promise<ParsedVision>;
}

export function createDemoProvider(photos: readonly DemoPhoto[]): VisionProvider {
  const byId = new Map(photos.map((photo) => [photo.id, photo]));
  return {
    id: "demo",
    async analyze(request) {
      if (!request.imageId) {
        throw new Error("Demo analysis needs a bundled sample id.");
      }
      const photo = byId.get(request.imageId);
      if (!photo) throw new Error("That sample tray is not in the demo set.");
      const allowed = new Set(request.menu.map((item) => item.id));
      const items = photo.lines
        .filter((line) => allowed.has(line.menuItemId))
        .map((line) => ({
          menuItemId: line.menuItemId,
          fillFraction: line.fillFraction,
          edibleFraction: line.edibleFraction,
          confidence: line.confidence,
          note: line.note,
        }));
      return {
        items,
        notes: photo.notes,
        overallConfidence: photo.overallConfidence,
      };
    },
  };
}
