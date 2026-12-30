import { S3Client } from "@aws-sdk/client-s3";
import { buildCookieHeader, fetchOrigoApi } from "@/app/lib/api-client";
import { getSessionCookies } from "@/app/lib/session";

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

// Filerna sparas i första hand på Django-serverns volym (origo/files.py) och
// i R2 bara när volymen inte tar emot dem. Nyckeln är densamma på båda
// ställena, så det Django sparar (R2-adressen ovan) säger inte var filen ligger.
// Webbläsaren läser filerna direkt från Django (fileProxyUrl i app/lib/files.ts).
function volumePath(key: string): string {
  return `/api/files/${key.split("/").map(encodeURIComponent).join("/")}`;
}

async function volumeHeaders(): Promise<Record<string, string>> {
  const { sessionId, csrfToken } = await getSessionCookies();
  return {
    "X-CSRFToken": csrfToken ?? "",
    Cookie: buildCookieHeader({ sessionid: sessionId, csrftoken: csrfToken }),
  };
}

/** Sparar filen på volymen; false när volymen inte tog emot den. */
export async function saveToVolume(key: string, file: File): Promise<boolean> {
  const body = new FormData();
  body.append("file", file, file.name);
  try {
    const response = await fetchOrigoApi(volumePath(key), { method: "PUT", headers: await volumeHeaders(), body });
    if (response.status === 201) return true;
    console.error("Saving to the file volume failed:", response.status, await response.text().catch(() => ""));
  } catch (error) {
    console.error("Saving to the file volume failed:", error);
  }
  return false;
}

/** Tar bort filen från volymen: "deleted", "missing" (finns inte där) eller "failed". */
export async function deleteFromVolume(key: string): Promise<"deleted" | "missing" | "failed"> {
  try {
    const response = await fetchOrigoApi(volumePath(key), { method: "DELETE", headers: await volumeHeaders() });
    if (response.status === 204) return "deleted";
    if (response.status === 404) return "missing";
    console.error("Deleting from the file volume failed:", response.status, await response.text().catch(() => ""));
  } catch (error) {
    console.error("Deleting from the file volume failed:", error);
  }
  return "failed";
}
