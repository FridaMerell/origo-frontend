"use client"

import { useEffect, useState } from "react"
import { Button } from "@/app/components/ui/Button"
import { Lightbox } from "@/app/components/ui/Gallery"
import {
  getPlaceFolklore,
  type HistoricalPlace,
  type Legend,
  type PlaceFolklore as Folklore,
  type PlaceName,
} from "@/app/lib/historical-maps"
import { Fact } from "@/app/verso/ui/Fact"
import { Loading } from "./Loading"
import { Section } from "./Section"

type State = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: Folklore }

const cardLabel = (year: number | null) => (year === null ? "Belägg utan år" : `Belägg ${year}`)

/** Ortens kort ur Isofs ortnamnsregister. */
export function PlaceFolklore({ place }: { place: HistoricalPlace }) {
  const [state, setState] = useState<State>({ status: "loading" })

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: "loading" })
    getPlaceFolklore(place, controller.signal)
      .then((data) => setState({ status: "ready", data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setState({ status: "error", message: error instanceof Error ? error.message : "Isofs arkiv kunde inte nås." })
      })
    return () => controller.abort()
  }, [place])

  if (state.status === "loading") {
    return (
      <Section title="Ortnamnsregistret">
        <Loading label="Hämtar ur Isofs arkiv…" />
      </Section>
    )
  }
  if (state.status === "error") {
    return (
      <Section title="Ortnamnsregistret">
        <p className="text-sm text-danger">{state.message}</p>
      </Section>
    )
  }

  const { data } = state
  if (!data.parish) {
    return (
      <Section title="Ortnamnsregistret">
        <p className="text-sm text-text-muted">Ingen socken hittades här.</p>
      </Section>
    )
  }
  return <PlaceNameCards names={data.names} error={data.names_error} placeName={place.name} parish={data.parish} />
}

function PlaceNameCards({
  names,
  error,
  placeName,
  parish,
}: {
  names: PlaceName[] | null
  error: string | null
  placeName: string | null
  parish: string
}) {
  const [open, setOpen] = useState<number | null>(null)
  if (error) {
    return (
      <Section title="Ortnamnsregistret">
        <p className="text-sm text-danger">Isofs ortnamnsregister kunde inte nås: {error}</p>
      </Section>
    )
  }
  // Samma kort kan höra till två namnformer (bebyggelse och bebyggelsenamn).
  const seen = new Set<number>()
  const cards = (names ?? [])
    .flatMap((name) => name.cards)
    .filter((card) => (seen.has(card.id) ? false : (seen.add(card.id), true)))
    .sort((a, b) => (a.year ?? Infinity) - (b.year ?? Infinity))
  const years = cards.flatMap((card) => (card.year === null ? [] : [card.year]))

  return (
    <Section title="Ortnamnsregistret">
      {cards.length === 0 ? (
        <p className="text-sm text-text-muted">
          Isofs ortnamnsregister har inga kort för {placeName ?? "orten"} i {parish} socken.
        </p>
      ) : (
        <>
          <p className="text-sm text-text-muted">
            {cards.length} kort · {parish} socken · Isof
          </p>
          {years.length > 0 && (
            <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3">
              <Fact label="Äldsta belägg">{Math.min(...years)}</Fact>
            </dl>
          )}
          <ul className="flex flex-col">
            {cards.map((card, index) => (
              <li key={card.id} className="border-b border-border last:border-b-0">
                {/* Samma rader som sockenfotona: bakgrundston vid hover, kortet zoomar. */}
                <button
                  type="button"
                  onClick={() => setOpen(index)}
                  className="group flex w-full items-center gap-4 px-2 py-3 text-left transition-colors duration-200 hover:bg-surface-2"
                >
                  <span className="block w-24 shrink-0 overflow-hidden bg-surface-2 sm:w-32">
                    {/* eslint-disable-next-line @next/next/no-img-element -- extern bild från Isof */}
                    <img
                      src={card.image}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="block aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </span>
                  <span className="text-sm text-text">{cardLabel(card.year)}</span>
                </button>
              </li>
            ))}
          </ul>
          {open !== null && (
            <Lightbox
              external
              images={cards.map((card) => card.image)}
              index={open}
              onClose={() => setOpen(null)}
              onNavigate={setOpen}
              captions={cards.map((card) => (
                <div key={card.id} className="flex flex-col gap-0.5">
                  <span className="font-display text-xl font-semibold">{placeName ?? "Ortnamnskort"}</span>
                  <span className="text-sm text-white/75">
                    {cardLabel(card.year)} · Isofs ortnamnsregister, CC BY
                  </span>
                </div>
              ))}
            />
          )}
        </>
      )}
    </Section>
  )
}

/** En sockens sägner ur Isofs Sägenkartan, för sockenprickens panel. */
export function Legends({ legends }: { legends: Legend[] }) {
  return (
    <Section title="Sägner">
      <p className="text-sm text-text-muted">
        {legends.length === 1 ? "1 sägen" : `${legends.length} sägner`} · Isof, Sägenkartan
      </p>
      <ul className="flex flex-col">
        {legends.map((legend) => (
          <LegendItem key={legend.id} legend={legend} />
        ))}
      </ul>
    </Section>
  )
}

function LegendItem({ legend }: { legend: Legend }) {
  const [expanded, setExpanded] = useState(false)
  const meta = [legend.year, legend.categories.join(", ")].filter(Boolean).join(" · ")
  const textId = `legend-${legend.id}`
  return (
    <li className="flex flex-col gap-1 border-b border-border py-3 last:border-b-0">
      <span className="text-sm font-semibold text-text">{legend.title ?? "Namnlös sägen"}</span>
      {meta && <span className="text-sm text-text-muted">{meta}</span>}
      <p id={textId} className={`whitespace-pre-line text-sm text-text ${expanded ? "" : "line-clamp-4"}`}>
        {legend.text}
      </p>
      {legend.source && expanded && <span className="text-xs text-text-faint">{legend.source}</span>}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="self-start"
        aria-expanded={expanded}
        aria-controls={textId}
        onClick={() => setExpanded((value) => !value)}
      >
        {expanded ? "Visa mindre" : "Läs hela sägnen"}
      </Button>
    </li>
  )
}
