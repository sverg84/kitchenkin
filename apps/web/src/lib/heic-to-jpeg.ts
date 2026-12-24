const HEIC_TYPES = new Set(["image/heic", "image/heif"]);

/** True for HEIC/HEIF files; some browsers report an empty MIME type, so the extension is checked too. */
export function isHeic(file: File): boolean {
  return (
    HEIC_TYPES.has(file.type.toLowerCase()) || /\.hei[cf]$/i.test(file.name)
  );
}

/**
 * Converts a HEIC/HEIF photo to JPEG in the browser, since the server's sharp
 * build cannot decode HEIC. Other files are returned unchanged. The decoder
 * (heic2any, ~1 MB) is only loaded when a HEIC file is picked.
 */
export async function heicToJpeg(file: File): Promise<File> {
  if (!isHeic(file)) return file;
  const { default: heic2any } = await import("heic2any");
  const result = await heic2any({
    blob: file,
    toType: "image/jpeg",
    quality: 0.9,
  });
  const blob = Array.isArray(result) ? result[0] : result;
  const name = file.name.replace(/\.hei[cf]$/i, "") + ".jpg";
  return new File([blob], name, { type: "image/jpeg" });
}
