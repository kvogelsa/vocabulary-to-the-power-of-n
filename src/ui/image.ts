import type { Image } from "../ai/provider.ts";

const MAX_SIDE = 1600;

/** Verkleinert ein Foto (spart Kosten und Datenmenge) und liefert es als JPEG. */
export async function prepareImage(file: File): Promise<Image> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Bild konnte nicht verarbeitet werden.");
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return { base64: url.slice(url.indexOf(",") + 1), mediaType: "image/jpeg" };
}
