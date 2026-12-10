import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import sharp, { type Metadata } from "sharp";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { prisma } from "./db";
import { env } from "./env";
import { Errors } from "./http";
import { randomToken } from "./crypto";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp", "avif", "gif"]);

let s3: S3Client | null = null;
function s3Client() {
  const e = env();
  if (!e.S3_BUCKET || !e.S3_ACCESS_KEY_ID || !e.S3_SECRET_ACCESS_KEY || !e.S3_PUBLIC_URL) throw Errors.unavailable("S3 storage is not fully configured");
  s3 ??= new S3Client({
    region: e.S3_REGION,
    endpoint: e.S3_ENDPOINT,
    forcePathStyle: e.S3_FORCE_PATH_STYLE,
    credentials: { accessKeyId: e.S3_ACCESS_KEY_ID, secretAccessKey: e.S3_SECRET_ACCESS_KEY },
  });
  return s3;
}

export function uploadRoot() {
  return resolve(process.cwd(), env().UPLOAD_DIR);
}

/**
 * Validates an uploaded image by decoding it (not by trusting the extension or MIME header),
 * strips metadata and re-encodes it to WebP. Returns the stored MediaAsset.
 */
export type ImageProvenance = { sourceName?: string | null; sourceUrl?: string | null; author?: string | null; license?: string | null; licenseUrl?: string | null };

export async function storeImage(input: Buffer, opts: { uploadedById?: string | null; alt?: string | null; maxWidth?: number; provenance?: ImageProvenance } = {}) {
  if (input.length === 0) throw Errors.badRequest("Empty file");
  if (input.length > MAX_UPLOAD_BYTES) throw Errors.badRequest("File is larger than 8 MB");

  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: 50_000_000 }).metadata();
  } catch {
    throw Errors.badRequest("File is not a valid image");
  }
  if (!meta.format || !ALLOWED_FORMATS.has(meta.format)) throw Errors.badRequest("Unsupported image format");

  const { data, info } = await sharp(input, { limitInputPixels: 50_000_000, animated: false })
    .rotate()
    .resize({ width: opts.maxWidth ?? 2400, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });

  const now = new Date();
  const key = `media/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomToken(12)}.webp`;
  let url: string;
  if (env().STORAGE_DRIVER === "s3") {
    await s3Client().send(
      new PutObjectCommand({ Bucket: env().S3_BUCKET!, Key: key, Body: data, ContentType: "image/webp", CacheControl: "public, max-age=31536000, immutable" }),
    );
    url = `${env().S3_PUBLIC_URL!.replace(/\/$/, "")}/${key}`;
  } else {
    const path = join(uploadRoot(), key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
    url = `/${key}`;
  }

  return prisma.mediaAsset.create({
    data: { key, url, mimeType: "image/webp", size: data.length, width: info.width, height: info.height, alt: opts.alt ?? null, uploadedById: opts.uploadedById ?? null, ...(opts.provenance ?? {}) },
  });
}

/** Reads a locally stored file, refusing any path that escapes the upload directory. */
export async function readLocalMedia(keyParts: string[]) {
  const root = uploadRoot();
  const full = resolve(root, "media", ...keyParts);
  if (!full.startsWith(root + sep)) return null;
  if (!/\.webp$/.test(full)) return null;
  try {
    return await readFile(full);
  } catch {
    return null;
  }
}
