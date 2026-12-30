import { useCallback, useLayoutEffect, useRef, useState } from "react"
import type { AlignmentMatrix, Id } from "@/app/lib/dal/opus"

/** Var läsaren hamnar i en laddad text: på sidan där stycket börjar, eller först eller sist. */
export type Landing = { unit: Id } | "start" | "end"

/** Texten som visas och var den öppnas. */
export type Shown = { matrix: AlignmentMatrix; landing: Landing }

type Pages = {
	page: number
	count: number
	/** Avståndet i pixlar från en sida till nästa. */
	step: number
	/** Styckena som börjar på sidan; på en sida mitt i ett långt stycke, det stycket. */
	units: Id[]
	/** Bläddring glider; ett hopp eller en ändrad skärmstorlek byter sida direkt. */
	animate: boolean
}

/**
 * Delar in texten i skärmstora sidor. Texten (`textRef`) är satt i CSS-spalter som fortsätter åt
 * höger utanför sidan; en sida är de spalter som ryms i elementets bredd. Vid ändrad storlek mäts
 * sidorna om, och man är kvar vid samma stycke.
 */
export function usePages(shown: Shown) {
	const textRef = useRef<HTMLDivElement>(null)
	/** Dit man återvänder när sidorna mäts om. */
	const placeRef = useRef<Landing>(shown.landing)
	/** Styckena i ordning med sidan de börjar på, från senaste mätningen. */
	const startsRef = useRef<{ unit: Id; page: number }[]>([])
	const [pages, setPages] = useState<Pages | null>(null)

	const unitsOn = useCallback((page: number) => {
		const starting = startsRef.current.filter(start => start.page === page)
		const visible = starting.length > 0 ? starting : startsRef.current.filter(start => start.page < page).slice(-1)
		return visible.map(start => start.unit)
	}, [])

	const measure = useCallback(() => {
		const text = textRef.current
		// Dold (titelbladet visas): mäts när texten syns igen.
		if (!text || text.clientWidth === 0) return
		const gap = Number.parseFloat(getComputedStyle(text).columnGap) || 0
		const step = text.clientWidth + gap
		const count = Math.max(1, Math.ceil((text.scrollWidth + gap) / step - 0.05))
		const origin = text.getBoundingClientRect().left
		startsRef.current = [...text.querySelectorAll<HTMLElement>("[data-unit]")].map(element => ({
			unit: Number(element.dataset.unit),
			page: pageAt(element, origin, step),
		}))
		const place = placeRef.current
		const target =
			place === "start"
				? 0
				: place === "end"
					? count - 1
					: (startsRef.current.find(start => start.unit === place.unit)?.page ?? 0)
		const page = Math.min(Math.max(0, target), count - 1)
		const units = unitsOn(page)
		if (typeof place === "string" && units.length > 0) placeRef.current = { unit: units[0] }
		setPages({ page, count, step, units, animate: false })
	}, [unitsOn])

	useLayoutEffect(() => {
		placeRef.current = shown.landing
		measure()
	}, [shown, measure])

	useLayoutEffect(() => {
		const text = textRef.current
		if (!text) return
		const observer = new ResizeObserver(measure)
		observer.observe(text)
		// Ett typsnitt som laddas klart ändrar radbrytningen men inte elementets storlek.
		document.fonts.addEventListener("loadingdone", measure)
		return () => {
			observer.disconnect()
			document.fonts.removeEventListener("loadingdone", measure)
		}
	}, [measure])

	const turnTo = useCallback(
		(page: number) => {
			const units = unitsOn(page)
			if (units.length > 0) placeRef.current = { unit: units[0] }
			setPages(current => current && { ...current, page, units, animate: true })
		},
		[unitsOn],
	)

	/** Sidan som ett element i texten ligger på. */
	function pageOf(element: Element) {
		const text = textRef.current
		return text && pages ? pageAt(element, text.getBoundingClientRect().left, pages.step) : 0
	}

	return { textRef, pages, turnTo, pageOf }
}

function pageAt(element: Element, origin: number, step: number) {
	const left = element.getClientRects()[0]?.left ?? origin
	return Math.floor((left - origin + 1) / step)
}
