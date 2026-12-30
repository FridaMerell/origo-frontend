"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import type { FeatureCollection } from "geojson"
import type { FilterSpecification, GeoJSONSource, Map as MaplibreMap, RasterTileSource } from "maplibre-gl"
import { Button } from "@/app/components/ui/Button"
import {
  earliestMapYear,
  type Bbox,
  type HeritageSite,
  type HistoricalPlace,
  type SheetOverlay,
} from "@/app/lib/historical-maps"
import { Loading } from "./Loading"
import { cssVar, fetchMapStyle, findClosestPoint, loadMaplibre, OPENFREEMAP_STYLE_URL, themeMapStyle } from "@/app/lib/map"

export type HistoricalMapSelection = { kind: "place" | "site"; id: string }
export type HistoricalMapView = { bbox: Bbox; zoom: number }

type Props = {
  center: { lon: number; lat: number } | null
  places: HistoricalPlace[]
  sites: HeritageSite[]
  year: number | null
  overlay: SheetOverlay | null
  overlayOpacity: number
  /** Orter, lämningar eller kyrkor hämtas. */
  busy: boolean
  /** Kontroller som står i kartans nederkant, så att sidan inte hoppar när de kommer och går. */
  controls?: ReactNode
  onViewChange: (view: HistoricalMapView) => void
  onSelect: (selection: HistoricalMapSelection) => void
  className?: string
}

const PLACES = "historical-places"
const SITES = "heritage-sites"
// Lämningarna ur samma källa som SITES, egna prickar.
const REMAINS = "heritage-remains"
const CHURCHES = "churches"
const CHURCH_SIGN = "church-sign"
const SIGN_RATIO = 2
// Tecknets rityta i CSS-pixlar.
const SIGN_WIDTH = 30
const SIGN_HEIGHT = 24

/**
 * Kyrkan som den är ritad i geometriska jordeboken 1642 (Riksarkivet,
 * Adelunda prästgård, blad A2:82-83, R0000142_00047): sedd från sidan med
 * ett västtorn med hög, smal spira, ett lågt långhus med snedstreckat tak,
 * ett litet kors på östra gaveln och ett markstreck under. I bläckfärg på
 * papperets färg. Markstrecket står på kyrkans punkt.
 */
function churchSign(ink: string, paper: string) {
  const canvas = document.createElement("canvas")
  canvas.width = SIGN_WIDTH * SIGN_RATIO
  canvas.height = SIGN_HEIGHT * SIGN_RATIO
  const context = canvas.getContext("2d")!
  context.scale(SIGN_RATIO, SIGN_RATIO)
  context.lineWidth = 1
  context.lineJoin = "round"
  context.strokeStyle = ink
  context.fillStyle = paper

  const shape = (points: [number, number][]) => {
    context.beginPath()
    points.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)))
    context.closePath()
    context.fill()
    context.stroke()
  }
  const line = (x1: number, y1: number, x2: number, y2: number, width = 1) => {
    context.lineWidth = width
    context.beginPath()
    context.moveTo(x1, y1)
    context.lineTo(x2, y2)
    context.stroke()
  }

  const ground = 22
  const roof: [number, number][] = [[9, 16], [27, 16], [25, 11], [9, 11]]
  shape([[5, 10], [9, 10], [9, ground], [5, ground]]) // tornet
  shape([[5, 10], [9, 10], [7, 0.5]]) // spiran
  shape([[9, 16], [26, 16], [26, ground], [9, ground]]) // långhusets vägg
  shape(roof)
  // Taket snedstreckat, som i förlagan.
  context.save()
  context.beginPath()
  roof.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)))
  context.closePath()
  context.clip()
  for (let x = 6; x < 30; x += 1.6) line(x, 16.5, x + 5.5, 10.5, 0.6)
  context.restore()
  shape([[6.3, 18], [7.7, 18], [7.7, ground], [6.3, ground]]) // tornets port
  line(25.6, 11, 25.6, 6.5) // korset på östra gaveln
  line(24.4, 7.9, 26.8, 7.9)
  line(1, ground, 29, ground) // marken
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

const RUNE_SIGN = "rune-sign"
const RUNE_WIDTH = 16
const RUNE_HEIGHT = 22
// Vinrött; ljusare på mörk yta, där det mörka vinröda försvinner.
const RUNE_INK = { light: "#8a1c3c", dark: "#d4637f" }

