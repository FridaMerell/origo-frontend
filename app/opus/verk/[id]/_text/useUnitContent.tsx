import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { usePortalContainer } from "@/app/components/ui/ThemeScope"
import type { ReadingAnnotation, ReadingGloss, ReadingUnit } from "@/app/lib/dal/opus"
import WordPanel from "../_word-panel/WordPanel"
import type { Anchor } from "../_word-panel/usePanelPlacement"
import type { PanelTarget } from "../_word-panel/word-panel"
import { highlightContent } from "./highlight"
import { getTextOffset, trimToTokenBounds } from "./text-offsets"

/** Den öppna ordpanelen: vad den gäller och var i texten den hålls. */
type OpenPanel = { target: PanelTarget; anchor: Anchor }

/**
 * Ett styckes text där man kan markera ord och fraser: `content` är texten med dess markeringar,
 * `panel` ordpanelen när den är öppen. Elementet runt `content` får `contentRef` och `onMouseUp`,
 * och får inte innehålla någon annan text (teckenpositionerna räknas i det).
 */
export function useUnitContent<T extends HTMLElement>(unit: ReadingUnit, language: string, onChanged: () => void) {
	const [panel, setPanel] = useState<OpenPanel | null>(null)
	const contentRef = useRef<T>(null)
	const portalContainer = usePortalContainer()

	/** Öppnar panelen för en ny annotation på markeringen `range` (inom styckets text). */
	const selectRange = useCallback(
		(range: Range) => {
			const container = contentRef.current
			if (!container) return
			const rawStart = getTextOffset(container, range.startContainer, range.startOffset)
			const rawEnd = getTextOffset(container, range.endContainer, range.endOffset)
			const [start, end] = trimToTokenBounds(unit.content, Math.min(rawStart, rawEnd), Math.max(rawStart, rawEnd))
			if (start === end) {
				setPanel(null)
				return
			}
			// Markeringen ritas om som ett eget element (se highlightContent) som ersätter webbläsarens blå
			// markering. Panelen hålls vid det elementet; det kopierade området gäller tills det har ritats.
			const selected = range.cloneRange()
			window.getSelection()?.removeAllRanges()
			// Ett ord som redan är sparat som en form av ett eget ord knyts dit direkt. Läsvyns data pekar
			// ut de kända orden i stycket, så det behövs ingen fråga till servern.
			const known = unit.glosses.find(
				gloss =>
					gloss.form !== null &&
					gloss.start_offset === start &&
					gloss.end_offset === end &&
					gloss.lexical_entry.can_edit,
			)
			setPanel({
				target: {
					startOffset: start,
					endOffset: end,
					text: unit.content.slice(start, end),
					knownEntry: known?.lexical_entry,
				},
				anchor: {
					getBoundingClientRect: () =>
						(container.querySelector("[data-pending-mark]") ?? selected).getBoundingClientRect(),
				},
			})
		},
		[unit],
	)

	const onMouseUp = useCallback(() => {
		const container = contentRef.current
		const selection = window.getSelection()
		if (!container || !selection || selection.isCollapsed || selection.rangeCount === 0) {
			setPanel(null)
			return
		}
		const range = selection.getRangeAt(0)
		if (!container.contains(range.commonAncestorContainer)) {
			setPanel(null)
			return
		}
		selectRange(range)
	}, [selectRange])

	// Pekskärm: markeringen görs med handtag och ger inget mouseup. Läs den när den har slutat
	// ändras, och bara när ingen panel redan är öppen (då flyttas markeringen in i formuläret).
	const panelOpen = useRef(false)
	useEffect(() => {
		panelOpen.current = panel !== null
	}, [panel])
	useEffect(() => {
		if (!window.matchMedia("(pointer: coarse)").matches) return
		let timer: number | undefined
		const onChange = () => {
			window.clearTimeout(timer)
			timer = window.setTimeout(() => {
				const container = contentRef.current
				const selection = window.getSelection()
				if (!container || panelOpen.current || !selection || selection.isCollapsed || selection.rangeCount === 0) return
				const range = selection.getRangeAt(0)
				if (container.contains(range.commonAncestorContainer)) selectRange(range)
			}, 600)
		}
		document.addEventListener("selectionchange", onChange)
		return () => {
			window.clearTimeout(timer)
			document.removeEventListener("selectionchange", onChange)
		}
	}, [selectRange])

	/** Öppnar panelen för en befintlig annotation, vid ordet den gäller. */
	function editAnnotation(annotation: ReadingAnnotation, anchor: HTMLElement) {
		if (annotation.start_offset == null || annotation.end_offset == null) return
		setPanel({
			target: {
				startOffset: annotation.start_offset,
				endOffset: annotation.end_offset,
				text: unit.content.slice(annotation.start_offset, annotation.end_offset),
				annotation,
			},
			anchor,
		})
	}

	/** Öppnar panelen för ett eget ord som hittats i texten. */
	function editGloss(gloss: ReadingGloss, anchor: HTMLElement) {
		setPanel({
			target: {
				startOffset: gloss.start_offset,
				endOffset: gloss.end_offset,
				text: unit.content.slice(gloss.start_offset, gloss.end_offset),
				gloss,
			},
			anchor,
		})
	}

	const closePanel = useCallback(() => setPanel(null), [])

	// En ny markering ritas som markerad text; en annotation eller ett känt ord har redan sin egen markering.
	const selection = panel && !panel.target.annotation && !panel.target.gloss ? panel.target : null

	return {
		contentRef,
		onMouseUp,
		editAnnotation,
		content: highlightContent(
			unit.content,
			unit.annotations,
			unit.glosses,
			selection ? { start: selection.startOffset, end: selection.endOffset } : null,
			editAnnotation,
			editGloss,
			gloss => gloss.lexical_entry.can_edit,
		),
		// Utanför texten i DOM:en: ett formulär får inte ligga i ett <p>, och bokens sidor flyttas med
		// `transform`, som annars skulle flytta panelen också.
		panel:
			panel &&
			portalContainer &&
			createPortal(
				<WordPanel
					// En ny markering eller ett annat ord ger en ny panel, ifylld från det ordet.
					key={`${panel.target.startOffset}-${panel.target.endOffset}-${panel.target.annotation?.id ?? (panel.target.gloss ? "ord" : "ny")}`}
					target={panel.target}
					anchor={panel.anchor}
					unitId={unit.id}
					language={language}
					onClose={closePanel}
					onSaved={() => {
						setPanel(null)
						window.getSelection()?.removeAllRanges()
						onChanged()
					}}
				/>,
				portalContainer,
			),
	}
}
