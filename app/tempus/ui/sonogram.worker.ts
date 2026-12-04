/**
 * Runs the sonogram analysis off the page's thread. A WAV file arrives as its own bytes and is read here; other
 * files arrive as samples the page has decoded. What is analysed is sent back a few times a second.
 */

import { SonogramAnalyser, type WorkerReply, type WorkerRequest } from "./sonogram-analysis"

const PUBLISH_MS = 150
// The range and thresholds are chosen once from the start of the recording: after fifteen seconds of it,
// or after three seconds of it once a second and a half has passed, so a slow download still shows quickly.
const SCALE_SECONDS = 15
const SCALE_MIN_SECONDS = 3
const SCALE_WAIT_MS = 1500

const started = performance.now()
let analyser: SonogramAnalyser | null = null
let wav: WavReader | null = null
let lastPublish = 0
let finished = false

const tag = (view: DataView, offset: number) =>
  String.fromCharCode(view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3))

function join(first: Uint8Array, second: Uint8Array) {
  const joined = new Uint8Array(first.length + second.length)
  joined.set(first)
  joined.set(second, first.length)
  return joined
}

type WavFormat = { float: boolean; bits: number; block: number; sampleRate: number; dataOffset: number; dataBytes: number }

/** The format and where the samples begin, or null while the header has not arrived in full. */
function wavHeader(head: Uint8Array): WavFormat | null {
  if (head.length < 12) return null
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength)
  if (tag(view, 0) !== "RIFF" || tag(view, 8) !== "WAVE") throw new Error("Not a WAV file")
  let format: Omit<WavFormat, "dataOffset" | "dataBytes"> | null = null
  let position = 12
  while (position + 8 <= head.length) {
    const id = tag(view, position)
    const size = view.getUint32(position + 4, true)
    const body = position + 8
    if (id === "data") {
      if (!format) throw new Error("WAV data before its format")
      return { ...format, dataOffset: body, dataBytes: size }
    }
    if (body + size > head.length) return null
    if (id === "fmt ") {
      let code = view.getUint16(body, true)
      // WAVE_FORMAT_EXTENSIBLE names the real format at the start of its sub-format GUID.
      if (code === 0xfffe && size >= 26) code = view.getUint16(body + 24, true)
      if (code !== 1 && code !== 3) throw new Error(`Unsupported WAV format ${code}`)
      format = { float: code === 3, sampleRate: view.getUint32(body + 4, true), block: view.getUint16(body + 12, true), bits: view.getUint16(body + 14, true) }
      if (!format.block || !format.sampleRate) throw new Error("Broken WAV format")
    }
    position = body + size + (size & 1)
  }
  return null
}

/** Reads the first channel of a WAV file's samples as they arrive, whatever piece of it each chunk is. */
class WavReader {
  format: WavFormat | null = null
  private head: Uint8Array = new Uint8Array(0)
  private carry: Uint8Array = new Uint8Array(0)

  constructor(private readonly seconds: number) {}

  /** The number of samples in the file: from its header, or from the recording's length when the header has none. */
  get totalSamples() {
    const format = this.format!
    const known = format.dataBytes > 0 && format.dataBytes !== 0xffffffff
    if (known) return format.dataBytes / format.block
    if (!this.seconds) throw new Error("WAV file of unknown length")
    return (this.seconds + 0.5) * format.sampleRate
  }

  read(chunk: Uint8Array): Float32Array | null {
    let bytes = chunk
    if (!this.format) {
      this.head = join(this.head, chunk)
      this.format = wavHeader(this.head)
      if (!this.format) {
        if (this.head.length > 1 << 20) throw new Error("WAV header not found")
        return null
      }
      bytes = this.head.subarray(this.format.dataOffset)
      this.head = new Uint8Array(0)
    }
    const { block, bits, float } = this.format
    const data = this.carry.length ? join(this.carry, bytes) : bytes
    const count = Math.floor(data.length / block)
    this.carry = data.slice(count * block)
    const view = new DataView(data.buffer, data.byteOffset, count * block)
    const samples = new Float32Array(count)
    for (let k = 0, o = 0; k < count; k++, o += block) {
      samples[k] = float
        ? bits === 64 ? view.getFloat64(o, true) : view.getFloat32(o, true)
        : bits === 8 ? (view.getUint8(o) - 128) / 128
        : bits === 16 ? view.getInt16(o, true) / 32768
        : bits === 24 ? (view.getUint8(o) | view.getUint8(o + 1) << 8 | view.getInt8(o + 2) << 16) / 8388608
        : view.getInt32(o, true) / 2147483648
    }
    return samples
  }
}

function reply(message: WorkerReply, transfer: Transferable[] = []) {
  self.postMessage(message, { transfer })
}

function publish() {
  if (!analyser || finished || analyser.frames === 0) return
  if (!analyser.fixed) {
    const seconds = analyser.seconds
    const waited = performance.now() - started >= SCALE_WAIT_MS
    if (!analyser.done && seconds < SCALE_SECONDS && !(waited && seconds >= SCALE_MIN_SECONDS)) return
    analyser.fix()
  }
  const now = performance.now()
  if (!analyser.done && now - lastPublish < PUBLISH_MS) return
  lastPublish = now
  finished = analyser.done
  const data = analyser.render()
  reply({ type: "progress", progress: { ...data, filled: analyser.frames, done: analyser.done } }, [data.strengths.buffer as ArrayBuffer])
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  try {
    const message = event.data
    if (message.type === "wav") {
      wav = new WavReader(message.seconds)
    } else if (message.type === "bytes") {
      if (!wav) throw new Error("WAV bytes before the WAV message")
      const samples = wav.read(new Uint8Array(message.bytes))
      if (samples) {
        analyser ??= new SonogramAnalyser(wav.format!.sampleRate, wav.totalSamples)
        analyser.push(samples)
      }
    } else if (message.type === "pcm") {
      analyser = new SonogramAnalyser(message.sampleRate, message.totalSamples)
    } else if (message.type === "samples") {
      if (!analyser) throw new Error("Samples before the pcm message")
      analyser.push(message.samples)
    } else if (message.type === "end") {
      if (!analyser) throw new Error("The file held no sound")
      analyser.end()
    }
    publish()
  } catch (error) {
    reply({ type: "error", message: error instanceof Error ? error.message : String(error) })
  }
}
