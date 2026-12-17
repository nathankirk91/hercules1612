import { MAX_TANK_PHOTO_DATA_URL_CHARS } from "~/lib/tank-levels";

const MAX_PHOTO_BYTES = 280_000;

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

    const mime = value.type || "image/jpeg";
    if (!mime.startsWith("image/")) {
      return { error: "Photos must be image files." };
    }

    const buffer = Buffer.from(await value.arrayBuffer());
    const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
    if (dataUrl.length > MAX_TANK_PHOTO_DATA_URL_CHARS) {
      return {
        error: "Photo is too large after encoding — try a smaller image.",
      };
    }

    formData.set(`photoDataUrl.${tankId}`, dataUrl);
    formData.delete(key);
  }

  return { error: null };
}
