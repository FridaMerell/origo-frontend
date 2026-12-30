// Kartverktyg för alla appar: start av MapLibre, enkla geometri- och
// skärmberäkningar, en bakgrundskarta i appens egna temafärger och inpassning
// av georefererade kartbilder. Inget här hör till en viss app.

import { geoMercator } from "d3-geo"
import type { Geometry } from "geojson"
import type { LayerSpecification, Map as MaplibreMap, StyleSpecification } from "maplibre-gl"

let workerConfigured = false

/**
 * MapLibre, inläst i webbläsaren. maplibre-gl 6 letar annars efter sin worker
 * bredvid den egna modul-URL:en, en fil som inte finns när Turbopack har buntat
 * in modulen; new URL(…, import.meta.url) får Turbopack att emittera den.
 */
export async function loadMaplibre() {
  const maplibre = await import("maplibre-gl")
  if (!workerConfigured) {
    maplibre.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href)
    workerConfigured = true
  }
  return maplibre
}

const EARTH_CIRCUMFERENCE_M = 40_075_016.686
const MAP_TILE_SIZE_PX = 512

/** Omslutande ruta [[väst, syd], [öst, nord]] för en Polygon eller MultiPolygon. */
export function boundsForGeometry(geometry: Geometry) {
  const positions =
    geometry.type === "Polygon" ? geometry.coordinates.flat()
      : geometry.type === "MultiPolygon" ? geometry.coordinates.flat(2)
        : []
  if (positions.length === 0) return null
  const lngs = positions.map((position) => position[0])
  const lats = positions.map((position) => position[1])
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ] as [[number, number], [number, number]]
}

/** Meter per skärmpixel i kartans mitt. */
export function metersPerPixelAt(map: MaplibreMap) {
  return (EARTH_CIRCUMFERENCE_M * Math.cos((map.getCenter().lat * Math.PI) / 180)) / (MAP_TILE_SIZE_PX * 2 ** map.getZoom())
}

/** Närmaste punkt inom radiePx skärmpixlar från klicket, eller null. */
export function findClosestPoint<T extends { coordinates: readonly [number, number] }>(
  map: MaplibreMap,
  points: Iterable<T>,
  click: { x: number; y: number },
  radiusPx: number,
) {
  let closest: { point: T; distance: number } | null = null
  for (const point of points) {
    const projected = map.project([point.coordinates[0], point.coordinates[1]])
    const distance = Math.hypot(projected.x - click.x, projected.y - click.y)
    if (distance <= radiusPx && (!closest || distance < closest.distance)) closest = { point, distance }
  }
  return closest?.point ?? null
}

// --- Bakgrundskarta i temats färger -------------------------------------------

export const OPENFREEMAP_STYLE_URL = "https://tiles.openfreemap.org/styles/positron"

/** Värdet av en CSS-variabel så som den gäller för element (temats färger). */
export function cssVar(element: Element, name: string) {
  return getComputedStyle(element).getPropertyValue(name).trim()
}

const MAJOR_ROAD = /motorway|trunk|primary/

let colorCanvas: CanvasRenderingContext2D | null = null

/** En CSS-färg (även oklch eller en variabel som redan är uträknad) som [r, g, b]. */
function toRgb(color: string): [number, number, number] {
  colorCanvas ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  if (!colorCanvas) return [128, 128, 128]
  colorCanvas.fillStyle = "#000"
  colorCanvas.fillStyle = color
  colorCanvas.clearRect(0, 0, 1, 1)
  colorCanvas.fillRect(0, 0, 1, 1)
  const [r, g, b] = colorCanvas.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

/** Andelen t av färgen b blandad in i färgen a. */
function mix(a: string, b: string, t: number) {
  const from = toRgb(a)
  const to = toRgb(b)
  const [r, g, bl] = from.map((value, i) => Math.round(value + (to[i] - value) * t))
  return `rgb(${r}, ${g}, ${bl})`
}

/**
 * Färgar om en vektorkartstil med temats färger, så att bakgrundskartan följer
 * appens tema och ljusa eller mörka läge. Temats egna ytfärger ligger för nära
 * varandra för att skilja land, vatten och vägar åt, så tonerna blandas fram ur
 * temats yta, text och andrafärg med tydliga steg emellan.
 */
export function themeMapStyle(style: StyleSpecification, element: Element): StyleSpecification {
  const land = cssVar(element, "--surface")
  const text = cssVar(element, "--text")
  const secondary = cssVar(element, "--secondary")
  const color = {
    land,
    area: mix(land, text, 0.05),
    building: mix(land, text, 0.12),
    water: mix(land, secondary, 0.3),
    waterLine: mix(land, secondary, 0.55),
    road: mix(land, text, 0.2),
    majorRoad: mix(land, text, 0.35),
    boundary: mix(land, text, 0.45),
    label: mix(land, text, 0.75),
  }
  const layers = style.layers.map((layer): LayerSpecification => {
    const key = `${layer.id} ${"source-layer" in layer ? (layer["source-layer"] ?? "") : ""}`
    switch (layer.type) {
      case "background":
        return { ...layer, paint: { "background-color": color.land } }
      case "fill": {
        const fill = key.includes("water") ? color.water : key.includes("building") ? color.building : color.area
        return { ...layer, paint: { ...layer.paint, "fill-color": fill, "fill-outline-color": fill } }
      }
      case "line": {
        const line = key.includes("water") ? color.waterLine
          : key.includes("boundary") ? color.boundary
            : MAJOR_ROAD.test(layer.id) ? color.majorRoad
              : color.road
        return { ...layer, paint: { ...layer.paint, "line-color": line } }
      }
      case "symbol":
        return { ...layer, paint: { ...layer.paint, "text-color": color.label, "text-halo-color": color.land } }
      default:
        return layer
    }
  })
  return { ...style, layers }
}

/** Hämtar en vektorkartstil en gång per sida. */
const styleCache = new Map<string, Promise<StyleSpecification>>()
export function fetchMapStyle(url: string) {
  let style = styleCache.get(url)
  if (!style) {
    style = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`Kartstilen kunde inte hämtas (${response.status}).`)
      return response.json() as Promise<StyleSpecification>
    })
    style.catch(() => styleCache.delete(url))
    styleCache.set(url, style)
  }
  return style
}

