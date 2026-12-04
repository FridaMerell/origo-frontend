/**
 * The sonogram of a recording, analysed a piece at a time while the file is still downloading, so a recording of
 * several minutes is drawn from the left as it arrives instead of after the whole file. Used by the worker in
 * `sonogram.worker.ts`; the page only paints what the worker sends.
 */

// Reuse the window and FFT phases for every time slice of a recording.
const FFT_SIZE = 2048
export const PLOT_WIDTH = 1200
export const PLOT_HEIGHT = 256
// A recording sampled above 48 kHz holds ultrasound (a bat).
const AUDIBLE_LIMIT_HZ = 24000
export const DEFAULT_RANGE = { minHz: 0, maxHz: 10000 }

/**
 * What a sonogram is: the signal strength 0-255 of every pixel, and the frequencies at the bottom and the top
 * of the picture. The range is chosen from where the sound is, so a frog and a bat each fill their own picture.
 */
export type SonogramData = { strengths: Uint8Array; minHz: number; maxHz: number }

/** A sonogram on its way: `filled` of the `PLOT_WIDTH` columns are analysed, and `done` once all are. */
export type SonogramProgress = SonogramData & { filled: number; done: boolean }

/** What the page sends the worker: a WAV file's own bytes, or samples the page has decoded itself. */
export type WorkerRequest =
  | { type: "wav"; seconds: number }
  | { type: "bytes"; bytes: ArrayBuffer }
  | { type: "pcm"; sampleRate: number; totalSamples: number }
  | { type: "samples"; samples: Float32Array }
  | { type: "end" }

export type WorkerReply = { type: "progress"; progress: SonogramProgress } | { type: "error"; message: string }

const WINDOW = new Float32Array(FFT_SIZE)
const PHASES: Array<{ cosine: Float32Array; sine: Float32Array }> = []
for (let i = 0; i < FFT_SIZE; i++) {
  WINDOW[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (FFT_SIZE - 1))
}
for (let span = 2; span <= FFT_SIZE; span <<= 1) {
  const half = span >> 1
  const cosine = new Float32Array(half)
  const sine = new Float32Array(half)
  for (let i = 0; i < half; i++) {
    const angle = -2 * Math.PI * i / span
    cosine[i] = Math.cos(angle)
    sine[i] = Math.sin(angle)
  }
  PHASES.push({ cosine, sine })
}

function spectrum(real: Float32Array, imaginary: Float32Array) {
  const size = real.length
  for (let i = 0; i < size; i++) {
    real[i] *= WINDOW[i]
    imaginary[i] = 0
  }
  for (let i = 0, j = 0; i < size; i++) {
    if (j > i) {
      const value = real[i]
      real[i] = real[j]
      real[j] = value
    }
    let bit = size >> 1
    while (bit && j & bit) { j ^= bit; bit >>= 1 }
    j ^= bit
  }
  for (let span = 2, stage = 0; span <= size; span <<= 1, stage++) {
    const half = span >> 1
    const phases = PHASES[stage]
    for (let start = 0; start < size; start += span) {
      for (let i = 0; i < half; i++) {
        const cosine = phases.cosine[i]
        const sine = phases.sine[i]
        const right = start + i + half
        const left = start + i
        const rr = real[right] * cosine - imaginary[right] * sine
        const ri = real[right] * sine + imaginary[right] * cosine
        real[right] = real[left] - rr
        imaginary[right] = imaginary[left] - ri
        real[left] += rr
        imaginary[left] += ri
      }
    }
  }
}

type Scale = { thresholds: Float32Array; minHz: number; maxHz: number }

/**
 * One column per pixel, analysed as soon as the samples under it have arrived. Long recordings get up to three
 * overlapping windows per column (the loudest wins) so short calls between the sampled positions are not skipped.
 * Only the samples the next columns need are kept, so a long recording never sits in memory as a whole.
 */
export class SonogramAnalyser {
  /** How many of the `PLOT_WIDTH` columns are analysed. */
  frames = 0
  private readonly ultrasonic: boolean
  private readonly bins = FFT_SIZE >> 1
  private readonly hzPerBin: number
  private readonly values: Float32Array
  private readonly raw = new Uint8Array(PLOT_WIDTH * PLOT_HEIGHT)
  private readonly real = new Float32Array(FFT_SIZE)
  private readonly imaginary = new Float32Array(FFT_SIZE)
  private readonly span: number
  private readonly windows: number
  private readonly lastOffset: number
  private buffer = new Float32Array(1 << 16)
  /** The sample number of `buffer[0]`. */
  private bufferStart = 0
  private bufferLength = 0
  private ended = false
  private strongest = -Infinity
  private scale: Scale | null = null
  private rendered = 0

