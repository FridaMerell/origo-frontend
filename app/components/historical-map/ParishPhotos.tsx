"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/app/components/ui/Button"
import { Lightbox } from "@/app/components/ui/Gallery"
import { getParishPhotos, type ParishPhoto, type ParishPhotoPage } from "@/app/lib/historical-maps"
import { ChoiceChip } from "./ChoiceChip"
import { Loading } from "./Loading"

type Point = { lon: number; lat: number }

type Parish = {
  parish: string
  county: string
  complete: boolean
  tags: ParishPhotoPage["tags"]
  tag: string | null
  total: number
  page: number
  perPage: number
  photos: ParishPhoto[]
}

// Vad som hämtas medan listan visas: en annan typ eller fler foton.
type Pending = null | "type" | "more" | { error: string }

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "empty" }
  | { status: "ready"; data: Parish; pending: Pending }

// Så många typer visas som piller; socknens vanligaste först.
const MAX_TYPES = 15

const message = (error: unknown) => (error instanceof Error ? error.message : "Fotona kunde inte hämtas.")

function byline(photo: ParishPhoto) {
  return [photo.year, photo.photographer].filter(Boolean).join(" · ")
}

function parishOf(result: ParishPhotoPage): Parish | null {
  if (!result.parish || !result.county) return null
  return {
    parish: result.parish,
    county: result.county,
    complete: result.complete,
    tags: result.tags,
    tag: result.tag,
    total: result.total,
    page: result.page,
    perPage: result.per_page,
    photos: result.photos,
  }
}

