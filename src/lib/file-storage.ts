/**
 * Where uploaded images live (server only).
 *  - BLOB_READ_WRITE_TOKEN set → Vercel Blob (permanent; survives deploys). Use this on Vercel.
 *  - DATABASE_URL / DB_PASSWORD set → PostgreSQL `uploaded_images` table (permanent on Supabase/Postgres).
 *  - otherwise → public/uploads on local disk (local development without a DB, or persistent disk).
 * On Vercel without Blob or a database, uploads are refused with a clear message, because files
 * written to Vercel's disk disappear at the next deploy.
 */
import fs from "fs";
import path from "path";
import { put } from "@vercel/blob";
import { getDbPool } from "./db";
import { resolveInside } from "./image-upload";
import { blobUploadPath } from "./stored-image-url";

export type UploadFolder = "" | "hero" | "ai-originals" | "ai-generated";

const PUBLIC_DIR = () => path.join(process.cwd(), "public");
const MAX_READ_BYTES = 25 * 1024 * 1024;
const YEAR_SECONDS = 60 * 60 * 24 * 365;

export function storageMode(): "blob" | "db" | "local" {
  if (process.env.BLOB_READ_WRITE_TOKEN?.trim()) return "blob";
  if (getDbPool()) return "db";
  return "local";
}

/** Why uploads can't be saved right now, or null when they can. */
export function storageProblem(): string | null {
  if (storageMode() === "local" && process.env.VERCEL) {
    return "Image storage is not set up yet (BLOB_READ_WRITE_TOKEN is missing), so uploads can't be saved on this server.";
  }
  return null;
}

/** The Blob store id inside the token ("vercel_blob_rw_<storeId>_<secret>"), lower-case, or null. */
function blobStoreId(): string | null {
  const m = process.env.BLOB_READ_WRITE_TOKEN?.trim().match(/^vercel_blob_rw_([A-Za-z0-9]+)_/);
  return m ? m[1].toLowerCase() : null;
}

/**
 * Saves an already-validated image and returns its public URL.
 * `filename` must be server-generated (random, safe characters only).
 */
export async function saveUpload(folder: UploadFolder, filename: string, data: Buffer, contentType: string): Promise<string> {
  if (!/^[A-Za-z0-9_\-.]+$/.test(filename) || filename.includes("..")) throw new Error("Invalid upload file name");
  const problem = storageProblem();
  if (problem) throw new StorageNotConfiguredError(problem);
  const rel = folder ? `${folder}/${filename}` : filename;

  if (storageMode() === "blob") {
    const blob = await put(`uploads/${rel}`, data, {
      access: "public",
      contentType,
      addRandomSuffix: false,
      cacheControlMaxAge: YEAR_SECONDS, // names are random and never reused
    });
    return blob.url;
  }

  if (storageMode() === "db") {
    const pool = getDbPool()!;
    await pool.query(
      `INSERT INTO uploaded_images (path, content_type, data)
       VALUES ($1, $2, $3)
       ON CONFLICT (path) DO UPDATE SET content_type = EXCLUDED.content_type, data = EXCLUDED.data`,
      [rel, contentType, data]
    );
    return `/uploads/${rel}`;
  }

  const dir = path.join(PUBLIC_DIR(), "uploads", folder);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, filename), data);
  return `/uploads/${rel}`;
}

export class StorageNotConfiguredError extends Error {}

/**
 * Reads back an image this site stored (local "/uploads/…" or "/images/…", or one of our Blob URLs).
 * Anything else, including other hosts, returns null (no fetching arbitrary URLs).
 */
export async function readStoredImage(url: string): Promise<Buffer | null> {
  const blobPath = blobUploadPath(url);
  if (blobPath) {
    const storeId = blobStoreId();
    if (storeId && !new URL(url).hostname.toLowerCase().startsWith(`${storeId}.`)) return null;
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000), redirect: "error" });
    if (!res.ok) return null;
    const declared = Number(res.headers.get("content-length") || 0);
    if (declared > MAX_READ_BYTES) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length > MAX_READ_BYTES ? null : buf;
  }

  if (!url.startsWith("/uploads/") && !url.startsWith("/images/")) return null;
  let rel: string;
  try {
    rel = decodeURIComponent(url.split(/[?#]/)[0]).slice(1);
  } catch {
    return null;
  }
  const abs = resolveInside(PUBLIC_DIR(), rel);
  if (!abs) return null;
  if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
    return fs.readFileSync(abs);
  }
  if (rel.startsWith("uploads/")) {
    const dbPath = rel.slice("uploads/".length).replace(/\\/g, "/");
    const pool = getDbPool();
    if (pool && dbPath) {
      const res = await pool.query("SELECT data FROM uploaded_images WHERE path = $1 LIMIT 1", [dbPath]);
      if (res.rows[0]?.data) return Buffer.from(res.rows[0].data);
    }
  }
  return null;
}
