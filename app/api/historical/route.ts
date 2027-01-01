import { type NextRequest } from "next/server"
import { buildCookieHeader, fetchOrigoApi } from "@/app/lib/api-client"
import { HISTORICAL_ENDPOINTS } from "@/app/lib/config"
import { getSessionCookies } from "@/app/lib/session"

// Appoberoende proxy till backendens historiska kartor och kulturarv. Varje
// resurs blir en backendsökväg av sin parameter, bbox för ett område och id
// för ett enskilt objekt; null när parametern saknas.
const area = (endpoint: string) => (params: URLSearchParams) => {
  const bbox = params.get("bbox")
  return bbox ? `${endpoint}?${new URLSearchParams({ bbox })}` : null
}
const item = (endpoint: (id: string) => string) => (params: URLSearchParams) => {
  const id = params.get("id")
  return id ? endpoint(id) : null
}

// Socknens foton vid en punkt, sida för sida, valfritt bara en typ (ämnesord).
const parishPhotos = (params: URLSearchParams) => {
  const lon = params.get("lon")
  const lat = params.get("lat")
  if (!lon || !lat) return null
  const query = new URLSearchParams({ lon, lat, page: params.get("page") ?? "1" })
  const tag = params.get("tag")
  if (tag) query.set("tag", tag)
  if (params.get("quick") === "1") query.set("quick", "1")
  return `${HISTORICAL_ENDPOINTS.photos}?${query}`
}

// Isofs arkivkort för en ort.
const placeFolklore = (params: URLSearchParams) => {
  const lon = params.get("lon")
  const lat = params.get("lat")
  if (!lon || !lat) return null
  return `${HISTORICAL_ENDPOINTS.folklore}?${new URLSearchParams({ lon, lat, name: params.get("name") ?? "" })}`
}

// Ortofotolagren med foton runt en punkt.
const orthophotoLayers = (params: URLSearchParams) => {
  const lon = params.get("lon")
  const lat = params.get("lat")
  return lon && lat ? `${HISTORICAL_ENDPOINTS.orthophotoLayers}?${new URLSearchParams({ lon, lat })}` : null
}

// En sida av en runinskrifts bilder.
const runeImages = (params: URLSearchParams) => {
  const id = params.get("id")
  return id ? HISTORICAL_ENDPOINTS.runeImages(id, params.get("page") ?? "1") : null
}

// Läget för de kartblad i en serie som utsnittet visar för ett år.
const seriesStatus = (params: URLSearchParams) => {
  const series = params.get("series")
  const bbox = params.get("bbox")
  if (!series || !bbox) return null
  const query = new URLSearchParams({ bbox })
  const year = params.get("year")
  if (year) query.set("year", year)
  return `${HISTORICAL_ENDPOINTS.seriesStatus(series)}?${query}`
}

const RESOURCES: Record<string, (params: URLSearchParams) => string | null> = {
  "orthophoto-layers": orthophotoLayers,
  "series-status": seriesStatus,
  places: area(HISTORICAL_ENDPOINTS.places),
  sites: area(HISTORICAL_ENDPOINTS.sites),
  manors: area(HISTORICAL_ENDPOINTS.manors),
  legends: area(HISTORICAL_ENDPOINTS.legends),
  "rune-images": runeImages,
  photos: parishPhotos,
  folklore: placeFolklore,
  place: item(HISTORICAL_ENDPOINTS.place),
  sheet: item(HISTORICAL_ENDPOINTS.sheet),
  site: item(HISTORICAL_ENDPOINTS.site),
}

// Hur länge webbläsaren får spara ett lyckat svar. Arkivens data (orter, lämningar, gods,
// sägner, foton, kartblad) ändras sällan, så ett dygn. Kartbladens läge ändras medan bladen
// förbereds, och den snabba första fotosidan är ofullständig tills socknen är hämtad: de
// hämtas alltid på nytt. Svaren kräver inloggning och sparas bara i den egna webbläsaren.
const CACHED = "private, max-age=86400"
const FRESH = "no-store"

// Backenden säger no-store när en av källorna inte svarade och svaret är ofullständigt.
function cacheControl(resource: string, params: URLSearchParams, upstream: Response) {
  if (upstream.status !== 200) return FRESH
  if (upstream.headers.get("Cache-Control")?.includes("no-store")) return FRESH
  if (resource === "series-status") return FRESH
  if (resource === "photos" && params.get("quick") === "1") return FRESH
  return CACHED
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const toPath = RESOURCES[params.get("resource") ?? ""]
  if (!toPath) return Response.json({ detail: "Okänd resurs." }, { status: 400 })
  const path = toPath(params)
  if (!path) return Response.json({ detail: "Område eller id saknas." }, { status: 400 })

  const { sessionId, csrfToken } = await getSessionCookies()
  if (!sessionId) return Response.json({ detail: "Inloggning krävs." }, { status: 401 })

  let response: Response
  try {
    response = await fetchOrigoApi(path, {
      headers: { Cookie: buildCookieHeader({ sessionid: sessionId, csrftoken: csrfToken }) },
      cache: "no-store",
    })
  } catch (error) {
    // Backenden svarade inte alls: orsaken i stället för ett okänt serverfel.
    const reason = error instanceof Error ? error.message : String(error)
    return Response.json({ detail: `Servern svarade inte: ${reason}` }, { status: 502, headers: { "Cache-Control": FRESH } })
  }
  const headers = new Headers({
    "Content-Type": response.headers.get("Content-Type") ?? "application/json",
    "Cache-Control": cacheControl(params.get("resource") ?? "", params, response),
  })
  // Vid för många frågor: när det går att fråga igen.
  const retryAfter = response.headers.get("Retry-After")
  if (retryAfter) headers.set("Retry-After", retryAfter)
  return new Response(response.body, { status: response.status, headers })
}
