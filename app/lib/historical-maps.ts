// Klient för de appoberoende historiska källorna: Riksarkivets orter och
// kartblad och K-samsöks lämningar, byggnadsminnen och sockenfoton. Går via
// /api/historical.
// Typerna tar bara med de fält som används.

import { controlPointsFromAnnotation, imageCorners, type ControlPoint, type Corners } from "@/app/lib/map"

export type Bbox = [west: number, south: number, east: number, north: number]

export type MapSheetRef = {
  image_id: string
  title: string | null
  year: number | null
  iiif_url: string
  viewer_url: string
}

export type HistoricalPlace = {
  id: string
  name: string | null
  lon: number
  lat: number
  accuracy: string | null
  maps: MapSheetRef[]
}

export type HistoricalPlaceDetail = HistoricalPlace & {
  alternative_names: { name: string }[]
  name_evidence: { name: string | null; year: number | null; spellings: string | null }[]
  events: { year: number | null; description: string | null }[]
}

export type MapSheet = {
  image_id: string
  width: number
  height: number
  is_open: boolean
  iiif_url: string
}

export type HeritageSite = {
  id: string
  /**
   * En kyrka är en byggnad som K-samsök anger som kyrkligt kulturminne. En
   * herrgård kommer från Wikidata, och bara när den inte redan är ett
   * byggnadsminne på kartan.
   */
  kind: "remain" | "building" | "church" | "manor" | "rune" | "legends"
  name: string | null
  lon: number
  lat: number
}

/** En runinskrift ur Samnordisk runtextdatabas via RAÄ:s Runor; bara fält med värde är satta. */
export type RuneInscription = {
  id: string
  signum: string | null
  artefact: string | null
  period: string | null
  material: string | null
  style: string | null
  carvers: string[]
  /** false: stenen är försvunnen. */
  extant: boolean | null
  original_place: boolean | null
  placement: string | null
  notes: string[]
  texts: {
    reading: string | null
    interpretations: { language: string | null; text: string }[]
    translations: { language: string | null; text: string }[]
  }[]
  /** Första sidan av RAÄ:s bilder; resten med getRuneImages. */
  images: RuneImagePage
}

/** En bild ur RAÄ: miniatyr, originalet och RAÄ:s visare. */
export type RuneImage = { thumbnail: string; image: string; url: string | null; description: string | null; byline: string | null }

export type RuneImagePage = { images: RuneImage[]; page: number; pages: number; count: number }

export const getRuneImages = (inscriptionId: string, page: number, signal?: AbortSignal) =>
  request<RuneImagePage>({ resource: "rune-images", id: inscriptionId, page: String(page) }, signal)

/** En herrgård eller ett säteri ur Wikidata; bara fält med värde är satta. */
export type ManorFacts = {
  /** Wikidatas egna typer, t.ex. "herrgårdshus", "säteri". */
  types: string[]
  summary: string | null
  inception: number | null
  /** Bild från Wikimedia Commons, 640 px bred. */
  image: string | null
  /** Artikeln på svenska Wikipedia. */
  article: string | null
  wikidata: string
}

/** Kyrkans historia ur Svenska kyrkans kyrkobyggnadsregister; bara fält med värde. */
export type ChurchFacts = {
  built_from?: number | string
  built_to?: number | string
  consecrated?: number | string
  renovated_from?: number | string
  renovated_to?: number | string
  frame?: string
  facade?: string
  protection?: string
  original_use?: string
  current_use?: string
  parish?: string
  diocese?: string
  floor_area?: number
}

/** RAÄ:s egna uppgifter om en lämning ur Kulturmiljöregistret. */
export type RemainFacts = {
  raa_number: string | null
  number: string | null
  type: string | null
  assessment: string | null
  status: string | null
  field_date: string | null
}

/** En text ur K-samsöks post under sin rubrik (Historik, Terräng, Takform …). */
export type HeritageSiteSection = { type: string | null; paragraphs: string[] }

