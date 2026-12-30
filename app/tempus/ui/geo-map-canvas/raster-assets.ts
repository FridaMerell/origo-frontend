import type { GlyphAssetKind } from "@/app/tempus/ui/geo-map-canvas/glyph-assets"
import jordebokReference from "@/app/tempus/ui/geo-map/assets/jordebok-reference.png"
import coniferDetail01 from "./assets/conifer-detail-01.png"
import coniferDetail02 from "./assets/conifer-detail-02.png"
import coniferDetail03 from "./assets/conifer-detail-03.png"
import coniferDetail4 from "./assets/conifer-detail-4.png"
import coniferDetail5 from "./assets/conifer-detail-5.png"
import coniferDetail6 from "./assets/conifer-detail-6.png"
import coniferDetail7 from "./assets/conifer-detail-7.png"
import coniferDetail8 from "./assets/conifer-detail-8.png"
import deciduousDetail01 from "./assets/deciduous-detail-01.png"
import deciduousDetail02 from "./assets/deciduous-detail-02.png"
import deciduousDetail03 from "./assets/deciduous-detail-03.png"
import deciduousDetail04 from "./assets/deciduous-detail-04.png"
import deciduousDetail05 from "./assets/deciduous-detail-05.png"
import deciduousDetail06 from "./assets/deciduous-detail-06.png"
import fieldDetail01 from "./assets/field-detail-01.png"
import fieldDetail02 from "./assets/field-detail-02.png"
import fieldDetail03 from "./assets/field-detail-03.png"
import fieldDetail04 from "./assets/field-detail-04.png"
import fieldOverview01 from "./assets/field-overview-01.png"
import fieldOverview02 from "./assets/field-overview-02.png"
import generalDetail01 from "./assets/general-detail-01.png"
import meadowDetail01 from "./assets/meadow-detail-01.png"
import meadowDetail02 from "./assets/meadow-detail-02.png"
import meadowDetail03 from "./assets/meadow-detail-03.png"
import openOverview01 from "./assets/open-overview-01.png"
import openDetail03 from "./assets/open-detail-03.png"
import openDetail04 from "./assets/open-detail-04.png"
import openDetail05 from "./assets/open-detail-05.png"
import openDetail06 from "./assets/open-detail-06.png"
import openDetail07 from "./assets/open-detail-07.png"
import openDetail08 from "./assets/open-detail-08.png"

type SourceCrop = { x: number; y: number; width: number; height: number }

export type RasterSprite = {
  src: string
  width: number
  height: number
  crop: SourceCrop
  preserveAlpha?: boolean
}

export type RasterSet = {
  variants: readonly RasterSprite[]
  overviewVariants?: readonly RasterSprite[]
  detailVariants?: readonly RasterSprite[]
  thin?: RasterSprite
  cell: number
  step: number
  keep: number
}

const sourceSprite = (src: string, crop: SourceCrop): RasterSprite => ({ src, width: crop.width, height: crop.height, crop })
const sprite = (crop: SourceCrop): RasterSprite => sourceSprite(jordebokReference.src, crop)
const transparentSprite = (src: string, width: number, height: number): RasterSprite => ({ src, width, height, crop: { x: 0, y: 0, width, height }, preserveAlpha: true })
// Every PNG in ./assets/ as a plain static import, the way jordebokReference
// is loaded above. `import.meta.glob` is Vite syntax that Next does not
// support: it worked in `next dev` but came out empty in the production
// build, so live fell back to the legend crops everywhere. A new file in
// ./assets/ needs its own line here.
const localPngFiles: Record<string, { src: string }> = {
  "conifer-detail-01.png": coniferDetail01,
  "conifer-detail-02.png": coniferDetail02,
  "conifer-detail-03.png": coniferDetail03,
  "conifer-detail-4.png": coniferDetail4,
  "conifer-detail-5.png": coniferDetail5,
  "conifer-detail-6.png": coniferDetail6,
  "conifer-detail-7.png": coniferDetail7,
  "conifer-detail-8.png": coniferDetail8,
  "deciduous-detail-01.png": deciduousDetail01,
  "deciduous-detail-02.png": deciduousDetail02,
  "deciduous-detail-03.png": deciduousDetail03,
  "deciduous-detail-04.png": deciduousDetail04,
  "deciduous-detail-05.png": deciduousDetail05,
  "deciduous-detail-06.png": deciduousDetail06,
  "field-detail-01.png": fieldDetail01,
  "field-detail-02.png": fieldDetail02,
  "field-detail-03.png": fieldDetail03,
  "field-detail-04.png": fieldDetail04,
  "field-overview-01.png": fieldOverview01,
  "field-overview-02.png": fieldOverview02,
  "general-detail-01.png": generalDetail01,
  "meadow-detail-01.png": meadowDetail01,
  "meadow-detail-02.png": meadowDetail02,
  "meadow-detail-03.png": meadowDetail03,
  "open-overview-01.png": openOverview01,
  "open-detail-03.png": openDetail03,
  "open-detail-04.png": openDetail04,
  "open-detail-05.png": openDetail05,
  "open-detail-06.png": openDetail06,
  "open-detail-07.png": openDetail07,
  "open-detail-08.png": openDetail08,
}
const localPngNames = Object.keys(localPngFiles)

