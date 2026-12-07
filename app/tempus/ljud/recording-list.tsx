"use client"

import { useState } from "react"
import Link from "next/link"
import { LinkButton } from "@/app/components/ui/Button"
import { Pager } from "@/app/components/ui/Pager"
import { Choices, FilterMenu } from "@/app/tempus/observationer/observation-filter"
import type { Page } from "@/app/lib/dal/pagination"
import { formatUserName } from "@/app/lib/format-user-name"
import { formatDate } from "@/app/lib/formatters"
import { usePaginatedList } from "@/app/lib/use-paginated-list"
import { loadRecordingsPage, type RecordingRow } from "@/app/tempus/_actions/recordings"
import { recordingFileName } from "./recording-name"

type Selection = "alla" | "oidentifierade" | "identifierade"

const TABS: Array<{ id: Selection; label: string }> = [
  { id: "alla", label: "Alla klipp" },
  { id: "oidentifierade", label: "Oidentifierade" },
  { id: "identifierade", label: "Identifierade" },
]

type Owner = "alla" | "mina"

const OWNERS: Array<{ id: Owner; label: string }> = [
  { id: "alla", label: "Alla personer" },
  { id: "mina", label: "Mina klipp" },
]

const EMPTY: Record<Selection, string> = {
  alla: "Inga klipp.",
  oidentifierade: "Inga oidentifierade klipp.",
  identifierade: "Inga identifierade klipp.",
}

// The /observationer register: same cells, same sizes, plus the person who uploaded the clip.
const COLUMNS = "sm:grid-cols-[2.75rem_minmax(0,1.6fr)_minmax(0,1fr)_9rem_minmax(0,1fr)_6rem]"
const ROW_CELL = "flex min-w-0 flex-col justify-center gap-0.5 border-r border-border py-2.5 text-sm italic"
const HEAD_CELL = "flex h-8 items-center border-b border-r border-border"

function shortDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : formatDate(date)
}

type Shown = { results: RecordingRow[]; count: number; totalPages: number }

/**
 * Every user's clips as a register sheet. The first page comes rendered from the
 * server; selection and pages are the page's own state, not part of the address.
 */
