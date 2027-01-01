const THUMBNAIL_MAX_EDGE = 480
const THUMBNAIL_QUALITY = 0.8

export type ThumbnailOptions = {
  maxEdge?: number
  quality?: number
}

export type ImageInfo = {
  width: number
  height: number
  thumbnail: File
}

export type CompressOptions = {
  /** The encoded file never exceeds this. */
  maxBytes: number
  maxEdge: number
}

export type CompressedImage = {
  file: File
  width: number
  height: number
}

const COMPRESS_QUALITIES = [0.85, 0.75, 0.65]
const COMPRESS_STEPS = 8

// EXIF-blocket (APP1) ligger bland de första segmenten och är högst 64 kB.
const EXIF_SEARCH_BYTES = 256 * 1024
const EXIF_HEADER = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00] // "Exif\0\0"
const ORIENTATION_TAG = 0x0112

const EXIF_IFD_TAG = 0x8769
const PIXEL_X_TAG = 0xa002
const PIXEL_Y_TAG = 0xa003
const TYPE_SHORT = 3

/** Originalets EXIF-segment (markör, längd och innehåll), eller null när filen inte är en JPEG med EXIF. */
async function readExifSegment(file: File): Promise<Uint8Array<ArrayBuffer> | null> {
  const bytes = new Uint8Array(await file.slice(0, EXIF_SEARCH_BYTES).arrayBuffer())
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  let offset = 2
  while (offset + 4 <= bytes.length && bytes[offset] === 0xff) {
    const marker = bytes[offset + 1]
    // Bilddatan börjar; inga fler metadatasegment.
    if (marker === 0xda || marker === 0xd9) return null
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3]
    const end = offset + 2 + length
    if (end > bytes.length) return null
    if (marker === 0xe1 && EXIF_HEADER.every((byte, i) => bytes[offset + 4 + i] === byte)) {
      return bytes.slice(offset, end)
    }
    offset = end
  }
  return null
}

/** Posterna i en IFD som [posten, taggen], inom segmentet; tom när IFD:n ligger utanför. */
function ifdEntries(view: DataView, ifd: number, little: boolean): [number, number][] {
  if (ifd + 2 > view.byteLength) return []
  const entries: [number, number][] = []
  const count = view.getUint16(ifd, little)
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12
    if (entry + 12 > view.byteLength) break
    entries.push([entry, view.getUint16(entry, little)])
  }
  return entries
}

/**
 * En kopia av EXIF-segmentet som stämmer med den nya bilden: orienteringen 1
 * ("rak", canvasen har redan vänt bilden), de nya måtten och utan originalets
 * inbäddade miniatyr (IFD1), som annars skulle visas roterad och med fel mått.
 */
function exifForImage(segment: Uint8Array<ArrayBuffer>, width: number, height: number): Uint8Array<ArrayBuffer> {
  const copy = segment.slice()
  const tiff = 4 + EXIF_HEADER.length
  const view = new DataView(copy.buffer)
  if (tiff + 8 > copy.length) return copy
  const little = view.getUint16(tiff) === 0x4949 // "II"
  const ifd0 = tiff + view.getUint32(tiff + 4, little)
  const entries = ifdEntries(view, ifd0, little)
  const next = ifd0 + 2 + entries.length * 12
  if (entries.length > 0 && next + 4 <= copy.length) view.setUint32(next, 0, little)
  for (const [entry, tag] of entries) {
    if (tag === ORIENTATION_TAG) view.setUint16(entry + 8, 1, little)
    if (tag === EXIF_IFD_TAG) {
      for (const [exifEntry, exifTag] of ifdEntries(view, tiff + view.getUint32(entry + 8, little), little)) {
        if (exifTag !== PIXEL_X_TAG && exifTag !== PIXEL_Y_TAG) continue
        const value = exifTag === PIXEL_X_TAG ? width : height
        if (view.getUint16(exifEntry + 2, little) === TYPE_SHORT) view.setUint16(exifEntry + 8, value, little)
        else view.setUint32(exifEntry + 8, value, little)
      }
    }
  }
  return copy
}

/** Den nya JPEG-filen med EXIF-segmentet direkt efter startmarkören. */
function withExif(jpeg: Uint8Array<ArrayBuffer>, exif: Uint8Array<ArrayBuffer> | null): Blob {
  if (!exif) return new Blob([jpeg], { type: "image/jpeg" })
  return new Blob([jpeg.subarray(0, 2), exif, jpeg.subarray(2)], { type: "image/jpeg" })
}

/**
 * Re-encodes an image as JPEG, lowering the quality and then the size until it fits in `maxBytes`.
 * Originalets EXIF-uppgifter (tid, kamera, position m.m.) följer med. Browser only.
 */
export async function compressImage(file: File, { maxBytes, maxEdge }: CompressOptions, suffix = ""): Promise<CompressedImage> {
  const exif = await readExifSegment(file).catch((error) => {
    // Bilden sparas ändå, utan EXIF; orsaken står i konsolen.
    console.error(`EXIF kunde inte läsas ur ${file.name}:`, error)
    return null
  })
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
  try {
    const base = file.name.replace(/\.[^.]+$/, "") || "photo"
    const canvas = document.createElement("canvas")
    let scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    for (let step = 0; step < COMPRESS_STEPS; step++, scale *= 0.75) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      for (const quality of COMPRESS_QUALITIES) {
        const encoded = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", quality)
        )
        if (!encoded) throw new Error("Compression failed")
        const blob = withExif(
          new Uint8Array(await encoded.arrayBuffer()),
          exif && exifForImage(exif, canvas.width, canvas.height),
        )
        if (blob.size <= maxBytes) {
          return {
            file: new File([blob], `${base}${suffix}.jpg`, { type: "image/jpeg" }),
            width: canvas.width,
            height: canvas.height,
          }
        }
      }
    }
    throw new Error("Image could not be compressed enough")
  } finally {
    bitmap.close()
  }
}

/** Reads an image's size and makes a JPEG thumbnail. Browser only. */
export async function readImageInfo(file: File, options: ThumbnailOptions = {}): Promise<ImageInfo> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
  try {
    const maxEdge = options.maxEdge ?? THUMBNAIL_MAX_EDGE
    const quality = options.quality ?? THUMBNAIL_QUALITY
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality)
    )
    if (!blob) throw new Error("Thumbnail failed")

    const base = file.name.replace(/\.[^.]+$/, "") || "photo"
    return {
      width: bitmap.width,
      height: bitmap.height,
      thumbnail: new File([blob], `${base}-thumb.jpg`, { type: "image/jpeg" }),
    }
  } finally {
    bitmap.close()
  }
}
