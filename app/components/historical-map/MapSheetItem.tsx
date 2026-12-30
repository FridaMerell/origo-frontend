"use client"

import { useEffect, useState } from "react"
import { Button } from "@/app/components/ui/Button"
import {
  getGeoreference,
  getMapSheet,
  sheetImageUrl,
  sheetOverlay,
  type MapSheet,
  type MapSheetRef,
  type SheetOverlay,
} from "@/app/lib/historical-maps"
import type { ControlPoint } from "@/app/lib/map"

export type OverlayHandler = (overlay: SheetOverlay) => void

type Load<T> = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: T }

const message = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback)

export function MapSheetItem({ sheetRef, onOverlay }: { sheetRef: MapSheetRef; onOverlay: OverlayHandler }) {
  const [sheet, setSheet] = useState<Load<MapSheet>>({ status: "loading" })

  useEffect(() => {
    const controller = new AbortController()
    getMapSheet(sheetRef.image_id, controller.signal)
      .then((data) => setSheet({ status: "ready", data }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setSheet({ status: "error", message: message(error, "Bladet kunde inte hämtas.") })
      })
    return () => controller.abort()
  }, [sheetRef.image_id])

  const heading = [sheetRef.title, sheetRef.year].filter(Boolean).join(", ") || sheetRef.image_id

  return (
    <li className="flex flex-col gap-2 border-b border-border py-3 last:border-b-0">
      <a href={sheetRef.viewer_url} target="_blank" rel="noreferrer" className="text-sm text-link hover:text-link-hover">
        {heading}
      </a>
      {sheet.status === "error" && <p className="text-sm text-danger">{sheet.message}</p>}
      {sheet.status === "ready" && sheet.data.is_open && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- extern IIIF-bild */}
          <img
            src={sheetImageUrl(sheet.data, Math.min(640, sheet.data.width))}
            alt={`Kartblad ${heading}`}
            width={640}
            height={Math.round((640 * sheet.data.height) / sheet.data.width)}
            loading="lazy"
            className="h-auto w-full rounded border border-border"
          />
          <Georeference sheet={sheet.data} iiifUrl={sheetRef.iiif_url} title={heading} onOverlay={onOverlay} />
        </>
      )}
    </li>
  )
}

function Georeference({ sheet, iiifUrl, title, onOverlay }: { sheet: MapSheet; iiifUrl: string; title: string; onOverlay: OverlayHandler }) {
  const [points, setPoints] = useState<Load<ControlPoint[] | null>>({ status: "loading" })

  useEffect(() => {
    const controller = new AbortController()
    getGeoreference(iiifUrl, controller.signal)
      .then((data) => setPoints({ status: "ready", data }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setPoints({ status: "error", message: message(error, "Allmaps kunde inte nås.") })
      })
    return () => controller.abort()
  }, [iiifUrl])

  if (points.status === "loading") return null
  if (points.status === "error") return <p className="text-sm text-danger">{points.message}</p>

  const overlay = points.data && sheetOverlay(sheet, points.data, title)
  if (!overlay) return null
  return (
    <Button type="button" variant="secondary" size="sm" className="self-start" onClick={() => onOverlay(overlay)}>
      Lägg över kartan
    </Button>
  )
}