/** Foton från socknen vid kartans mittpunkt, ur K-samsök, valfritt en typ i taget. */
export function ParishPhotos({ point }: { point: Point | null }) {
  const [state, setState] = useState<State>({ status: "idle" })
  const [open, setOpen] = useState<number | null>(null)
  const shown = useRef<{ parish: string; county: string } | null>(null)

  useEffect(() => {
    if (!point) return
    const controller = new AbortController()
    // Samma socken som redan visas: listan, typen och de hämtade sidorna står kvar.
    if (!shown.current) setState({ status: "loading" })
    const fail = (error: unknown) => {
      if (controller.signal.aborted) return
      shown.current = null
      setState({ status: "error", message: message(error) })
    }
    getParishPhotos(point, { page: 1, quick: true }, controller.signal)
      .then((result) => {
        const data = parishOf(result)
        if (!data) {
          shown.current = null
          setState({ status: "empty" })
          return
        }
        if (shown.current?.parish === data.parish && shown.current.county === data.county) return
        shown.current = { parish: data.parish, county: data.county }
        setOpen(null)
        setState({ status: "ready", data, pending: null })
        if (data.complete) return
        // Första sidan syns redan; hela socknen, med typerna, kommer strax efter.
        getParishPhotos(point, { page: 1 }, controller.signal)
          .then((full) => {
            const next = parishOf(full)
            if (!next) return
            setState((current) =>
              current.status === "ready" && current.data.parish === next.parish && current.data.tag === null
                ? // Samma första sida i samma ordning: raderna står kvar, typvalet tonas in.
                  { ...current, data: next }
                : current,
            )
          })
          .catch((error: unknown) => {
            if (controller.signal.aborted) return
            setState((current) => (current.status === "ready" ? { ...current, pending: { error: message(error) } } : current))
          })
      })
      .catch(fail)
    return () => controller.abort()
  }, [point])

  if (state.status === "idle") return null

  if (state.status !== "ready") {
    return (
      <section className="flex flex-col gap-2">
        <h2 className="font-display text-lg text-text">Foton från socknen</h2>
        {state.status === "loading" && <Loading label="Hämtar foton…" />}
        {state.status === "error" && <p className="text-sm text-danger">{state.message}</p>}
        {state.status === "empty" && <p className="text-sm text-text-muted">Ingen socken hittades här.</p>}
      </section>
    )
  }

  const { data, pending } = state
  const hasMore = data.page * data.perPage < data.total
  const allCount = data.tag === null ? data.total : null

  // Hämtar en sida för en typ; sida 1 ersätter listan, senare sidor fylls på.
  const load = (tag: string | null, page: number) => {
    if (!point) return
    setState({ ...state, pending: page === 1 ? "type" : "more" })
    getParishPhotos(point, { page, tag })
      .then((result) => {
        if (page === 1) setOpen(null)
        setState((current) => {
          if (current.status !== "ready" || current.data.parish !== result.parish) return current
          const next = parishOf(result)
          if (!next) return current
          if (page === 1) return { status: "ready", data: next, pending: null }
          const seen = new Set(current.data.photos.map((photo) => photo.id))
          return {
            status: "ready",
            data: { ...next, photos: [...current.data.photos, ...next.photos.filter((photo) => !seen.has(photo.id))] },
            pending: null,
          }
        })
      })
      .catch((error: unknown) => {
        setState((current) => (current.status === "ready" ? { ...current, pending: { error: message(error) } } : current))
      })
  }

  return (
    <section className="flex flex-col gap-2">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-display text-lg text-text">Foton från {data.parish} socken</h2>
        <p className="text-sm text-text-muted">
          {data.total} foton · {data.county} · K-samsök
        </p>
      </div>
      {data.tags.length > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Typ">
          <ChoiceChip selected={data.tag === null} onClick={() => load(null, 1)}>
            {allCount === null ? "Alla" : `Alla (${allCount})`}
          </ChoiceChip>
          {data.tags.slice(0, MAX_TYPES).map((tag) => (
            <ChoiceChip key={tag.name} selected={data.tag === tag.name} onClick={() => load(tag.name, 1)}>
              {tag.name} ({tag.count})
            </ChoiceChip>
          ))}
        </div>
      )}

      {pending === "type" && <Loading label="Hämtar foton…" />}
      {data.photos.length === 0 ? (
        <p className="text-sm text-text-muted">Socknen har inga foton med bild.</p>
      ) : (
        <ul aria-busy={pending === "type"} className="flex flex-col">
          {data.photos.map((photo, index) => (
            <li key={photo.id} className="border-b border-border last:border-b-0">
              {/* Versos rader: bakgrundston vid hover, fotot zoomar som i bildgalleriet. */}
              <button
                type="button"
                onClick={() => setOpen(index)}
                className="group flex w-full items-center gap-4 px-2 py-3 text-left transition-colors duration-200 hover:bg-surface-2"
              >
                <span className="block w-24 shrink-0 overflow-hidden bg-surface-2 sm:w-32">
                  {/* eslint-disable-next-line @next/next/no-img-element -- extern bild från K-samsök */}
                  <img
                    src={photo.thumbnail}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="block aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm text-text">{photo.title ?? "Namnlöst foto"}</span>
                  {byline(photo) && <span className="text-sm text-text-muted">{byline(photo)}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {typeof pending === "object" && pending !== null && <p className="text-sm text-danger">{pending.error}</p>}
      {hasMore && (
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={pending === "more" || pending === "type"}
            onClick={() => load(data.tag, data.page + 1)}
          >
            Visa fler
          </Button>
          {pending === "more" && <Loading />}
        </div>
      )}

      {open !== null && (
        <Lightbox
          external
          images={data.photos.map((photo) => photo.image)}
          index={open}
          onClose={() => setOpen(null)}
          onNavigate={setOpen}
          captions={data.photos.map((photo) => (
            <div key={photo.id} className="flex flex-col gap-0.5">
              <span className="font-display text-xl font-semibold">{photo.title ?? "Namnlöst foto"}</span>
              {byline(photo) && <span className="text-sm text-white/75">{byline(photo)}</span>}
              {photo.tags.length > 0 && <span className="text-sm text-white/60">{photo.tags.join(", ")}</span>}
              <a href={photo.url} target="_blank" rel="noreferrer" className="w-fit text-sm text-white/75 underline hover:text-white">
                Visa hos källan
              </a>
            </div>
          ))}
        />
      )}
    </section>
  )
}