export function RecordingList({ initial, pageSize }: { initial: Page<RecordingRow>; pageSize: number }) {
  const [selection, setSelection] = useState<Selection>("alla")
  const [owner, setOwner] = useState<Owner>("alla")
  // Nothing is fetched in the browser until the user changes something; until then the server's page is shown.
  const [touched, setTouched] = useState(false)
  const identified = selection === "alla" ? null : selection === "identifierade"
  const mine = owner === "mina"
  const list = usePaginatedList({
    paramsKey: `${selection}-${owner}`,
    pageSize,
    enabled: touched,
    load: (page, size) => loadRecordingsPage({ page, pageSize: size, identified, mine }),
  })

  // While the next page loads the hook answers an empty page; keep the last loaded one in view meanwhile.
  // A loaded result keeps its identity between renders.
  const [settled, setSettled] = useState<Shown>(() => ({
    results: initial.results,
    count: initial.count,
    totalPages: Math.max(1, Math.ceil(initial.count / (initial.pageSize ?? pageSize))),
  }))
  if (touched && !list.loading && settled.results !== list.results) {
    setSettled({ results: list.results, count: list.count, totalPages: list.totalPages })
  }
  const shown = touched && !list.loading ? list : settled
  const page = touched ? list.page : 1
  const loading = touched && list.loading

  const selectionMenu = (
    <FilterMenu
      label="Alla klipp"
      value={selection === "alla" ? null : TABS.find((tab) => tab.id === selection)?.label ?? null}
      alignRight
      triggerClassName="text-[9px]"
    >
      {(close) => (
        <Choices
          value={selection}
          options={TABS.map((tab) => ({ value: tab.id, label: tab.label }))}
          onChoose={(next) => {
            close()
            setTouched(true)
            setSelection(next as Selection)
          }}
        />
      )}
    </FilterMenu>
  )

  const ownerMenu = (
    <FilterMenu
      label="Alla personer"
      value={owner === "alla" ? null : OWNERS.find((item) => item.id === owner)?.label ?? null}
      alignRight
      triggerClassName="text-[9px]"
    >
      {(close) => (
        <Choices
          value={owner}
          options={OWNERS.map((item) => ({ value: item.id, label: item.label }))}
          onChoose={(next) => {
            close()
            setTouched(true)
            setOwner(next as Owner)
          }}
        />
      )}
    </FilterMenu>
  )

  return (
    <div className="container mx-auto py-5 max-sm:px-3 sm:py-7">
      <article className="rounded-card border border-border bg-surface text-text shadow-card">
        <header className="px-4 pt-3 sm:px-5">
          <div className="flex items-center justify-between border-b border-border pb-1.5 font-display text-[9px] italic text-text-faint">
            <span>Ljudklipp</span>
            <span className="flex items-center gap-4">
              <span>{shown.count} klipp</span>
              {ownerMenu}
              {selectionMenu}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 py-3">
            <h1 className="font-display text-2xl font-medium italic tracking-wide sm:text-3xl">{mine ? "Mina ljudklipp" : "Ljudklipp"}</h1>
            <LinkButton href="/ljud/ny" variant="paper-bordered" rounded="rounded-none" className="w-fit shrink-0 text-sm no-underline">
              Ladda upp ljudfiler
            </LinkButton>
          </div>
        </header>

        <section className="px-4 pb-4 sm:px-5 sm:pb-5">
          <div className={`hidden border-l border-t border-border font-display text-[9px] italic text-text-muted sm:grid ${COLUMNS}`}>
            <span className={`${HEAD_CELL} justify-center px-1`}>Nr</span>
            <span className={`${HEAD_CELL} px-3`}>Artens namn</span>
            <span className={`${HEAD_CELL} px-3`}>Person</span>
            <span className={`${HEAD_CELL} px-3`}>Uppladdat</span>
            <span className={`${HEAD_CELL} px-3`}>Fil</span>
            <span className={`${HEAD_CELL} justify-center px-1`}>Observation</span>
          </div>

          {touched && list.error ? (
            <p role="alert" className="border-x border-b border-t border-border px-3 py-6 text-center font-display text-sm italic text-danger sm:border-t-0">{list.error}</p>
          ) : shown.results.length === 0 ? (
            <p className="border-x border-b border-t border-border px-3 py-12 text-center font-display text-sm italic text-text-muted sm:border-t-0">{EMPTY[selection]}</p>
          ) : (
            <ol aria-busy={loading} className={`border-l border-t border-border transition-opacity sm:border-t-0 ${loading ? "opacity-50" : ""}`}>
              {shown.results.map((recording, index) => {
                const name = recording.speciesName ?? "Oidentifierad"
                const person = formatUserName(recording)
                return (
                  <li key={recording.id}>
                    <Link
                      href={`/ljud/${recording.id}`}
                      aria-label={`Visa ljudklipp ${name}`}
                      className={`grid min-h-12 grid-cols-[2rem_minmax(0,1fr)] border-b border-border font-display text-text no-underline transition-colors hover:bg-accent-wash/20 ${COLUMNS}`}
                    >
                      <span className={`${ROW_CELL} row-span-2 items-center px-1 text-xs text-text-faint sm:row-span-1`}>
                        {(page - 1) * pageSize + index + 1}
                      </span>
                      <span className={`${ROW_CELL} px-3`}>
                        <span className={`truncate pr-0.5 ${recording.speciesName ? "" : "text-text-muted"}`}>{name}</span>
                        {recording.scientificName && recording.scientificName !== recording.speciesName ? (
                          <span className="truncate pr-0.5 text-xs text-text-muted">{recording.scientificName}</span>
                        ) : null}
                      </span>
                      <span className={`${ROW_CELL} hidden px-3 sm:flex`}>
                        <span className="truncate pr-0.5">{person}</span>
                      </span>
                      <span className={`${ROW_CELL} col-start-2 row-start-2 border-t px-3 text-text-muted sm:col-start-auto sm:row-start-auto sm:border-t-0 sm:text-text`}>
                        <span className="truncate pr-0.5">
                          {shortDate(recording.created_at)}
                          <span className="sm:hidden"> · {person}</span>
                        </span>
                      </span>
                      <span className={`${ROW_CELL} hidden px-3 sm:flex`}>
                        <span className="truncate pr-0.5">{recordingFileName(recording.url)}</span>
                      </span>
                      <span className={`${ROW_CELL} hidden items-center px-1 sm:flex`}>
                        {recording.observation ? "Ja" : <span className="text-text-faint">—</span>}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ol>
          )}

          {shown.totalPages > 1 ? (
            <Pager
              as="nav"
              ariaLabel="Ljudklipp, sidor"
              page={page}
              totalPages={shown.totalPages}
              onPageChange={(next) => {
                setTouched(true)
                list.setPage(next)
              }}
              disabled={loading}
              prevLabel="‹ Föregående"
              nextLabel="Nästa ›"
              className="mt-3 flex items-center justify-between font-display text-xs italic text-text-muted"
              buttonClassName="text-accent hover:text-accent-hover disabled:text-text-faint"
            />
          ) : null}
        </section>
      </article>
    </div>
  )
}