export type HeritageSiteDetail = HeritageSite & {
  description: HeritageSiteSection[]
  /**
   * För en lämning, och för en kyrka som också finns i fornlämningsregistret
   * (då är kyrkan och lämningen samma prick); null när RAÄ saknar den eller
   * inte svarade.
   */
  raa?: RemainFacts | null
  raa_error?: string | null
  /** Bara för en kyrka; null när Svenska kyrkan saknar den eller inte svarade. */
  church?: ChurchFacts | null
  church_error?: string | null
  /** Kyrkans lämnings texter, när fornlämningsregistret har kyrkan. */
  remain?: HeritageSiteSection[] | null
  remain_error?: string | null
  /** Bara för en herrgård. */
  manor?: ManorFacts
  /** För en runlämning eller en ristning utan lämning. */
  runes?: RuneInscription[] | null
  runes_error?: string | null
  /** För en socken med sägner. */
  legends?: Legend[]
}

// Det som läggs över kartan med Då/Nu-reglaget: ett kartblad utspänt som en
// bild, eller ett rutlager som Lantmäteriets historiska ortofoton.
export type SheetOverlay =
  | { kind: "image"; title: string; url: string; coordinates: Corners }
  | {
      kind: "tiles"
      title: string
      tiles: string
      tileSize: number
      minzoom: number
      maxzoom: number
      /** Satt för en kartserie vars blad förbereds i backenden. */
      series?: MapSeries
      /** Kartseriens valda år; null är varje blads äldsta upplaga. */
      year?: number | null
    }

/**
 * Lantmäteriets kartserier som läggs ut blad för blad. minzoom och maxzoom är
 * de rutzoomer backenden sparar för serien; längre in förstorar kartan
 * själv, längre ut visas ingenting.
 */
export const MAP_SERIES = [
  { key: "haradsekonomiska", label: "Häradsekonomiska kartan", minzoom: 11, maxzoom: 15 },
  { key: "ekonomiska", label: "Ekonomiska kartan", minzoom: 11, maxzoom: 15 },
  { key: "generalstabskartan", label: "Generalstabskartan", minzoom: 9, maxzoom: 13 },
] as const

export type MapSeries = (typeof MAP_SERIES)[number]["key"]

/**
 * Läget för de blad utsnittet visar i en serie för det valda året: klara,
 * olästa, väntar på ett nytt försök (retrying), hämtas, och för många för att
 * hämtas på en gång (too_many). years är alla upplagors år i utsnittet;
 * stored när det senast sparade av de klara bladen sparades och now
 * serverns tid, båda i sekunder, så att kartan vet när lagret ska läsas om.
 */
export type SeriesStatus = {
  total: number
  ready: number
  failed: number
  retrying: number
  preparing: number
  too_many: number
  years: number[]
  stored: number
  now: number
}

export const getSeriesStatus = (series: MapSeries, bbox: Bbox, year: number | null, signal?: AbortSignal) =>
  request<SeriesStatus>(
    { resource: "series-status", series, bbox: bboxParam(bbox), ...(year !== null ? { year: String(year) } : {}) },
    signal,
  )

/**
 * En kartserie som rutlager, som den såg ut ett år: varje blad i sin senaste
 * upplaga till och med året. Rutorna ändras aldrig för en adress, så
 * webbläsaren behåller dem.
 */
export function seriesOverlay(series: MapSeries, year: number | null): SheetOverlay {
  const item = MAP_SERIES.find((entry) => entry.key === series)
  return {
    kind: "tiles",
    title: item?.label ?? series,
    tiles: `/api/historical/series/${series}/{z}/{x}/{y}${year !== null ? `?year=${year}` : ""}`,
    tileSize: 512,
    minzoom: item?.minzoom ?? 11,
    maxzoom: item?.maxzoom ?? 15,
    series,
    year,
  }
}

/**
 * Ortofotolagren som täcker hela landet och därför visas innan backenden har
 * svarat vilka fler årgångar som finns på platsen.
 */
