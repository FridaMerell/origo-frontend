import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { getTempusObservationItem } from "@/app/lib/dal/tempus/observations"
import { getTempusRecordingItem } from "@/app/lib/dal/tempus/recordings"
import { getTempusSpeciesItems } from "@/app/lib/dal/tempus/species"
import { formatDate } from "@/app/lib/formatters"
import { RecordingPlate } from "../recording-plate"
import { recordingFileName } from "../recording-name"
import { RecordingEditor } from "./recording-editor"

type PageProps = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const recording = await getTempusRecordingItem(id)
  const name = recording?.species_detail?.swedish_name
  return name
    ? { title: `${name} | Ljudklipp`, description: `Ljudklipp av ${name}.` }
    : { title: "Ljudklipp | Tempus", description: "Ett ljudklipp i Tempus." }
}

export default async function RecordingDetailPage({ params }: PageProps) {
  const { id } = await params
  const recording = await getTempusRecordingItem(id)
  if (!recording) notFound()

  const [species, observation] = await Promise.all([
    recording.species ? getTempusSpeciesItems([recording.species]).then((items) => items[0] ?? null) : null,
    recording.observation ? getTempusObservationItem(recording.observation) : null,
  ])
  const name = species ? species.swedish_name || species.scientific_name : recording.species_detail?.swedish_name || null
  const uploadedAt = new Date(recording.created_at)

  return (
    <div className="container mx-auto max-w-4xl py-5 max-sm:px-3 sm:py-7">
      <Link
        href="/ljud"
        className="mb-3 flex w-fit font-display text-xs italic text-text-muted no-underline hover:text-accent"
      >
        ← Till ljudklipp
      </Link>

      <article className="rounded-card border border-border bg-surface text-text shadow-card">
        <header className="border-b border-border px-4 py-4 sm:px-5">
          <h1 className={`font-display text-xl font-medium italic ${name ? "" : "text-text-muted"}`}>
            {name ?? "Oidentifierat klipp"}
          </h1>
          {species && species.scientific_name !== name ? (
            <p className="font-display text-sm italic text-text-muted">{species.scientific_name}</p>
          ) : null}
          <p className="mt-1 truncate text-xs text-text-muted">
            {recordingFileName(recording.url)}
            {Number.isNaN(uploadedAt.getTime()) ? "" : `, uppladdat ${formatDate(uploadedAt)}`}
          </p>
        </header>

        <section className="px-4 pt-4 sm:px-5">
          <RecordingPlate id={recording.id} url={recording.url} />
        </section>

        <RecordingEditor
          recording={recording}
          observation={observation ? { id: observation.id, observedAt: observation.observed_at } : null}
        />
      </article>
    </div>
  )
}
