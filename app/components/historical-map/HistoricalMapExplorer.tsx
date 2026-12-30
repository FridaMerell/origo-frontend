"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Range } from "@/app/components/form/Field"
import { Button } from "@/app/components/ui/Button"
import { Drawer } from "@/app/components/ui/Drawer"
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
  seriesOverlay,
  type SeriesStatus,
  NATIONWIDE_ORTHOPHOTO_LAYERS,
  orthophotoLabel,
  orthophotoOverlay,
  type HeritageSite,
  type HistoricalPlace,
  type SheetOverlay,
} from "@/app/lib/historical-maps"
import { ChoiceChip } from "./ChoiceChip"
import { Loading } from "./Loading"
import { PlaceDetails, SiteDetails } from "./DetailPanels"
import { HistoricalMap, type HistoricalMapSelection, type HistoricalMapView } from "./HistoricalMap"
import { ParishPhotos } from "./ParishPhotos"

const MIN_DATA_ZOOM = 12
const VIEW_DELAY_MS = 400
// Samma rutnät som backendens sockenuppslag: små panoreringar ger samma punkt.
const PHOTO_GRID_DEGREES = 0.01

function photoPointOf([west, south, east, north]: HistoricalMapView["bbox"]) {
  const snap = (value: number) => (Math.floor(value / PHOTO_GRID_DEGREES) + 0.5) * PHOTO_GRID_DEGREES
  return { lon: snap((west + east) / 2), lat: snap((south + north) / 2) }
}

function errorText(error: unknown) {
  if (error instanceof HistoricalSourceError && error.status === 413) return "Zooma in."
  if (error instanceof HistoricalSourceError && error.status === 429) return "För många anrop, försök igen."
  return error instanceof Error ? error.message : "Kunde inte hämtas."
}

const SERIES_POLL_MS = 3000

type SeriesState = { kind: "checking" } | { kind: "status"; status: SeriesStatus } | { kind: "error"; message: string }

function seriesErrorText(error: unknown) {
  if (error instanceof HistoricalSourceError && error.status === 413) return "Zooma in för att hämta kartbladen."
  if (error instanceof HistoricalSourceError && error.status === 503) return "Kartbladens register läses in, försök igen om en stund."
  return errorText(error)
}

/** Hur långt förberedelsen av utsnittets kartblad har kommit. */
function SeriesProgress({ state }: { state: SeriesState }) {
  if (state.kind === "checking") return <Loading />
  if (state.kind === "error") return <span className="text-sm text-danger">{state.message}</span>
  const { status } = state
  if (status.total === 0) {
    return (
      <span className="text-sm text-text-muted">
        Lantmäteriets öppna data har inga blad av kartan här; serien täcker inte hela landet.
      </span>
    )
  }
  const years = status.years.join(", ")
  if (status.preparing > 0) {
    return <Loading label={`Kartbladen hämtas, ${status.ready} av ${status.total} klara…`} />
  }
  return (
    <span className="text-sm text-text-muted">
      {years}
      {status.failed > 0 && ` · ${status.failed} blad kunde inte läsas`}
    </span>
  )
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
  const [seriesState, setSeriesState] = useState<SeriesState | null>(null)
  const pending = useRef<{ timer?: number; controller?: AbortController }>({})

  // En kartserie: backenden förbereder utsnittets blad ett i taget. Läget
  // frågas om var tredje sekund tills alla är klara, och rutorna hämtas om
  // varje gång fler blad blivit klara.
  const series = overlay?.kind === "tiles" ? overlay.series : undefined
  useEffect(() => {
    if (!series || !viewBbox) {
      setSeriesState(null)
      return
    }
    const controller = new AbortController()
    let timer: number | undefined
    let shownReady = -1
    const check = () => {
      getSeriesStatus(series, viewBbox, controller.signal)
        .then((status) => {
          setSeriesState({ kind: "status", status })
          if (status.ready !== shownReady) {
            shownReady = status.ready
            setOverlay((current) =>
              current?.kind === "tiles" && current.series === series ? seriesOverlay(series, status.ready) : current,
            )
          }
          if (status.preparing > 0) timer = window.setTimeout(check, SERIES_POLL_MS)
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return
          setSeriesState({ kind: "error", message: seriesErrorText(error) })
        })
    }
    setSeriesState({ kind: "checking" })
    check()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [series, viewBbox])

  // Årgångarna utöver 1960 och 1975 täcker bara delar av landet; backenden
  // svarar vilka som har foton här. Utan svar står de rikstäckande kvar.
  useEffect(() => {
    if (!photoPoint) return
    const controller = new AbortController()
    setCheckingLayers(true)
    getOrthophotoLayers(photoPoint, controller.signal)
      .then((layers) => setPhotoLayers(layers.length ? layers : NATIONWIDE_ORTHOPHOTO_LAYERS))
      .catch(() => {
        if (!controller.signal.aborted) setPhotoLayers(NATIONWIDE_ORTHOPHOTO_LAYERS)
      })
      .finally(() => {
        if (!controller.signal.aborted) setCheckingLayers(false)
      })
    return () => controller.abort()
  }, [photoPoint])

  const loadView = useCallback((view: HistoricalMapView) => {
    window.clearTimeout(pending.current.timer)
    pending.current.timer = window.setTimeout(() => {
      pending.current.controller?.abort()
      setViewBbox(view.bbox)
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
      const controller = new AbortController()
      pending.current.controller = controller
      setBusy(true)
      void Promise.allSettled([
        getHistoricalPlaces(view.bbox, controller.signal),
        getHeritageSites(view.bbox, controller.signal),
        getManors(view.bbox, controller.signal),
        getLegendParishes(view.bbox, controller.signal),
      ]).then(([placesResult, sitesResult, manorsResult, legendsResult]) => {
        if (controller.signal.aborted) return
        setBusy(false)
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
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kartor">
            <span className="text-sm text-text-muted">Kartor</span>
            {MAP_SERIES.map((item) => {
              const selected = overlay?.kind === "tiles" && overlay.series === item.key
              return (
                <ChoiceChip
                  key={item.key}
                  selected={selected}
                  onClick={() => (selected ? setOverlay(null) : showOverlay(seriesOverlay(item.key, 0)))}
                >
                  {item.label}
                </ChoiceChip>
              )
            })}
            {seriesState && <SeriesProgress state={seriesState} />}
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Flygfoto">
            <span className="text-sm text-text-muted">Flygfoto</span>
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
            {checkingLayers && <Loading label="Söker fler årgångar…" />}
          </div>
        </div>
        {notice && <p aria-live="polite" className="text-sm text-danger">{notice}</p>}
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

      {overlay && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <span className="text-sm text-text">{overlay.title}</span>
          <label className="flex flex-1 items-center gap-3 text-sm text-text-muted">
            Då
            <Range
              min={0}
              max={100}
              step={1}
              value={nowShare}
              onChange={(event) => setNowShare(Number(event.target.value))}
              aria-label="Då till nu"
            />
            Nu
          </label>
          <Button type="button" variant="secondary" size="sm" onClick={() => setOverlay(null)}>
            Stäng
          </Button>
        </div>
      )}

      <HistoricalMap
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
