import { getCsrfToken } from "@/app/actions/auth"
import { volumeFileUrl } from "@/app/lib/files"
import { readImageInfo, type ThumbnailOptions } from "@/app/lib/image-thumbnail"

export type UploadFolder = "verso" | "flux" | "apsis" | "sigishund"

export type UploadedFile = { url: string; name: string; thumbnailUrl?: string }

// Volymen tar bara emot bilder vars ändelse stämmer med innehållet. En bild utan ändelse
// (till exempel dragen från en annan flik) får den som hör till dess typ.
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/heic": ".heic",
  "image/heif": ".heif",
}

// Sigishunds filer laddas upp direkt till Djangos filvolym, utan omväg via Next.
async function putOnVolume(file: File, folder: UploadFolder) {
  const dot = file.name.lastIndexOf(".")
  const base = (dot > 0 ? file.name.slice(0, dot) : file.name).replace(/[\\/]/g, "") || "file"
  const ext = dot > 0 ? file.name.slice(dot) : (EXTENSIONS[file.type] ?? "")
  const pathname = `${folder}/${base}-${crypto.randomUUID()}${ext}`
  const body = new FormData()
  body.set("file", file)
  const url = volumeFileUrl(pathname)
  const csrfToken = await getCsrfToken()
  if (!csrfToken) throw new Error("Du är inte inloggad.")
  const response = await fetch(url, { method: "PUT", body, credentials: "include", headers: { "X-CSRFToken": csrfToken } })
  if (response.status !== 201) {
    const detail = await response.json().then((data: { detail?: string }) => data.detail).catch(() => undefined)
    throw new Error(detail || `servern svarade ${response.status}`)
  }
  return { url, pathname }
}

async function postFile(file: File, folder: UploadFolder, uploadUrl: string) {
  if (folder === "sigishund") return putOnVolume(file, folder)
  const body = new FormData()
  body.set("file", file)
  body.set("folder", folder)
  const response = await fetch(uploadUrl, { method: "POST", body })
  if (!response.ok) {
    const detail = await response.json().then((data: { error?: string }) => data.error).catch(() => undefined)
    throw new Error(detail || `servern svarade ${response.status}`)
  }
  return (await response.json()) as { url: string; pathname: string }
}

/** Uploads a file to the storage bucket through /api/upload and returns its URL. Browser only. */
export async function uploadFile(file: File, folder: UploadFolder = "verso"): Promise<string> {
  return (await postFile(file, folder, "/api/upload")).url
}

/**
 * Laddar upp filerna, var och en med en miniatyr först när `thumbnailOptions` ges.
 * Används av FileUpload och av sidor som tar emot filer släppta var som helst. Bara i webbläsaren.
 */
export async function uploadFiles(
  files: File[],
  folder: UploadFolder,
  { uploadUrl = "/api/upload", thumbnailOptions }: { uploadUrl?: string; thumbnailOptions?: ThumbnailOptions } = {},
): Promise<UploadedFile[]> {
  return Promise.all(
    files.map(async file => {
      // Webbläsaren kan inte läsa alla bildformat (HEIC i Chrome och Edge); då går ingen miniatyr att göra.
      const info = thumbnailOptions
        ? await readImageInfo(file, thumbnailOptions).catch(() => {
            throw new Error(`${file.name} kunde inte läsas av webbläsaren. Spara den som JPEG och försök igen.`)
          })
        : undefined
      const thumbnailUrl = info ? (await postFile(info.thumbnail, folder, uploadUrl)).url : undefined
      const blob = await postFile(file, folder, uploadUrl)
      return { url: blob.url, name: blob.pathname.split("/").pop() ?? blob.pathname, thumbnailUrl }
    }),
  )
}
