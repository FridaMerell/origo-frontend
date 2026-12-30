"use client"

import type { ReactNode } from "react"
import { Bookmark as BookmarkIcon } from "lucide-react"
import type { AlignmentRow, Bookmark } from "@/app/lib/dal/opus"
import type { Column } from "./columns"
import { useBookmarks } from "./useBookmarks"

/** Ritar bokmärkesknappen för en rad. I tabellen syns den vid hovring; på mobil (ingen hovring) alltid. */
export type RenderBookmark = (row: AlignmentRow, alwaysVisible: boolean) => ReactNode

/**
 * Bokmärken på referensutgåvans (första kolumnens) stycke för en rad. Rader utan text i den
 * kolumnen (luckor) kan inte bokmärkas. Returnerar en funktion som ritar radens knapp.
 */
export function useRowBookmarks(
	initialBookmarks: Bookmark[],
	columns: Column[],
	setError: (error: string | null) => void,
): RenderBookmark {
	const { isBookmarked, toggle, busyUnit } = useBookmarks(initialBookmarks, columns[0]?.editionId, setError)

	function referenceUnit(row: AlignmentRow) {
		const referenceVersionId = columns[0]?.versionId
		const cell = row.cells.find(c => c.alignment_version === referenceVersionId)
		return cell?.kind === "text" ? cell.units[0] : null
	}

	return function bookmarkButton(row, alwaysVisible) {
		const unit = referenceUnit(row)
		if (!unit) return null
		const bookmarked = isBookmarked(unit.id)
		return (
			<button
				type='button'
				title={bookmarked ? "Ta bort bokmärke" : "Lägg till bokmärke"}
				aria-label={bookmarked ? "Ta bort bokmärke" : "Lägg till bokmärke"}
				aria-pressed={bookmarked}
				disabled={busyUnit === unit.id}
				onClick={() => toggle(unit.id)}
				className={`rounded p-1 hover:bg-text/10 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer ${
					bookmarked
						? "text-primary"
						: alwaysVisible
							? "text-text/30"
							: "text-text/30 opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100"
				}`}>
				<BookmarkIcon size={alwaysVisible ? 16 : 14} fill={bookmarked ? "currentColor" : "none"} />
			</button>
		)
	}
}
