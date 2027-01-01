"use client";

import { Fragment, useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { pointer, select } from "d3-selection";
import { zoom, zoomIdentity, zoomTransform, type D3ZoomEvent } from "d3-zoom";
import { Button } from "./Button";
import { usePortalContainer } from "./ThemeScope";
import { fileProxyUrl, normalizeFileUrls, readPhotoExif, type FileLike, type PhotoExif } from "@/app/lib/files";
import { ChevronLeft, ChevronRight, Paperclip, X } from "lucide-react"

const IMAGE_EXTENSION = /\.(png|jpe?g|gif|webp|avif|svg)$/i;

const MAX_ZOOM = 5
const DOUBLE_TAP_ZOOM = 2.5
// Bara dubbelklickets zoom glider; nyp, hjul och drag följer fingret direkt.
const ZOOM_ANIMATION = ["transition-transform", "duration-300", "ease-out"]

type NaturalSize = { url: string; width: number; height: number }

/** Förskjutningen längs en axel som håller bilden i ramen: centrerad när den får plats, annars kant mot kant. */
function clampAxis(offset: number, scale: number, start: number, size: number, viewport: number) {
  const scaled = size * scale
  if (scaled <= viewport) return (viewport - scaled) / 2 - start * scale
  return Math.min(-start * scale, Math.max(viewport - (start + size) * scale, offset))
}

/**
 * Bilden i en ram där den kan zoomas med nyp, hjul och dubbelklick/dubbeltryck
 * och dras när den är inzoomad. Ett klick bredvid bilden anropar
 * `onBackdropClick`, men bara när bilden inte är inzoomad.
 */
function ZoomableImage({
  src,
  imageClassName = "",
  onBackdropClick,
  onSize,
}: {
  src: string
  imageClassName?: string
  onBackdropClick: () => void
  onSize: (width: number, height: number) => void
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const zoomedRef = useRef(false)
  const zoomedAtPressRef = useRef(false)

  useEffect(() => {
    const frame = frameRef.current
    const stage = stageRef.current
    const image = imageRef.current
    if (!frame || !stage || !image) return
    const selection = select(frame)
    const behavior = zoom<HTMLDivElement, unknown>()
      .scaleExtent([1, MAX_ZOOM])
      .extent(() => [[0, 0], [frame.clientWidth, frame.clientHeight]])
      .constrain((transform, extent) => {
        const [[x0, y0], [x1, y1]] = extent
        const x = clampAxis(transform.x, transform.k, image.offsetLeft, image.offsetWidth, x1 - x0)
        const y = clampAxis(transform.y, transform.k, image.offsetTop, image.offsetHeight, y1 - y0)
        return zoomIdentity.translate(x, y).scale(transform.k)
      })
      .on("zoom", (event: D3ZoomEvent<HTMLDivElement, unknown>) => {
        const { x, y, k } = event.transform
        for (const name of ZOOM_ANIMATION) stage.classList.toggle(name, !event.sourceEvent)
        stage.style.transform = `translate(${x}px, ${y}px) scale(${k})`
        zoomedRef.current = k > 1.001
        frame.classList.toggle("cursor-grab", zoomedRef.current)
      })
    selection.call(behavior)
    // d3-zoom anropar samma lyssnare för dubbeltryck på pekskärm. En del
    // mobilwebbläsare skickar dessutom ett eget dblclick för samma tryck; det
    // andra anropet inom kort tid skulle annars zooma tillbaka direkt.
    let lastToggle = -Infinity
    selection.on("dblclick.zoom", (event: MouseEvent | TouchEvent) => {
      const now = performance.now()
      if (now - lastToggle < 500) return
      lastToggle = now
      const source = "changedTouches" in event ? event.changedTouches[0] : event
      if (zoomTransform(frame).k > 1.001) selection.call(behavior.transform, zoomIdentity)
      else selection.call(behavior.scaleTo, DOUBLE_TAP_ZOOM, pointer(source, frame))
    })
    // När ramen ändrar storlek (panelen öppnas, fönstret eller telefonen vrids)
    // läggs bilden om inom de nya gränserna.
    const resize = new ResizeObserver(() => selection.call(behavior.transform, zoomTransform(frame)))
    resize.observe(frame)
    return () => {
      resize.disconnect()
      selection.on(".zoom", null)
    }
  }, [])

  return (
    <div
      ref={frameRef}
      className="absolute inset-0 touch-none select-none overflow-hidden"
      // Läget när trycket började: ett dubbeltryck som zoomar ut ska inte
      // följas av ett klick som stänger.
      onPointerDown={() => {
        zoomedAtPressRef.current = zoomedRef.current
      }}
      onClick={(event) => {
        if (!zoomedAtPressRef.current && !zoomedRef.current && event.target !== imageRef.current) onBackdropClick()
      }}
    >
      <div ref={stageRef} className="absolute inset-0 flex origin-top-left items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imageRef}
          src={src}
          alt=""
          draggable={false}
          onLoad={(event) => onSize(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)}
          className={`max-h-full max-w-full object-contain ${imageClassName}`}
        />
      </div>
    </div>
  )
}

function formatNumber(value: number, digits = 1) {
  return value.toLocaleString("sv-SE", { maximumFractionDigits: digits })
}

/** Raderna i bildpanelen, i den ordning de visas; det filen saknar hoppas över. */
function exifRows(exif: PhotoExif | null, size: NaturalSize | null): [string, string][] {
  const rows: [string, string | undefined][] = []
  if (exif) {
    const camera = exif.make && exif.model && !exif.model.startsWith(exif.make)
      ? `${exif.make} ${exif.model}`
      : exif.model ?? exif.make
    const { latitude, longitude } = exif
    rows.push(
      ["Tagen", exif.taken?.toLocaleString("sv-SE", { dateStyle: "long", timeStyle: "short" })],
      ["Kamera", camera],
      ["Objektiv", exif.lens],
      ["Brännvidd", exif.focalLength !== undefined ? `${formatNumber(exif.focalLength)} mm` : undefined],
      ["Bländare", exif.fNumber !== undefined ? `f/${formatNumber(exif.fNumber)}` : undefined],
      [
        "Slutartid",
        exif.exposureTime === undefined
          ? undefined
          : exif.exposureTime >= 1
            ? `${formatNumber(exif.exposureTime)} s`
            : `1/${Math.round(1 / exif.exposureTime)} s`,
      ],
      ["ISO", exif.iso !== undefined ? String(exif.iso) : undefined],
      [
        "Position",
        latitude !== undefined && longitude !== undefined
          ? `${formatNumber(Math.abs(latitude), 5)}° ${latitude >= 0 ? "N" : "S"}, ${formatNumber(Math.abs(longitude), 5)}° ${longitude >= 0 ? "Ö" : "V"}`
          : undefined,
      ],
    )
  }
  if (size) rows.push(["Upplösning", `${size.width} × ${size.height} px`])
  return rows.filter((row): row is [string, string] => row[1] !== undefined)
}

/** Bildens EXIF-uppgifter, lästa ur filen när panelen visas. */
function ExifPanel({
  id,
  url,
  external,
  size,
  className,
}: {
  id: string
  url: string
  external: boolean
  size: NaturalSize | null
  className: string
}) {
  const [result, setResult] = useState<{ url: string; exif?: PhotoExif | null; error?: string } | null>(null)

  useEffect(() => {
    let current = true
    readPhotoExif(url, external).then(
      (exif) => {
        if (current) setResult({ url, exif })
      },
      (error: unknown) => {
        console.error(`Bilddata kunde inte läsas ur ${url}:`, error)
        if (current) setResult({ url, error: error instanceof Error ? error.message : String(error) })
      },
    )
    return () => {
      current = false
    }
  }, [url, external])

  const ready = result?.url === url ? result : null
  const rows = ready && !ready.error ? exifRows(ready.exif ?? null, size?.url === url ? size : null) : []

  return (
    <div id={id} className={`min-h-0 shrink-0 overflow-y-auto text-sm text-white ${className}`}>
      {!ready ? (
        <p className="text-white/60">Läser bilddata…</p>
      ) : ready.error ? (
        <p>Bilddata kunde inte läsas: {ready.error}</p>
      ) : (
        <>
          {!ready.exif && <p className="mb-2 text-white/60">Ingen bilddata i filen.</p>}
          {rows.length > 0 && (
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5">
              {rows.map(([label, value]) => (
                <Fragment key={label}>
                  <dt className="text-white/60">{label}</dt>
                  <dd className="break-words">{value}</dd>
                </Fragment>
              ))}
            </dl>
          )}
        </>
      )}
    </div>
  )
}

export function Lightbox({
  images,
  index,
  onClose,
  onNavigate,
  captions,
  external = false,
}: {
  images: string[]
  index: number
  onClose: () => void
  onNavigate: (index: number) => void
  // One caption per image; when given, the photo gets a full dark stage with
  // the caption, counter and arrows below or beside it.
  captions?: ReactNode[]
  // Public images from another site: shown as they are, since /api/files
  // only serves the app's own storage.
  external?: boolean
}) {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onNavigate((index + 1) % images.length);
      if (e.key === "ArrowLeft") onNavigate((index - 1 + images.length) % images.length);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [index, images.length, onClose, onNavigate]);

  const [infoOpen, setInfoOpen] = useState(false)
  const [size, setSize] = useState<NaturalSize | null>(null)
  const panelId = useId()

  // Portaled like Drawer and Modal: opened from inside a drawer, whose panel
  // is moved with a transform, a fixed overlay would otherwise be confined to
  // the panel; above the drawer (z-[100]) as well.
  const portalContainer = usePortalContainer();
  const dialog = lightboxDialog();
  return portalContainer ? createPortal(dialog, portalContainer) : dialog;

  function lightboxDialog() {
  const stored = images[index]
  const url = external ? stored : fileProxyUrl(stored);
  const previous = () => onNavigate((index - 1 + images.length) % images.length)
  const next = () => onNavigate((index + 1) % images.length)
  const closeOnBackdrop = (event: PointerEvent) => {
    if (event.target === event.currentTarget) onClose()
  }
  // Nyckeln ger varje bild en egen ram, så att zoomen börjar om vid bildbyte.
  const image = (imageClassName = "") => (
    <ZoomableImage
      key={url}
      src={url}
      imageClassName={imageClassName}
      onBackdropClick={onClose}
      onSize={(width, height) => setSize({ url: stored, width, height })}
    />
  )
  // En annan webbplats bilder går att visa men inte läsa med fetch (CORS), så de får ingen bilddata.
  const infoButton = !external && (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-expanded={infoOpen}
      aria-controls={panelId}
      onClick={() => setInfoOpen((open) => !open)}
      className="text-white/70 hover:text-white"
    >
      Bilddata
    </Button>
  )
  const panel = (className: string) =>
    infoOpen && !external && <ExifPanel id={panelId} url={stored} external={external} size={size} className={className} />

  if (captions) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-[110] grid grid-rows-[minmax(0,1fr)_auto] gap-4 bg-[rgb(14,11,8)] pt-14 pb-4 sm:px-16 sm:pt-16 sm:pb-8"
        onPointerDown={closeOnBackdrop}
      >
        <div className="absolute right-2 top-2 z-10 flex items-center gap-1 sm:right-4 sm:top-4">
          {infoButton}
          <button
            type="button"
            onClick={onClose}
            aria-label="Stäng"
            className="p-2 text-white/70 hover:text-white"
          >
            <X size={24} />
          </button>
        </div>

        <div className="flex min-h-0 flex-col gap-4 sm:flex-row sm:gap-16">
          <div className="relative min-h-0 min-w-0 flex-1">
            {image()}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={previous}
                  aria-label="Föregående"
                  className="absolute -left-14 top-1/2 -translate-y-1/2 p-2 text-white/70 hover:text-white max-sm:hidden"
                >
                  <ChevronLeft size={28} />
                </button>
                <button
                  type="button"
                  onClick={next}
                  aria-label="Nästa"
                  className="absolute -right-14 top-1/2 -translate-y-1/2 p-2 text-white/70 hover:text-white max-sm:hidden"
                >
                  <ChevronRight size={28} />
                </button>
              </>
            )}
          </div>
          {panel("max-h-2/5 px-4 sm:max-h-none sm:w-72 sm:px-0")}
        </div>

        <div className="flex items-end justify-between gap-4 px-4 text-white sm:px-0">
          <div className="min-w-0">{captions[index]}</div>
          {images.length > 1 && (
            <div className="flex shrink-0 items-center gap-1 text-sm tabular-nums text-white/60">
              <span className="mr-1">{index + 1} / {images.length}</span>
              <button type="button" onClick={previous} aria-label="Föregående" className="p-2 text-white/70 hover:text-white sm:hidden">
                <ChevronLeft size={24} />
              </button>
              <button type="button" onClick={next} aria-label="Nästa" className="p-2 text-white/70 hover:text-white sm:hidden">
                <ChevronRight size={24} />
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[110] flex flex-col gap-4 bg-black/80 p-4 sm:flex-row"
      onPointerDown={closeOnBackdrop}
    >
      <div className="absolute right-4 top-4 z-10 flex items-center gap-3">
        {infoButton}
        <button
          type="button"
          onClick={onClose}
          aria-label="Stäng"
          className="text-white/80 hover:text-white"
        >
          <X size={24} />
        </button>
      </div>

      <div className="relative min-h-0 min-w-0 flex-1">
        {image("rounded")}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={previous}
              aria-label="Föregående"
              className="absolute left-0 top-1/2 -translate-y-1/2 text-white/80 hover:text-white"
            >
              <ChevronLeft size={28} />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Nästa"
              className="absolute right-0 top-1/2 -translate-y-1/2 text-white/80 hover:text-white"
            >
              <ChevronRight size={28} />
            </button>
          </>
        )}
      </div>
      {panel("max-h-2/5 sm:max-h-none sm:w-72 sm:pt-12")}
    </div>
  );
  }
}

export function Gallery({ files }: { files: FileLike[] }) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const urls = normalizeFileUrls(files);

  if (urls.length === 0) return null;

  const images = urls.filter((url) => IMAGE_EXTENSION.test(url));
  const others = urls.filter((url) => !IMAGE_EXTENSION.test(url));

  return (
    <div className="flex flex-col gap-3">
      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
          {images.map((url, i) => (
            <button
              key={url}
              type="button"
              onClick={() => setLightboxIndex(i)}
              className="relative block aspect-square overflow-hidden rounded border border-border bg-surface-2"
            >
              <Image
                src={fileProxyUrl(url)}
                alt=""
                fill
                sizes="(min-width: 768px) 25vw, (min-width: 640px) 33vw, 50vw"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {others.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {others.map((url) => (
            <a
              key={url}
              href={fileProxyUrl(url)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-accent hover:underline"
            >
              <Paperclip size={14} />
              {url.split("/").pop()}
            </a>
          ))}
        </div>
      )}

      {lightboxIndex !== null && (
        <Lightbox
          images={images}
          index={lightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onNavigate={setLightboxIndex}
        />
      )}
    </div>
  );
}
