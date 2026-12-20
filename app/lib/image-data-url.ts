/** Max persisted signature / initials data-URL length. */
export const MAX_SIGNATURE_DATA_URL_CHARS = 250_000;

const ALLOWED_IMAGE_MIME = new Set(["png", "jpeg", "jpg", "webp"]);

/** Strict data URL: png, jpeg/jpg, or webp; base64 payload only. */
export const IMAGE_DATA_URL_RE =
  /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

export type AllowedImageKind = "png" | "jpeg" | "webp";

export function detectImageKindFromBytes(
  bytes: Uint8Array,
): AllowedImageKind | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "jpeg";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "webp";
  }
  return null;
}

export function mimeTypeForImageKind(kind: AllowedImageKind): string {
  if (kind === "png") return "image/png";
  if (kind === "webp") return "image/webp";
  return "image/jpeg";
}

function decodeBase64Prefix(base64: string, byteCount = 16): Uint8Array | null {
  const sliceLen = Math.min(base64.length, Math.ceil(byteCount / 3) * 4);
  if (sliceLen < 4) {
    return null;
  }
  try {
    const binary = atob(base64.slice(0, sliceLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function declaredKind(token: string): AllowedImageKind | null {
  const normalized = token.toLowerCase();
  if (normalized === "png") return "png";
  if (normalized === "webp") return "webp";
  if (normalized === "jpeg" || normalized === "jpg") return "jpeg";
  return null;
}

/**
 * True when `value` is a png/jpeg/webp data URL whose decoded prefix matches
 * the declared MIME type. SVG and arbitrary strings fail.
 */
export function isAllowedImageDataUrl(
  value: string | null | undefined,
  maxChars: number,
): boolean {
  const trimmed = String(value ?? "").trim();
  if (!trimmed || trimmed.length > maxChars) {
    return false;
  }
  const match = IMAGE_DATA_URL_RE.exec(trimmed);
  if (!match) {
    return false;
  }
  const mime = match[1]?.toLowerCase() ?? "";
  if (!ALLOWED_IMAGE_MIME.has(mime)) {
    return false;
  }
  const expected = declaredKind(mime);
  const payload = match[2] ?? "";
  const bytes = decodeBase64Prefix(payload);
  if (!expected || !bytes) {
    return false;
  }
  return detectImageKindFromBytes(bytes) === expected;
}

/** Return the data URL only when it is safe to use as `<img src>`. */
export function safeImageSrc(
  value: string | null | undefined,
  maxChars: number,
): string | null {
  const trimmed = String(value ?? "").trim();
  return isAllowedImageDataUrl(trimmed, maxChars) ? trimmed : null;
}

/**
 * Historical plain-text initials (not a data URL). Used for display fallback
 * when a stored value is not a renderable image.
 */
export function historicalInitialsText(
  value: string | null | undefined,
): string | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed || trimmed.startsWith("data:") || trimmed.length > 40) {
    return null;
  }
  return trimmed;
}
