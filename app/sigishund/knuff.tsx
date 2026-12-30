"use client"

import Link from "next/link"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Drawer } from "@/app/components/ui/Drawer"
import { logout } from "@/app/actions/auth"
import { fetchStoredFile, fileProxyUrl } from "@/app/lib/files"
import { uploadFiles } from "@/app/lib/upload-file"
import type { SiggePhoto } from "@/app/lib/dal/sigishund"
import { Lightbox } from "@/app/components/ui/Gallery"
import { takenCaption } from "./age"
import { rippleMap, strike } from "./ripple"
import { PhotoUpload, saveSiggePhotos } from "./photo-upload"
import { useSiggeMode } from "./sigishund-shell"

// The page is drawn in a fixed-width design space and scaled to the window's width: 1920 px wide
// with three queues, and below MOBILE_BELOW a 390 px wide one with a single queue.
const MOBILE_BELOW = 768
// A knocked photo grows to this size as it is hit out towards the viewer.
const KNOCK_SCALE = 1.15
// Den tomma platsens egen våg, och hur ofta den slår medan en fil dras över sidan eller laddas upp.
const PLACE_FILTER = "nedslag-plats"
const PLACE_PULSE = 900

type Size = { w: number; h: number }
type Lane = { cx: number; ceiling: number; hang: number }
type Layout = {
	width: number
	landscape: number
	portrait: number
	place: Size
	// Caption under a photo (margin + line) and the space to the next one.
	caption: number
	gap: number
	// At contact the hitter stands still for this much scroll while the hit photo leaves (Newton's cradle).
	recoil: number
	// The scroll over which a knocked photo grows to KNOCK_SCALE.
	knockGrow: number
	lanes: readonly Lane[]
	// The queue that the upload place ends, for those signed in.
	uploadLane: number
}

const DESKTOP: Layout = {
	width: 1920,
	landscape: 380,
	portrait: 270,
	place: { w: 270, h: 360 },
	caption: 32,
	gap: 16,
	recoil: 40,
	knockGrow: 120,
	// Three queues, each with its own axis, ceiling and hang, so the knocks ripple across the width.
	lanes: [
		{ cx: 384, ceiling: 80, hang: 120 },
		{ cx: 1000, ceiling: 380, hang: 200 },
		{ cx: 1560, ceiling: 220, hang: 160 },
	],
	uploadLane: 1,
}

// One queue between the logo on the left edge and the menu on the right. The steps are short
// enough that two or three photos are on a phone screen at once, also while one is knocked out.
const MOBILE: Layout = {
	width: 390,
	landscape: 270,
	portrait: 200,
	place: { w: 200, h: 266 },
	caption: 28,
	gap: 12,
	recoil: 30,
	knockGrow: 80,
	lanes: [{ cx: 206, ceiling: 24, hang: 80 }],
	uploadLane: 0,
}
const PER_LANE = 4

type Block = { key: string; photo: SiggePhoto | null; size: Size }

function sizeFor(layout: Layout, aspect: number): Size {
	const w = aspect >= 1 ? layout.landscape : layout.portrait
	return { w, h: Math.round(w / aspect) }
}

/**
 * Knuff: each photo rises with the page, hangs under its queue's ceiling while the next one closes
 * up, and is knocked up and out at three times the scroll speed when that one touches it. Everything
 * is a function of the scroll position alone, so nothing moves while the page stands still.
 */
