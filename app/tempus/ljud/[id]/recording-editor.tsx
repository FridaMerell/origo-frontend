"use client"

import { useDeferredValue, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/app/components/ui/Button"
import { CurrentLocationButton } from "@/app/components/ui/CurrentLocationButton"
import { useToast } from "@/app/components/ui/ToastProvider"
import { useConfirmDialog } from "@/app/components/ui/useConfirmDialog"
import type { TempusRecording } from "@/app/lib/dal"
import { formatDate } from "@/app/lib/formatters"
import { parseLatLon } from "@/app/lib/geo"
import {
  createObservationFromRecording,
  deleteRecording,
  setRecordingObservation,
  setRecordingSpecies,
} from "@/app/tempus/_actions/recordings"
import { useObservationLocale } from "@/app/tempus/locale-match"
import { ObservationSpeciesSearch } from "@/app/tempus/observationer/observation-species-search"
import { toDateTimeLocal } from "@/app/tempus/observationer/observation-photos"
import { useSpeciesPage } from "@/app/tempus/ui/use-species-page"

// The field look of the observation editor (observationer/[id]/observation-editor.tsx).
const FIELD = "mt-0.5 h-8 rounded-none border border-field-border bg-surface-raised px-2.5 font-body text-xs not-italic text-text placeholder:text-text-faint focus:border-accent focus:outline-none"
const LABEL = "flex flex-col border-b border-border px-3 py-2 font-display text-[9px] italic text-text-faint sm:px-4"
const QUIET = "font-display text-xs italic text-text-muted underline underline-offset-4 hover:text-text disabled:opacity-50"
const SECTION_TITLE = "font-display text-sm font-medium italic"

/** The clip's species, its observation and its removal. */
export function RecordingEditor({
  recording,
  observation,
}: {
  recording: TempusRecording
  observation: { id: string; observedAt: string } | null
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const { requestConfirm, dialog } = useConfirmDialog()
  const { toast } = useToast()

  const run = (action: () => Promise<{ error?: string }>, after?: () => void) => {
    setError(null)
    startTransition(async () => {
      const result = await action()
      if (result.error) {
        setError(result.error)
        return
      }
      if (after) after()
      else router.refresh()
    })
  }

  const remove = () =>
    requestConfirm({
      title: "Ta bort klippet",
      message: "Ta bort ljudklippet och ljudfilen? Det går inte att ångra. En kopplad observation finns kvar.",
      confirmLabel: "Ta bort",
      destructive: true,
      onConfirm: () => {
        setError(null)
        startTransition(async () => {
          const result = await deleteRecording(recording.id)
          // The clip is gone even when its file could not be removed; leave its page and keep the explanation.
          if (result.error && !result.deleted) {
            setError(result.error)
            return
          }
          if (result.error) toast({ title: "Ljudfilen ligger kvar", description: result.error, variant: "error" })
          router.push("/ljud")
        })
      },
    })

  return (
    <>
      <section className="px-4 py-3 sm:px-5">
        <h2 className={SECTION_TITLE}>Art</h2>
        {observation ? (
          <p className="mt-1 font-display text-xs italic text-text-muted">Arten ändras på observationen.</p>
        ) : (
          <SpeciesChooser
            hasSpecies={Boolean(recording.species)}
            pending={pending}
            onPick={(id) => run(() => setRecordingSpecies(recording.id, id))}
            onClear={() => run(() => setRecordingSpecies(recording.id, null))}
          />
        )}
      </section>

      <section className="border-t border-border px-4 py-3 sm:px-5">
        <h2 className={SECTION_TITLE}>Observation</h2>
        {observation ? (
          <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <Link
              href={`/observationer/${observation.id}`}
              className="font-display text-sm italic text-accent underline decoration-accent/40 underline-offset-4 hover:text-accent-hover"
            >
              Observation {formatDate(new Date(observation.observedAt))}
            </Link>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => setRecordingObservation(recording.id, null))}
              className={QUIET}
            >
              Ta bort kopplingen
            </button>
          </div>
        ) : recording.species ? (
          <ObservationForm
            key={recording.species}
            defaultTime={recording.created_at}
            pending={pending}
            onSubmit={(input) => run(() => createObservationFromRecording(recording.id, input))}
            onError={setError}
          />
        ) : (
          <p className="mt-1 font-display text-xs italic text-text-muted">Välj en art för att kunna skapa en observation.</p>
        )}
      </section>

      {error ? <p className="border-t border-border bg-danger-wash px-4 py-2 text-xs text-danger sm:px-5" role="alert">{error}</p> : null}

      <footer className="border-t border-border px-4 py-3 sm:px-5">
        <button type="button" onClick={remove} disabled={pending} className={`${QUIET} hover:text-danger`}>
          Ta bort klippet
        </button>
      </footer>
      {dialog}
    </>
  )
}

