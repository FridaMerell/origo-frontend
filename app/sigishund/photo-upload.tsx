"use client"

import { useState } from "react"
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
 * Varje bild som laddas upp sparas direkt; listan i FileUpload töms sedan, eftersom bilderna
 * syns på sidan.
 */
export function PhotoUpload() {
	const [files, setFiles] = useState<UploadedFile[]>([])
	const [error, setError] = useState<string | null>(null)

	async function save(uploaded: UploadedFile[]) {
		setFiles(uploaded)
		setError(null)
		setError(await saveSiggePhotos(uploaded))
		setFiles([])
	}

	return (
		<div className="flex flex-col gap-2">
			<FileUpload folder="sigishund" files={files} onChange={save} accept="image/*" thumbnailOptions={{}} />
			{error && (
				<p role="alert" className="text-sm text-danger">
					{error}
				</p>
			)}
		</div>
	)
}
