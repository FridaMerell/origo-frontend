"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Range } from "@/app/components/form/Field"
import { Button } from "@/app/components/ui/Button"
import { Drawer } from "@/app/components/ui/Drawer"
import { VersoSpinner } from "@/app/components/ui/Splash"
import {
  earliestMapYear,
  getHeritageSites,
  getLegendParishes,
  getManors,
  getHistoricalPlaces,
  getOrthophotoLayers,
  getSeriesStatus,
  HistoricalSourceError,
  MAP_SERIES,
  type MapSeries,
  seriesOverlay,
  type SeriesStatus,
  NATIONWIDE_ORTHOPHOTO_LAYERS,
  orthophotoLabel,
  orthophotoOverlay,
  type HeritageSite,
  type HistoricalPlace,
  type SheetOverlay,
  type Bbox,
} from "@/app/lib/historical-maps"
import { ChoiceChip } from "./ChoiceChip"
import { Loading } from "./Loading"
import { PlaceDetails, SiteDetails } from "./DetailPanels"
import { HistoricalMap, type HistoricalMapSelection, type HistoricalMapView } from "./HistoricalMap"
import { ParishPhotos } from "./ParishPhotos"

const MIN_DATA_ZOOM = 12
/**
 * En rad val med sin etikett. På mobilen står etiketten still och valen
 * rullar i sidled (som tidslinjens rader) ut till skärmkanten, utan
 * rullningslist och tonade mot kanten, så att det syns att det finns fler;
 * bredare bryts raden.
 */
function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-sm text-text-muted sm:w-auto">{label}</span>
      <div className="-mr-4 flex min-w-0 items-center gap-2 overflow-x-auto pr-4 [mask-image:linear-gradient(to_right,black_80%,transparent)] [scrollbar-width:none] sm:mr-0 sm:flex-wrap sm:overflow-visible sm:pr-0 sm:[mask-image:none]">
        {children}
      </div>
    </div>
  )
}
const VIEW_DELAY_MS = 400
// Samma rutnät som backendens sockenuppslag: små panoreringar ger samma punkt.
const PHOTO_GRID_DEGREES = 0.01

function photoPointOf([west, south, east, north]: HistoricalMapView["bbox"]) {
  const snap = (value: number) => (Math.floor(value / PHOTO_GRID_DEGREES) + 0.5) * PHOTO_GRID_DEGREES
  return { lon: snap((west + east) / 2), lat: snap((south + north) / 2) }
}

// Backenden svarar vilka flygfotoårgångar som finns per översiktsruta på zoom
// 11 (ungefär 20 km): kartan frågar en gång per sådan ruta, med dess mitt.
const COVERAGE_ZOOM = 11

/** Översiktsrutan som "x/y". */
function coverageOf({ lon, lat }: { lon: number; lat: number }) {
  const n = 2 ** COVERAGE_ZOOM
  const x = Math.floor(((lon + 180) / 360) * n)
  const y = Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n)
  return `${x}/${y}`
}

function coverageCentre(coverage: string) {
  const [x, y] = coverage.split("/").map(Number)
  const n = 2 ** COVERAGE_ZOOM
  return {
    lon: ((x + 0.5) / n) * 360 - 180,
    lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / n))) * 180) / Math.PI,
  }
}

// Hur mycket större än utsnittet punkterna hämtas, per sida och i andel av utsnittet.
const AREA_PADDING = 0.25

function padded([west, south, east, north]: Bbox): Bbox {
  const width = (east - west) * AREA_PADDING
  const height = (north - south) * AREA_PADDING
  return [west - width, south - height, east + width, north + height]
}

function contains(outer: Bbox, inner: Bbox) {
  return outer[0] <= inner[0] && outer[1] <= inner[1] && outer[2] >= inner[2] && outer[3] >= inner[3]
}

function errorText(error: unknown) {
  if (error instanceof HistoricalSourceError && error.status === 413) return "Zooma in."
  if (error instanceof HistoricalSourceError && error.status === 429) return "För många anrop, försök igen."
  return error instanceof Error ? error.message : "Kunde inte hämtas."
}