export const NATIONWIDE_ORTHOPHOTO_LAYERS = ["1960", "1975"]

/** "1995" → "1995", "2003-farg" → "2003 färg", "2004-ir" → "2004 infraröd". */
export function orthophotoLabel(layer: string) {
  const [year, kind] = layer.split("-")
  return kind === "farg" ? `${year} färg` : kind === "ir" ? `${year} infraröd` : year
}

/** Ortofotolagren med foton runt punkten, i årsordning. */
export const getOrthophotoLayers = async (point: { lon: number; lat: number }, signal?: AbortSignal) =>
  (
    await request<{ layers: string[] }>(
      { resource: "orthophoto-layers", lon: point.lon.toFixed(4), lat: point.lat.toFixed(4) },
      signal,
    )
  ).layers

/** Lantmäteriets ortofoton för ett lager som rutlager; rutorna går via backenden. */
export function orthophotoOverlay(layer: string): SheetOverlay {
  return {
    kind: "tiles",
    title: `Flygfoto ${orthophotoLabel(layer)}`,
    tiles: `/api/historical/orthophoto/${layer}/{z}/{x}/{y}`,
    // Lantmäteriet tar lika lång tid per ruta oavsett storlek, så rutorna är
    // 512 px: en fjärdedel så många anrop. Rutzoom 11 syns vid kartzoom 12.
    tileSize: 512,
    minzoom: 11,
    maxzoom: 17,
  }
}

export type ParishPhoto = {
  id: string
  title: string | null
  year: number | null
  photographer: string | null
  thumbnail: string
  image: string
  url: string
  tags: string[]
}

export type ParishPhotoPage = {
  parish: string | null
  county: string | null
  /** False när bara första sidan är hämtad; typerna saknas då ännu. */
  complete: boolean
  /** Typen sidan är vald ur, eller null för alla foton. */
  tag: string | null
  /** Socknens alla typer (ämnesord), vanligast först. */
  tags: { name: string; count: number }[]
  page: number
  per_page: number
  total: number
  photos: ParishPhoto[]
}

export class HistoricalSourceError extends Error {
  /** code: backendens beskrivning av felet, t.ex. "indexing" när bladregistret läses in. */
  constructor(readonly status: number, message: string, readonly code?: string) {
    super(message)
  }
}

