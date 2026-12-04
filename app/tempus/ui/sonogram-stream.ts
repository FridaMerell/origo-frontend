/**
 * Downloads a recording as a stream and hands it to the sonogram worker piece by piece, so the sonogram is drawn
 * while the file arrives. A WAV file goes to the worker as it is; an MP3 is decoded here in segments of whole
 * frames (decodeAudioData does not exist in a worker); any other file, and a short MP3, is decoded in one go.
 * One download per recording however many views watch it; it stops when the last of them goes away.
 */

import { PLOT_WIDTH, type SonogramData, type SonogramProgress, type WorkerReply, type WorkerRequest } from "./sonogram-analysis"

export type SonogramSource = { id: string; url: string; /** The recording's length, from xeno-canto. */ seconds: number }

type Listener = { progress: (progress: SonogramProgress) => void; error: () => void }
type Run = { listeners: Set<Listener>; latest: SonogramProgress | null; stop: () => void }

// Per recording, so a theme change or a return to it only needs a repaint.
const FINISHED = new Map<string, SonogramData>()
const RUNNING = new Map<string, Run>()
const KEEP_FINISHED = 12
// About half a second of download; at 128 kbit/s half a minute of sound.
const SEGMENT_BYTES = 512 * 1024
// A short MP3 is small enough to decode at once, which also gives its exact length.
const WHOLE_FILE_SECONDS = 30

/** Follows the sonogram of a recording as it is drawn. Returns the function that stops following it. */
export function watchSonogram(source: SonogramSource, progress: Listener["progress"], error: Listener["error"]) {
  const finished = FINISHED.get(source.id)
  if (finished) {
    progress({ ...finished, filled: PLOT_WIDTH, done: true })
    return () => {}
  }
  const run = RUNNING.get(source.id) ?? start(source)
  const listener = { progress, error }
  run.listeners.add(listener)
  if (run.latest) progress(run.latest)
  return () => {
    run.listeners.delete(listener)
    // A view that mounts again at once (a repaint, Strict Mode) takes the download over instead of starting anew.
    setTimeout(() => {
      if (run.listeners.size || RUNNING.get(source.id) !== run) return
      RUNNING.delete(source.id)
      run.stop()
    }, 0)
  }
}

function start({ id, url, seconds }: SonogramSource): Run {
  const controller = new AbortController()
  const worker = new Worker(new URL("./sonogram.worker.ts", import.meta.url), { type: "module" })
  const run: Run = { listeners: new Set(), latest: null, stop: () => { controller.abort(); worker.terminate() } }
  const fail = () => {
    if (RUNNING.get(id) !== run) return
    RUNNING.delete(id)
    run.stop()
    run.listeners.forEach((listener) => listener.error())
  }
  worker.onmessage = (event: MessageEvent<WorkerReply>) => {
    const reply = event.data
    if (reply.type === "error") {
      console.error(`Sonogram XC${id}: ${reply.message}`)
      fail()
      return
    }
    const progress = reply.progress
    run.latest = progress
    if (progress.done) {
      RUNNING.delete(id)
      run.stop()
      FINISHED.set(id, { strengths: progress.strengths, minHz: progress.minHz, maxHz: progress.maxHz })
      if (FINISHED.size > KEEP_FINISHED) FINISHED.delete(FINISHED.keys().next().value!)
    }
    run.listeners.forEach((listener) => listener.progress(progress))
  }
  worker.onerror = (event) => {
    console.error(`Sonogram XC${id}: ${event.message}`)
    fail()
  }
  RUNNING.set(id, run)
  read(url, seconds, (message, transfer) => worker.postMessage(message, transfer ?? []), controller.signal).catch((error) => {
    if (controller.signal.aborted) return
    console.error(`Sonogram XC${id}:`, error)
    fail()
  })
  return run
}

type Send = (message: WorkerRequest, transfer?: Transferable[]) => void
type Sink = { write: (chunk: Uint8Array) => Promise<void>; end: () => Promise<void> }

async function read(url: string, seconds: number, send: Send, signal: AbortSignal) {
  // Xeno-canto sends no ETag and asks for revalidation, so a plain fetch downloads the whole file again every time.
  // A recording never changes under its number, so the browser's own copy is used when it has one.
  const response = await fetch(url, { cache: "force-cache", signal })
  if (!response.ok || !response.body) throw new Error(`Ljudet kunde inte hämtas (HTTP ${response.status})`)
  const reader = response.body.getReader()
  let sink: Sink | null = null
  let head: Uint8Array = new Uint8Array(0)
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (sink) {
      await sink.write(value)
      continue
    }
    // The first bytes tell what kind of file it is.
    head = join([head, value])
    if (head.length < 12) continue
    sink = sinkFor(head, seconds, send)
    await sink.write(head)
  }
  if (!sink) {
    sink = sinkFor(head, seconds, send)
    await sink.write(head)
  }
  await sink.end()
}

