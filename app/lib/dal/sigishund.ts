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
	// Dagen bilden togs, ur filens EXIF ("2015-05-13"); null när filen inte säger det.
	taken_on: string | null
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

// Hur många bilder ur arkivet som hämtas åt gången: först på startsidan, sedan när man rullar.
export const SELECTION = 12

/**
 * En sida ur arkivet i slumpad ordning, utan dagens bild, för startsidan. Samma frö ger samma
 * ordning på varje sida, så att fler kan hämtas när man rullar utan att någon bild kommer två
 * gånger. Startsidan är publik, så sidorna hämtas också utan inloggning.
 */
export const getRandomSiggePhotos = cache(
	async (seed: number, page: number, count: number): Promise<{ photos: SiggePhoto[]; more: boolean }> => {
		const result = await fetchPage<ApiPhoto>(
			PHOTOS,
			{ ordning: "slump", fro: seed, page, page_size: count },
			{ allowAnonymous: true },
		)
		return { photos: result.results.map(withUrls), more: result.next !== null }
	},
)

/** En sida ur arkivet i tidsordning, äldst först och bilder utan datum sist, för tidslinjen. */
export const getTimelineSiggePhotos = cache(
	async (page: number, count: number): Promise<{ photos: SiggePhoto[]; more: boolean }> => {
		const result = await fetchPage<ApiPhoto>(
			PHOTOS,
			{ ordning: "tid", page, page_size: count },
			{ allowAnonymous: true },
		)
		return { photos: result.results.map(withUrls), more: result.next !== null }
	},
)

export const getPhotoOfTheDay = cache(async (): Promise<PhotoOfTheDay | null> => {
	// Smeknamnet skickas bara till inloggade.
	const result = await fetchItem<{ photo: ApiPhoto; nickname?: string | null }>(PHOTO_OF_THE_DAY)
	return result ? { photo: withUrls(result.photo), nickname: result.nickname ?? null } : null
})
