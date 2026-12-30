import { readImageInfo, type ThumbnailOptions } from "@/app/lib/image-thumbnail"

export type UploadFolder = "verso" | "flux" | "apsis" | "sigishund"

export type UploadedFile = { url: string; name: string; thumbnailUrl?: string }

async function postFile(file: File, folder: UploadFolder, uploadUrl: string) {
  const body = new FormData()
  body.set("file", file)
  body.set("folder", folder)
  const response = await fetch(uploadUrl, { method: "POST", body })
  if (!response.ok) throw new Error("Upload failed")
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
      const thumbnailUrl = thumbnailOptions
        ? (await postFile((await readImageInfo(file, thumbnailOptions)).thumbnail, folder, uploadUrl)).url
        : undefined
      const blob = await postFile(file, folder, uploadUrl)
      return { url: blob.url, name: blob.pathname.split("/").pop() ?? blob.pathname, thumbnailUrl }
    }),
  )
}
