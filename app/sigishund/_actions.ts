"use server"

import { revalidatePath } from "next/cache"
import { fetchOrigoApi } from "@/app/lib/api-client"
import { firstErrorMessage } from "@/app/lib/api-errors"
import { authedJsonHeaders } from "@/app/lib/auth-headers"
import { volumeKeyFromUrl } from "@/app/lib/files"
import { type ApiPhoto, getRandomSiggePhotos, getTimelineSiggePhotos, SELECTION, type SiggePhoto, withUrls } from "@/app/lib/dal/sigishund"

const PHOTOS = "/api/sigishund/photos/"
const NICKNAMES = "/api/sigishund/nicknames/"

export type SigishundResult = { ok: boolean; error?: string }

async function send(path: string, method: "POST" | "DELETE", body?: unknown): Promise<SigishundResult> {
	const response = await fetchOrigoApi(path, {
		method,
		headers: await authedJsonHeaders(),
		body: body === undefined ? undefined : JSON.stringify(body),
	})
	if (!response.ok) {
		return { ok: false, error: firstErrorMessage(await response.text().catch(() => ""), response.status) }
	}
	revalidatePath("/sigishund")
	return { ok: true }
}

/**
 * Sparar en uppladdad bild och dess miniatyr; Django får bara deras nycklar på filvolymen.
 * Ger tillbaka den sparade bilden, som sidan lägger in före den tomma platsen. Sidan laddas
 * inte om, så urvalet som redan visas ligger kvar.
 */
export async function createSiggePhoto(
	url: string,
	thumbnailUrl: string,
	// Dagen bilden togs, ur filens EXIF ("2015-05-13"), eller null.
	takenOn: string | null,
): Promise<SigishundResult & { photo?: SiggePhoto }> {
	const path = volumeKeyFromUrl(url)
	const thumbnail_path = volumeKeyFromUrl(thumbnailUrl)
	if (!path || !thumbnail_path) return { ok: false, error: "Bilden hamnade inte i lagringen." }
	const taken_on = takenOn && /^\d{4}-\d{2}-\d{2}$/.test(takenOn) ? takenOn : null
	const response = await fetchOrigoApi(PHOTOS, {
		method: "POST",
		headers: await authedJsonHeaders(),
		body: JSON.stringify({ path, thumbnail_path, taken_on }),
	})
	if (!response.ok) {
		return { ok: false, error: firstErrorMessage(await response.text().catch(() => ""), response.status) }
	}
	return { ok: true, photo: withUrls((await response.json()) as ApiPhoto) }
}

/**
 * Sätter dagen bilden togs, för en bild vars fil inte säger det, och ger tillbaka den sparade
 * bilden. Sidan laddas inte om, så urvalet som visas ligger kvar.
 */
export async function setSiggePhotoDate(
	id: number,
	takenOn: string,
): Promise<SigishundResult & { photo?: SiggePhoto }> {
	if (!Number.isInteger(id) || !/^\d{4}-\d{2}-\d{2}$/.test(takenOn)) return { ok: false, error: "Ogiltig dag." }
	const response = await fetchOrigoApi(`${PHOTOS}${id}/`, {
		method: "PATCH",
		headers: await authedJsonHeaders(),
		body: JSON.stringify({ taken_on: takenOn }),
	})
	if (!response.ok) {
		return { ok: false, error: firstErrorMessage(await response.text().catch(() => ""), response.status) }
	}
	return { ok: true, photo: withUrls((await response.json()) as ApiPhoto) }
}

/** Nästa sida ur arkivet i besökets ordning, när man rullar mot slutet. Kräver ingen inloggning. */
export async function loadSiggePhotos(seed: number, page: number): Promise<{ photos: SiggePhoto[]; more: boolean }> {
	if (!Number.isInteger(seed) || seed < 0 || !Number.isInteger(page) || page < 2) return { photos: [], more: false }
	return getRandomSiggePhotos(seed, page, SELECTION)
}

/** Nästa sida av tidslinjen, när man rullar mot slutet. Kräver ingen inloggning. */
export async function loadTimelinePhotos(page: number): Promise<{ photos: SiggePhoto[]; more: boolean }> {
	if (!Number.isInteger(page) || page < 2) return { photos: [], more: false }
	return getTimelineSiggePhotos(page, SELECTION)
}

export async function deleteSiggePhoto(id: number): Promise<SigishundResult> {
	return send(`${PHOTOS}${id}/`, "DELETE")
}

export async function addNickname(name: string): Promise<SigishundResult> {
	return send(NICKNAMES, "POST", { name })
}

export async function deleteNickname(id: number): Promise<SigishundResult> {
	return send(`${NICKNAMES}${id}/`, "DELETE")
}