// A whole series by its stem: every "<stem>-<anything>.png", however many
// files there are.
const series = (stem: string) => localPngNames.filter((name) => name.startsWith(`${stem}-`))

// Series follow the files on disk. Only the forest lists are hand-picked: the
// conifer set leaves out stray copies, and mixed forest borrows from both.
const RASTER_FILE_MANIFEST = {
  agriculture: { overview: series("field-overview"), detail: series("field-detail") },
  coniferousForest: { overview: series("conifer-overview"), detail: [
    "conifer-detail-01.png",
    "conifer-detail-02.png",
    "conifer-detail-03.png",
    "conifer-detail-4.png",
    "conifer-detail-5.png",
    "conifer-detail-6.png",
    "conifer-detail-7.png",
    "conifer-detail-8.png",
  ]},
  mixedForest: { overview: series("mixed-forest-overview"), detail: [
    "deciduous-detail-01.png",
    "deciduous-detail-02.png",
    "deciduous-detail-03.png",
    "conifer-detail-4.png",
    "conifer-detail-5.png",
    "conifer-detail-6.png",
    "conifer-detail-7.png",
    "conifer-detail-8.png",
  ] },
  deciduousForest: { overview: series("deciduous-overview"), detail: series("deciduous-detail") },
  grass: { overview: series("meadow-overview"), detail: series("meadow-detail") },
  wetland: { overview: series("wetland-overview"), detail: series("wetland-detail") },
  open: { overview: series("open-overview"), detail: series("open-detail") },
  general: { overview: series("general-overview"), detail: series("general-detail") },
  building: { overview: series("building-overview"), detail: series("building-detail") },
}

function registeredSprites(filenames: readonly string[], width: number, height: number, fallback: readonly RasterSprite[]) {
  const sprites = filenames.flatMap((filename) => {
    const src = localPngFiles[filename]?.src
    return src ? [transparentSprite(src, width, height)] : []
  })
  return sprites.length ? sprites : fallback
}

// Small excerpts from the reference legend, not generated illustrations.
// `getImage` makes their paper pixels transparent during the first load.
export type RasterAssetKind = GlyphAssetKind | "mixed-forest" | "grass" | "general" | "building"

// field-overview-*.png don't exist yet (only the field-detail-* furrow
// texture has been delivered). The tiny legend-sheet crop is never an
// acceptable fallback for this seamless tile — it's a thin sliver never
// meant to be stretched across a whole field tile, and reads as almost blank
// once it is — so overview falls back to the real, already-tiled detail
// texture instead, and if even that were ever missing, drawSeamlessGroup
// (see its own guard) just draws nothing rather than the legend crop.
const agricultureDetailVariants = registeredSprites(RASTER_FILE_MANIFEST.agriculture.detail, 160, 160, [])