// Bladen förbereds i bakgrunden runt husen; läget frågas om bara medan
// något blad i utsnittet förbereds.
// Hur länge kartan väntar innan den frågar igen medan blad hämtas till servern:
// glesare för varje gång, sedan varannan minut. Ett blad tar tiotals sekunder.
const SERIES_POLL_MS = [20000, 40000, 80000, 120000]

type SeriesState =
  | { kind: "checking" }
  /** Backendens bladregister läses in (503); läget frågas om tills det är klart. */
  | { kind: "indexing" }
  | { kind: "status"; series: MapSeries; status: SeriesStatus }
  | { kind: "error"; message: string }

const blad = (count: number) => `${count} blad`

/** Ett läge som väntar, i flera rader: spinnern står vid första raden. */
function Waiting({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-start gap-2 text-sm text-text">
      <span className="mt-px shrink-0">
        <VersoSpinner size={18} />
      </span>
      <span>{children}</span>
    </p>
  )
}

/**
 * Läget för de kartblad utsnittet visar, i hela meningar: vad som syns, vad
 * som inte gör det och varför, och om kartan fylls i av sig själv.
 */
function SeriesProgress({ state, label }: { state: SeriesState; label: string }) {
  if (state.kind === "checking") return <Loading label={`Kollar ${label.toLowerCase()} här…`} />
  if (state.kind === "indexing") {
    return (
      <Waiting>{label} visas om några minuter, när bladregistret är inläst.</Waiting>
    )
  }
  if (state.kind === "error") return <p className="text-sm text-danger">{label} kunde inte visas: {state.message}</p>
  const { status } = state
  if (status.total === 0) {
    return <p className="text-sm text-text">{label} finns inte här: Lantmäteriets öppna data täcker inte hela landet.</p>
  }
  if (status.preparing > 0) {
    return (
      <Waiting>
        {status.ready} av {blad(status.total)} klara, resten hämtas nu och fylls i av sig själv.
      </Waiting>
    )
  }
  // Allt i utsnittet syns: inget att säga.
  const sentences = [
    status.too_many > 0 && `${blad(status.too_many)} här är inte hämtade än. Zooma in, så hämtas bladen.`,
    status.retrying > 0 && `${blad(status.retrying)} gick inte att hämta just nu och provas igen senare.`,
    status.failed > 0 && `${blad(status.failed)} gick inte att läsa.`,
  ].filter(Boolean)
  return sentences.length ? <p className="text-sm text-text">{sentences.join(" ")}</p> : null
}

function yearRange(places: HistoricalPlace[]) {
  const years = places.flatMap((place) => {
    const year = earliestMapYear(place)
    return year === null ? [] : [year]
  })
  const min = Math.min(...years)
  const max = Math.max(...years)
  return years.length && max > min ? { min, max } : null
}

