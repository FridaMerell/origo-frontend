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

/** De EXIF-uppgifter Lightbox visar; fält som filen saknar är undefined. */
export type PhotoExif = {
  taken?: Date
  make?: string
  model?: string
  lens?: string
  focalLength?: number
  fNumber?: number
  exposureTime?: number
  iso?: number
  latitude?: number
  longitude?: number
}

// I en JPEG ligger EXIF först i filen och är högst 64 kB; andra format läses hela.
const EXIF_RANGE = "bytes=0-131071"

const exifCache = new Map<string, Promise<PhotoExif | null>>()

/**
 * Bildens EXIF-uppgifter, eller null när filen inte har några. Varje bild läses
 * en gång; ett fel kastas vidare och prövas igen nästa gång.
 */
export function readPhotoExif(url: string, external = false): Promise<PhotoExif | null> {
  const cached = exifCache.get(url)
  if (cached) return cached
  const reading = parsePhotoExif(url, external)
  exifCache.set(url, reading)
  reading.catch(() => exifCache.delete(url))
  return reading
}

async function parsePhotoExif(url: string, external: boolean): Promise<PhotoExif | null> {
  const load = async (init: RequestInit) => {
    const response = external ? await fetch(url, init) : await fetchStoredFile(url, init)
    if (!response.ok) throw new Error(`servern svarade ${response.status}`)
    return { partial: response.status === 206, bytes: new Uint8Array(await response.arrayBuffer()) }
  }
  let { partial, bytes } = await load({ headers: { Range: EXIF_RANGE } })
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8
  if (partial && !isJpeg) ({ bytes } = await load({}))

  const { default: exifr } = await import("exifr")
  const tags = await exifr.parse(bytes, { tiff: true, exif: true, gps: true, xmp: false, icc: false, iptc: false, jfif: false, ihdr: false })
  if (!tags) return null
  const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : undefined)
  const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined)
  const taken = tags.DateTimeOriginal ?? tags.CreateDate
  const exif: PhotoExif = {
    taken: taken instanceof Date && !Number.isNaN(taken.getTime()) ? taken : undefined,
    make: text(tags.Make),
    model: text(tags.Model),
    lens: text(tags.LensModel),
    focalLength: number(tags.FocalLength),
    fNumber: number(tags.FNumber),
    exposureTime: number(tags.ExposureTime),
    iso: number(tags.ISO),
    latitude: number(tags.latitude),
    longitude: number(tags.longitude),
  }
  return Object.values(exif).some((value) => value !== undefined) ? exif : null
}
