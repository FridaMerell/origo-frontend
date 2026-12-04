"use client"

import { useEffect, useRef, useState } from "react"
import type { TempusSoundRecording } from "@/app/lib/dal"
import { DEFAULT_RANGE, PLOT_HEIGHT, PLOT_WIDTH, type SonogramProgress } from "./sonogram-analysis"
import { watchSonogram } from "./sonogram-stream"

export { DEFAULT_RANGE, PLOT_HEIGHT, PLOT_WIDTH, type SonogramData } from "./sonogram-analysis"

const licenceCode = (url: string) => {
  if (url.includes("/publicdomain/zero/")) return "CC0"
  const match = /licenses\/([^/]+)\//.exec(url)
  return match ? match[1].toUpperCase() : ""
}

export const clock = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`
}

/** A sound file of the user's own as a recording the plate can play: only its address and length are known. */
export const ownRecording = (id: string, url: string, seconds: number): TempusSoundRecording => ({
  id,
  audio_url: url,
  length: clock(seconds),
  scientific_name: "",
  english_name: "",
  recordist: "",
  country: "",
  location: "",
  sound_type: "",
  sex: "",
  stage: "",
  page_url: "",
  sonograms: {},
  licence_url: "",
  quality: "",
  date: "",
  remarks: "",
})

export const lengthSeconds = (length: string) => {
  const [minutes, seconds] = length.split(":").map(Number)
  return Number.isFinite(minutes) && Number.isFinite(seconds) ? minutes * 60 + seconds : 0
}

const soundNames: Record<string, string> = {
  "call": "Läte",
  "flight call": "Flyktläte",
  "song": "Sång",
  "alarm call": "Varningsläte",
  "perching call": "Kontaktläte",
  "begging call": "Tiggande läte",
  "contact call": "Kontaktläte",
  "juvenile": "Ungfågel",
  "drumming": "Trumning",
  "various calls from the same individual": "Flera läten från samma individ",
}

export const soundName = (type: string) => {
  const names = type.split(",").map((part) => soundNames[part.trim().toLowerCase()]).filter(Boolean)
  return [...new Set(names)].join(" · ") || "Inspelning"
}

const countryNames: Record<string, string> = {
  "Iceland": "Island", "Sweden": "Sverige", "Norway": "Norge", "Denmark": "Danmark",
  "Germany": "Tyskland", "United Kingdom": "Storbritannien", "Netherlands": "Nederländerna",
  "France": "Frankrike", "Spain": "Spanien", "Poland": "Polen", "Finland": "Finland",
  "Greece": "Grekland", "Austria": "Österrike", "Portugal": "Portugal",
  "United States": "USA", "Ukraine": "Ukraina", "Russian Federation": "Ryssland",
}

export const placeName = (recording: TempusSoundRecording) => {
  const place = recording.country || recording.location
  return countryNames[place] ?? place ?? "Okänd lokal"
}

/** The frequencies in kHz that get a line, for a sonogram that reaches from `minHz` to `maxHz`. */
export function axisKhz(minHz: number, maxHz: number) {
  const minKhz = minHz / 1000
  const maxKhz = maxHz / 1000
  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((candidate) => (maxKhz - minKhz) / candidate <= 7) ?? 100
  const marks: number[] = []
  for (let n = Math.ceil(minKhz / step); n * step < maxKhz; n++) {
    const khz = Math.round(n * step * 1000) / 1000
    if (khz > minKhz + step / 4 && khz < maxKhz - step / 4) marks.push(khz)
  }
  return marks
}

/** The lines that also get a label; every other one when there are many, so the labels fit a small sonogram. */
export const labelledKhz = (minHz: number, maxHz: number) => {
  const marks = axisKhz(minHz, maxHz)
  return marks.length > 4 ? marks.filter((_, index) => index % 2 === 1) : marks
}

/** Where a frequency sits in the picture, as a share of its height from the bottom. */
export const heightShare = (khz: number, minHz: number, maxHz: number) => (khz * 1000 - minHz) / (maxHz - minHz)

/** What the sonogram views need to download and draw a recording. */
export const sonogramSource = (recording: TempusSoundRecording) => ({
  id: String(recording.id),
  url: recording.audio_url,
  seconds: lengthSeconds(recording.length),
})

const FALLBACK = { paper: "#faf7f0", rule: "#d9d0bf", ink: "#8f3509" }
let probe: CanvasRenderingContext2D | null = null

function rgb(color: string, fallback: string) {
  probe ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  if (!probe) return [0, 0, 0]
  probe.canvas.width = probe.canvas.height = 1
  probe.fillStyle = fallback
  probe.fillStyle = color
  probe.clearRect(0, 0, 1, 1)
  probe.fillRect(0, 0, 1, 1)
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

/** Paints one recording as a single ink on a transparent ground, so several can be laid over each other. */
export function paintInk(canvas: HTMLCanvasElement, strengths: Uint8Array, ink: string) {
  const context = canvas.getContext("2d")
  if (!context) return
  const inkValue = getComputedStyle(canvas).getPropertyValue(ink).trim() || FALLBACK.ink
  const [r, g, b] = rgb(inkValue, FALLBACK.ink)
  canvas.width = PLOT_WIDTH
  canvas.height = PLOT_HEIGHT
  const image = context.createImageData(PLOT_WIDTH, PLOT_HEIGHT)
  for (let i = 0; i < strengths.length; i++) {
    const p = i * 4
    image.data[p] = r
    image.data[p + 1] = g
    image.data[p + 2] = b
    image.data[p + 3] = Math.round(strengths[i] * 0.95)
  }
  context.putImageData(image, 0, 0)
}

/** Paints the columns analysed so far; the frequency lines reach as far as they do, so it shows how far it has come. */
function paintSonogram(canvas: HTMLCanvasElement, { strengths, minHz, maxHz, filled }: SonogramProgress, inkVar: string) {
  const context = canvas.getContext("2d")
  if (!context) return
  const colors = getComputedStyle(canvas)
  const paperValue = colors.getPropertyValue("--surface").trim() || FALLBACK.paper
  const ruleValue = colors.getPropertyValue("--border").trim() || FALLBACK.rule
  const inkValue = colors.getPropertyValue(inkVar).trim() || FALLBACK.ink
  const paper = rgb(paperValue, FALLBACK.paper)
  const ink = rgb(inkValue, FALLBACK.ink)
  canvas.width = PLOT_WIDTH
  canvas.height = PLOT_HEIGHT
  const image = context.createImageData(PLOT_WIDTH, PLOT_HEIGHT)
  for (let i = 0; i < strengths.length; i++) {
    const mix = strengths[i] / 255 * 0.95
    const p = i * 4
    image.data[p] = paper[0] + (ink[0] - paper[0]) * mix
    image.data[p + 1] = paper[1] + (ink[1] - paper[1]) * mix
    image.data[p + 2] = paper[2] + (ink[2] - paper[2]) * mix
    image.data[p + 3] = 255
  }
  context.putImageData(image, 0, 0)
  context.strokeStyle = ruleValue
  context.globalAlpha = 0.55
  context.lineWidth = 1
  for (const khz of axisKhz(minHz, maxHz)) {
    const y = Math.round(PLOT_HEIGHT - heightShare(khz, minHz, maxHz) * PLOT_HEIGHT) + 0.5
    context.beginPath()
    context.moveTo(0, y)
    context.lineTo(filled, y)
    context.stroke()
  }
  context.globalAlpha = 1
}

function Sonogram({ recording, label, current, total, seek, compact, ink }: {
  recording: TempusSoundRecording
  /** What the recording is called in the sonogram's label: its xeno-canto number or a file name. */
  label: string
  current: number
  total: number
  seek: (event: React.MouseEvent<HTMLButtonElement>) => void
  compact: boolean
  ink: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading")
  const progress = total > 0 ? Math.min(100, Math.max(0, current / total * 100)) : 0

  const strengths = useRef<SonogramProgress | null>(null)
  const [range, setRange] = useState(DEFAULT_RANGE)

  useEffect(() => {
    const target = canvas.current
    if (!target) return
    return watchSonogram(
      sonogramSource(recording),
      (result) => {
        strengths.current = result
        setRange((current) => current.minHz === result.minHz && current.maxHz === result.maxHz ? current : { minHz: result.minHz, maxHz: result.maxHz })
        paintSonogram(target, result, ink)
        setState("ready")
      },
      () => setState("fallback"),
    )
  }, [recording, ink])

  // Repaint in the new colours when the theme changes.
  useEffect(() => {
    const repaint = () => {
      if (canvas.current && strengths.current) paintSonogram(canvas.current, strengths.current, ink)
    }
    const observer = new MutationObserver(repaint)
    observer.observe(document.documentElement, { attributes: true })
    const scheme = window.matchMedia("(prefers-color-scheme: dark)")
    scheme.addEventListener("change", repaint)
    return () => { observer.disconnect(); scheme.removeEventListener("change", repaint) }
  }, [ink])

  return (
    <div>
      <div className="min-w-0">
        <button
          type="button"
          onClick={seek}
          aria-label="Hoppa till en tidpunkt i inspelningen"
          className={`relative block w-full cursor-crosshair overflow-hidden border-y border-border bg-surface p-0 text-left transition-colors duration-150 hover:border-accent/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${compact ? "h-28 sm:h-36" : "h-40 sm:h-48"}`}
        >
          <canvas ref={canvas} aria-label={`Sonogram för ${label}`} className={`block h-full w-full transition-opacity duration-200 motion-reduce:transition-none ${state === "ready" ? "opacity-100" : "opacity-0"}`} />
          {state === "ready" ? (
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1 text-[9px] leading-none text-text-muted">
              {labelledKhz(range.minHz, range.maxHz).map((khz) => <span key={khz} className="absolute left-0 whitespace-nowrap pb-px" style={{ bottom: `${heightShare(khz, range.minHz, range.maxHz) * 100}%` }}>{khz} kHz</span>)}
            </span>
          ) : null}
          {state === "ready" && current > 0 && total > 0 ? (
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-accent/70" style={{ left: `${progress}%` }} />
          ) : null}
          {state === "loading" ? <span className="absolute inset-0 grid place-items-center text-xs italic text-text-muted">Ritar sonogram…</span> : null}
          {state === "fallback" ? <span className="absolute inset-0 grid place-items-center text-xs italic text-text-muted">Ljudet kunde inte avkodas för sonogrammet.</span> : null}
        </button>
        <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 text-[10px] tabular-nums text-text-muted">
          <span>0:00</span>
          <span aria-hidden="true" className="relative h-px bg-border">
            <span className="absolute inset-y-0 left-0 bg-accent" style={{ width: `${progress}%` }} />
          </span>
          <span>{clock(total)}</span>
        </div>
      </div>
    </div>
  )
}

export function Plate({ recording, file, hideHeading = false, compact = false, ink = "--accent-hover", hideSonogram = false, onProgress }: {
  recording: TempusSoundRecording
  /** Set for a file of the user's own instead of a xeno-canto recording: shown without number or licence. */
  file?: { name: string; details: string }
  /** Leaves out the heading above the sonogram, for a page that already names the recording. */
  hideHeading?: boolean
  compact?: boolean
  /** The CSS variable of the colour the sonogram is drawn in. */
  ink?: string
  hideSonogram?: boolean
  /** Told where the playback is, for a view that draws the playhead elsewhere. */
  onProgress?: (current: number, playing: boolean) => void
}) {
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const audio = useRef<HTMLAudioElement>(null)
  const total = Number.isFinite(duration) && duration > 0 ? duration : lengthSeconds(recording.length)
  const progress = useRef(onProgress)
  useEffect(() => { progress.current = onProgress })
  useEffect(() => { progress.current?.(current, playing) }, [current, playing])

  // timeupdate only fires a few times a second; follow the clock every frame while playing.
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const tick = () => {
      if (audio.current) setCurrent(audio.current.currentTime)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  const toggle = () => {
    const element = audio.current
    if (!element) return
    if (element.paused) void element.play().catch(() => setPlaying(false))
    else element.pause()
  }
  const seek = (event: React.MouseEvent<HTMLButtonElement>) => {
    const element = audio.current
    if (!element || !total) return
    const box = event.currentTarget.getBoundingClientRect()
    element.currentTime = (event.clientX - box.left) / box.width * total
  }

  return (
    <div className="min-w-0">
      {/* Streamed from xeno-canto: nothing is fetched before play, and playing starts while the rest arrives. */}
      <audio ref={audio} src={recording.audio_url} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)} onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)} onDurationChange={(event) => setDuration(event.currentTarget.duration)} />
      {hideHeading ? null : <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        {file ? (
          <div>
            <h3 className="text-base font-medium">Egen inspelning</h3>
            <p className="text-xs text-text-muted">{file.details}</p>
          </div>
        ) : (
          <>
            <div>
              <h3 className="text-base font-medium">{soundName(recording.sound_type)}</h3>
              <p className="text-xs text-text-muted">{[placeName(recording), recording.recordist, recording.quality ? `Kvalitet ${recording.quality}` : ""].filter(Boolean).join(" · ")}</p>
            </div>
            <span className="font-mono text-[10px] text-text-muted">XC{recording.id}</span>
          </>
        )}
      </div>}
      {hideSonogram ? null : <Sonogram recording={recording} label={file?.name ?? `XC${recording.id}`} current={current} total={total} seek={seek} compact={compact} ink={ink} />}
      <div className="mt-3 flex items-center justify-between gap-4 border-b border-border pb-3">
        <button type="button" onClick={toggle} aria-label={playing ? "Pausa inspelningen" : "Spela upp inspelningen"} className="group inline-flex cursor-pointer items-center gap-2.5 text-xs text-text transition-colors duration-150 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
          <span className="grid size-8 place-items-center rounded-full bg-accent text-surface transition-[background-color,transform] duration-150 group-hover:bg-accent-hover group-active:scale-95 motion-reduce:transition-none">
            {playing ? <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3 fill-current"><path d="M3 2h3v12H3zm7 0h3v12h-3z" /></svg> : <svg aria-hidden="true" viewBox="0 0 16 16" className="ml-0.5 size-3 fill-current"><path d="M4 2.2v11.6L13 8z" /></svg>}
          </span>
          <span>{playing ? "Pausa" : "Spela upp"}</span>
        </button>
        <span className="text-xs tabular-nums text-text-muted">{clock(current)} / {clock(total)}</span>
      </div>
      {file ? null : <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs italic text-text-muted">
        {recording.page_url ? <a href={recording.page_url} target="_blank" rel="noreferrer" className="underline decoration-border underline-offset-4 transition-colors duration-150 hover:text-accent">Inspelning XC{recording.id} ↗</a> : null}
        {recording.licence_url ? <a href={recording.licence_url} target="_blank" rel="noreferrer" className="underline decoration-border underline-offset-4 transition-colors duration-150 hover:text-accent">Licens {licenceCode(recording.licence_url)}</a> : null}
      </p>}
    </div>
  )
}
