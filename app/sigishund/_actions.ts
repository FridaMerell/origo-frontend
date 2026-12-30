"use server"

import { revalidatePath } from "next/cache"
import { fetchOrigoApi } from "@/app/lib/api-client"
import { firstErrorMessage } from "@/app/lib/api-errors"
import { authedJsonHeaders } from "@/app/lib/auth-headers"
import { volumeKeyFromUrl } from "@/app/lib/files"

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

/** Sparar en uppladdad bild och dess miniatyr; Django får bara deras nycklar på filvolymen. */
export async function createSiggePhoto(url: string, thumbnailUrl: string): Promise<SigishundResult> {
	const path = volumeKeyFromUrl(url)
	const thumbnail_path = volumeKeyFromUrl(thumbnailUrl)
	if (!path || !thumbnail_path) return { ok: false, error: "Bilden hamnade inte i lagringen." }
	return send(PHOTOS, "POST", { path, thumbnail_path })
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
