"use client"

import { useState } from "react"
import type { Bookmark, Id } from "@/app/lib/dal/opus"
import { addBookmark, removeBookmark } from "../../../_actions/bookmark-actions"

const byUnit = (bookmarks: Bookmark[]): Record<Id, Id> =>
	Object.fromEntries(bookmarks.map(bookmark => [bookmark.unit, bookmark.id]))

/** Användarens bokmärken i en utgåva: vilka stycken som har ett, och att sätta eller ta bort det. */
export function useBookmarks(
	initialBookmarks: Bookmark[],
	editionId: Id | undefined,
	setError: (error: string | null) => void,
) {
	// Bokmärkta styckens id, mappat till bokmärkets id.
	const [bookmarks, setBookmarks] = useState(() => byUnit(initialBookmarks))
	const [busyUnit, setBusyUnit] = useState<Id | null>(null)

	// New bookmarks from the server replace the local ones.
	const [shownBookmarks, setShownBookmarks] = useState(initialBookmarks)
	if (shownBookmarks !== initialBookmarks) {
		setShownBookmarks(initialBookmarks)
		setBookmarks(byUnit(initialBookmarks))
	}

	async function toggle(unitId: Id) {
		if (editionId == null || busyUnit != null) return
		setBusyUnit(unitId)
		setError(null)
		const existing = bookmarks[unitId]
		try {
			if (existing) {
				await removeBookmark(existing)
				setBookmarks(prev => {
					const next = { ...prev }
					delete next[unitId]
					return next
				})
			} else {
				const created = await addBookmark(editionId, unitId)
				setBookmarks(prev => ({ ...prev, [unitId]: created.id }))
			}
		} catch {
			setError("Bokmärket kunde inte sparas.")
		} finally {
			setBusyUnit(null)
		}
	}

	return { isBookmarked: (unitId: Id) => Boolean(bookmarks[unitId]), toggle, busyUnit }
}