export const RASTER_ASSETS: Partial<Record<RasterAssetKind, RasterSet>> = {
  agriculture: { cell: 12, step: 7, keep: 0.58, variants: agricultureDetailVariants,
    overviewVariants: registeredSprites(RASTER_FILE_MANIFEST.agriculture.overview, 160, 160, agricultureDetailVariants),
    detailVariants: agricultureDetailVariants,
  },
  open: { cell: 12, step: 8, keep: 0.6, variants: [
    sprite({ x: 1302, y: 151, width: 43, height: 43 }), sprite({ x: 1350, y: 153, width: 42, height: 42 }),
    sprite({ x: 1303, y: 201, width: 42, height: 39 }), sprite({ x: 1350, y: 201, width: 42, height: 39 }),
  ], overviewVariants: registeredSprites(RASTER_FILE_MANIFEST.open.overview, 160, 160, []), detailVariants: registeredSprites(RASTER_FILE_MANIFEST.open.detail, 160, 160, []) },
  grass: { cell: 12, step: 9, keep: 0.52, variants: [
    sprite({ x: 1302, y: 383, width: 43, height: 41 }), sprite({ x: 1350, y: 383, width: 42, height: 41 }),
    sprite({ x: 1302, y: 428, width: 43, height: 39 }), sprite({ x: 1350, y: 428, width: 42, height: 39 }),
  ], overviewVariants: registeredSprites(RASTER_FILE_MANIFEST.grass.overview, 160, 160, []), detailVariants: registeredSprites(RASTER_FILE_MANIFEST.grass.detail, 160, 160, []) },
  general: { cell: 12, step: 12, keep: 0.35, variants: [
    sprite({ x: 1304, y: 154, width: 38, height: 38 }), sprite({ x: 1352, y: 202, width: 38, height: 36 }),
  ], overviewVariants: registeredSprites(RASTER_FILE_MANIFEST.general.overview, 160, 160, []), detailVariants: registeredSprites(RASTER_FILE_MANIFEST.general.detail, 160, 160, [
    sprite({ x: 1304, y: 154, width: 38, height: 38 }), sprite({ x: 1352, y: 202, width: 38, height: 36 }),
  ]) },
  forest: { cell: 12, step: 8, keep: 0.72, variants: [
    sprite({ x: 1302, y: 268, width: 43, height: 41 }), sprite({ x: 1350, y: 268, width: 42, height: 41 }),
    sprite({ x: 1302, y: 313, width: 43, height: 39 }), sprite({ x: 1350, y: 313, width: 42, height: 39 }),
  ], overviewVariants: registeredSprites(RASTER_FILE_MANIFEST.coniferousForest.overview, 160, 160, []), detailVariants: registeredSprites(RASTER_FILE_MANIFEST.coniferousForest.detail, 160, 160, [
    sprite({ x: 1302, y: 268, width: 43, height: 41 }), sprite({ x: 1350, y: 268, width: 42, height: 41 }),
    sprite({ x: 1302, y: 313, width: 43, height: 39 }), sprite({ x: 1350, y: 313, width: 42, height: 39 }),
  ]) },
  "mixed-forest": { cell: 12, step: 8, keep: 0.72, variants: [
    sprite({ x: 1302, y: 268, width: 43, height: 41 }), sprite({ x: 1350, y: 268, width: 42, height: 41 }),
    sprite({ x: 1302, y: 313, width: 43, height: 39 }), sprite({ x: 1350, y: 313, width: 42, height: 39 }),
  ], overviewVariants: registeredSprites(RASTER_FILE_MANIFEST.mixedForest.overview, 160, 160, []), detailVariants: registeredSprites(RASTER_FILE_MANIFEST.mixedForest.detail, 160, 160, [
    sprite({ x: 1302, y: 268, width: 43, height: 41 }), sprite({ x: 1350, y: 268, width: 42, height: 41 }),
    sprite({ x: 1302, y: 313, width: 43, height: 39 }), sprite({ x: 1350, y: 313, width: 42, height: 39 }),
  ]) },
  "deciduous-forest": { cell: 12, step: 8, keep: 0.67, variants: [
    sprite({ x: 1308, y: 270, width: 34, height: 37 }), sprite({ x: 1355, y: 271, width: 32, height: 37 }),
    sprite({ x: 1310, y: 315, width: 32, height: 35 }), sprite({ x: 1357, y: 315, width: 31, height: 35 }),
  ], overviewVariants: registeredSprites(RASTER_FILE_MANIFEST.deciduousForest.overview, 160, 160, []), detailVariants: registeredSprites(RASTER_FILE_MANIFEST.deciduousForest.detail, 160, 160, [
    sprite({ x: 1308, y: 270, width: 34, height: 37 }), sprite({ x: 1355, y: 271, width: 32, height: 37 }),
    sprite({ x: 1310, y: 315, width: 32, height: 35 }), sprite({ x: 1357, y: 315, width: 31, height: 35 }),
  ]) },
  wetland: { cell: 12, step: 7, keep: 0.68, variants: [
    sprite({ x: 1302, y: 495, width: 43, height: 41 }), sprite({ x: 1350, y: 495, width: 42, height: 41 }),
    sprite({ x: 1302, y: 540, width: 43, height: 39 }), sprite({ x: 1350, y: 540, width: 42, height: 39 }),
  ], overviewVariants: registeredSprites(RASTER_FILE_MANIFEST.wetland.overview, 160, 160, []), detailVariants: registeredSprites(RASTER_FILE_MANIFEST.wetland.detail, 160, 160, [
    sprite({ x: 1302, y: 495, width: 43, height: 41 }), sprite({ x: 1350, y: 495, width: 42, height: 41 }),
    sprite({ x: 1302, y: 540, width: 43, height: 39 }), sprite({ x: 1350, y: 540, width: 42, height: 39 }),
  ]) },
  // No building glyph exists in the reference legend yet — falls back to the
  // "general" crop as a neutral placeholder until real files land in
  // ./assets/ (building-overview-01..08.png, building-detail-01..08.png).
  building: { cell: 12, step: 10, keep: 0.6, variants: [
    sprite({ x: 1304, y: 154, width: 38, height: 38 }),
  ], overviewVariants: registeredSprites(RASTER_FILE_MANIFEST.building.overview, 160, 160, []), detailVariants: registeredSprites(RASTER_FILE_MANIFEST.building.detail, 160, 160, [
    sprite({ x: 1304, y: 154, width: 38, height: 38 }),
  ]) },
}

