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

/**
 * Adressen webbläsaren hämtar filen från: direkt från Djangos filvolym. En fil
 * som inte finns där skickar Django vidare med en redirect till Nexts
 * /api/files, som läser R2.
 */
export function fileProxyUrl(url: string): string {
  const key = storageKey(url)
  if (!key) return nextFileUrl(url)
  return new URL(`/api/files/${key.split("/").map(encodeURIComponent).join("/")}`, PUBLIC_API_BASE_URL).toString()
}

/**
 * Hämtar filen med fetch: från volymen med sessionens cookie, och när Django
 * svarar med redirect (filen ligger i R2) från Nexts /api/files. En redirect
 * mellan två origins kan inte följas av fetch med cookies, så den tas här.
 */
export async function fetchStoredFile(url: string, init: RequestInit = {}): Promise<Response> {
  const direct = fileProxyUrl(url)
  if (direct.startsWith("/")) return fetch(direct, init)
  const response = await fetch(direct, { ...init, credentials: "include", redirect: "manual" })
  return response.type === "opaqueredirect" ? fetch(nextFileUrl(url), init) : response
}