/** Om en CSS-färg (#rrggbb, #rgb eller rgb()) är mörk. */
function isDark(color: string) {
  const hex = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1]
  const channels = hex
    ? (hex.length === 3 ? hex.split("").map((c) => c + c) : hex.match(/../g)!).map((c) => parseInt(c, 16))
    : (color.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number)
  if (channels.length < 3) return false
  const [r, g, b] = channels
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128
}

/**
 * Runlämningens tecken: runan ᚱ (reið, r i den yngre futharken) ritad med
 * raka, huggna streck som på en runsten, i vinrött med en kant i ytans
 * färg. Ritas själv och hämtas inte ur ett typsnitt, som saknar runor.
 * Temat kan bytas: tecknet ritas om med stilen, som kyrkan.
 */
function runeSign(paper: string) {
  const canvas = document.createElement("canvas")
  canvas.width = RUNE_WIDTH * SIGN_RATIO
  canvas.height = RUNE_HEIGHT * SIGN_RATIO
  const context = canvas.getContext("2d")!
  context.scale(SIGN_RATIO, SIGN_RATIO)
  context.lineJoin = "miter"
  context.lineCap = "square"
  const staff = 4.5
  const top = 2.5
  const bottom = RUNE_HEIGHT - 2.5
  const middle = top + (bottom - top) * 0.47
  const right = RUNE_WIDTH - 3.5
  const strokes = () => {
    context.beginPath()
    context.moveTo(staff, top) // stav
    context.lineTo(staff, bottom)
    context.moveTo(staff, top) // bågen, kantig
    context.lineTo(right, top + (middle - top) * 0.5)
    context.lineTo(staff, middle)
    context.lineTo(right, bottom) // benet
    context.stroke()
  }
  context.strokeStyle = paper
  context.lineWidth = 5.5
  strokes()
  context.strokeStyle = isDark(paper) ? RUNE_INK.dark : RUNE_INK.light
  context.lineWidth = 2.5
  strokes()
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

const BUILDING_CORE = "heritage-buildings-core"
// Herrgårdarna ur Wikidata, en egen källa med egen prick.
const MANORS = "manors"
// Runlämningar och ristningar utan lämning (Runor), och socknar med sägner (Isof).
const RUNES = "runes"
const LEGENDS = "legend-parishes"
const CENTER = "map-center"
const OVERLAY = "sheet-overlay"

function points<T>(items: T[], position: (item: T) => [number, number], properties: (item: T) => object): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: items.map((item) => ({ type: "Feature", properties: properties(item), geometry: { type: "Point", coordinates: position(item) } })),
  }
}

const placesData = (places: HistoricalPlace[]) =>
  points(places, (p) => [p.lon, p.lat], (p) => {
    const year = earliestMapYear(p)
    return year === null ? { id: p.id } : { id: p.id, first_year: year }
  })

const sitesData = (sites: HeritageSite[]) => points(sites, (s) => [s.lon, s.lat], (s) => ({ id: s.id, kind: s.kind }))

function yearFilter(year: number | null): FilterSpecification | null {
  return year === null ? null : ["all", ["has", "first_year"], ["<=", ["get", "first_year"], year]]
}

function viewOf(map: MaplibreMap): HistoricalMapView {
  const b = map.getBounds()
  return { bbox: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], zoom: map.getZoom() }
}

const HIT_RADIUS_PX = 14

function pointAt(map: MaplibreMap, click: { x: number; y: number }): HistoricalMapSelection | null {
  const layers = [PLACES, SITES, REMAINS, CHURCHES, MANORS, RUNES, LEGENDS].filter((id) => map.getLayer(id))
  if (!layers.length) return null
  const box: [[number, number], [number, number]] = [
    [click.x - HIT_RADIUS_PX, click.y - HIT_RADIUS_PX],
    [click.x + HIT_RADIUS_PX, click.y + HIT_RADIUS_PX],
  ]
  const candidates = map.queryRenderedFeatures(box, { layers }).flatMap((feature) => {
    const id = feature.properties?.id
    if (feature.geometry.type !== "Point" || typeof id !== "string") return []
    let [lon, lat] = feature.geometry.coordinates
    if (feature.layer.id === CHURCHES) {
      // Kyrkan står på sin punkt: avståndet räknas till ritningens mitt.
      const foot = map.project([lon, lat])
      ;({ lng: lon, lat } = map.unproject([foot.x, foot.y - SIGN_HEIGHT / 2]))
    }
    return [{ coordinates: [lon, lat] as const, kind: feature.layer.id === PLACES ? ("place" as const) : ("site" as const), id }]
  })
  const closest = findClosestPoint(map, candidates, click, HIT_RADIUS_PX)
  return closest && { kind: closest.kind, id: closest.id }
}

