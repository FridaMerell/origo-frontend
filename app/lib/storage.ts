import { S3Client } from "@aws-sdk/client-s3";

// Cloudflare R2 through its S3-compatible API. The bucket is private; its
// files are only reachable through /api/files.
const accountId = process.env.R2_ACCOUNT_ID ?? "";

export const STORAGE_BUCKET = process.env.R2_BUCKET ?? "";
// Buckets created with a jurisdiction (e.g. "eu") live on a separate host.
const jurisdiction = process.env.R2_JURISDICTION ? `.${process.env.R2_JURISDICTION}` : "";

export const STORAGE_ENDPOINT = `https://${accountId}${jurisdiction}.r2.cloudflarestorage.com`;

export const storage = new S3Client({
  region: "auto",
  endpoint: STORAGE_ENDPOINT,
  // The bucket goes in the path, not the hostname (no TLS cert for the latter
  // on jurisdiction hosts).
  forcePathStyle: true,
  // Newer SDK versions add CRC32 checksum headers by default, which R2 rejects.
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
  },
});

// The reference stored in Django is the object's path-style S3 URL. It is
// never fetched directly (the bucket is private), it only identifies the key.
export function storageUrlForKey(key: string): string {
  return `${STORAGE_ENDPOINT}/${STORAGE_BUCKET}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

// Filtyper som /api/files visar i webbläsaren, efter nyckelns filändelse. Typen
// som sparades vid uppladdningen väljs av den som laddar upp och används bara
// om den själv står här; allt annat skickas som nedladdning, så att en uppladdad
// html- eller xml-fil aldrig körs på appens domän.
const INLINE_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  heic: "image/heic",
  heif: "image/heif",
  ico: "image/x-icon",
  svg: "image/svg+xml",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  wav: "audio/wav",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  opus: "audio/ogg",
  flac: "audio/flac",
  weba: "audio/webm",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  pdf: "application/pdf",
};
const INLINE_TYPE_SET = new Set(Object.values(INLINE_TYPES));

/** Typen /api/files svarar med, och om filen får visas i webbläsaren. */
export function servedFileType(key: string, storedType: string | undefined): { type: string; inline: boolean } {
  const extension = key.slice(key.lastIndexOf("/") + 1).split(".").slice(1).pop()?.toLowerCase();
  const byExtension = extension ? INLINE_TYPES[extension] : undefined;
  if (byExtension) return { type: byExtension, inline: true };
  const stored = storedType?.split(";")[0].trim().toLowerCase();
  if (stored && INLINE_TYPE_SET.has(stored)) return { type: stored, inline: true };
  return { type: "application/octet-stream", inline: false };
}

// Rasterbilder, det enda Apsis och Tempus tar emot. SVG kan bära skript och
// behövs inte där.
export const RASTER_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif",
]);

export function storageKeyFromUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const prefix = `/${STORAGE_BUCKET}/`;
  if (parsed.origin !== STORAGE_ENDPOINT || !parsed.pathname.startsWith(prefix)) return null;
  return decodeURIComponent(parsed.pathname.slice(prefix.length));
}
