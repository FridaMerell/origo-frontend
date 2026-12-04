"use client"

import { useState } from "react"
import { Button, LinkButton } from "@/app/components/ui/Button"
import { useRecordingUpload } from "../recording-upload"

const STATE_TEXT = { waiting: "Väntar", uploading: "Laddas upp…", done: "Sparad" } as const
const COLUMNS = "grid-cols-[2.25rem_minmax(0,1fr)_7rem] sm:grid-cols-[2.75rem_minmax(0,1.6fr)_minmax(0,1fr)]"

/** The upload sheet: choose sound files, each one is uploaded and listed with its status. */
export function RecordingUploadForm() {
  const [saved, setSaved] = useState(false)
  const upload = useRecordingUpload(() => setSaved(true))

  return (
    <div className="container mx-auto py-5 max-sm:px-3 sm:py-7">
      <article
        className="overflow-hidden rounded-card border border-border bg-surface text-text shadow-card"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          void upload.add(Array.from(event.dataTransfer.files))
        }}
      >
        <header className="px-4 pt-3 sm:px-5">
          <div className="flex items-center justify-between border-b border-border pb-1.5 font-display text-[9px] italic text-text-faint">
            <span>Ljudklipp</span>
            <span>Ladda upp</span>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 py-3">
            <h1 className="font-display text-2xl font-medium italic tracking-wide sm:text-3xl">Ladda upp ljudfiler</h1>
          </div>
        </header>

        <section className="px-4 pb-4 sm:px-5 sm:pb-5">
          <div className={`grid border-l border-t border-border font-display text-[9px] italic leading-tight text-text-muted ${COLUMNS}`}>
            <span className="border-b border-r border-border px-2 py-1.5 text-center">Nr</span>
            <span className="border-b border-r border-border px-3 py-1.5">Fil</span>
            <span className="border-b border-r border-border px-3 py-1.5">Status</span>
          </div>

          {upload.statuses.length === 0 ? (
            <p className="border-b border-l border-r border-border px-3 py-6 text-center font-display text-sm italic text-text-muted">
              Inga filer valda.
            </p>
          ) : (
            <ol className="border-l border-border" aria-live="polite">
              {upload.statuses.map((status, index) => (
                <li
                  key={`${status.name}-${index}`}
                  className={`grid min-h-12 border-b border-r border-border font-display ${COLUMNS}`}
                >
                  <span className="flex items-center justify-end border-r border-border px-2 py-2 text-[10px] italic tabular-nums text-text-faint">
                    {index + 1}
                  </span>
                  <span className="flex min-w-0 items-center border-r border-border px-3 py-2 text-sm italic text-text">
                    <span className="truncate">{status.name}</span>
                  </span>
                  <span className={`flex min-w-0 items-center px-3 py-2 text-xs italic ${status.state === "failed" ? "text-danger" : "text-text-muted"}`}>
                    <span className="min-w-0 break-words">{status.state === "failed" ? status.message : STATE_TEXT[status.state]}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button type="button" variant="paper-bordered" rounded="rounded-none" onClick={upload.choose} disabled={upload.busy}>
              {upload.busy ? "Laddar upp…" : "Välj ljudfiler"}
            </Button>
            {saved && !upload.busy ? (
              <LinkButton href="/ljud" variant="paper" rounded="rounded-none" className="no-underline">
                Till ljudklippen
              </LinkButton>
            ) : null}
            {upload.input}
          </div>
        </section>
      </article>
    </div>
  )
}