  constructor(private readonly sampleRate: number, totalSamples: number) {
    const total = Math.max(1, Math.round(totalSamples))
    this.hzPerBin = sampleRate / FFT_SIZE
    this.ultrasonic = sampleRate / 2 > AUDIBLE_LIMIT_HZ
    this.values = new Float32Array(PLOT_WIDTH * this.bins)
    this.span = total / PLOT_WIDTH
    this.windows = Math.min(3, Math.max(1, Math.ceil(this.span / FFT_SIZE)))
    this.lastOffset = Math.max(0, total - FFT_SIZE)
  }

  /** How many seconds of the recording the analysed columns cover. */
  get seconds() { return this.frames * this.span / this.sampleRate }
  get done() { return this.frames === PLOT_WIDTH }
  get fixed() { return this.scale !== null }

  push(samples: Float32Array) {
    if (this.done) return
    this.drop()
    const needed = this.bufferLength + samples.length
    if (needed > this.buffer.length) {
      let size = this.buffer.length
      while (size < needed) size *= 2
      const grown = new Float32Array(size)
      grown.set(this.buffer.subarray(0, this.bufferLength))
      this.buffer = grown
    }
    this.buffer.set(samples, this.bufferLength)
    this.bufferLength += samples.length
    this.analyse()
  }

  /** The file has ended: the columns still waiting are analysed with silence after the last sample. */
  end() {
    this.ended = true
    this.analyse()
  }

  private offset(frame: number, part: number) {
    const centre = (frame + (part + 0.5) / this.windows) * this.span
    return Math.min(this.lastOffset, Math.max(0, Math.floor(centre - FFT_SIZE / 2)))
  }

  /** Forgets the samples before the first one the next column needs. */
  private drop() {
    if (this.done) {
      this.bufferLength = 0
      return
    }
    const remove = Math.min(this.bufferLength, this.offset(this.frames, 0) - this.bufferStart)
    if (remove <= 0) return
    this.buffer.copyWithin(0, remove, this.bufferLength)
    this.bufferStart += remove
    this.bufferLength -= remove
  }

  private analyse() {
    const received = this.bufferStart + this.bufferLength
    while (this.frames < PLOT_WIDTH) {
      if (!this.ended && received < this.offset(this.frames, this.windows - 1) + FFT_SIZE) break
      this.analyseFrame(this.frames, received)
      this.frames++
      this.drop()
    }
  }

  private analyseFrame(frame: number, received: number) {
    const { bins, real, imaginary, values, buffer, bufferStart } = this
    for (let part = 0; part < this.windows; part++) {
      const offset = this.offset(frame, part)
      for (let i = 0; i < FFT_SIZE; i++) {
        const index = offset + i
        real[i] = index < received ? buffer[index - bufferStart] : 0
      }
      spectrum(real, imaginary)
      for (let bin = 0; bin < bins; bin++) {
        const level = 20 * Math.log10(Math.hypot(real[bin], imaginary[bin]) + 0.00001)
        const index = frame * bins + bin
        if (part === 0 || level > values[index]) values[index] = level
        if (bin > 2 && level > this.strongest) this.strongest = level
      }
    }
  }

