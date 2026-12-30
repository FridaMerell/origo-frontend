"use client"

import { useEffect, useState } from "react"
import type { Map as MaplibreMap } from "maplibre-gl"
import { type GeodataBlock, type GeodataSourceKey, type GeodataSources, getGeodataBlockSource, getGeodataBlocks } from "@/app/lib/geodata"
import type { BuildingFeature, HydrographyFeature, LandCoverMapFeature, RoadFeature } from "@/app/lib/land-cover"



const SOURCES = ["land_cover", "hydrography", "roads", "buildings"] as const satisfies readonly GeodataSourceKey[]
// While a block in view is still being fetched in the background.
const POLL_MS = 4000
// The camera fires many moves in a row; ask once it has settled.
const SETTLE_MS = 200

export type GeodataView = {
  landCover: readonly LandCoverMapFeature[]
  hydrography: readonly HydrographyFeature[]
  roads: readonly RoadFeature[]
  buildings: readonly BuildingFeature[]
  status: string
}

const EMPTY_VIEW: GeodataView = { landCover: [], hydrography: [], roads: [], buildings: [], status: "" }

// One download per block version and source for the whole page session. The
// files never change for a version, so the browser's HTTP cache also keeps
// them between visits; this map only avoids parsing the same file twice.
const loadedSources = new Map<string, Promise<GeodataSources[GeodataSourceKey]>>()

function loadSource(block: GeodataBlock & { version: number }, source: GeodataSourceKey) {
  const key = `${block.id}:${block.version}:${source}`
  let pending = loadedSources.get(key)
  if (!pending) {
    pending = getGeodataBlockSource(block.id, block.version, source)
    pending.catch(() => loadedSources.delete(key))
    loadedSources.set(key, pending)
  }
  return pending
}

function viewBbox(map: MaplibreMap): [number, number, number, number] {
  const bounds = map.getBounds()
  return [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]
}

function statusFor(blocks: readonly GeodataBlock[]) {
  if (!blocks.length) return "Kartdata saknas här. Den hämtas när platsen sparas eller laddas om från admin."
  if (blocks.some((block) => block.status === "pending" || block.status === "running")) return "Hämtar kartdata…"
  const failed = blocks.find((block) => block.status === "failed" && block.version === null)
  return failed ? `Kartdata kunde inte hämtas: ${failed.error}` : ""
}

/**
 * Map data for what the map currently shows: the stored blocks in view, each
 * read from its immutable per-version files. Follows every camera change, so
 * zooming (and panning, where enabled) loads exactly the blocks that come into
 * view and nothing else.
 */
export function useGeodataView(map: MaplibreMap | null, mapReady: number): GeodataView {
  const [view, setView] = useState<GeodataView>(EMPTY_VIEW)

  useEffect(() => {
    if (!map || mapReady === 0) return
    let controller = new AbortController()
    let settleTimer: number | null = null
    let pollTimer: number | null = null
    let shownKey = ""

    const refresh = async () => {
      controller.abort()
      controller = new AbortController()
      const { signal } = controller
      if (pollTimer !== null) window.clearTimeout(pollTimer)
      pollTimer = null
      try {
        const blocks = await getGeodataBlocks(viewBbox(map), signal)
        const stored = blocks.filter((block): block is GeodataBlock & { version: number } => block.version !== null)
        const status = statusFor(blocks)
        if (blocks.some((block) => block.status === "pending" || block.status === "running")) {
          pollTimer = window.setTimeout(() => void refresh(), POLL_MS)
        }

        const key = stored.map((block) => `${block.id}:${block.version}`).join("|")
        if (key === shownKey) {
          setView((current) => current.status === status ? current : { ...current, status })
          return
        }
        const loaded = await Promise.all(stored.map((block) => Promise.all(SOURCES.map((source) => loadSource(block, source)))))
        if (signal.aborted) return
        shownKey = key
                const sources = (index: number) => loaded.flatMap<GeodataSources[GeodataSourceKey]["features"][number]>((perBlock) => perBlock[index]!.features)
        setView({
          landCover: sources(0) as LandCoverMapFeature[],
          hydrography: sources(1) as HydrographyFeature[],
          roads: sources(2) as RoadFeature[],
          buildings: sources(3) as BuildingFeature[],
          status,
        })
      } catch (error) {
        if (signal.aborted) return
        console.error("Kunde inte hämta kartdata:", error)
        setView((current) => ({ ...current, status: error instanceof Error ? error.message : "Kartdata kunde inte hämtas just nu." }))
      }
    }

    const onMoveEnd = () => {
      if (settleTimer !== null) window.clearTimeout(settleTimer)
      settleTimer = window.setTimeout(() => void refresh(), SETTLE_MS)
    }

    map.on("moveend", onMoveEnd)
    void refresh()
    return () => {
      map.off("moveend", onMoveEnd)
      controller.abort()
      if (settleTimer !== null) window.clearTimeout(settleTimer)
      if (pollTimer !== null) window.clearTimeout(pollTimer)
    }
  }, [map, mapReady])

  return view
}
