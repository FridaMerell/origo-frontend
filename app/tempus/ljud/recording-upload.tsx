"use client"

import { useRef, useState } from "react"
import { createRecording } from "@/app/tempus/_actions/recordings"

export type UploadStatus = { name: string; state: "waiting" | "uploading" | "done" | "failed"; message?: string }

async function uploadErrorDetail(response: Response) {
  const body = (await response.json().catch(() => null)) as { error?: unknown } | null
  return typeof body?.error === "string" ? body.error : `status ${response.status}`
}

/** Uploads one file to the user's recordings folder in R2 and registers it. Returns an error message, or null. */
async function uploadRecording(file: File): Promise<string | null> {
  const body = new FormData()
  body.set("folder", "tempus-recordings")
  body.append("file", file)
  let response: Response
  try {
    response = await fetch("/api/upload", { method: "POST", body })
  } catch {
    return "Kunde inte laddas upp. Kontrollera anslutningen och försök igen."
  }
  if (!response.ok) return `Kunde inte laddas upp (${await uploadErrorDetail(response)}).`
  const uploaded = (await response.json().catch(() => null)) as { url?: unknown } | null
  if (typeof uploaded?.url !== "string") return "Laddades upp men svaret gick inte att läsa."
  const result = await createRecording(uploaded.url)
  return result.error ? `Laddades upp men kunde inte sparas: ${result.error}` : null
}

/** Uploads sound files one after the other, each with its own status; `onSaved` runs once when at least one was saved. */
export function useRecordingUpload(onSaved: () => void) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [statuses, setStatuses] = useState<UploadStatus[]>([])
  const busy = statuses.some((status) => status.state === "waiting" || status.state === "uploading")

  const update = (index: number, next: Partial<UploadStatus>) =>
    setStatuses((current) => current.map((status, at) => (at === index ? { ...status, ...next } : status)))

  const add = async (chosen: File[]) => {
    if (busy || chosen.length === 0) return
    const sounds = chosen.filter((file) => file.type.startsWith("audio/"))
    const skipped = chosen.filter((file) => !file.type.startsWith("audio/"))
    setStatuses([
      ...sounds.map((file): UploadStatus => ({ name: file.name, state: "waiting" })),
      ...skipped.map((file): UploadStatus => ({ name: file.name, state: "failed", message: "Inte en ljudfil." })),
    ])
    let saved = 0
    for (const [index, file] of sounds.entries()) {
      update(index, { state: "uploading" })
      const error = await uploadRecording(file)
      update(index, error ? { state: "failed", message: error } : { state: "done" })
      if (!error) saved += 1
    }
    if (saved > 0) onSaved()
  }

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept="audio/*"
      multiple
      onChange={(event) => {
        void add(Array.from(event.target.files ?? []))
        event.target.value = ""
      }}
      className="hidden"
    />
  )

  return { add, busy, statuses, choose: () => inputRef.current?.click(), input }
}