function setOverlayLayer(map: MaplibreMap, overlay: SheetOverlay | null, opacity: number) {
  if (map.getLayer(OVERLAY)) map.removeLayer(OVERLAY)
  if (map.getSource(OVERLAY)) map.removeSource(OVERLAY)
  if (!overlay) return
  if (overlay.kind === "image") {
    map.addSource(OVERLAY, { type: "image", url: overlay.url, coordinates: overlay.coordinates })
  } else {
    map.addSource(OVERLAY, {
      type: "raster",
      // MapLibre hämtar rutor med absoluta adresser; {z}/{x}/{y} står kvar okodade.
      tiles: [`${window.location.origin}${overlay.tiles}`],
      tileSize: overlay.tileSize,
      minzoom: overlay.minzoom,
      maxzoom: overlay.maxzoom,
    })
  }
  map.addLayer(
    { id: OVERLAY, type: "raster", source: OVERLAY, paint: { "raster-opacity": opacity, "raster-fade-duration": 0 } },
    // Under alla prickar; kyrkorna är det understa prickskiktet.
    map.getLayer(CHURCHES) ? CHURCHES : undefined,
  )
}

function addLayers(map: MaplibreMap, element: Element, props: Props) {
  const accent = cssVar(element, "--accent")
  const ring = cssVar(element, "--text-muted")
  const surface = cssVar(element, "--surface")

  // Varje källa har sin egen prick, så att ingen kan förväxlas med en annan:
  // Riksarkivets orter fyllda i accent, RAÄ:s lämningar ljusa med grå ring
  // (som de alltid sett ut), byggnadsminnen ring med en fylld kärna, kyrkor
  // ritade som i geometriska jordeboken 1642, Wikidatas herrgårdar helt
  // fyllda i ringens grå, runlämningar runan ᚱ i vinrött och
  // socknar med sägner mörka med ring i accent. Byggnader, kyrkor, lämningar
  // och ristningar kommer från K-samsök; herrgårdar och sägner läggs i samma
  // kartkälla, med ett lager per sort.
  map.addSource(SITES, { type: "geojson", data: sitesData(props.sites) })
  // Temat kan ha bytts sedan förra stilen: tecknet ritas om i dess färger.
  if (map.hasImage(CHURCH_SIGN)) map.removeImage(CHURCH_SIGN)
  map.addImage(CHURCH_SIGN, churchSign(cssVar(element, "--text"), surface), { pixelRatio: SIGN_RATIO })
  map.addLayer({
    id: CHURCHES,
    type: "symbol",
    source: SITES,
    filter: ["==", ["get", "kind"], "church"],
    layout: {
      "icon-image": CHURCH_SIGN,
      // Markstrecket (två pixlar ovanför ritytans nederkant) på kyrkans punkt.
      "icon-anchor": "bottom",
      "icon-offset": [0, SIGN_HEIGHT - 22],
      "icon-size": ["interpolate", ["linear"], ["zoom"], 12, 0.85, 17, 1.25],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
  })
  map.addLayer({
    id: SITES,
    type: "circle",
    source: SITES,
    filter: ["==", ["get", "kind"], "building"],
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 4, 17, 7.5],
      "circle-color": surface,
      "circle-stroke-color": ring,
      "circle-stroke-width": 1.75,
    },
  })
  // Byggnadsminnets kärna: samma ring som en lämning, men med en fylld prick i.
  map.addLayer({
    id: BUILDING_CORE,
    type: "circle",
    source: SITES,
    filter: ["==", ["get", "kind"], "building"],
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 1.5, 17, 3],
      "circle-color": ring,
    },
  })
  map.addLayer({
    id: REMAINS,
    type: "circle",
    source: SITES,
    filter: ["==", ["get", "kind"], "remain"],
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 3, 17, 6],
      "circle-color": surface,
      "circle-stroke-color": ring,
      "circle-stroke-width": 1.75,
    },
  })
  map.addLayer({
    id: MANORS,
    type: "circle",
    source: SITES,
    filter: ["==", ["get", "kind"], "manor"],
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 4, 17, 7.5],
      "circle-color": ring,
      "circle-stroke-color": surface,
      "circle-stroke-width": 1.5,
    },
  })
  if (map.hasImage(RUNE_SIGN)) map.removeImage(RUNE_SIGN)
  map.addImage(RUNE_SIGN, runeSign(surface), { pixelRatio: SIGN_RATIO })
  map.addLayer({
    id: RUNES,
    type: "symbol",
    source: SITES,
    filter: ["==", ["get", "kind"], "rune"],
    layout: {
      "icon-image": RUNE_SIGN,
      "icon-size": ["interpolate", ["linear"], ["zoom"], 12, 0.9, 17, 1.35],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
  })
  map.addLayer({
    id: LEGENDS,
    type: "circle",
    source: SITES,
    filter: ["==", ["get", "kind"], "legends"],
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 4.5, 17, 8],
      "circle-color": cssVar(element, "--text"),
      "circle-stroke-color": accent,
      "circle-stroke-width": 2,
    },
  })
  map.addSource(PLACES, { type: "geojson", data: placesData(props.places) })
  const filter = yearFilter(props.year)
  map.addLayer({
    id: PLACES,
    type: "circle",
    source: PLACES,
    ...(filter ? { filter } : {}),
    paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 12, 4.5, 17, 9],
      "circle-color": accent,
      "circle-stroke-color": surface,
      "circle-stroke-width": 1.5,
    },
  })
  if (props.center) {
    map.addSource(CENTER, {
      type: "geojson",
      data: { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [props.center.lon, props.center.lat] } },
    })
    map.addLayer({
      id: CENTER,
      type: "circle",
      source: CENTER,
      paint: { "circle-radius": 6, "circle-color": cssVar(element, "--text"), "circle-stroke-color": surface, "circle-stroke-width": 2.5 },
    })
  }
  setOverlayLayer(map, props.overlay, props.overlayOpacity)
}

