export async function fileToJpeg(file: File): Promise<{ dataUrl: string; base64: string }> {
  if (file.size > 12_000_000) {
    throw new Error("That photo is over 12 MB. Try a smaller photo.");
  }
  const source = await loadSource(file);
  const edge = Math.max(source.width, source.height);
  const first = draw(source, edge > 1280 ? 1280 / edge : 1, 0.82);
  if (first.base64.length <= 2_500_000) {
    source.close?.();
    return first;
  }
  const smaller = draw(source, edge > 960 ? 960 / edge : 1, 0.62);
  source.close?.();
  if (smaller.base64.length > 2_500_000) {
    throw new Error("That photo is still too large. Try a smaller one.");
  }
  return smaller;
}

interface Drawable {
  width: number;
  height: number;
  close?: () => void;
  image: CanvasImageSource;
}

async function loadSource(file: File): Promise<Drawable> {
  try {
    const bitmap = await createImageBitmap(file);
    return { width: bitmap.width, height: bitmap.height, image: bitmap, close: () => bitmap.close() };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error("We couldn’t open that photo. Try a JPEG."));
        element.src = url;
      });
      return { width: image.naturalWidth, height: image.naturalHeight, image };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function draw(source: Drawable, scale: number, quality: number): { dataUrl: string; base64: string } {
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("We couldn’t open that photo. Try a JPEG.");
  context.drawImage(source.image, 0, 0, width, height);
  const dataUrl = canvas.toDataURL("image/jpeg", quality);
  const base64 = dataUrl.split(",")[1] ?? "";
  if (!base64) throw new Error("We couldn’t open that photo. Try a JPEG.");
  return { dataUrl, base64 };
}
