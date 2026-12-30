"use client"

import { FileUpload, type UploadedFile } from "@/app/components/ui/FileUpload"
import type { SiggePhoto } from "@/app/lib/dal/sigishund"
import { createSiggePhoto } from "./_actions"

// Dagen i den lokala tiden, som "2015-05-13".
const day = (date: Date) =>
	`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`

/**
 * Sparar en uppladdad bild med dess miniatyr och dagen den togs, om filen sa det, och ger den
 * sparade bilden; kastar felet annars.
 */
export async function saveSiggePhoto(uploaded: UploadedFile, taken: Date | null): Promise<SiggePhoto> {
	if (!uploaded.thumbnailUrl) throw new Error("Miniatyren saknas.")
	const result = await createSiggePhoto(uploaded.url, uploaded.thumbnailUrl, taken ? day(taken) : null)
	if (!result.photo) throw new Error(result.error ?? "Bilden kunde inte sparas.")
	return result.photo
}

/**
 * Lådan väljer bara bilderna; sidan laddar upp dem där man står, var och en i sin egen ruta.
 */
export function PhotoUpload({ onSelect }: { onSelect: (files: File[]) => void }) {
	return <FileUpload folder="sigishund" files={[]} onChange={() => {}} accept="image/*" onSelect={onSelect} />
}
