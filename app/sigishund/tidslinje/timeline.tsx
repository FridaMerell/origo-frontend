"use client"

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { fileProxyUrl } from "@/app/lib/files"
import type { SiggePhoto } from "@/app/lib/dal/sigishund"
import { Lightbox } from "@/app/components/ui/Gallery"
import { takenCaption, yearsOn } from "../age"
import { rippleMap, strike } from "../ripple"
import { loadTimelinePhotos } from "../_actions"
import { DateForm, LoadingRing, MOBILE_BELOW, SiggeNav, WaveFilters, readTakenDate, serverDay } from "../parts"

// Tidslinjen ritas i samma designutrymme som startsidan: 1920 px brett, och under MOBILE_BELOW
// 390 px, skalat till fönstrets bredd. En enda fil i datumordning, uppifrån och ned; året hänger
// liggande till höger om bilden där det börjar. I mobilen är bilderna smalare och filen flyttad,
// så att året ryms mellan bilden och menyn.
type Layout = {
	width: number
	cx: number
	top: number
	landscape: number
	portrait: number
	// Bildtexten (marginal och en rad), en rad till för inloggade, och avståndet till nästa bild.
	caption: number
	captionLine: number
	gap: number
	// Årets avstånd från bilden.
	mark: number
}

const DESKTOP: Layout = {
	width: 1920,
	cx: 960,
	top: 220,
	landscape: 380,
	portrait: 270,
	caption: 32,
	captionLine: 22,
	gap: 64,
	mark: 24,
}

const MOBILE: Layout = {
	width: 390,
	cx: 184,
	top: 24,
	landscape: 240,
	portrait: 180,
	caption: 28,
	captionLine: 20,
	gap: 40,
	mark: 8,
}

// Vågfiltren som bilderna turas om att använda.
const WAVES = Array.from({ length: 8 }, (_, i) => `tidslinje-${i}`)

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

type Item = { photo: SiggePhoto; taken: Date | null; size: { w: number; h: number }; y: number; mark: string | null }

/**
 * Arkivet i tidsordning, äldst först och bilder utan datum sist. Fler bilder hämtas när man rullar
 * mot slutet. Varje bild tonar fram med en våg när den kommer, slås av vågen under pekaren och
 * öppnas stor; förstoringen bläddrar i samma ordning.
 */