export function HistoricalMap(props: Props) {
  const { places, sites, year, overlay, overlayOpacity, busy, controls, className = "" } = props
  const [tilesLoading, setTilesLoading] = useState(false)
  // Bakgrundskartans stil hämtas innan något syns: så länge står ett laddningsläge.
  const [ready, setReady] = useState(false)
  const node = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MaplibreMap | null>(null)
  const latest = useRef(props)
  useEffect(() => {
    latest.current = props
  })

  useEffect(() => {
    const element = node.current
    if (!element) return
    let disposed = false
    let rethemeQueued = false
    const themedStyle = async () => themeMapStyle(await fetchMapStyle(OPENFREEMAP_STYLE_URL), element)

    const retheme = () => {
      if (!mapRef.current) {
        rethemeQueued = true
        return
      }
      void themedStyle().then((style) => mapRef.current?.setStyle(style, { diff: false }))
    }

    void Promise.all([loadMaplibre(), themedStyle()]).then(([{ Map: Maplibre }, style]) => {
      if (disposed) return
      const start = latest.current.center
      const map = new Maplibre({
        container: element,
        style,
        center: start ? [start.lon, start.lat] : [15.0, 62.0],
        zoom: start ? 14 : 4.3,
        minZoom: 3,
        maxZoom: 18,
        dragRotate: false,
        attributionControl: false,
      })
      mapRef.current = map
      if (rethemeQueued) retheme()
      map.touchZoomRotate.disableRotation()
      map.on("style.load", () => addLayers(map, element, latest.current))
      map.once("load", () => {
        setReady(true)
        latest.current.onViewChange(viewOf(map))
      })
      map.on("moveend", () => latest.current.onViewChange(viewOf(map)))
      // Flygfotorutorna kan ta sekunder: spinnern står tills kartan är klar.
      map.on("dataloading", (event) => {
        if ("sourceId" in event && event.sourceId === OVERLAY) setTilesLoading(true)
      })
      map.on("idle", () => setTilesLoading(false))
      map.on("click", (event) => {
        const hit = pointAt(map, event.point)
        if (hit) latest.current.onSelect(hit)
      })
      map.on("mousemove", (event) => {
        map.getCanvas().style.cursor = pointAt(map, event.point) ? "pointer" : ""
      })
    })

    const media = window.matchMedia("(prefers-color-scheme: dark)")
    media.addEventListener("change", retheme)
    const observer = new MutationObserver(retheme)
    const scope = element.closest("[data-theme]")
    if (scope) observer.observe(scope, { attributes: true, attributeFilter: ["data-mode", "data-theme"] })

    return () => {
      disposed = true
      media.removeEventListener("change", retheme)
      observer.disconnect()
      mapRef.current?.remove()
      mapRef.current = null
    }
  }, [])

  useEffect(() => {
    ;(mapRef.current?.getSource(PLACES) as GeoJSONSource | undefined)?.setData(placesData(places))
  }, [places])

  useEffect(() => {
    ;(mapRef.current?.getSource(SITES) as GeoJSONSource | undefined)?.setData(sitesData(sites))
  }, [sites])

  useEffect(() => {
    const map = mapRef.current
    if (map?.getLayer(PLACES)) map.setFilter(PLACES, yearFilter(year))
  }, [year])

  const shownOverlay = useRef<SheetOverlay | null>(null)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const previous = shownOverlay.current
    shownOverlay.current = overlay
    const source = map.getSource(OVERLAY) as RasterTileSource | undefined
    if (overlay?.kind === "tiles" && previous?.kind === "tiles" && previous.title === overlay.title && source?.setTiles) {
      // Samma kartserie, annat år eller ett blad som blivit klart: lagret står
      // kvar och rutorna läses om; de som inte ändrats kommer ur webbläsarens cache.
      source.setTiles([`${window.location.origin}${overlay.tiles}`])
      return
    }
    if (map.getLayer(PLACES)) setOverlayLayer(map, overlay, latest.current.overlayOpacity)
    // Ett rutlager täcker hela landet; bara ett kartblad har en egen utsträckning att visa.
    if (overlay?.kind !== "image") return
    const lons = overlay.coordinates.map(([lon]) => lon)
    const lats = overlay.coordinates.map(([, lat]) => lat)
    map.fitBounds([[Math.min(...lons), Math.min(...lats)], [Math.max(...lons), Math.max(...lats)]], { padding: 24 })
  }, [overlay])

  useEffect(() => {
    const map = mapRef.current
    if (map?.getLayer(OVERLAY)) map.setPaintProperty(OVERLAY, "raster-opacity", overlayOpacity)
  }, [overlayOpacity])

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {/* MapLibres egen CSS ger behållaren position: relative (olagrad, vinner över
          Tailwinds absolute), så storleken måste komma från höjd och bredd. */}
      <div ref={node} className="h-full w-full" />
      {(!ready || busy || (tilesLoading && overlay)) && (
        <div className="absolute left-3 top-3 rounded border border-border bg-surface px-2.5 py-1.5">
          <Loading
            label={!ready ? "Hämtar kartan…" : tilesLoading && overlay ? `Hämtar ${overlay.title.toLowerCase()}…` : "Hämtar…"}
          />
        </div>
      )}
      {/* På mobilen tumstora och isär, så att fel knapp inte trycks. */}
      <div className="absolute right-3 top-3 flex flex-col gap-2 sm:gap-1">
        <Button type="button" variant="secondary" size="sm" className="size-10 justify-center px-0 sm:size-auto sm:px-2.5" aria-label="Zooma in" onClick={() => mapRef.current?.zoomIn()}>+</Button>
        <Button type="button" variant="secondary" size="sm" className="size-10 justify-center px-0 sm:size-auto sm:px-2.5" aria-label="Zooma ut" onClick={() => mapRef.current?.zoomOut()}>−</Button>
      </div>
      {controls && (
        <div className="absolute inset-x-3 bottom-3 rounded border border-border bg-surface px-3 py-2">{controls}</div>
      )}
    </div>
  )
}
