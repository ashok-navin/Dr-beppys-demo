const VERCEL_SAFE_BYTES = 3.5 * 1024 * 1024;

/**
 * Compresses/resizes an image in the browser when it exceeds 3.5 MB so uploads
 * stay safely below Vercel's 4.5 MB serverless request body limit (avoiding HTTP 413).
 */
export async function compressImageForUpload(
  file: File,
  maxWidth = 2400,
  maxBytes = VERCEL_SAFE_BYTES
): Promise<File> {
  if (file.size <= maxBytes) return file;
  if (typeof document === "undefined") return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });

    const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    for (const [mime, quality] of [
      ["image/webp", 0.9],
      ["image/webp", 0.78],
      ["image/jpeg", 0.85],
      ["image/jpeg", 0.72],
    ] as const) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality));
      if (blob && (blob.size <= maxBytes || quality === 0.72)) {
        const ext = mime === "image/webp" ? ".webp" : ".jpg";
        const base = file.name.replace(/\.[^.]+$/, "") || "upload";
        return new File([blob], `${base}${ext}`, { type: mime });
      }
    }
    return file;
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Compresses oversized images, posts FormData to the upload endpoint, and safely parses JSON
 * (avoiding SyntaxError when an edge proxy returns plain-text 413 Request Entity Too Large).
 */
export async function uploadImageFile(
  file: File,
  endpoint = "/api/upload",
  extraFields?: Record<string, string>,
  maxWidth = 2400
): Promise<{ url: string; [key: string]: any }> {
  const readyFile = await compressImageForUpload(file, maxWidth);
  const fd = new FormData();
  fd.append("file", readyFile);
  if (extraFields) {
    for (const [k, v] of Object.entries(extraFields)) {
      fd.append(k, v);
    }
  }

  const res = await fetch(endpoint, { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    const fallback =
      res.status === 413
        ? "Image is too large for the server (max 4 MB). Please choose a smaller file."
        : `Upload failed (HTTP ${res.status}).`;
    throw new Error(data?.error || fallback);
  }
  return data;
}
