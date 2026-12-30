"use client"

import { FileUpload, type UploadedFile } from "@/app/components/ui/FileUpload"
import { createSiggePhoto } from "./_actions"

/**
 * Sparar uppladdade bilder med deras miniatyrer. Ger felet att visa, eller null när alla sparades.
 * Används av lådan och av sidans släppyta.
 */
export async function saveSiggePhotos(uploaded: UploadedFile[]): Promise<string | null> {
	const results = await Promise.all(
		uploaded.map(file =>
			file.thumbnailUrl
				? createSiggePhoto(file.url, file.thumbnailUrl)
				: Promise.resolve({ ok: false, error: "Miniatyren saknas." }),
		),
	)
	const failed = results.filter(result => !result.ok)
	return failed.length > 0
		? `${failed.length} av ${uploaded.length} bilder kunde inte sparas: ${failed[0].error ?? "okänt fel"}`
		: null
}

/**
 * Lådan väljer bara bilderna; sidan laddar upp dem i den tomma platsen, där uppladdningen syns.
 */
export function PhotoUpload({ onSelect }: { onSelect: (files: File[]) => void }) {
	return <FileUpload folder="sigishund" files={[]} onChange={() => {}} accept="image/*" onSelect={onSelect} />
}