export function Knuff({
	today,
	photos,
	signedIn,
}: {
	today: SiggePhoto | null
	photos: SiggePhoto[]
	signedIn: boolean
}) {
	const [aspects, setAspects] = useState<Record<number, number>>({})
	// Släppytan: om en fil dras över sidan, om den laddas upp och vad som gick fel.
	const [dragging, setDragging] = useState(false)
	const [dropping, setDropping] = useState(false)
	const [dropError, setDropError] = useState<string | null>(null)
	// Den släppta bilden, som syns i platsen medan den laddas upp.
	const [preview, setPreview] = useState<string | null>(null)
	const placeRef = useRef<HTMLSpanElement>(null)
	// Hur många uppladdningar som pågår.
	const active = useRef(0)
	const [taken, setTaken] = useState<Record<number, Date | null>>({})
	const [open, setOpen] = useState<number | null>(null)
	const [viewport, setViewport] = useState({ width: DESKTOP.width, height: 1080 })
	const { mode, toggle: toggleMode } = useSiggeMode()
	const mobile = viewport.width < MOBILE_BELOW
	const layout = mobile ? MOBILE : DESKTOP
	const nodes = useRef(new Map<string, HTMLElement>())

	const queue = useMemo(() => (today ? [today, ...photos] : photos), [today, photos])
	// Bilder som lagts in under besöket. De hamnar direkt före den tomma platsen, och resten av
	// urvalet ligger kvar som det var.
	const [added, setAdded] = useState<SiggePhoto[]>([])
	const all = useMemo(() => [...queue, ...added], [queue, added])
	// Bilder vars datum redan hämtas, så att en ny bild inte gör att alla hämtas igen.
	const dated = useRef(new Set<number>())
	const [ripple, setRipple] = useState<string | null>(null)

	// The wave's map is drawn on a canvas, so only in the browser.
	useEffect(() => setRipple(rippleMap() || null), [])

	// When each photo was taken, read from the start of its file; photos without it get no caption.
	// Each photo is read once, also when one is added during the visit.
	useEffect(() => {
		const unread = all.filter(photo => !dated.current.has(photo.id))
		if (unread.length === 0) return
		unread.forEach(photo => dated.current.add(photo.id))
		void import("exifr").then(({ default: exifr }) =>
			Promise.all(
				unread.map(async photo => {
					// EXIF ligger i filens början; bara den hämtas.
					const tags = await fetchStoredFile(photo.url, { headers: { Range: "bytes=0-65535" } })
						.then(response => (response.ok ? response.arrayBuffer() : Promise.reject()))
						.then(head => exifr.parse(head, ["DateTimeOriginal"]))
						.catch(() => undefined)
					const date = tags?.DateTimeOriginal
					const value = date instanceof Date && !Number.isNaN(date.getTime()) ? date : null
					setTaken(prev => ({ ...prev, [photo.id]: value }))
				}),
			),
		)
	}, [all])

	// Vilka miniatyrer som har laddats; de andra visar ringen. En som inte gick att hämta lämnar
	// ramen tom i stället för att visa webbläsarens trasiga bild.
	const [loaded, setLoaded] = useState<Record<number, "visad" | "saknas">>({})

	// En miniatyr är på plats: ringen slutar, och bilden tonar fram medan en våg går genom den från
	// mitten. En bild som redan låg i cachen visas direkt, utan våg.
	function arrived(img: HTMLImageElement, id: number, wave: boolean) {
		if (!img.naturalWidth || !img.naturalHeight) return
		const aspect = img.naturalWidth / img.naturalHeight
		setAspects(prev => (prev[id] === aspect ? prev : { ...prev, [id]: aspect }))
		setLoaded(prev => (prev[id] === "visad" ? prev : { ...prev, [id]: "visad" }))
		if (!wave || !ripple || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
		const rect = img.getBoundingClientRect()
		strike(img, `nedslag-${id}`, rect.left + rect.width / 2, rect.top + rect.height / 2)
	}

	const caption = (photo: SiggePhoto) => {
		const date = taken[photo.id]
		return date ? takenCaption(date) : null
	}

	const lanes = useMemo(() => {
		const lists: (SiggePhoto | null)[][] =
			layout.lanes.length === 1
				? [[...queue]]
				: [
						queue.slice(0, PER_LANE + 1),
						queue.slice(PER_LANE + 1, 2 * PER_LANE + 1),
						queue.slice(2 * PER_LANE + 1, 3 * PER_LANE + 1),
					]
		// Bilder som lagts in under besöket, och sist den tomma platsen som är uppladdningen, för inloggade.
		lists[layout.uploadLane].push(...added)
		if (signedIn) lists[layout.uploadLane].push(null)
		return layout.lanes.map((lane, l) => {
			const blocks: Block[] = lists[l].map(photo => ({
				key: photo ? `p${photo.id}` : "plats",
				photo,
				size: photo ? sizeFor(layout, aspects[photo.id] ?? 3 / 2) : layout.place,
			}))
			const anchors = [0]
			for (let i = 1; i < blocks.length; i++) {
				anchors.push(
					anchors[i - 1] + lane.hang + blocks[i - 1].size.h + layout.caption + layout.gap + layout.recoil,
				)
			}
			return { ...lane, blocks, anchors }
		})
	}, [queue, added, aspects, signedIn, layout])

	// All uppladdning går genom den tomma platsen, både bilder som släpps på sidan och bilder som
	// väljs i lådan, så att den alltid syns: bilden tonar fram i platsen och vågen slår tills den är inlagd.
	const upload = useCallback(async (files: File[], clientX?: number, clientY?: number) => {
		const images = files.filter(file => file.type.startsWith("image/"))
		if (images.length === 0) {
			setDropError("Bara bilder kan läggas in.")
			return
		}
		const shown = URL.createObjectURL(images[0])
		// Flera uppladdningar kan pågå samtidigt (en släppt bild och en vald i lådan): platsen
		// lägger sig först när den sista är klar, och visar den senast påbörjade bilden.
		active.current++
		setPreview(shown)
		setDropping(true)
		setDropError(null)
		const node = placeRef.current
		// Platsen sist i sin fil kan ligga utanför fönstret; längst ner hänger den under taket.
		if (node) {
			const rect = node.getBoundingClientRect()
			if (rect.bottom < 0 || rect.top > window.innerHeight) {
				const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
				window.scrollTo({ top: document.documentElement.scrollHeight, behavior: reduce ? "auto" : "smooth" })
			}
		}
		if (node && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			// Första slaget där bilden släpptes, annars mitt i platsen.
			const rect = node.getBoundingClientRect()
			strike(node, PLACE_FILTER, clientX ?? rect.left + rect.width / 2, clientY ?? rect.top + rect.height / 2)
		}
		try {
			// En lyckad uppladdning suddar inte ut felet från en annan som pågick samtidigt.
			const saved = await saveSiggePhotos(await uploadFiles(images, "sigishund", { thumbnailOptions: {} }))
			if (saved.photos.length > 0) setAdded(prev => [...prev, ...saved.photos])
			if (saved.error) setDropError(saved.error)
		} catch (error) {
			setDropError(`Uppladdningen misslyckades: ${(error as Error).message}`)
		} finally {
			active.current--
			setPreview(current => (current === shown ? null : current))
			URL.revokeObjectURL(shown)
			if (active.current === 0) {
				setDropping(false)
				setPreview(null)
			}
		}
	}, [])

	// Inloggade kan släppa bilder var som helst på sidan. Räknaren håller reda på in- och
	// utgångar över barnelement, så att släppytan inte blinkar när filen passerar en bild.
	useEffect(() => {
		if (!signedIn) return
		let depth = 0
		const carriesFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false
		const enter = (event: DragEvent) => {
			if (!carriesFiles(event)) return
			event.preventDefault()
			depth++
			setDragging(true)
		}
		const over = (event: DragEvent) => {
			if (carriesFiles(event)) event.preventDefault()
		}
		const leave = (event: DragEvent) => {
			if (!carriesFiles(event)) return
			depth = Math.max(0, depth - 1)
			if (depth === 0) setDragging(false)
		}
		const drop = async (event: DragEvent) => {
			if (!carriesFiles(event)) return
			depth = 0
			setDragging(false)
			// Släppt i lådans egen släppyta: den har redan tagit hand om filerna.
			if (event.defaultPrevented) return
			event.preventDefault()
			await upload(Array.from(event.dataTransfer?.files ?? []), event.clientX, event.clientY)
		}
		window.addEventListener("dragenter", enter)
		window.addEventListener("dragover", over)
		window.addEventListener("dragleave", leave)
		window.addEventListener("drop", drop)
		return () => {
			window.removeEventListener("dragenter", enter)
			window.removeEventListener("dragover", over)
			window.removeEventListener("dragleave", leave)
			window.removeEventListener("drop", drop)
		}
	}, [signedIn, upload])

	// Medan en fil dras över sidan slår platsens våg om och om igen från mitten; medan den laddas
	// upp visar platsen ringen i stället.
	useEffect(() => {
		if (!ripple || !dragging) return
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
		const pulse = () => {
			const node = placeRef.current
			if (!node) return
			const rect = node.getBoundingClientRect()
			strike(node, PLACE_FILTER, rect.left + rect.width / 2, rect.top + rect.height / 2)
		}
		const timer = window.setInterval(pulse, PLACE_PULSE)
		return () => window.clearInterval(timer)
	}, [ripple, dragging])

	const scale = viewport.width / layout.width
	const end = Math.max(...lanes.map(lane => lane.anchors[lane.anchors.length - 1] ?? 0))

	const place = useCallback(() => {
		const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
		const s = window.scrollY / scale
		const below = viewport.height / scale + 120
		const { caption: CAPTION, gap: GAP, recoil: RECOIL, knockGrow: KNOCK_GROW } = layout
		lanes.forEach((lane, l) => {
			lane.blocks.forEach((block, i) => {
				const node = nodes.current.get(`${l}-${i}`)
				if (!node) return
				const a = lane.anchors[i]
				const b = a + lane.hang
				const last = i === lane.blocks.length - 1
				// The block ahead's height: this block touches it at scroll `contact`, then stands still
				// for RECOIL while the hit one leaves, then rises the rest of the way to the ceiling.
				const ahead = i > 0 ? lane.blocks[i - 1].size.h + CAPTION + GAP : 0
				const contact = a - RECOIL - ahead
				let y: number
				let grow = 1
				if (reduce || s < contact) y = lane.ceiling + a - (reduce ? 0 : RECOIL) - s
				else if (s < contact + RECOIL) y = lane.ceiling + ahead
				else if (s < a) y = lane.ceiling + a - s
				else if (s <= b || last) y = lane.ceiling
				else {
					// Knocked: out at three times the scroll speed, growing towards the viewer on top.
					y = lane.ceiling - 3 * (s - b)
					grow = 1 + (KNOCK_SCALE - 1) * Math.min(1, (s - b) / KNOCK_GROW)
				}
				const clamped = Math.round(Math.max(-1400, Math.min(below, y)))
				node.style.transform = `translateY(${clamped}px) scale(${grow})`
				node.style.zIndex = grow > 1 ? "10" : ""
			})
		})
	}, [lanes, scale, viewport.height, layout])

	// Before paint, so a phone never shows the desktop layout for a frame before switching.
	useLayoutEffect(() => {
		const measure = () =>
			setViewport({ width: document.documentElement.clientWidth, height: window.innerHeight })
		measure()
		window.addEventListener("resize", measure)
		return () => window.removeEventListener("resize", measure)
	}, [])

	// Before paint, so a re-render that rewrites a block's transform never shows for a frame.
	useLayoutEffect(() => {
		let frame = 0
		const onScroll = () => {
			if (frame) return
			frame = requestAnimationFrame(() => {
				frame = 0
				place()
			})
		}
		const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
		place()
		window.addEventListener("scroll", onScroll, { passive: true })
		motion.addEventListener("change", place)
		return () => {
			if (frame) cancelAnimationFrame(frame)
			window.removeEventListener("scroll", onScroll)
			motion.removeEventListener("change", place)
		}
	}, [place])

	const sideways = `${SIDEWAYS} ${mobile ? "text-[16px]" : "text-[24px]"}`

	function setNode(key: string) {
		return (node: HTMLElement | null) => {
			if (node) nodes.current.set(key, node)
			else nodes.current.delete(key)
		}
	}

	return (
		<div className="relative [html:has(&)]:[scrollbar-gutter:stable]" style={{ height: end * scale + viewport.height }}>
			<div className="sticky top-0 h-dvh overflow-hidden">
				<div
					className={`absolute left-0 top-0 origin-top-left ${mobile ? "w-[390px]" : "w-[1920px]"}`}
					style={{ transform: `scale(${scale})`, height: viewport.height / scale }}>
					{lanes.map((lane, l) =>
						lane.blocks.map((block, i) => (
							<div
								key={block.key}
								ref={setNode(`${l}-${i}`)}
								className="absolute top-0"
								style={{
									left: lane.cx - block.size.w / 2,
									width: block.size.w,
									transform: `translateY(${lane.ceiling + lane.anchors[i]}px)`,
								}}>
								{block.photo ? (
									<button
										type="button"
										onClick={() => setOpen(all.indexOf(block.photo!))}
										onPointerEnter={event => {
											if (!ripple || event.pointerType === "touch") return
											if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
											// The wave bends the image only, so where it pulls in from past the edge the
											// frame's own fill shows instead of the page.
											const photo = event.currentTarget.querySelector("img")
											if (photo) strike(photo, `nedslag-${block.photo!.id}`, event.clientX, event.clientY)
										}}
										aria-label={`Visa bilden större${caption(block.photo) ? `, ${caption(block.photo)}` : ""}`}
										className="group relative block w-full cursor-zoom-in text-left focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-focus-ring">
										<span className="relative block overflow-hidden bg-surface-2" style={{ height: block.size.h }}>
											{/* The bucket is private, so files are streamed through /api/files with the
											    visitor's session; the image optimizer would fetch them without it. */}
											{/* Medan miniatyren laddas växer en ring från mitten, som vågen ritad som linje. */}
											{!loaded[block.photo.id] && <LoadingRing />}
											{/* eslint-disable-next-line @next/next/no-img-element */}
											<img
												// En bild som redan låg i cachen kan vara klar innan onLoad hinner sättas.
												ref={img => {
													if (img?.complete && img.naturalWidth) arrived(img, block.photo!.id, false)
												}}
												src={fileProxyUrl(block.photo.thumbnailUrl)}
												alt="Sigge"
												loading="eager"
												decoding="async"
												className={`absolute inset-0 size-full object-contain transition-opacity duration-500 ease-out motion-reduce:transition-none ${loaded[block.photo.id] === "visad" ? "opacity-100" : "opacity-0"}`}
												onLoad={event => arrived(event.currentTarget, block.photo!.id, true)}
												// En bild som inte gick att hämta ska inte snurra för alltid.
												onError={() => setLoaded(prev => ({ ...prev, [block.photo!.id]: "saknas" }))}
											/>
										</span>
										<span
											className={`block ${mobile ? "mt-2 min-h-5 text-[14px] leading-5" : "mt-2.5 min-h-[22px] text-[16px] leading-[22px]"}`}>
											{caption(block.photo)}
										</span>
									</button>
								) : (
									<>
										{/* Platsen slås av samma våg som bilderna och sjunker som menyorden när en fil
										    dras in; den släppta bilden tonar fram i den medan den laddas upp. */}
										<span
											ref={placeRef}
											onPointerEnter={event => {
												if (!ripple || event.pointerType === "touch") return
												if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
												strike(event.currentTarget, PLACE_FILTER, event.clientX, event.clientY)
											}}
											className={`relative block transition-[top] duration-150 ease-out motion-reduce:transition-none ${dragging || dropping ? "top-2" : "top-0"}`}>
											<UploadDrawer
												label={dropping ? "Lägger in bilden" : dragging ? "Släpp bilden" : "Lägg in en bild"}
												onSelect={files => void upload(files)}
												triggerClassName={`block cursor-pointer border-2 text-accent ${mobile ? "h-[266px] w-[200px] text-[18px]" : "h-[360px] w-[270px] text-[22px]"} transition-colors duration-150 hover:bg-accent-wash focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-focus-ring motion-reduce:transition-none ${dragging || dropping ? "border-accent bg-accent-wash" : "border-field-border bg-transparent"}`}
											/>
											{preview && (
												// eslint-disable-next-line @next/next/no-img-element
												<img
													src={preview}
													alt=""
													// Ett format webbläsaren inte kan visa (HEIC) ger ingen trasig bild; ringen syns ändå.
													onError={() => setPreview(null)}
													className="pointer-events-none absolute inset-0 size-full object-contain opacity-40 transition-opacity duration-500 ease-out starting:opacity-0 motion-reduce:transition-none"
												/>
											)}
											{dropping && <LoadingRing />}
										</span>
										{dropError && (
											<span
												role="alert"
												className={`block text-danger ${mobile ? "mt-2 w-[200px] text-[14px] leading-5" : "mt-2.5 w-[270px] text-[16px] leading-[22px]"}`}>
												{dropError}
											</span>
										)}
									</>
								)}
							</div>
						)),
					)}

					<nav aria-label="Meny">
						<Link
							href="/"
							aria-label="Sigge, till startsidan"
							className={`${HANG} absolute! left-0 flex flex-col items-center text-text ${mobile ? "w-14 pt-3" : "w-39 pt-6"}`}>
							<span className="block aspect-[468/515] w-full bg-(image:--sigishund-logo) bg-contain bg-no-repeat" />
							<span
								aria-hidden="true"
								className={`whitespace-nowrap leading-[1.5] [writing-mode:vertical-rl] ${mobile ? "mt-1.5 text-[28px]" : "mt-3 text-[64px]"}`}>
								Sigge
							</span>
						</Link>
						{/* Inset from the right edge so the sideways words are never cut by it. */}
						<div className={`absolute flex flex-col ${mobile ? "right-3 top-3 gap-4" : "right-8 top-6 gap-8"}`}>
							{signedIn ? (
								<>
									<UploadDrawer
										triggerClassName={`${HANG} ${sideways} cursor-pointer`}
										onSelect={files => void upload(files)}
									/>
									<button
										type="button"
										onClick={() => void logout().then(() => window.location.reload())}
										className={`${HANG} ${sideways} cursor-pointer`}>
										Logga ut
									</button>
								</>
							) : (
								<Link href="/login" className={`${HANG} ${sideways}`}>
									Logga in
								</Link>
							)}
							<button type="button" onClick={toggleMode} className={`${HANG} ${sideways} cursor-pointer`}>
								{mode === "dark" ? "Ljust" : "Mörkt"}
							</button>
						</div>
					</nav>
				</div>
			</div>
			{/* One wave filter per photo: a neutral grey under the ring map, which bends the photo. */}
			{ripple && (
				<svg aria-hidden="true" width="0" height="0" className="absolute">
					{[...all.map(photo => `nedslag-${photo.id}`), PLACE_FILTER].map(id => {
						return (
							<filter
								key={id}
								id={id}
								x="0"
								y="0"
								width="1"
								height="1"
								primitiveUnits="userSpaceOnUse"
								colorInterpolationFilters="sRGB">
								<feFlood floodColor="rgb(128,128,128)" result="stilla" />
								<feImage id={`${id}-ring`} href={ripple} preserveAspectRatio="none" result="ring" />
								<feComposite in="ring" in2="stilla" operator="over" result="karta" />
								<feDisplacementMap
									id={`${id}-bend`}
									in="SourceGraphic"
									in2="karta"
									scale="0"
									xChannelSelector="R"
									yChannelSelector="G"
								/>
							</filter>
						)
					})}
				</svg>
			)}
			{open !== null && (
				<Lightbox
					images={all.map(photo => photo.url)}
					captions={all.map(photo => caption(photo) ?? "")}
					index={open}
					onClose={() => setOpen(null)}
					onNavigate={setOpen}
				/>
			)}
		</div>
	)
}

// Menu items hang from the top edge and hang 8 px lower under the pointer; the pseudo-element keeps
// the pointer on the item across the gap the drop opens.
const HANG =
	"relative top-0 no-underline transition-[top] duration-150 ease-out before:absolute before:inset-x-0 before:-top-2 before:h-2 before:content-[''] hover:top-2 focus-visible:top-2 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-focus-ring motion-reduce:transition-none motion-reduce:hover:top-0 motion-reduce:focus-visible:top-0"
const SIDEWAYS = "whitespace-nowrap leading-[1.6] text-accent hover:text-accent-hover [writing-mode:vertical-rl]"

// Väntan: en tunn ring som växer från ramens mitt ut mot kanterna och tonar bort, om och om igen.
function LoadingRing() {
	return (
		<span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center motion-reduce:hidden">
			<span className="block aspect-square w-1/2 animate-ping rounded-full border border-accent" />
		</span>
	)
}

// Lådan stängs så fort bilderna är valda, så att uppladdningen syns i platsen på sidan.
function UploadDrawer({
	triggerClassName,
	label = "Lägg in en bild",
	onSelect,
}: {
	triggerClassName: string
	label?: string
	onSelect: (files: File[]) => void
}) {
	const [open, setOpen] = useState(false)
	return (
		<Drawer
			trigger={label}
			triggerVariant="unstyled"
			triggerClassName={triggerClassName}
			title="Lägg in en bild"
			open={open}
			onOpenChange={setOpen}>
			<PhotoUpload
				onSelect={files => {
					setOpen(false)
					onSelect(files)
				}}
			/>
		</Drawer>
	)
}