async function request<T>(params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/historical?${new URLSearchParams(params)}`, { signal })
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { detail?: unknown; code?: unknown } | null
    const detail = typeof body?.detail === "string" && body.detail ? body.detail : `Källan svarade med fel (${response.status}).`
    throw new HistoricalSourceError(response.status, detail, typeof body?.code === "string" ? body.code : undefined)
  }
  return response.json() as Promise<T>
}

const bboxParam = (bbox: Bbox) => bbox.map((value) => value.toFixed(5)).join(",")

export async function getHistoricalPlaces(bbox: Bbox, signal?: AbortSignal) {
  return (await request<{ places: HistoricalPlace[] }>({ resource: "places", bbox: bboxParam(bbox) }, signal)).places
}

export async function getHeritageSites(bbox: Bbox, signal?: AbortSignal) {
  return (await request<{ sites: HeritageSite[] }>({ resource: "sites", bbox: bboxParam(bbox) }, signal)).sites
}

/** Herrgårdar och säterier ur Wikidata; de som är byggnadsminnen är redan med bland lämningarna. */
export async function getManors(bbox: Bbox, signal?: AbortSignal) {
  return (await request<{ manors: HeritageSite[] }>({ resource: "manors", bbox: bboxParam(bbox) }, signal)).manors
}

/**
 * En sida foton från socknen vid punkten, valfritt bara en typ; socknen tas
 * från närmaste lämning. Med quick kommer första sidan direkt medan hela
 * socknen ännu inte är hämtad (complete är då false).
 */
export const getParishPhotos = (
  point: { lon: number; lat: number },
  { page, tag = null, quick = false }: { page: number; tag?: string | null; quick?: boolean },
  signal?: AbortSignal,
) =>
  request<ParishPhotoPage>(
    {
      resource: "photos",
      lon: point.lon.toFixed(4),
      lat: point.lat.toFixed(4),
      page: String(page),
      ...(tag ? { tag } : {}),
      ...(quick ? { quick: "1" } : {}),
    },
    signal,
  )

/** Ett inskannat kort ur Isofs ortnamnsregister; year är dess äldsta belägg. */
export type PlaceNameCard = { id: number; year: number | null; image: string }

export type PlaceName = { id: number; name: string; type: string; oldest_year: number | null; cards: PlaceNameCard[] }

export type Legend = {
  id: string
  title: string | null
  text: string
  year: number | null
  categories: string[]
  source: string | null
}

/** Isofs ortnamn och sägner för socknen vid en punkt; varje källa med sitt eget fel. */
export type PlaceFolklore = {
  parish: string | null
  names: PlaceName[] | null
  names_error: string | null
}

/** Socknarna med sägner i Sägenkartan, en prick vid varje sockens mitt. */
export async function getLegendParishes(bbox: Bbox, signal?: AbortSignal) {
  return (await request<{ parishes: HeritageSite[] }>({ resource: "legends", bbox: bboxParam(bbox) }, signal)).parishes
}

export const getPlaceFolklore = (place: { lon: number; lat: number; name: string | null }, signal?: AbortSignal) =>
  request<PlaceFolklore>(
    { resource: "folklore", lon: place.lon.toFixed(5), lat: place.lat.toFixed(5), name: place.name ?? "" },
    signal,
  )

export const getHistoricalPlace = (id: string, signal?: AbortSignal) =>
  request<HistoricalPlaceDetail>({ resource: "place", id }, signal)

export const getHeritageSite = (id: string, signal?: AbortSignal) =>
  request<HeritageSiteDetail>({ resource: "site", id }, signal)

export const getMapSheet = (imageId: string, signal?: AbortSignal) =>
  request<MapSheet>({ resource: "sheet", id: imageId }, signal)

/** Året för ortens äldsta kartblad, eller null om inget blad har år. */
export function earliestMapYear(place: HistoricalPlace) {
  const years = place.maps.flatMap((sheet) => (sheet.year === null ? [] : [sheet.year]))
  return years.length ? Math.min(...years) : null
}

/** Kartbladet i en viss bredd från Riksarkivets IIIF. */
export function sheetImageUrl(sheet: Pick<MapSheet, "iiif_url">, width: number) {
  return `${sheet.iiif_url}/full/${Math.round(width)},/0/default.jpg`
}

/**
 * Bladets kontrollpunkter i Allmaps publika register, eller null om ingen har
 * georefererat det: registret svarar 404 för ett okänt blad och en tom lista
 * för ett känt blad utan georeferering.
 */
export async function getGeoreference(iiifUrl: string, signal?: AbortSignal): Promise<ControlPoint[] | null> {
  const response = await fetch(`https://annotations.allmaps.org/?url=${encodeURIComponent(iiifUrl)}`, { signal })
  if (response.status === 404) return null
  if (!response.ok) throw new HistoricalSourceError(response.status, `Allmaps svarade med fel (${response.status}).`)
  const points = controlPointsFromAnnotation(await response.json())
  return points.length ? points : null
}

// IIIF v3 förstorar inte utan särskild begäran, så bilden blir aldrig bredare än originalet.
const OVERLAY_IMAGE_WIDTH = 2048

/** Bladet som en bild utspänd över kartan, eller null om punkterna inte räcker för en inpassning. */
export function sheetOverlay(sheet: MapSheet, points: ControlPoint[], title: string): SheetOverlay | null {
  const coordinates = imageCorners(points, sheet.width, sheet.height)
  return coordinates && {
    kind: "image",
    title,
    url: sheetImageUrl(sheet, Math.min(OVERLAY_IMAGE_WIDTH, sheet.width)),
    coordinates,
  }
}