export function HistoricalMapExplorer({ center }: { center: { lon: number; lat: number } | null }) {
  const [places, setPlaces] = useState<HistoricalPlace[]>([])
  const [sites, setSites] = useState<HeritageSite[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const [year, setYear] = useState<number | null>(null)
  const [selection, setSelection] = useState<HistoricalMapSelection | null>(null)
  const [overlay, setOverlay] = useState<SheetOverlay | null>(null)
  const [nowShare, setNowShare] = useState(30)
  const [photoPoint, setPhotoPoint] = useState<{ lon: number; lat: number } | null>(null)
  const [photoLayers, setPhotoLayers] = useState<string[]>(NATIONWIDE_ORTHOPHOTO_LAYERS)
  const [checkingLayers, setCheckingLayers] = useState(false)
  const [busy, setBusy] = useState(false)
  const [viewBbox, setViewBbox] = useState<HistoricalMapView["bbox"] | null>(null)
  const [viewZoom, setViewZoom] = useState<number | null>(null)
  const [seriesState, setSeriesState] = useState<SeriesState | null>(null)
  const pending = useRef<{ timer?: number; controller?: AbortController }>({})
  const loaded = useRef<Bbox | null>(null)
  // När kartseriens rutor senast lästes, i serverns tid. Har ett blad i
  // utsnittet sparats sedan dess, också medan kartan visade ett annat ställe,
  // läses lagret om; annars står de tomma rutorna kvar i kartans minne.
  const layerRead = useRef<{ key: string; at: number } | null>(null)

  // En kartserie: rutorna läses färdiga ur backenden och ändras aldrig för en
  // adress, så kartan hämtar dem inte om när den flyttas. Bara när ett blad
  // som förbereds blir klart medan utsnittet visas läses lagret om; de klara
  // rutorna kommer då ur webbläsarens cache.
  const series = overlay?.kind === "tiles" ? overlay.series : undefined
  const seriesYear = overlay?.kind === "tiles" ? (overlay.year ?? null) : null
  // Längre ut än seriens lägsta rutzoom ritar kartan ingenting: då frågas
  // inget, kartan ber om att zooma in.
  // MapLibre avrundar zoomen för rutlager.
  const zoomedOut =
    Boolean(series) && overlay?.kind === "tiles" && viewZoom !== null && Math.round(viewZoom) < overlay.minzoom
  useEffect(() => {
    if (!series || !viewBbox || zoomedOut) {
      setSeriesState(null)
      if (!series) layerRead.current = null
      return
    }
    const controller = new AbortController()
    let timer: number | undefined
    let waits = 0
    const key = `${series}:${seriesYear}`
    // Nästa fråga, glesare för varje gång; medan fliken är dold väntar den tills
    // fliken syns igen.
    const later = () => {
      const delay = SERIES_POLL_MS[Math.min(waits, SERIES_POLL_MS.length - 1)]
      waits += 1
      timer = window.setTimeout(() => {
        if (document.visibilityState === "visible") check()
        else document.addEventListener("visibilitychange", check, { once: true, signal: controller.signal })
      }, delay)
    }
    const check = () => {
      getSeriesStatus(series, viewBbox, seriesYear, controller.signal)
        .then((status) => {
          setSeriesState({ kind: "status", series, status })
          // Rutorna som redan är klara kommer ur webbläsarens cache när lagret
          // läses om; bara de nya hämtas.
          const read = layerRead.current
          if (!read || read.key !== key) {
            // Lagret för den här serien och året lästes nyss in.
            layerRead.current = { key, at: status.now }
          } else if (status.stored > read.at) {
            layerRead.current = { key, at: status.now }
            setOverlay((current) =>
              current?.kind === "tiles" && current.series === series ? { ...current } : current,
            )
          }
          if (status.preparing > 0) later()
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return
          if (error instanceof HistoricalSourceError && error.code === "indexing") {
            setSeriesState({ kind: "indexing" })
            later()
            return
          }
          if (error instanceof HistoricalSourceError && (error.status === 429 || error.status >= 502)) {
            // För många frågor just nu eller servern svarade inte: läget står
            // kvar och kartan frågar igen senare.
            later()
            return
          }
          setSeriesState({ kind: "error", message: errorText(error) })
        })
    }
    // Seriens förra läge står kvar medan utsnittet frågas om.
    setSeriesState((current) =>
      (current?.kind === "status" && current.series === series) || current?.kind === "indexing" ? current : { kind: "checking" },
    )
    check()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [series, seriesYear, viewBbox, zoomedOut])

  // Årgångarna utöver 1960 och 1975 täcker bara delar av landet; backenden
  // svarar vilka som har foton här. Utan svar står de rikstäckande kvar.
  const coverage = photoPoint ? coverageOf(photoPoint) : null
  useEffect(() => {
    if (!coverage) return
    const controller = new AbortController()
    setCheckingLayers(true)
    getOrthophotoLayers(coverageCentre(coverage), controller.signal)
      .then((layers) => setPhotoLayers(layers.length ? layers : NATIONWIDE_ORTHOPHOTO_LAYERS))
      .catch(() => {
        if (!controller.signal.aborted) setPhotoLayers(NATIONWIDE_ORTHOPHOTO_LAYERS)
      })
      .finally(() => {
        if (!controller.signal.aborted) setCheckingLayers(false)
      })
    return () => controller.abort()
  }, [coverage])

  const loadView = useCallback((view: HistoricalMapView) => {
    window.clearTimeout(pending.current.timer)
    pending.current.timer = window.setTimeout(() => {
      pending.current.controller?.abort()
      setViewBbox(view.bbox)
      setViewZoom(view.zoom)
      if (view.zoom < MIN_DATA_ZOOM) {
        setBusy(false)
        return
      }
      const point = photoPointOf(view.bbox)
      setPhotoPoint((current) =>
        current && current.lon.toFixed(5) === point.lon.toFixed(5) && current.lat.toFixed(5) === point.lat.toFixed(5)
          ? current
          : point,
      )
      // Punkterna hämtas för ett område något större än utsnittet och hämtas
      // inte om så länge utsnittet ligger inom det.
      const loadedArea = loaded.current
      if (loadedArea && contains(loadedArea, view.bbox)) {
        setBusy(false)
        return
      }
      const controller = new AbortController()
      pending.current.controller = controller
      const fetchArea = (area: Bbox) =>
        Promise.allSettled([
          getHistoricalPlaces(area, controller.signal),
          getHeritageSites(area, controller.signal),
          getManors(area, controller.signal),
          getLegendParishes(area, controller.signal),
        ]).then((results) => ({ area, results }))
      const tooLarge = (result: PromiseSettledResult<unknown>) =>
        result.status === "rejected" && result.reason instanceof HistoricalSourceError && result.reason.status === 413
      setBusy(true)
      void fetchArea(padded(view.bbox))
        // Är det större området för stort för en källa hämtas bara utsnittet.
        .then((first) => (first.results.some(tooLarge) && !controller.signal.aborted ? fetchArea(view.bbox) : first))
        .then(({ area, results }) => {
          if (controller.signal.aborted) return
          setBusy(false)
          const [placesResult, sitesResult, manorsResult, legendsResult] = results
          // Bara ett helt hämtat område räknas som hämtat; annars frågas det om.
          loaded.current = results.every((result) => result.status === "fulfilled") ? area : null
          setPlaces(placesResult.status === "fulfilled" ? placesResult.value : [])
          setSites([
            ...(sitesResult.status === "fulfilled" ? sitesResult.value : []),
            ...(manorsResult.status === "fulfilled" ? manorsResult.value : []),
            ...(legendsResult.status === "fulfilled" ? legendsResult.value : []),
          ])
          const failures = [
            placesResult.status === "rejected" && `Orter: ${errorText(placesResult.reason)}`,
            sitesResult.status === "rejected" && `Lämningar: ${errorText(sitesResult.reason)}`,
            manorsResult.status === "rejected" && `Herrgårdar: ${errorText(manorsResult.reason)}`,
            legendsResult.status === "rejected" && `Sägner: ${errorText(legendsResult.reason)}`,
          ].filter((text): text is string => Boolean(text))
          setNotice(failures.length ? failures.join(" ") : null)
        })
    }, VIEW_DELAY_MS)
  }, [])

  useEffect(() => () => {
    window.clearTimeout(pending.current.timer)
    pending.current.controller?.abort()
  }, [])

  const showOverlay = useCallback((next: SheetOverlay) => {
    setSelection(null)
    setOverlay(next)
  }, [])

  const range = useMemo(() => yearRange(places), [places])
  const shownYear = range ? Math.min(Math.max(year ?? range.max, range.min), range.max) : null
  const filterYear = range && shownYear !== null && shownYear < range.max ? shownYear : null
  const selectedName = selection?.kind === "place"
    ? places.find((place) => place.id === selection.id)?.name
    : sites.find((site) => site.id === selection?.id)?.name

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 empty:hidden sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2 sm:flex-1">
          <ChipRow label="Kartor">
            {MAP_SERIES.map((item) => {
              const selected = overlay?.kind === "tiles" && overlay.series === item.key
              return (
                <ChoiceChip
                  key={item.key}
                  selected={selected}
                  onClick={() => (selected ? setOverlay(null) : showOverlay(seriesOverlay(item.key, null)))}
                >
                  {item.label}
                </ChoiceChip>
              )
            })}
          </ChipRow>
          <ChipRow label="Flygfoto">
            {photoLayers.map((layer) => {
              const next = orthophotoOverlay(layer)
              const selected = overlay?.title === next.title
              return (
                <ChoiceChip
                  key={layer}
                  selected={selected}
                  onClick={() => (selected ? setOverlay(null) : showOverlay(next))}
                >
                  {orthophotoLabel(layer)}
                </ChoiceChip>
              )
            })}
            {/* Fler årgångar läggs till sist i raden; bara en spinner där de
                kommer, så att inget framför flyttar sig. */}
            {checkingLayers && (
              <span className="flex shrink-0 items-center" title="Söker fler årgångar">
                <Loading />
              </span>
            )}
          </ChipRow>
        </div>
        {range && shownYear !== null && (
          <label className="flex w-full items-center gap-3 text-sm text-text-muted sm:w-72">
            {shownYear}
            <Range
              min={range.min}
              max={range.max}
              step={1}
              value={shownYear}
              onChange={(event) => setYear(Number(event.target.value))}
              aria-label="År"
              aria-valuetext={String(shownYear)}
            />
          </label>
        )}
      </div>
      {/* Under valen, i hela bredden: bredvid dem trängde en lång text ihop
          valen till en knapp per rad. */}
      {notice && <p aria-live="polite" className="text-sm text-danger">{notice}</p>}

      {/* Den valda kartan, Då–Nu, seriens upplagor och läge står i kartans
          nederkant: sidan hoppar inte när en karta väljs, stängs eller när
          läget ändras. Mobil: namnet och Stäng på en rad, reglaget under;
          bredare allt på en rad. */}
      <HistoricalMap
        controls={
          overlay && (
            <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:flex-nowrap sm:gap-4">
              <span className="text-sm text-text">{overlay.title}</span>
              <label className="order-last flex w-full items-center gap-3 text-sm text-text-muted sm:order-none sm:w-auto sm:flex-1">
                Då
                <Range
                  min={0}
                  max={100}
                  step={1}
                  value={nowShare}
                  onChange={(event) => setNowShare(Number(event.target.value))}
                  aria-label={`${overlay.title}: då till nu`}
                />
                Nu
              </label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="ml-auto sm:ml-0"
                aria-label={`Stäng ${overlay.title.toLowerCase()}`}
                onClick={() => setOverlay(null)}
              >
                Stäng
              </Button>
            </div>
            {series && seriesState?.kind === "status" && seriesState.series === series && seriesState.status.years.length > 1 && (
              <ChipRow label="Upplaga">
                {seriesState.status.years.map((year) => (
                  <ChoiceChip
                    key={year}
                    // Utan valt år visas varje blads äldsta upplaga, som det första året.
                    selected={(seriesYear ?? seriesState.status.years[0]) === year}
                    onClick={() => setOverlay(seriesOverlay(series, year))}
                  >
                    {year}
                  </ChoiceChip>
                ))}
              </ChipRow>
            )}
            {series && zoomedOut && (
              <p className="text-sm text-text">
                Zooma in för att se {(MAP_SERIES.find((item) => item.key === series)?.label ?? series).toLowerCase()}.
              </p>
            )}
            {series && !zoomedOut && seriesState && (
              <SeriesProgress state={seriesState} label={MAP_SERIES.find((item) => item.key === series)?.label ?? series} />
            )}
            </div>
          )
        }
        center={center}
        places={places}
        sites={sites}
        busy={busy}
        year={filterYear}
        overlay={overlay}
        overlayOpacity={1 - nowShare / 100}
        onViewChange={loadView}
        onSelect={setSelection}
        className="h-[70svh] min-h-96 rounded border border-border"
      />

      <ParishPhotos point={photoPoint} />

      <Drawer
        open={selection !== null}
        onOpenChange={(open) => { if (!open) setSelection(null) }}
        title={selectedName ?? "Namnlös"}
      >
        {selection?.kind === "place" && <PlaceDetails id={selection.id} onOverlay={showOverlay} />}
        {selection?.kind === "site" && <SiteDetails id={selection.id} />}
      </Drawer>
    </div>
  )
}