function SpeciesChooser({
  hasSpecies,
  pending,
  onPick,
  onClear,
}: {
  hasSpecies: boolean
  pending: boolean
  onPick: (speciesId: string) => void
  onClear: () => void
}) {
  const [query, setQuery] = useState("")
  const deferredQuery = useDeferredValue(query)
  const { results, loading, error, page, setPage, totalPages } = useSpeciesPage({
    search: deferredQuery,
    enabled: deferredQuery.trim().length >= 2,
  })
  return (
    // The search is a row of a bordered form (border-x border-b); the top border closes the box.
    <div className="mt-2 border-t border-border">
      <ObservationSpeciesSearch
        label={hasSpecies ? "Byt art" : "Vilken art hörs?"}
        query={query}
        onQueryChange={setQuery}
        showResults={query.trim().length >= 2}
        matches={results}
        loading={loading}
        page={page}
        onPageChange={setPage}
        totalPages={totalPages}
        onAdd={(item) => {
          setQuery("")
          onPick(item.id)
        }}
      />
      {error ? <p className="mt-1 text-xs text-danger" role="alert">{error}</p> : null}
      {hasSpecies ? (
        <button type="button" disabled={pending} onClick={onClear} className={`${QUIET} mt-2`}>
          Ta bort arten
        </button>
      ) : null}
    </div>
  )
}

function ObservationForm({
  defaultTime,
  pending,
  onSubmit,
  onError,
}: {
  defaultTime: string
  pending: boolean
  onSubmit: (input: Parameters<typeof createObservationFromRecording>[1]) => void
  onError: (message: string) => void
}) {
  const [observedAt, setObservedAt] = useState(() => toDateTimeLocal(new Date(defaultTime)))
  const [lat, setLat] = useState("")
  const [lon, setLon] = useState("")
  const [localeChoice, setLocaleChoice] = useState<string | null>(null)
  const { locales, localeId, outside } = useObservationLocale(lat, lon, localeChoice)
  const [count, setCount] = useState("")
  const [notes, setNotes] = useState("")

  const submit = () => {
    if (!observedAt) return onError("Ange en tidpunkt.")
    if (count.trim() && !/^\d+$/.test(count.trim())) return onError("Antal måste vara ett heltal.")
    const coords = parseLatLon(lat, lon)
    if ("error" in coords) return onError(coords.error)
    onSubmit({
      observed_at: new Date(observedAt).toISOString(),
      ...(coords.lat !== null && coords.lon !== null
        ? { location: { type: "Point" as const, coordinates: [coords.lon, coords.lat] as [number, number] } }
        : {}),
      // An explicit "Ingen plats" is sent as null; left alone, the backend derives the place from the position.
      ...(localeId ? { locale: Number(localeId) } : localeChoice === "" ? { locale: null } : {}),
      checklist_items: [],
      count: count.trim() ? Number(count.trim()) : null,
      life_stage: null,
      notes: notes.trim(),
    })
  }

  return (
    <div className="mt-2 border-l border-r border-t border-border">
      <div className="grid sm:grid-cols-2">
        <label className={`${LABEL} sm:border-r`}>
          Tidpunkt
          <input type="datetime-local" value={observedAt} onChange={(event) => setObservedAt(event.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          Antal
          <input inputMode="numeric" value={count} onChange={(event) => setCount(event.target.value)} className={FIELD} />
        </label>
        <div className="border-b border-border px-3 py-2 sm:col-span-2 sm:px-4">
          <p className="font-display text-[9px] italic text-text-faint">Position</p>
          <div className="mt-0.5 flex flex-wrap items-start gap-3">
            <label className="min-w-0 flex-1 basis-32">
              <span className="sr-only">Latitud</span>
              <input inputMode="decimal" value={lat} onChange={(event) => setLat(event.target.value)} placeholder="Latitud" className={`${FIELD} mt-0 w-full`} />
            </label>
            <label className="min-w-0 flex-1 basis-32">
              <span className="sr-only">Longitud</span>
              <input inputMode="decimal" value={lon} onChange={(event) => setLon(event.target.value)} placeholder="Longitud" className={`${FIELD} mt-0 w-full`} />
            </label>
            <CurrentLocationButton
              label="Min position"
              size="sm"
              variant="paper-bordered"
              className="h-8 rounded-none text-xs"
              onLocate={({ latitude, longitude }) => {
                setLat(latitude.toFixed(6))
                setLon(longitude.toFixed(6))
              }}
            />
          </div>
        </div>
        <label className={`${LABEL} sm:col-span-2`}>
          Plats
          <select value={localeId} onChange={(event) => setLocaleChoice(event.target.value)} className={FIELD}>
            <option value="">Ingen plats</option>
            {locales.map((locale) => <option key={locale.id} value={locale.id}>{locale.name}</option>)}
          </select>
          {outside ? (
            <span className="mt-1 font-body text-xs not-italic text-text-muted">
              Positionen ligger utanför platsen, men observationen räknas till den.
            </span>
          ) : null}
        </label>
        <label className={`${LABEL} sm:col-span-2`}>
          Anteckning
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={2}
            className="mt-0.5 min-h-14 resize-y rounded-none border border-field-border bg-surface-raised px-2.5 py-1.5 font-body text-xs not-italic leading-5 text-text focus:border-accent focus:outline-none"
          />
        </label>
      </div>
      <div className="border-b border-border px-3 py-2.5 sm:px-4">
        <Button type="button" variant="paper-bordered" size="sm" className="rounded-none" onClick={submit} disabled={pending}>
          {pending ? "Sparar…" : "Skapa observationen"}
        </Button>
      </div>
    </div>
  )
}
