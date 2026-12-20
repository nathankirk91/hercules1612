import {
  detectImageKindFromBytes,
  isAllowedImageDataUrl,
  mimeTypeForImageKind,
} from "./image-data-url.ts";
import { MAX_TANK_PHOTO_DATA_URL_CHARS } from "./tank-levels.ts";

const MAX_PHOTO_BYTES = 280_000;
const ALLOWED_DECLARED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

/**
 * Convert multipart `photoFile.<tankId>` uploads into `photoDataUrl.<tankId>`
 * strings so Conform/Zod can validate them. Leaves existing hidden data URLs
 * alone when no new file is chosen.
 */
export async function hydrateTankPhotoFields(
  formData: FormData,
): Promise<{ error: string | null }> {
  for (const [key, value] of [...formData.entries()]) {
    if (!key.startsWith("photoFile.")) {
      continue;
    }
    const tankId = key.slice("photoFile.".length);
    if (!tankId) {
      continue;
    }

    if (!(value instanceof File) || value.size === 0) {
      formData.delete(key);
      continue;
    }

    if (value.size > MAX_PHOTO_BYTES) {
      return {
        error: `Photo for a tank is too large (max ~${Math.round(MAX_PHOTO_BYTES / 1024)} KB). Try a smaller image.`,
      };
    }

    const declared = (value.type || "").trim().toLowerCase();
    if (declared && !ALLOWED_DECLARED_MIME.has(declared)) {
      return { error: "Photos must be PNG, JPEG, or WebP images." };
    }

    const buffer = Buffer.from(await value.arrayBuffer());
    const kind = detectImageKindFromBytes(buffer);
    if (!kind) {
      return { error: "Photos must be PNG, JPEG, or WebP images." };
    }
    if (declared) {
      const declaredKind =
        declared === "image/png"
          ? "png"
          : declared === "image/webp"
            ? "webp"
            : "jpeg";
      if (declaredKind !== kind) {
        return { error: "Photos must be PNG, JPEG, or WebP images." };
      }
    }

    const mime = mimeTypeForImageKind(kind);
    const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
    if (
      dataUrl.length > MAX_TANK_PHOTO_DATA_URL_CHARS ||
      !isAllowedImageDataUrl(dataUrl, MAX_TANK_PHOTO_DATA_URL_CHARS)
    ) {
      return {
        error: "Photo is too large after encoding — try a smaller image.",
      };
    }

    formData.set(`photoDataUrl.${tankId}`, dataUrl);
    formData.delete(key);
  }

  return { error: null };
}