// --- Georefererade kartbilder ----------------------------------------------------
//
// IIIF:s Georeference-utökning (som Allmaps använder): varje annotering har en
// GeoJSON-FeatureCollection som body, där varje Feature är en kontrollpunkt med
// bildpunkten i properties.resourceCoords ([x, y], full upplösning, y nedåt)
// och läget i geometry.coordinates ([lon, lat]).
//
// MapLibre ritar en bild utspänd mellan fyra hörn. Hörnen räknas ut med en rak
// (affin) inpassning i minsta kvadrat, i Web Mercator eftersom kartan ritas där.
// Bilden kan därför avvika något mot kanterna, och marginalerna runt kartbilden
// beskärs inte.

export type ControlPoint = { x: number; y: number; lon: number; lat: number }

export type Corners = [
  topLeft: [number, number],
  topRight: [number, number],
  bottomRight: [number, number],
  bottomLeft: [number, number],
]

function isNumberPair(value: unknown): value is [number, number] {
  return Array.isArray(value) && value.length >= 2 && value.slice(0, 2).every((n) => typeof n === "number" && Number.isFinite(n))
}

/** Kontrollpunkterna i en georefereringsannotering (eller den första i en AnnotationPage). */
export function controlPointsFromAnnotation(annotation: unknown): ControlPoint[] {
  const root = annotation as { type?: string; items?: unknown[] } | null
  const first = root?.type === "AnnotationPage" ? root.items?.[0] : root
  const features = (first as { body?: { features?: unknown[] } } | undefined)?.body?.features ?? []
  const points: ControlPoint[] = []
  for (const feature of features) {
    const f = feature as { properties?: { resourceCoords?: unknown }; geometry?: { type?: string; coordinates?: unknown } }
    const pixel = f.properties?.resourceCoords
    const position = f.geometry?.coordinates
    if (f.geometry?.type !== "Point" || !isNumberPair(pixel) || !isNumberPair(position)) continue
    points.push({ x: pixel[0], y: pixel[1], lon: position[0], lat: position[1] })
  }
  return points
}

const mercator = geoMercator().scale(1).translate([0, 0])

/** Löser 3×3-systemet m·k = v med Cramers regel; null om punkterna ligger på en linje. */
function solve3(m: number[][], v: number[]): [number, number, number] | null {
  const det = (a: number[][]) =>
    a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) -
    a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) +
    a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0])
  const d = det(m)
  if (Math.abs(d) < 1e-12) return null
  const column = (i: number) => m.map((row, r) => row.map((value, c) => (c === i ? v[r] : value)))
  return [det(column(0)) / d, det(column(1)) / d, det(column(2)) / d]
}

/**
 * Bildens fyra hörn i [lon, lat] (överst till vänster, överst till höger,
 * nederst till höger, nederst till vänster), eller null med färre än tre
 * användbara kontrollpunkter eller punkter på en linje.
 */
export function imageCorners(points: ControlPoint[], width: number, height: number): Corners | null {
  if (points.length < 3 || !(width > 0) || !(height > 0)) return null
  // Bildpunkterna skalas till 0..1 så att normalekvationerna håller sig välbetingade.
  const scale = Math.max(width, height)
  const ata = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
  const atx = [0, 0, 0]
  const aty = [0, 0, 0]
  for (const point of points) {
    const projected = mercator([point.lon, point.lat])
    if (!projected) continue
    const row = [point.x / scale, point.y / scale, 1]
    for (let i = 0; i < 3; i++) {
      atx[i] += row[i] * projected[0]
      aty[i] += row[i] * projected[1]
      for (let j = 0; j < 3; j++) ata[i][j] += row[i] * row[j]
    }
  }
  const kx = solve3(ata, atx)
  const ky = solve3(ata, aty)
  if (!kx || !ky) return null
  const corner = (x: number, y: number): [number, number] | null => {
    const u = x / scale
    const v = y / scale
    return mercator.invert?.([kx[0] * u + kx[1] * v + kx[2], ky[0] * u + ky[1] * v + ky[2]]) ?? null
  }
  const corners = [corner(0, 0), corner(width, 0), corner(width, height), corner(0, height)]
  return corners.every(Boolean) ? (corners as Corners) : null
}
