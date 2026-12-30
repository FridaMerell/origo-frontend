import { PUBLIC_API_BASE_URL } from "@/app/lib/config"

export type FileLike = string | { [key: string]: unknown } | null | undefined

function extractFileUrl(file: FileLike): string | null {
  if (typeof file === "string") return file
  if (!file || typeof file !== "object") return null

  const candidateKeys = ["url", "file", "path", "href"] as const
  for (const key of candidateKeys) {
    const value = file[key]
    if (typeof value === "string" && value.trim()) return value
  }

  return null
}

export function normalizeFileUrls(files: FileLike[] = []): string[] {
  return files.map(extractFileUrl).filter((url): url is string => Boolean(url))
}

// Det Django sparar är filens path-style R2-adress, <endpoint>/<bucket>/<nyckel>
// (se app/lib/storage.ts). Nyckeln är densamma på volymen.
function storageKey(url: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  if (!parsed.hostname.endsWith(".r2.cloudflarestorage.com")) return null
  const segments = parsed.pathname.split("/").slice(2)
  return segments.length > 0 && segments.every(Boolean) ? segments.map(decodeURIComponent).join("/") : null
}

// Next läser bara R2 (app/api/files/route.ts).
function nextFileUrl(url: string): string {
  return `/api/files?url=${encodeURIComponent(url)}`
}

const VOLUME_PREFIX = "/api/files/"

/** Filens adress på Djangos filvolym. */
export function volumeFileUrl(key: string): string {
  return new URL(`${VOLUME_PREFIX}${key.split("/").map(encodeURIComponent).join("/")}`, PUBLIC_API_BASE_URL).toString()
}

/** Nyckeln i en adress på Djangos filvolym, eller null för andra adresser. */
export function volumeKeyFromUrl(url: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  if (parsed.origin !== new URL(PUBLIC_API_BASE_URL).origin || !parsed.pathname.startsWith(VOLUME_PREFIX)) return null
  return parsed.pathname.slice(VOLUME_PREFIX.length).split("/").map(decodeURIComponent).join("/")
}

/**
 * Adressen webbläsaren hämtar filen från. Sigishunds filer hämtas direkt från
 * Djangos filvolym; alla andra appars filer går via Nexts /api/files.
 */
export function fileProxyUrl(url: string): string {
  if (volumeKeyFromUrl(url)) return url
  const key = storageKey(url)
  return key?.startsWith("sigishund/") ? volumeFileUrl(key) : nextFileUrl(url)
}

/** Hämtar filen med fetch; från volymen med sessionens cookie. */
export async function fetchStoredFile(url: string, init: RequestInit = {}): Promise<Response> {
  const source = fileProxyUrl(url)
  return source.startsWith("/") ? fetch(source, init) : fetch(source, { ...init, credentials: "include" })
}