function sinkFor(head: Uint8Array, seconds: number, send: Send): Sink {
  const text = (start: number) => String.fromCharCode(...head.subarray(start, start + 4))
  if (text(0) === "RIFF" && text(8) === "WAVE") return wavSink(seconds, send)
  const mp3 = text(0).startsWith("ID3") || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)
  return mp3 && seconds > WHOLE_FILE_SECONDS ? mp3Sink(seconds, send) : wholeSink(mp3, send)
}

function wavSink(seconds: number, send: Send): Sink {
  send({ type: "wav", seconds })
  return {
    async write(chunk) {
      const bytes = chunk.byteOffset === 0 && chunk.byteLength === chunk.buffer.byteLength ? chunk.buffer as ArrayBuffer : chunk.slice().buffer
      send({ type: "bytes", bytes }, [bytes])
    },
    async end() { send({ type: "end" }) },
  }
}

function mp3Sink(seconds: number, send: Send): Sink {
  let pending: Uint8Array = new Uint8Array(0)
  let rate = 0
  const decodeSegment = async (bytes: Uint8Array) => {
    if (!rate) {
      rate = mp3Rate(bytes)
      send({ type: "pcm", sampleRate: rate, totalSamples: (seconds + 0.5) * rate })
    }
    const samples = await decode(bytes, rate)
    send({ type: "samples", samples }, [samples.buffer])
  }
  return {
    async write(chunk) {
      pending = join([pending, chunk])
      if (pending.length < SEGMENT_BYTES) return
      const cut = lastFrameStart(pending)
      if (cut <= 0) return
      const segment = pending.subarray(0, cut)
      pending = pending.slice(cut)
      await decodeSegment(segment)
    },
    async end() {
      if (pending.length) await decodeSegment(pending)
      send({ type: "end" })
    },
  }
}

function wholeSink(mp3: boolean, send: Send): Sink {
  const chunks: Uint8Array[] = []
  return {
    async write(chunk) { chunks.push(chunk) },
    async end() {
      const bytes = join(chunks)
      // The browser resamples what it decodes to the rate it is asked for; an MP3 is decoded at its own rate.
      const rate = mp3 ? mp3Rate(bytes) : 48000
      const samples = await decode(bytes, rate)
      send({ type: "pcm", sampleRate: rate, totalSamples: samples.length })
      send({ type: "samples", samples }, [samples.buffer])
      send({ type: "end" })
    },
  }
}

async function decode(bytes: Uint8Array, rate: number) {
  const context = new OfflineAudioContext(1, 1, rate)
  // decodeAudioData takes the buffer over, so it gets its own copy.
  const decoded = await context.decodeAudioData(bytes.slice().buffer)
  return new Float32Array(decoded.getChannelData(0))
}

function join(chunks: Uint8Array[]) {
  let length = 0
  for (const chunk of chunks) length += chunk.length
  const joined = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    joined.set(chunk, offset)
    offset += chunk.length
  }
  return joined
}

// MPEG audio layer III: kbit/s per bitrate index, for MPEG-1 and for MPEG-2/2.5.
const MPEG1_KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
const MPEG2_KBPS = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]

/** The length in bytes of the MP3 frame whose header starts at `p`, or 0 when no frame header starts there. */
function frameLength(bytes: Uint8Array, p: number) {
  if (p + 4 > bytes.length || bytes[p] !== 0xff || (bytes[p + 1] & 0xe0) !== 0xe0) return 0
  const version = (bytes[p + 1] >> 3) & 3
  const layer = (bytes[p + 1] >> 1) & 3
  const bitrateIndex = bytes[p + 2] >> 4
  const rateIndex = (bytes[p + 2] >> 2) & 3
  if (version === 1 || layer !== 1 || bitrateIndex === 0 || bitrateIndex === 15 || rateIndex === 3) return 0
  const mpeg1 = version === 3
  const bitrate = (mpeg1 ? MPEG1_KBPS : MPEG2_KBPS)[bitrateIndex] * 1000
  return Math.floor((mpeg1 ? 144 : 72) * bitrate / frameRate(bytes, p)) + ((bytes[p + 2] >> 1) & 1)
}

function frameRate(bytes: Uint8Array, p: number) {
  const version = (bytes[p + 1] >> 3) & 3
  return [44100, 48000, 32000][(bytes[p + 2] >> 2) & 3] / (version === 3 ? 1 : version === 2 ? 2 : 4)
}

/**
 * Where the last frame starts whose header has arrived, found from two frames in a row near the end so a byte
 * pattern inside the sound is not taken for a header. -1 when there is none yet.
 */
function lastFrameStart(bytes: Uint8Array) {
  for (let p = Math.max(0, bytes.length - 16384); p + 4 <= bytes.length; p++) {
    const length = frameLength(bytes, p)
    if (!length || !frameLength(bytes, p + length)) continue
    let last = p + length
    for (let next = last + frameLength(bytes, last); frameLength(bytes, next); next += frameLength(bytes, next)) last = next
    return last
  }
  return -1
}

function mp3Rate(bytes: Uint8Array) {
  const frame = lastFrameStart(bytes)
  if (frame < 0) throw new Error("No MP3 frame found")
  return frameRate(bytes, frame)
}
