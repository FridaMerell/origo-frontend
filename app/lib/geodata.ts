import type { BuildingFeature, HydrographyFeature, LandCoverMapFeature, RoadFeature } from "@/app/lib/land-cover"

// Stored map data from the backend geodata app: Sweden is cut into fixed
// blocks, each stored once per source as a gzip file that never changes for
// a given version. The browser may therefore keep every file it has fetched.

export type GeodataBlockStatus = "pending" | "running" | "ready" | "failed"

export type GeodataBlock = {
  id: string
  bbox: [number, number, number, number]
  status: GeodataBlockStatus
  // The last complete version; kept while a reload is pending, running or failed.
  version: number | null
  fetched_at: string | null
  error: string
}

export type GeodataSources = {
  land_cover: { type: "FeatureCollection"; features: LandCoverMapFeature[] }
  hydrography: { type: "FeatureCollection"; features: HydrographyFeature[] }
  roads: { type: "FeatureCollection"; features: RoadFeature[] }
  buildings: { type: "FeatureCollection"; features: BuildingFeature[] }
}

export type GeodataSourceKey = keyof GeodataSources

export class GeodataRequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

async function errorFrom(response: Response) {
  const body = await response.json().catch(() => null) as { detail?: unknown } | null
  const detail = typeof body?.detail === "string" ? body.detail : `Kartdata kunde inte hämtas (HTTP ${response.status}).`
  return new GeodataRequestError(response.status, detail)
}

export async function getGeodataBlocks(bbox: readonly [number, number, number, number], signal?: AbortSignal): Promise<GeodataBlock[]> {
  const params = new URLSearchParams({ bbox: bbox.map((value) => value.toFixed(6)).join(",") })
  const response = await fetch(`/api/geodata/blocks?${params}`, { credentials: "include", cache: "no-store", signal })
  if (!response.ok) throw await errorFrom(response)
  const payload = await response.json() as { blocks: GeodataBlock[] }
  return payload.blocks
}

// Sent as the stored gzip bytes (application/gzip, not Content-Encoding), so
// no proxy on the way unpacks and re-sends them; the browser unpacks here.
export async function getGeodataBlockSource<K extends GeodataSourceKey>(
  blockId: string,
  version: number,
  source: K,
  signal?: AbortSignal,
): Promise<GeodataSources[K]> {
  const response = await fetch(`/api/geodata/blocks/${encodeURIComponent(blockId)}/v${version}/${source}`, { credentials: "include", signal })
  if (!response.ok || !response.body) throw await errorFrom(response)
  const unpacked = response.body.pipeThrough(new DecompressionStream("gzip"))
  return new Response(unpacked).json() as Promise<GeodataSources[K]>
}
