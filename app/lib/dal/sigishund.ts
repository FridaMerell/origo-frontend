import { cache } from "react"
import { fetchItem } from "@/app/lib/dal/client"
import { fetchPage } from "@/app/lib/dal/pagination"
import { storageUrlForKey } from "@/app/lib/storage"

const PHOTOS = "/api/sigishund/photos/"
const PHOTO_OF_THE_DAY = "/api/sigishund/photo-of-the-day/"

export type ApiPhoto = {
	id: number
	path: string
	thumbnail_path: string
	// Skickas bara till inloggade.
	uploaded_by?: number
	uploaded_by_name?: string
	created_at: string
	last_featured_on: string | null
}

// Django keeps the R2 keys; the browser reads the files through /api/files by
// their storage URL, so the keys are turned into URLs here, on the server.
export type SiggePhoto = Omit<ApiPhoto, "path" | "thumbnail_path"> & {
	url: string
	thumbnailUrl: string
}

export type PhotoOfTheDay = { photo: SiggePhoto; nickname: string | null }

export function withUrls({ path, thumbnail_path, ...photo }: ApiPhoto): SiggePhoto {
	return { ...photo, url: storageUrlForKey(path), thumbnailUrl: storageUrlForKey(thumbnail_path) }
}

/** A random selection of photos, without the day's photo, for the start page. */
export const getRandomSiggePhotos = cache(async (count: number): Promise<SiggePhoto[]> => {
	const result = await fetchPage<ApiPhoto>(PHOTOS, { ordning: "slump", page: 1, page_size: count })
	return result.results.map(withUrls)
})

export const getPhotoOfTheDay = cache(async (): Promise<PhotoOfTheDay | null> => {
	// Smeknamnet skickas bara till inloggade.
	const result = await fetchItem<{ photo: ApiPhoto; nickname?: string | null }>(PHOTO_OF_THE_DAY)
	return result ? { photo: withUrls(result.photo), nickname: result.nickname ?? null } : null
})