  /**
   * Chooses every frequency's threshold and the range of the picture from the columns analysed so far, and keeps
   * them: what is already drawn then never changes as the rest of the recording arrives.
   */
  fix() {
    const { bins, values, hzPerBin } = this
    const count = Math.max(1, this.frames)
    const nyquist = this.sampleRate / 2
    // First every frequency's own threshold, and how much of the sound lies at it.
    const thresholds = new Float32Array(bins)
    const activity = new Float32Array(bins)
    const column = new Float32Array(count)
    let total = 0
    for (let bin = 2; bin < bins; bin++) {
      for (let frame = 0; frame < count; frame++) column[frame] = values[frame * bins + bin]
      const sorted = Float32Array.from(column).sort()
      const floor = sorted[Math.floor(count * 0.25)]
      const peak = sorted[Math.floor(count * 0.98)]
      thresholds[bin] = Math.max(floor + 18, peak - 22, this.strongest - 35)
      for (let frame = 0; frame < count; frame++) if ((column[frame] - thresholds[bin]) / 18 >= 0.15) activity[bin] += 1
      total += activity[bin]
    }

    // The picture is centred on the sound: from where the first five percent of it lies to where the last five end,
    // with room around it, and never narrower than a minimum so a pure tone is not stretched across everything.
    let lowBin = 2
    let highBin = Math.min(bins - 1, Math.ceil((this.ultrasonic ? nyquist : DEFAULT_RANGE.maxHz) / hzPerBin))
    if (total > 0) {
      let run = 0
      for (let bin = 2; bin < bins; bin++) {
        run += activity[bin]
        if (run >= total * 0.05) { lowBin = bin; break }
      }
      run = 0
      for (let bin = bins - 1; bin >= 2; bin--) {
        run += activity[bin]
        if (run >= total * 0.05) { highBin = bin; break }
      }
    }
    const signalLow = lowBin * hzPerBin
    const signalHigh = (highBin + 1) * hzPerBin
    const padding = (signalHigh - signalLow) * 0.3
    const narrowest = this.ultrasonic ? 10000 : 2000
    let minHz = Math.max(0, signalLow - padding)
    let maxHz = Math.min(nyquist, signalHigh + padding)
    if (maxHz - minHz < narrowest) {
      maxHz = Math.min(nyquist, (minHz + maxHz) / 2 + narrowest / 2)
      minHz = Math.max(0, maxHz - narrowest)
      maxHz = Math.min(nyquist, minHz + narrowest)
    }
    this.scale = { thresholds, minHz, maxHz }
  }

  /** The picture of the columns analysed so far; the rest of it is empty. Needs `fix()` first. */
  render(): SonogramData {
    const scale = this.scale
    if (!scale) throw new Error("render() before fix()")
    const { bins, values, hzPerBin, raw } = this
    const { thresholds, minHz, maxHz } = scale
    // Every frequency is painted over the rows it covers, so a narrow range has no gaps between its lines.
    const range = maxHz - minHz
    for (let bin = 2; bin < bins; bin++) {
      const low = bin * hzPerBin
      const high = (bin + 1) * hzPerBin
      if (high <= minHz || low >= maxHz) continue
      const top = Math.max(0, Math.floor((1 - (Math.min(high, maxHz) - minHz) / range) * PLOT_HEIGHT))
      const bottom = Math.min(PLOT_HEIGHT - 1, Math.max(top, Math.ceil((1 - (Math.max(low, minHz) - minHz) / range) * PLOT_HEIGHT) - 1))
      for (let frame = this.rendered; frame < this.frames; frame++) {
        const level = Math.min(1, Math.max(0, (values[frame * bins + bin] - thresholds[bin]) / 18))
        if (level < 0.15) continue
        const value = Math.round(Math.pow((level - 0.15) / 0.85, 1.1) * 255)
        for (let y = top; y <= bottom; y++) {
          const index = y * PLOT_WIDTH + frame
          if (value > raw[index]) raw[index] = value
        }
      }
    }
    this.rendered = this.frames

    // 3x3 smoothing joins the broken dots of a call into lines; faint lone specks fade out.
    const smooth = new Uint8Array(raw.length)
    for (let y = 1; y < PLOT_HEIGHT - 1; y++) {
      for (let x = 1; x < PLOT_WIDTH - 1; x++) {
        const i = y * PLOT_WIDTH + x
        const sum = 4 * raw[i]
          + 2 * (raw[i - 1] + raw[i + 1] + raw[i - PLOT_WIDTH] + raw[i + PLOT_WIDTH])
          + raw[i - PLOT_WIDTH - 1] + raw[i - PLOT_WIDTH + 1] + raw[i + PLOT_WIDTH - 1] + raw[i + PLOT_WIDTH + 1]
        const value = Math.round(sum / 16 * 1.8) - 12
        // A bat call is a few milliseconds long, one thin tick; smoothing alone would fade it away.
        const kept = this.ultrasonic ? Math.max(value, raw[i]) : value
        smooth[i] = kept < 0 ? 0 : kept > 255 ? 255 : kept
      }
    }
    if (this.ultrasonic) {
      // At six seconds across, a call of a few milliseconds is a single column; making it three wide keeps it visible.
      const widened = new Uint8Array(smooth.length)
      for (let i = 1; i < smooth.length - 1; i++) widened[i] = Math.max(smooth[i - 1], smooth[i], smooth[i + 1])
      return { strengths: widened, minHz, maxHz }
    }
    return { strengths: smooth, minHz, maxHz }
  }
}