export function Timeline({
	photos: first,
	more: moreAtStart,
	signedIn,
}: {
	photos: SiggePhoto[]
	more: boolean
	signedIn: boolean
}) {
	const [photos, setPhotos] = useState(first)
	const [more, setMore] = useState(moreAtStart)
	const [loadError, setLoadError] = useState<string | null>(null)
	const nextPage = useRef(2)
	const loading = useRef(false)
	// Bildernas proportioner när de är laddade, och om de kunde visas.
	const [aspects, setAspects] = useState<Record<number, number>>({})
	const [loaded, setLoaded] = useState<Record<number, "visad" | "saknas">>({})
	const [open, setOpen] = useState<number | null>(null)
	const [viewport, setViewport] = useState({ width: DESKTOP.width, height: 1080 })
	const [ripple, setRipple] = useState<string | null>(null)
	const images = useRef(new Map<number, HTMLImageElement>())
	// Datumet ur filen för bilder som servern ännu inte har ett datum för, och vilka som redan läses.
	const [fileDates, setFileDates] = useState<Record<number, Date | null>>({})
	const read = useRef(new Set<number>())

	useEffect(() => {
		photos
			.filter(photo => !photo.taken_on && !read.current.has(photo.id))
			.forEach(photo => {
				read.current.add(photo.id)
				void readTakenDate(photo.url).then(date => setFileDates(prev => ({ ...prev, [photo.id]: date })))
			})
	}, [photos])

	const mobile = viewport.width < MOBILE_BELOW
	const base = mobile ? MOBILE : DESKTOP
	// Inloggade ser vem som lagt in bilden bredvid åldern, så texten får plats att bryta på en rad till.
	const layout = useMemo(
		() => (signedIn ? { ...base, caption: base.caption + base.captionLine } : base),
		[base, signedIn],
	)
	const scale = viewport.width / layout.width

	// The wave's map is drawn on a canvas, so only in the browser.
	useEffect(() => setRipple(rippleMap() || null), [])

	// Before paint, so a phone never shows the desktop layout for a frame before switching.
	useLayoutEffect(() => {
		const measure = () => setViewport({ width: document.documentElement.clientWidth, height: window.innerHeight })
		measure()
		window.addEventListener("resize", measure)
		return () => window.removeEventListener("resize", measure)
	}, [])

	// Varje bilds ruta och läge, och året där ett nytt år börjar.
	const { items, end } = useMemo(() => {
		let y = layout.top
		let year: number | null = null
		const items: Item[] = photos.map(photo => {
			const known = photo.taken_on ? serverDay(photo.taken_on) : null
			const aspect = aspects[photo.id] ?? 3 / 2
			const w = aspect >= 1 ? layout.landscape : layout.portrait
			const size = { w, h: Math.round(w / aspect) }
			// Serverns datum om det finns, annars filens; båda ger bildtext och år.
			const taken = known ?? fileDates[photo.id] ?? null
			let mark: string | null = null
			if (taken && taken.getFullYear() !== year) {
				year = taken.getFullYear()
				const age = yearsOn(taken)
				mark = age ? `${year}, ${age}` : String(year)
			}
			const item = { photo, taken, size, y, mark }
			y += size.h + layout.caption + layout.gap
			return item
		})
		return { items, end: y }
	}, [photos, aspects, layout, fileDates])

	const caption = (item: Item) => {
		const text = [item.taken ? takenCaption(item.taken) : null, item.photo.uploaded_by_name].filter(Boolean).join(" – ")
		return text || null
	}

	// En bild är på plats: ringen slutar, bilden tonar fram och en våg går genom den från mitten.
	// En bild som redan låg i cachen visas direkt, utan våg.
	function arrived(img: HTMLImageElement, id: number, wave: boolean) {
		if (!img.naturalWidth || !img.naturalHeight) return
		const aspect = img.naturalWidth / img.naturalHeight
		setAspects(prev => (prev[id] === aspect ? prev : { ...prev, [id]: aspect }))
		setLoaded(prev => (prev[id] === "visad" ? prev : { ...prev, [id]: "visad" }))
		if (wave && ripple && !reducedMotion()) {
			const rect = img.getBoundingClientRect()
			strike(img, WAVES, rect.left + rect.width / 2, rect.top + rect.height / 2)
		}
	}

	// Nästa sida i tidsordning; en bild som redan visas hoppas över.
	const loadMore = useCallback(async () => {
		if (loading.current) return
		loading.current = true
		try {
			const result = await loadTimelinePhotos(nextPage.current)
			nextPage.current++
			setMore(result.more)
			setPhotos(prev => {
				const shown = new Set(prev.map(photo => photo.id))
				return [...prev, ...result.photos.filter(photo => !shown.has(photo.id))]
			})
		} catch (error) {
			// Försöker inte om och om igen medan man rullar; felet står kvar längst ner.
			setMore(false)
			setLoadError(`Fler bilder kunde inte hämtas: ${(error as Error).message}`)
		} finally {
			loading.current = false
		}
	}, [])

	// Fler bilder hämtas när man rullat till ungefär en och en halv skärmhöjd från slutet, och
	// direkt igen om sidan fortfarande är så kort efter en hämtning.
	useEffect(() => {
		if (!more) return
		const check = () => {
			if (window.scrollY + window.innerHeight * 2.5 >= document.documentElement.scrollHeight) void loadMore()
		}
		check()
		window.addEventListener("scroll", check, { passive: true })
		return () => window.removeEventListener("scroll", check)
	}, [more, loadMore, photos])

	const captionClass = mobile ? "mt-2 text-[14px] leading-5" : "mt-2.5 text-[16px] leading-[22px]"
	const markClass = `absolute top-0 whitespace-nowrap leading-[1.6] text-accent [writing-mode:vertical-rl] ${mobile ? "text-[16px]" : "text-[24px]"}`
	const openIndex = open === null ? -1 : photos.findIndex(photo => photo.id === open)

	return (
		<div className="relative [html:has(&)]:[scrollbar-gutter:stable]" style={{ height: (end + layout.gap) * scale }}>
			<div
				className={`absolute left-0 top-0 origin-top-left ${mobile ? "w-[390px]" : "w-[1920px]"}`}
				style={{ transform: `scale(${scale})`, height: end + layout.gap }}>
				{items.length === 0 && (
					<p className={`absolute w-full text-center ${mobile ? "top-6 text-[16px]" : "top-[220px] text-[24px]"}`}>
						Inga bilder ännu.
					</p>
				)}
				{items.map(item => {
					const { photo, size } = item
					const state = loaded[photo.id]
					const text = caption(item)
					return (
						<div
							key={photo.id}
							className="absolute"
							style={{ left: layout.cx - size.w / 2, top: item.y, width: size.w }}>
							{item.mark && (
								<span className={markClass} style={{ left: size.w + layout.mark }}>
									{item.mark}
								</span>
							)}
							<button
								type="button"
								onClick={() => setOpen(photo.id)}
								onPointerEnter={event => {
									if (!ripple || event.pointerType === "touch" || reducedMotion()) return
									const img = images.current.get(photo.id)
									if (img) strike(img, WAVES, event.clientX, event.clientY)
								}}
								aria-label={`Visa bilden större${text ? `, ${text}` : ""}`}
								className="relative block w-full cursor-zoom-in text-left focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-focus-ring">
								<span className="relative block overflow-hidden bg-surface-2" style={{ height: size.h }}>
									{state === undefined && <LoadingRing />}
									{/* eslint-disable-next-line @next/next/no-img-element */}
									<img
										// En bild som redan låg i cachen kan vara klar innan onLoad hinner sättas.
										ref={img => {
											if (!img) return
											images.current.set(photo.id, img)
											// Bara en gång: referensen anropas vid varje ritning, och ett anrop till setState
											// här ritar om komponenten, även när värdet är detsamma.
											if (img.complete && img.naturalWidth && state !== "visad") arrived(img, photo.id, false)
										}}
										src={fileProxyUrl(photo.thumbnailUrl)}
										alt="Sigge"
										decoding="async"
										className={`absolute inset-0 size-full object-contain transition-opacity duration-500 ease-out motion-reduce:transition-none ${state === "visad" ? "opacity-100" : "opacity-0"}`}
										onLoad={event => arrived(event.currentTarget, photo.id, true)}
										onError={() => setLoaded(prev => ({ ...prev, [photo.id]: "saknas" }))}
									/>
								</span>
								<span className={`block ${captionClass}`}>{text}</span>
							</button>
						</div>
					)
				})}
			</div>
			{/* Menyn står kvar medan bilderna rullar under den. */}
			<div className="pointer-events-none fixed inset-x-0 top-0 h-0 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
				<div
					className={`relative origin-top-left ${mobile ? "w-[390px]" : "w-[1920px]"}`}
					style={{ transform: `scale(${scale})` }}>
					<SiggeNav mobile={mobile} signedIn={signedIn} current="tidslinje" />
				</div>
			</div>
			{loadError && (
				<p role="alert" className="fixed inset-x-0 bottom-4 px-4 text-center text-[16px] leading-[22px] text-danger">
					{loadError}
				</p>
			)}
			{ripple && <WaveFilters ids={WAVES} ripple={ripple} />}
			{openIndex >= 0 && (
				<Lightbox
					images={photos.map(photo => photo.url)}
					captions={items.map(item => (
						<>
							{caption(item)}
							{/* En inloggad sätter dagen när varken servern eller filen har den. */}
							{signedIn && !item.photo.taken_on && fileDates[item.photo.id] === null && (
								<DateForm
									key={item.photo.id}
									id={item.photo.id}
									onSaved={saved => setPhotos(prev => prev.map(photo => (photo.id === saved.id ? saved : photo)))}
								/>
							)}
						</>
					))}
					index={openIndex}
					onClose={() => setOpen(null)}
					onNavigate={index => setOpen(photos[index]?.id ?? null)}
				/>
			)}
		</div>
	)
}