const sourceCache = new Map<string, HTMLImageElement>()
const inkCropCache = new Map<string, HTMLCanvasElement>()

function cropKey(sprite: RasterSprite) {
  const { x, y, width, height } = sprite.crop
  return `${sprite.src}:${x}:${y}:${width}:${height}`
}

function makeInkCrop(source: HTMLImageElement, sprite: RasterSprite): HTMLCanvasElement {
  const canvas = document.createElement("canvas")
  canvas.width = sprite.crop.width
  canvas.height = sprite.crop.height
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) throw new Error("Kunde inte förbereda karttexturen.")

  const { x, y, width, height } = sprite.crop
  context.drawImage(source, x, y, width, height, 0, 0, width, height)
  if (!sprite.preserveAlpha) {
    const pixels = context.getImageData(0, 0, width, height)
    for (let index = 0; index < pixels.data.length; index += 4) {
      const luminance = pixels.data[index]! * 0.2126 + pixels.data[index + 1]! * 0.7152 + pixels.data[index + 2]! * 0.0722
      pixels.data[index + 3] = Math.min(pixels.data[index + 3]!, Math.max(0, Math.min(255, (195 - luminance) * 2.35)))
    }
    context.putImageData(pixels, 0, 0)
  }
  return canvas
}

// Registered per-file sprites (transparentSprite/preserveAlpha) declare a
// width/height guess at registration time, before the real file is known —
// the manifest only has a filename then. If the delivered PNG turns out a
// different size (e.g. a square asset where a wide strip was assumed), the
// stale guess becomes a source-rectangle mismatch in makeInkCrop: the canvas
// samples past the image's real bounds, distorting or effectively hiding the
// sprite. Once the image has actually loaded, correct the sprite in place to
// its real dimensions — sprite() legend crops are excluded (preserveAlpha is
// unset there) since their width/height are deliberate sub-regions of a
// shared reference sheet, not a size to autodetect.
function syncPreserveAlphaSize(sprite: RasterSprite, image: HTMLImageElement) {
  if (!sprite.preserveAlpha) return
  if (sprite.width === image.naturalWidth && sprite.height === image.naturalHeight) return
  sprite.width = image.naturalWidth
  sprite.height = image.naturalHeight
  sprite.crop = { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight }
}

// A crop is cleaned once and then reused on every pan and zoom frame.
export function getImage(sprite: RasterSprite, onReady?: () => void): CanvasImageSource | null {
  const source = sourceCache.get(sprite.src)
  if (source?.complete && source.naturalWidth > 0) {
    syncPreserveAlphaSize(sprite, source)
    const key = cropKey(sprite)
    const cachedCrop = inkCropCache.get(key)
    if (cachedCrop) return cachedCrop
    const inkCrop = makeInkCrop(source, sprite)
    inkCropCache.set(key, inkCrop)
    return inkCrop
  }

  const key = cropKey(sprite)
  const cachedCrop = inkCropCache.get(key)
  if (cachedCrop) return cachedCrop

  if (!source) {
    const image = new Image()
    image.onload = () => onReady?.()
    sourceCache.set(sprite.src, image)
    image.src = sprite.src
  }
  return null
}

// A numbered asset series may be only partly delivered while it is being made.
// Start every load, then return only sprites that are ready to draw so missing
// numbers never create random holes in a polygon.
export function getReadySprites(sprites: readonly RasterSprite[], onReady?: () => void): readonly RasterSprite[] {
  const ready: RasterSprite[] = []
  for (const sprite of sprites) {
    if (getImage(sprite, onReady)) ready.push(sprite)
  }
  return ready
}
