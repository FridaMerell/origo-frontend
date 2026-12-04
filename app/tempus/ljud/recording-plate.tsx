"use client"

import { useEffect, useState } from "react"
import { fileProxyUrl } from "@/app/lib/files"
import { ownRecording, Plate } from "@/app/tempus/ui/sound-plate"
import { recordingFileName } from "./recording-name"

/**
 * Plays one of the user's clips, streamed from R2 through /api/files, with its
 * sonogram. The length is read from the file's metadata first so the sonogram
 * is drawn over the right span.
 */
export function RecordingPlate({ id, url }: { id: string; url: string }) {
  const source = fileProxyUrl(url)
  const [seconds, setSeconds] = useState<number | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    const probe = new Audio()
    probe.preload = "metadata"
    probe.onloadedmetadata = () => setSeconds(Number.isFinite(probe.duration) ? probe.duration : 0)
    probe.onerror = () => setError(true)
    probe.src = source
    return () => {
      probe.onloadedmetadata = null
      probe.onerror = null
      probe.removeAttribute("src")
    }
  }, [source])

  const name = recordingFileName(url)
  const extension = name.includes(".") ? name.split(".").pop()!.toUpperCase() : ""

  if (error) {
    return <p className="border-b border-border py-6 text-center font-display text-sm italic text-text-muted">Ljudfilen kunde inte läsas. Den kan ha tagits bort ur lagringen.</p>
  }
  if (seconds === null) {
    return <p className="border-b border-border py-6 text-center font-display text-sm italic text-text-muted">Läser ljudfilen…</p>
  }
  return <Plate recording={ownRecording(id, source, seconds)} file={{ name, details: extension }} hideHeading />
}
