"use client"

import { useRef, useState } from "react"
import { loadChecklistRegisterPage, type ChecklistRegisterOrdering } from "@/app/tempus/_actions/checklists"
import { loadSpeciesDetail, loadSpeciesItems, type SpeciesDetail } from "@/app/tempus/_actions/species"
import type { TempusChecklistRegisterRow, TempusSpecies } from "@/app/lib/dal"
import QuickObservation, { type QuickObservationHandle } from "@/app/tempus/observationer/quick-observation"
import { ChecklistSearchHeader } from "./checklist-search-header"
import { ChecklistRowList } from "./checklist-row-list"
import { SpeciesDetailDialog } from "./species-detail-dialog"

export type RegisterRow = {
  id: string
  sequence: number
  species: string
  notes: string
  commonName: string
  scientificName: string | null
  taxonId: string | number | null
  isObserved: boolean
  observationId?: string
  speciesDetails: TempusSpecies | null
  checklistNames: string[]
}

type RegisterPage = {
  rows: RegisterRow[]
  count: number
  hasPrevious: boolean
  hasNext: boolean
}

function pageCacheKey(page: number, search: string, ordering: ChecklistRegisterOrdering | null) {
  return `${ordering ?? ""}:${page}:${search.trim().toLocaleLowerCase("sv")}`
}

