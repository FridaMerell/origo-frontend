"use client"

import { useEffect, useState, type ReactNode } from "react"
import {
  getHeritageSite,
  getHistoricalPlace,
  getRuneImages,
  type ChurchFacts,
  type HeritageSiteDetail,
  type HeritageSiteSection,
  type HistoricalPlaceDetail,
  type ManorFacts,
  type RuneImage,
  type RuneInscription,
} from "@/app/lib/historical-maps"
import { Button } from "@/app/components/ui/Button"
import { Lightbox } from "@/app/components/ui/Gallery"
import { Fact } from "@/app/verso/ui/Fact"
import { Loading } from "./Loading"
import { MapSheetItem, type OverlayHandler } from "./MapSheetItem"
import { Legends, PlaceFolklore } from "./PlaceFolklore"
import { Section } from "./Section"

type Load<T> = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: T }

function useDetail<T>(id: string, fetcher: (id: string, signal: AbortSignal) => Promise<T>): Load<T> {
  const [state, setState] = useState<Load<T>>({ status: "loading" })
  useEffect(() => {
    const controller = new AbortController()
    setState({ status: "loading" })
    fetcher(id, controller.signal)
      .then((data) => setState({ status: "ready", data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setState({ status: "error", message: error instanceof Error ? error.message : "Uppgifterna kunde inte hämtas." })
      })
    return () => controller.abort()
  }, [id, fetcher])
  return state
}

function Status<T>({ state, children }: { state: Load<T>; children: (data: T) => ReactNode }) {
  if (state.status === "loading") return <Loading label="Hämtar…" />
  if (state.status === "error") return <p className="text-sm text-danger">{state.message}</p>
  return <>{children(state.data)}</>
}

export function PlaceDetails({ id, onOverlay }: { id: string; onOverlay: OverlayHandler }) {
  const state = useDetail(id, getHistoricalPlace)
  return (
    <Status state={state}>
      {(place: HistoricalPlaceDetail) => (
        <div className="flex flex-col gap-6">
          {place.alternative_names.length > 0 && (
            <Section title="Andra namn">
              <ul className="flex flex-col gap-1 text-sm text-text">
                {place.alternative_names.map((alt, index) => <li key={index}>{alt.name}</li>)}
              </ul>
            </Section>
          )}

          {place.name_evidence.length > 0 && (
            <Section title="Äldre stavningar">
              <ul className="flex flex-col gap-1 text-sm text-text">
                {place.name_evidence.map((evidence, index) => (
                  <li key={index}>{[evidence.year, evidence.spellings ?? evidence.name].filter(Boolean).join(": ")}</li>
                ))}
              </ul>
            </Section>
          )}

          {place.events.length > 0 && (
            <Section title="Händelser">
              <ul className="flex flex-col gap-1 text-sm text-text">
                {place.events.map((event, index) => (
                  <li key={index}>{[event.year, event.description].filter(Boolean).join(": ")}</li>
                ))}
              </ul>
            </Section>
          )}

          {place.maps.length > 0 && (
            <Section title="Kartblad">
              <ul className="flex flex-col">
                {place.maps.map((sheet) => <MapSheetItem key={sheet.image_id} sheetRef={sheet} onOverlay={onOverlay} />)}
              </ul>
            </Section>
          )}

          <PlaceFolklore place={place} />
        </div>
      )}
    </Status>
  )
}

/** "1780", "1780–1785" eller tomt. */
function span(from?: number | string, to?: number | string) {
  if (from && to && String(from) !== String(to)) return `${from}–${to}`
  return from ? String(from) : to ? String(to) : null
}

/** Kyrkans historia ur Svenska kyrkans kyrkobyggnadsregister. */
function ChurchFactList({ church }: { church: ChurchFacts }) {
  return (
    <>
      <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3">
        <Fact label="Byggd">{span(church.built_from, church.built_to)}</Fact>
        <Fact label="Invigd">{church.consecrated}</Fact>
        <Fact label="Renoverad">{span(church.renovated_from, church.renovated_to)}</Fact>
        <Fact label="Stomme">{church.frame}</Fact>
        <Fact label="Fasad">{church.facade}</Fact>
        <Fact label="Byggarea">{church.floor_area ? `${church.floor_area} m²` : null}</Fact>
        <Fact label="Ursprunglig användning">{church.original_use}</Fact>
        <Fact label="Nuvarande användning">{church.current_use}</Fact>
        <Fact label="Församling">{church.parish}</Fact>
        <Fact label="Stift">{church.diocese}</Fact>
      </dl>
      {church.protection && <p>{church.protection}</p>}
    </>
  )
}

const SITE_KIND = {
  remain: "Lämning",
  building: "Byggnadsminne",
  church: "Kyrka",
  manor: "Herrgård",
  rune: "Runlämning",
  legends: "Socken med sägner",
} as const

// En ristning utan lämning på kartan har K-samsöks id srdb/<uuid>.
const siteKind = (site: HeritageSiteDetail) =>
  site.kind === "rune" && site.id.startsWith("srdb/") ? "Runinskrift" : SITE_KIND[site.kind]

const yesNo = (value: boolean | null, yes: string, no: string) => (value === null ? null : value ? yes : no)

/** Runinskrifterna ur Samnordisk runtextdatabas, via RAÄ:s Runor. */
function RuneInscriptions({ inscriptions }: { inscriptions: RuneInscription[] }) {
  return (
    <>
      {inscriptions.map((inscription) => (
        <RuneInscriptionItem key={inscription.id} inscription={inscription} />
      ))}
      <p className="text-text-muted">Samnordisk runtextdatabas, Uppsala universitet, via Riksantikvarieämbetets Runor</p>
    </>
  )
}

function RuneInscriptionItem({ inscription }: { inscription: RuneInscription }) {
  return (
    <Section title={inscription.signum ?? "Runinskrift"}>
      <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3">
        <Fact label="Föremål">{inscription.artefact}</Fact>
        <Fact label="Period">{inscription.period}</Fact>
        <Fact label="Material">{inscription.material}</Fact>
        <Fact label="Stil">{inscription.style}</Fact>
        <Fact label="Runristare">{inscription.carvers.join(", ") || null}</Fact>
        <Fact label="Finns kvar">{yesNo(inscription.extant, "Ja", "Nej, försvunnen")}</Fact>
        <Fact label="Ursprunglig plats">{yesNo(inscription.original_place, "Ja", "Nej")}</Fact>
      </dl>
      {inscription.placement && <p>{inscription.placement}</p>}
      {inscription.texts.map((text, index) => (
        <div key={index} className="flex flex-col gap-3">
          {text.reading && (
            <div className="flex flex-col gap-1">
              <span className="text-text-muted">Runtext</span>
              <p>{text.reading}</p>
            </div>
          )}
          {text.interpretations.map((entry, entryIndex) => (
            <div key={entryIndex} className="flex flex-col gap-1">
              <span className="text-text-muted">{entry.language ? `Tolkning, ${entry.language.toLowerCase()}` : "Tolkning"}</span>
              <p>{entry.text}</p>
            </div>
          ))}
          {text.translations.map((entry, entryIndex) => (
            <div key={entryIndex} className="flex flex-col gap-1">
              <span className="text-text-muted">{entry.language ? `Översättning, ${entry.language.toLowerCase()}` : "Översättning"}</span>
              <p>{entry.text}</p>
            </div>
          ))}
        </div>
      ))}
      {inscription.notes.map((note, index) => <p key={index}>{note}</p>)}
      <RuneImages inscription={inscription} />
    </Section>
  )
}

/**
 * Ristningens bilder sida för sida, som sockenfotona: Runor ger alla på en
 * gång (Sigurdsristningen har 214), så backenden delar upp dem.
 */
function RuneImages({ inscription }: { inscription: RuneInscription }) {
  const [images, setImages] = useState<RuneImage[]>(inscription.images.images)
  const [page, setPage] = useState(inscription.images.page)
  const [pending, setPending] = useState<null | "more" | { error: string }>(null)
  const [open, setOpen] = useState<number | null>(null)
  const { pages, count } = inscription.images
  if (count === 0) return null

  const more = () => {
    setPending("more")
    getRuneImages(inscription.id, page + 1)
      .then((result) => {
        setImages((current) => {
          const seen = new Set(current.map((image) => image.image))
          return [...current, ...result.images.filter((image) => !seen.has(image.image))]
        })
        setPage(result.page)
        setPending(null)
      })
      .catch((error: unknown) => setPending({ error: error instanceof Error ? error.message : "Bilderna kunde inte hämtas." }))
  }

  return (
    <>
      <p className="text-text-muted">{count === 1 ? "1 bild" : `${count} bilder`} · Riksantikvarieämbetet</p>
        <ul className="flex flex-col">
          {images.map((image, index) => (
            <li key={image.image} className="border-b border-border last:border-b-0">
              {/* Samma rader som sockenfotona: bakgrundston vid hover, bilden zoomar. */}
              <button
                type="button"
                onClick={() => setOpen(index)}
                className="group flex w-full items-center gap-4 px-2 py-3 text-left transition-colors duration-200 hover:bg-surface-2"
              >
                <span className="block w-24 shrink-0 overflow-hidden bg-surface-2 sm:w-32">
                  {/* eslint-disable-next-line @next/next/no-img-element -- extern bild från RAÄ */}
                  <img
                    src={image.thumbnail}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="block aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </span>
                <span className="text-sm text-text">{image.description ?? inscription.signum}</span>
              </button>
            </li>
          ))}
        </ul>
      {typeof pending === "object" && pending !== null && <p className="text-danger">{pending.error}</p>}
      {page < pages && (
        <div className="flex items-center gap-3">
          <Button type="button" variant="secondary" size="sm" disabled={pending === "more"} onClick={more}>
            Visa fler
          </Button>
          {pending === "more" && <Loading />}
        </div>
      )}
      {open !== null && (
        <Lightbox
          external
          images={images.map((image) => image.image)}
          index={open}
          onClose={() => setOpen(null)}
          onNavigate={setOpen}
          captions={images.map((image) => (
            <div key={image.image} className="flex flex-col gap-0.5">
              <span className="font-display text-xl font-semibold">{image.description ?? inscription.signum}</span>
              <span className="text-sm text-white/75">
                {[image.byline, "Riksantikvarieämbetet"].filter(Boolean).join(" · ")}
              </span>
            </div>
          ))}
        />
      )}
    </>
  )
}

/** Herrgården ur Wikidata: kort beskrivning, uppgifter, bild och länkar. */
function ManorFactList({ name, manor }: { name: string | null; manor: ManorFacts }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      {manor.summary && <p>{manor.summary[0].toUpperCase() + manor.summary.slice(1)}</p>}
      <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3">
        <Fact label="Typ">{manor.types.join(", ") || null}</Fact>
        <Fact label="Grundad">{manor.inception}</Fact>
      </dl>
      {manor.image && (
        <>
          {/* Samma bildknapp som sockenfotona: bilden zoomar vid hover. */}
          <button type="button" onClick={() => setOpen(true)} className="group block w-full overflow-hidden bg-surface-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- extern bild från Wikimedia Commons */}
            <img
              src={manor.image}
              alt={name ?? ""}
              loading="lazy"
              decoding="async"
              className="block aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </button>
          {open && (
            <Lightbox
              external
              images={[manor.image]}
              index={0}
              onClose={() => setOpen(false)}
              onNavigate={() => undefined}
              captions={[
                <div key="manor" className="flex flex-col gap-0.5">
                  <span className="font-display text-xl font-semibold">{name ?? "Herrgård"}</span>
                  <span className="text-sm text-white/75">Wikimedia Commons</span>
                </div>,
              ]}
            />
          )}
        </>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {manor.article && (
          <a href={manor.article} target="_blank" rel="noreferrer" className="text-sm text-link hover:text-link-hover">
            Artikeln på Wikipedia
          </a>
        )}
        <a href={manor.wikidata} target="_blank" rel="noreferrer" className="text-sm text-link hover:text-link-hover">
          Wikidata
        </a>
      </div>
    </>
  )
}

// En rubrik med ett enda kort svar ("Takform: Sadeltak - Valmat",
// "Skadestatus: Okänd") är en uppgift, inte en text.
const SHORT_TEXT = 60

function isFact(section: HeritageSiteSection) {
  return section.type !== null && section.paragraphs.length === 1 && section.paragraphs[0].length <= SHORT_TEXT
}

function SiteTexts({ sections }: { sections: HeritageSiteSection[] }) {
  const facts = sections.filter(isFact)
  const texts = sections.filter((section) => !isFact(section))
  return (
    <>
      {facts.length > 0 && (
        <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3">
          {facts.map((section) => <Fact key={section.type} label={section.type!}>{section.paragraphs[0]}</Fact>)}
        </dl>
      )}
      {texts.map((section, index) => {
        const paragraphs = (
          <div className="flex flex-col gap-2">
            {section.paragraphs.map((paragraph, paragraphIndex) => <p key={paragraphIndex}>{paragraph}</p>)}
          </div>
        )
        return section.type
          ? <Section key={section.type} title={section.type}>{paragraphs}</Section>
          : <div key={index}>{paragraphs}</div>
      })}
    </>
  )
}

export function SiteDetails({ id }: { id: string }) {
  const state = useDetail(id, getHeritageSite)
  return (
    <Status state={state}>
      {(site: HeritageSiteDetail) => (
        <div className="flex flex-col gap-6 text-sm text-text">
          <p className="text-text-muted">{siteKind(site)}</p>
          {site.manor && <ManorFactList name={site.name} manor={site.manor} />}
          {site.legends && <Legends legends={site.legends} />}
          {site.church && <ChurchFactList church={site.church} />}
          {site.church_error && <p className="text-danger">Svenska kyrkans uppgifter kunde inte hämtas: {site.church_error}</p>}
          {site.kind === "church" && <SiteTexts sections={site.description} />}
          {site.raa && (
            <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-3">
              <Fact label="RAÄ-nummer">{site.raa.raa_number}</Fact>
              <Fact label="Lämningsnummer">{site.raa.number}</Fact>
              <Fact label="Typ">{site.raa.type}</Fact>
              <Fact label="Bedömning">{site.raa.assessment}</Fact>
              <Fact label="Status">{site.raa.status}</Fact>
              <Fact label="Senast i fält">{site.raa.field_date}</Fact>
            </dl>
          )}
          {site.raa_error && <p className="text-danger">RAÄ:s uppgifter kunde inte hämtas: {site.raa_error}</p>}
          {site.runes && site.runes.length > 0 && <RuneInscriptions inscriptions={site.runes} />}
          {site.runes_error && <p className="text-danger">Runor kunde inte nås: {site.runes_error}</p>}
          {site.remain && <SiteTexts sections={site.remain} />}
          {site.remain_error && <p className="text-danger">Fornlämningsregistrets uppgifter kunde inte hämtas: {site.remain_error}</p>}
          {site.kind !== "church" && <SiteTexts sections={site.description} />}
        </div>
      )}
    </Status>
  )
}