export default function ChecklistRegister({
  rows,
  checklistId,
  checklistName,
  checklistClosed,
  initialQuery = "",
  initialOrdering = null,
  initialPage = 1,
  initialCount,
  initialHasPrevious = false,
  initialHasNext = false,
}: {
  rows: RegisterRow[]
  checklistId: string
  checklistName: string
  checklistClosed: boolean
  initialQuery?: string
  initialOrdering?: ChecklistRegisterOrdering | null
  initialPage?: number
  initialCount: number
  initialHasPrevious?: boolean
  initialHasNext?: boolean
}) {
  const requestSequence = useRef(0)
  const lastQuery = useRef(initialQuery)
  const [ordering, setOrdering] = useState(initialOrdering)
  const pageCache = useRef(new Map<string, RegisterPage>([
    [pageCacheKey(initialPage, initialQuery, initialOrdering), {
      rows,
      count: initialCount,
      hasPrevious: initialHasPrevious,
      hasNext: initialHasNext,
    }],
  ]))
  const [visibleRows, setVisibleRows] = useState(rows)
  const [resultPage, setResultPage] = useState(initialPage)
  const [resultCount, setResultCount] = useState(initialCount)
  const [hasPrevious, setHasPrevious] = useState(initialHasPrevious)
  const [hasNext, setHasNext] = useState(initialHasNext)
  const [searchLoading, setSearchLoading] = useState(false)
  const quickObservation = useRef<QuickObservationHandle>(null)
  const [selectedRow, setSelectedRow] = useState<RegisterRow | null>(null)
  const [selectedData, setSelectedData] = useState<SpeciesDetail | null>(null)
  const [loadingCard, setLoadingCard] = useState(false)
  const [cardError, setCardError] = useState<string | null>(null)

  const mapRows = (items: TempusChecklistRegisterRow[]): RegisterRow[] =>
    items.map((row) => ({
      id: row.id,
      sequence: row.sequence,
      species: row.species_id,
      notes: row.notes || "",
      commonName: row.swedish_name || row.scientific_name || "Okänd art",
      scientificName: row.scientific_name || null,
      taxonId: row.dyntaxa_taxon_id,
      isObserved: row.is_observed,
      observationId: row.latest_observation_id ?? undefined,
      speciesDetails: null,
      checklistNames: [checklistName],
    }))

  const replaceUrl = (page: number, search: string, nextOrdering: ChecklistRegisterOrdering | null) => {
    const next = new URLSearchParams()
    if (search) next.set("search", search)
    if (nextOrdering) next.set("ordering", nextOrdering)
    if (page > 1) next.set("page", String(page))
    const queryString = next.toString()
    window.history.replaceState(null, "", queryString ? `?${queryString}` : window.location.pathname)
  }

  const loadPage = async (page: number, search: string, nextOrdering: ChecklistRegisterOrdering | null = ordering) => {
    const requestId = ++requestSequence.current
    const cacheKey = pageCacheKey(page, search, nextOrdering)
    const cached = pageCache.current.get(cacheKey)
    if (cached) {
      setVisibleRows(cached.rows)
      setResultPage(page)
      setResultCount(cached.count)
      setHasPrevious(cached.hasPrevious)
      setHasNext(cached.hasNext)
      setOrdering(nextOrdering)
      replaceUrl(page, search, nextOrdering)
      return
    }

    setSearchLoading(true)
    try {
      const result = await loadChecklistRegisterPage({ checklistId, page, search, ordering: nextOrdering })
      if (requestId !== requestSequence.current) return
      const nextPage = {
        rows: mapRows(result.results),
        count: result.count,
        hasPrevious: Boolean(result.previous),
        hasNext: Boolean(result.next),
      }
      pageCache.current.set(cacheKey, nextPage)
      setVisibleRows(nextPage.rows)
      setResultPage(page)
      setResultCount(nextPage.count)
      setHasPrevious(nextPage.hasPrevious)
      setHasNext(nextPage.hasNext)
      setOrdering(nextOrdering)

      replaceUrl(page, search, nextOrdering)
    } finally {
      if (requestId === requestSequence.current) setSearchLoading(false)
    }
  }

  const handleSearch = (search: string) => {
    lastQuery.current = search
    void loadPage(1, search)
  }

  // Löpnummer → sedda först → osedda först → löpnummer.
  const cycleOrdering = () => {
    const next: ChecklistRegisterOrdering | null =
      ordering === null ? "observed" : ordering === "observed" ? "unobserved" : null
    void loadPage(1, lastQuery.current, next)
  }

  const closeDialog = () => {
    setSelectedRow(null)
    setSelectedData(null)
    setCardError(null)
  }

  const selectRow = (row: RegisterRow) => {
    setSelectedRow(row)
    setSelectedData(null)
    setCardError(null)
    setLoadingCard(true)
    void loadSpeciesDetail(row.species, row.observationId)
      .then((detail) => {
        if (!detail) throw new Error("Kunde inte hämta arten.")
        setSelectedData(detail)
      })
      .catch(() => setCardError("Kunde inte hämta uppgifterna. Försök igen."))
      .finally(() => setLoadingCard(false))
  }

  // Checklistraden saknar artens livsstadier, så arten hämtas innan dialogen öppnas –
  // samma uppgifter som när arten söks fram i dialogen.
  const checkRow = (row: RegisterRow) => {
    if (!row.species) return
    void loadSpeciesItems([row.species])
      .then((items) => items[0]?.stages ?? [])
      .catch(() => [])
      .then((stages) => quickObservation.current?.open({
        species: {
          id: row.species,
          label: row.commonName,
          scientific: row.scientificName ?? "",
          stages,
        },
        // En stängd checklista (slutdatum passerat) går inte att registrera mot.
        checklistItem: checklistClosed ? undefined : { id: row.id, checklistId, name: checklistName },
      }))
  }

  return (
    <>
      <ChecklistSearchHeader
        initialQuery={initialQuery}
        onSearch={handleSearch}
        ordering={ordering}
        onCycleOrdering={cycleOrdering}
      />

      <ChecklistRowList
        rows={visibleRows}
        searchLoading={searchLoading}
        resultPage={resultPage}
        resultCount={resultCount}
        hasPrevious={hasPrevious}
        hasNext={hasNext}
        onSelectRow={selectRow}
        onCheckRow={checkRow}
        onChangePage={(page) => void loadPage(page, lastQuery.current)}
      />

      {selectedRow ? (
        <SpeciesDetailDialog
          row={selectedRow}
          data={selectedData}
          loading={loadingCard}
          error={cardError}
          onClose={closeDialog}
        />
      ) : null}

      <QuickObservation
        ref={quickObservation}
        hideTrigger
        onSaved={(checklistItemIds, observationId) => {
          const observedIds = new Set(checklistItemIds)
          const updateRows = (current: RegisterRow[]) => current.map((row) =>
            observedIds.has(row.id)
              ? { ...row, isObserved: true, observationId: observationId ?? row.observationId }
              : row,
          )
          // Sorterade sidor stämmer inte längre när en art blivit sedd; bara den som
          // visas behålls, så att raden inte hoppar bort medan man tittar på den.
          const visibleKey = pageCacheKey(resultPage, lastQuery.current, ordering)
          for (const [cacheKey, cached] of pageCache.current) {
            if (!cacheKey.startsWith(":") && cacheKey !== visibleKey) {
              pageCache.current.delete(cacheKey)
              continue
            }
            pageCache.current.set(cacheKey, { ...cached, rows: updateRows(cached.rows) })
          }
          setVisibleRows((current) => updateRows(current))
        }}
      />
    </>
  )
}
