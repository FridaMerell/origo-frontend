"use client"

import Link from "next/link"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Drawer } from "@/app/components/ui/Drawer"
import { logout } from "@/app/actions/auth"
import { fetchStoredFile, fileProxyUrl } from "@/app/lib/files"
import { uploadFiles } from "@/app/lib/upload-file"
import type { SiggePhoto } from "@/app/lib/dal/sigishund"
import { Lightbox } from "@/app/components/ui/Gallery"
import { PushControls } from "@/app/components/ui/PushControls"
import { takenCaption } from "./age"
import { rippleMap, strike } from "./ripple"
import { PhotoUpload, saveSiggePhoto } from "./photo-upload"
import { loadSiggePhotos } from "./_actions"
import { useSiggeMode } from "./sigishund-shell"

// The page is drawn in a fixed-width design space and scaled to the window's width: 1920 px wide
// with three queues, and below MOBILE_BELOW a 390 px wide one with a single queue.
const MOBILE_BELOW = 768
// A knocked photo grows to this size as it is hit out towards the viewer.
const KNOCK_SCALE = 1.15
// Vågfiltren som bilderna turas om att använda: lika många oavsett hur många bilder som har
// lästs in. Den tomma platsen har ett eget, och slår om och om igen medan en fil dras över sidan.
const WAVES = Array.from({ length: 8 }, (_, i) => `nedslag-${i}`)
const PLACE_WAVE = ["nedslag-plats"]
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
	// One more line of caption, for the uploader's name that the signed-in see.
	captionLine: number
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
	captionLine: 22,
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
	captionLine: 20,
	gap: 12,
	recoil: 30,
	knockGrow: 80,
	lanes: [{ cx: 206, ceiling: 24, hang: 80 }],
	uploadLane: 0,
}
const PER_LANE = 4

/**
 * En post i filerna: en bild ur arkivet, eller en bild som läggs in under besöket. En inlagd bild
 * är en post redan när den släpps: `photo` är null tills den är sparad, och `file` har den egna
 * filens förhandsbild och, om den inte gick att spara, felet. Nyckeln ändras aldrig, så att rutan
 * ligger kvar när bilden blir sparad. `lane` är filen på datorn; i mobilen finns bara en.
 */
type Entry = {
	key: string
	lane: number
	photo: SiggePhoto | null
	file?: { preview: string | null; error: string | null }
}
// En ruta i en fil; den tomma platsen har ingen post.
type Block = { key: string; entry: Entry | null; size: Size }

function sizeFor(layout: Layout, aspect: number): Size {
	const w = aspect >= 1 ? layout.landscape : layout.portrait
	return { w, h: Math.round(w / aspect) }
}

// Dagens bild och första sidan fördelas på filerna som förut: fem, fyra och fyra.
function firstEntries(today: SiggePhoto | null, photos: SiggePhoto[]): Entry[] {
	const queue = today ? [today, ...photos] : photos
	return queue.map((photo, i) => ({
		key: `p${photo.id}`,
		lane: i < PER_LANE + 1 ? 0 : i < 2 * PER_LANE + 1 ? 1 : 2,
		photo,
	}))
}

// Det som betyder att man själv tar över rullningen.
const TAKE_OVER = ["wheel", "touchstart", "keydown", "pointerdown"] as const

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * Knuff: each photo rises with the page, hangs under its queue's ceiling while the next one closes
 * up, and is knocked up and out at three times the scroll speed when that one touches it. Everything
 * is a function of the scroll position alone, so nothing moves while the page stands still.
 */
export function Knuff({
	today,
	photos,
	seed,
	more: moreAtStart,
	signedIn,
}: {
	today: SiggePhoto | null
	photos: SiggePhoto[]
	// Besökets ordning genom arkivet, och om det finns fler sidor än den första.
	seed: number
	more: boolean
	signedIn: boolean
}) {
	const [entries, setEntries] = useState<Entry[]>(() => firstEntries(today, photos))
	// Rutornas proportioner, när bilden är laddad, och om bilden kunde visas.
	const [aspects, setAspects] = useState<Record<string, number>>({})
	const [loaded, setLoaded] = useState<Record<string, "visad" | "saknas">>({})
	// När varje bild togs; poster vars datum redan läses, så att ingen läses två gånger.
	const [taken, setTaken] = useState<Record<string, Date | null>>({})
	const dated = useRef(new Set<string>())
	// Om en fil dras över sidan; besked om det som släpptes (filer som inte var bilder), och felet
	// när fler bilder inte gick att hämta, som står kvar eftersom hämtningen då har slutat.
	const [dragging, setDragging] = useState(false)
	const [notice, setNotice] = useState<string | null>(null)
	const [loadError, setLoadError] = useState<string | null>(null)
	const placeRef = useRef<HTMLSpanElement>(null)
	// Arkivets nästa sida, om det finns fler, och om en hämtning pågår.
	const [more, setMore] = useState(moreAtStart)
	const nextPage = useRef(2)
	const loading = useRef(false)
	// Bilden som är öppen stor, efter sin nyckel, så att den ligger kvar om rutor sätts in under tiden.
	const [open, setOpen] = useState<string | null>(null)
	const [viewport, setViewport] = useState({ width: DESKTOP.width, height: 1080 })
	const { mode, toggle: toggleMode } = useSiggeMode()
	const mobile = viewport.width < MOBILE_BELOW
	const base = mobile ? MOBILE : DESKTOP
	// Inloggade ser vem som lagt in bilden bredvid åldern, så texten får plats att bryta på en rad till.
	const layout = useMemo(
		() => (signedIn ? { ...base, caption: base.caption + base.captionLine } : base),
		[base, signedIn],
	)
	const nodes = useRef(new Map<string, HTMLElement>())
	// Varje rutas bild, och de nyss sparade bilder som vågen ska gå genom.
	const images = useRef(new Map<string, HTMLImageElement>())
	const waves = useRef(new Set<string>())
	const [ripple, setRipple] = useState<string | null>(null)

	// The wave's map is drawn on a canvas, so only in the browser.
	useEffect(() => setRipple(rippleMap() || null), [])

	// Bilderna som går att öppna stora: alla som är sparade.
	const gallery = useMemo(() => entries.filter(entry => entry.photo !== null), [entries])

	// When each archive photo was taken, read from the start of its file; photos without it get no
	// caption. A photo laid in during the visit is read from the file itself when it is dropped.
	useEffect(() => {
		const unread = entries.filter(entry => entry.photo && !dated.current.has(entry.key))
		if (unread.length === 0) return
		unread.forEach(entry => dated.current.add(entry.key))
		void import("exifr").then(({ default: exifr }) =>
			Promise.all(
				unread.map(async entry => {
					// EXIF ligger i filens början; bara den hämtas.
					const tags = await fetchStoredFile(entry.photo!.url, { headers: { Range: "bytes=0-65535" } })
						.then(response => (response.ok ? response.arrayBuffer() : Promise.reject()))
						.then(head => exifr.parse(head, ["DateTimeOriginal"]))
						.catch(() => undefined)
					setTaken(prev => ({ ...prev, [entry.key]: validDate(tags?.DateTimeOriginal) }))
				}),
			),
		)
	}, [entries])

	// En bild är på plats: ringen slutar och bilden tonar fram. En bild ur arkivet får en våg från
	// mitten när den kommer; en inlagd får den i stället när den är sparad. En bild som redan låg i
	// cachen visas direkt, utan våg.
	function arrived(img: HTMLImageElement, key: string, wave: boolean) {
		if (!img.naturalWidth || !img.naturalHeight) return
		const aspect = img.naturalWidth / img.naturalHeight
		setAspects(prev => (prev[key] === aspect ? prev : { ...prev, [key]: aspect }))
		setLoaded(prev => (prev[key] === "visad" ? prev : { ...prev, [key]: "visad" }))
		if (wave) waveThrough(key)
	}

	function waveThrough(key: string) {
		const img = images.current.get(key)
		if (!img || !ripple || reducedMotion()) return
		const rect = img.getBoundingClientRect()
		strike(img, WAVES, rect.left + rect.width / 2, rect.top + rect.height / 2)
	}

	// Vågen genom de bilder som nyss sparades, när rutan har ritats om som sparad.
	useEffect(() => {
		waves.current.forEach(key => waveThrough(key))
		waves.current.clear()
	})

	const caption = (entry: Entry) => {
		// Användarnamnet bredvid åldern; servern skickar det bara till inloggade.
		const date = taken[entry.key]
		const name = entry.photo?.uploaded_by_name
		const text = [date ? takenCaption(date) : null, name].filter(Boolean).join(" – ")
		return text || null
	}

	const lanes = useMemo(() => {
		const lists: Entry[][] = layout.lanes.map(() => [])
		for (const entry of entries) lists[layout.lanes.length === 1 ? 0 : entry.lane].push(entry)
		return layout.lanes.map((lane, l) => {
			const blocks: Block[] = lists[l].map(entry => ({
				key: entry.key,
				entry,
				size: sizeFor(layout, aspects[entry.key] ?? 3 / 2),
			}))
			// Sist den tomma platsen som är uppladdningen, för inloggade.
			if (signedIn && l === layout.uploadLane) blocks.push({ key: "plats", entry: null, size: layout.place })
			const anchors = [0]
			for (let i = 1; i < blocks.length; i++) {
				anchors.push(
					anchors[i - 1] + lane.hang + blocks[i - 1].size.h + layout.caption + layout.gap + layout.recoil,
				)
			}
			return { ...lane, blocks, anchors }
		})
	}, [entries, aspects, signedIn, layout])

	const scale = viewport.width / layout.width
	const end = Math.max(...lanes.map(lane => lane.anchors[lane.anchors.length - 1] ?? 0))

	// Filernas läge just nu, för uppladdningen, som inte ritas om med dem.
	const current = useRef({ lanes, scale })
	useLayoutEffect(() => {
		current.current = { lanes, scale }
	})

	// Nästa sida ur arkivet. Varje ny bild läggs i den fil som har minst bilder just då, så att
	// filerna växer jämnt; en bild som redan visas (till exempel en nyss inlagd) hoppas över.
	const loadMore = useCallback(async () => {
		if (loading.current) return
		loading.current = true
		try {
			const result = await loadSiggePhotos(seed, nextPage.current)
			nextPage.current++
			setMore(result.more)
			setEntries(prev => {
				const shown = new Set(prev.flatMap(entry => (entry.photo ? [entry.photo.id] : [])))
				const counts = [0, 0, 0]
				prev.forEach(entry => counts[entry.lane]++)
				const next = [...prev]
				for (const photo of result.photos) {
					if (shown.has(photo.id)) continue
					shown.add(photo.id)
					const lane = counts.indexOf(Math.min(...counts))
					counts[lane]++
					next.push({ key: `p${photo.id}`, lane, photo })
				}
				return next
			})
		} catch (error) {
			// Försöker inte om och om igen medan man rullar; felet står kvar längst ner.
			setMore(false)
			setLoadError(`Fler bilder kunde inte hämtas: ${(error as Error).message}`)
		} finally {
			loading.current = false
		}
	}, [seed])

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
	}, [more, loadMore, entries])

	/**
	 * Bilder som släpps på sidan eller väljs i lådan får var sin ruta direkt, där man står: efter
	 * bilden som hänger under varje fils tak, en per fil i tur och ordning (i mobilen efter varandra).
	 * Rutan visar bilden dämpad med ringen tills den är sparad; då blir den hel och vågen går genom
	 * den. Går den inte att spara står felet där datumet annars står, tills nästa uppladdning.
	 */
	const upload = useCallback(async (files: File[]) => {
		const chosen = files.filter(file => file.type.startsWith("image/"))
		const skipped = files.length - chosen.length
		if (chosen.length === 0) {
			setNotice("Bara bilder kan läggas in.")
			return
		}
		// Filer som inte var bilder läggs inte in, men det sägs.
		setNotice(
			skipped === 0
				? null
				: skipped === 1
					? "En fil var inte en bild och lades inte in."
					: `${skipped} filer var inte bilder och lades inte in.`,
		)

		// Efter vilken post varje fil får sina nya rutor: den som hänger under taket eller just
		// knuffas ut, alltså den sista vars läge har passerats. Rutor som inte gick att spara tas
		// bort nedan och räknas inte.
		const { lanes: now, scale: k } = current.current
		const s = window.scrollY / k
		const after = now.map(lane => {
			let key: string | null = null
			for (let i = 0; i < lane.blocks.length; i++) {
				const entry = lane.blocks[i].entry
				if (entry && !entry.file?.error && lane.anchors[i] <= s) key = entry.key
			}
			return key
		})
		const single = now.length === 1
		const fresh = chosen.map((file, n) => ({
			file,
			entry: {
				key: `u${crypto.randomUUID()}`,
				lane: n % DESKTOP.lanes.length,
				photo: null,
				file: { preview: URL.createObjectURL(file), error: null },
			} satisfies Entry,
		}))

		setEntries(prev => {
			// Rutor som inte gick att spara förra gången tas bort nu.
			const next = prev.filter(entry => {
				if (!entry.file?.error) return true
				if (entry.file.preview) URL.revokeObjectURL(entry.file.preview)
				return false
			})
			const last = [...after]
			for (const { entry } of fresh) {
				const l = single ? 0 : entry.lane
				const index = last[l] === null ? -1 : next.findIndex(item => item.key === last[l])
				if (index >= 0) next.splice(index + 1, 0, entry)
				else {
					// Filen har ingen bild ovanför: först i den.
					const first = single ? 0 : next.findIndex(item => item.lane === entry.lane)
					next.splice(first < 0 ? next.length : first, 0, entry)
				}
				last[l] = entry.key
			}
			return next
		})

		// Datumet läses ur den egna filen, så att det står under rutan direkt; det hämtas inte igen
		// från servern när bilden är sparad.
		fresh.forEach(({ entry }) => dated.current.add(entry.key))
		void import("exifr").then(({ default: exifr }) =>
			fresh.forEach(({ file, entry }) => {
				void exifr
					.parse(file, ["DateTimeOriginal"])
					.catch(() => undefined)
					.then(tags => setTaken(prev => ({ ...prev, [entry.key]: validDate(tags?.DateTimeOriginal) })))
			}),
		)

		// Varje bild laddas upp och sparas för sig, så att var och en blir klar när den är klar.
		await Promise.all(
			fresh.map(async ({ file, entry }) => {
				try {
					const [uploaded] = await uploadFiles([file], "sigishund", { thumbnailOptions: {} })
					const photo = await saveSiggePhoto(uploaded)
					waves.current.add(entry.key)
					// Hann bilden komma med i en sida ur arkivet medan den sparades, står den bara här.
					setEntries(prev =>
						prev
							.filter(item => item.key !== `p${photo.id}`)
							.map(item => (item.key === entry.key ? { ...item, photo } : item)),
					)
				} catch (error) {
					const message = `Kunde inte läggas in: ${(error as Error).message}`
					setEntries(prev =>
						prev.map(item =>
							item.key === entry.key && item.file ? { ...item, file: { ...item.file, error: message } } : item,
						),
					)
				}
			}),
		)
		// När alla är klara: syns inte alla rutorna rullar sidan sakta förbi dem (även dem som inte
		// gick att spara, så att felet syns).
		setGlide(fresh.map(({ entry }) => entry.key))
	}, [])

	// Uppladdningens rutor, när den är klar. Sidan rullar sakta tills den sista hänger under sin
	// fils tak, så att man ser dem passera en efter en. Den som själv rullar, drar eller trycker på en
	// tangent tar över, och med reducerad rörelse hoppar sidan dit direkt.
	const [glide, setGlide] = useState<string[] | null>(null)
	const gliding = useRef(0)
	useEffect(() => {
		if (!glide) return
		setGlide(null)
		const { lanes: now, scale: k } = current.current
		let target = -1
		let hidden = false
		now.forEach((lane, l) =>
			lane.blocks.forEach((block, i) => {
				if (!glide.includes(block.key)) return
				target = Math.max(target, lane.anchors[i])
				const rect = nodes.current.get(`${l}-${i}`)?.getBoundingClientRect()
				if (!rect || rect.top < 0 || rect.bottom > window.innerHeight) hidden = true
			}),
		)
		if (!hidden || target < 0) return
		const from = window.scrollY
		const to = Math.min(target * k, document.documentElement.scrollHeight - window.innerHeight)
		if (to <= from) return
		if (reducedMotion()) {
			window.scrollTo({ top: to })
			return
		}
		// Ungefär en halv skärmhöjd i sekunden, med mjuk start och mjukt slut.
		const duration = Math.min(8000, Math.max(1200, ((to - from) / (window.innerHeight * 0.5)) * 1000))
		const start = performance.now()
		const stop = () => {
			cancelAnimationFrame(gliding.current)
			gliding.current = 0
			for (const name of TAKE_OVER) window.removeEventListener(name, stop)
		}
		for (const name of TAKE_OVER) window.addEventListener(name, stop, { passive: true })
		const step = (time: number) => {
			const t = Math.min(1, Math.max(0, (time - start) / duration))
			const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
			window.scrollTo({ top: from + (to - from) * eased })
			if (t < 1) gliding.current = requestAnimationFrame(step)
			else stop()
		}
		gliding.current = requestAnimationFrame(step)
	}, [glide])
	// Rullningen slutar om sidan lämnas mitt i.
	useEffect(() => () => cancelAnimationFrame(gliding.current), [])

	// Förhandsbilderna är filer i webbläsarens minne; de släpps när sidan lämnas.
	const previews = useRef<Entry[]>([])
	useEffect(() => {
		previews.current = entries
	}, [entries])
	useEffect(
		() => () =>
			previews.current.forEach(entry => {
				if (entry.file?.preview) URL.revokeObjectURL(entry.file.preview)
			}),
		[],
	)

	// Hur många bilder som laddas upp just nu, för menyordet.
	const uploading = entries.filter(entry => entry.file && !entry.photo && !entry.file.error).length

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
		const drop = (event: DragEvent) => {
			if (!carriesFiles(event)) return
			depth = 0
			setDragging(false)
			// Släppt i lådans egen släppyta: den har redan tagit hand om filerna.
			if (event.defaultPrevented) return
			event.preventDefault()
			void upload(Array.from(event.dataTransfer?.files ?? []))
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

	// Medan en fil dras över sidan slår platsens våg om och om igen från mitten.
	useEffect(() => {
		if (!ripple || !dragging || reducedMotion()) return
		const pulse = () => {
			const node = placeRef.current
			if (!node) return
			const rect = node.getBoundingClientRect()
			strike(node, PLACE_WAVE, rect.left + rect.width / 2, rect.top + rect.height / 2)
		}
		const timer = window.setInterval(pulse, PLACE_PULSE)
		return () => window.clearInterval(timer)
	}, [ripple, dragging])

	const place = useCallback(() => {
		const reduce = reducedMotion()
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
	const captionClass = mobile ? "mt-2 min-h-5 text-[14px] leading-5" : "mt-2.5 min-h-[22px] text-[16px] leading-[22px]"

	function setNode(key: string) {
		return (node: HTMLElement | null) => {
			if (node) nodes.current.set(key, node)
			else nodes.current.delete(key)
		}
	}

	// Rutans bild och text, samma för en bild ur arkivet och en som läggs in.
	function frame(block: Block, entry: Entry) {
		const error = entry.file?.error ?? null
		const pending = entry.photo === null
		const preview = entry.file?.preview ?? null
		const src = preview ?? (entry.photo ? fileProxyUrl(entry.photo.thumbnailUrl) : null)
		const state = loaded[entry.key]
		// Ringen medan bilden laddas upp, och medan bilden i rutan laddas.
		const waiting = (pending && !error) || (src !== null && state === undefined)
		const text = caption(entry)
		return (
			<>
				<span className="relative block overflow-hidden bg-surface-2" style={{ height: block.size.h }}>
					{waiting && <LoadingRing />}
					{src && (
						// The bucket is private, so files are read with the visitor's session; the image
						// optimizer would fetch them without it.
						// eslint-disable-next-line @next/next/no-img-element
						<img
							key={src}
							// En bild som redan låg i cachen kan vara klar innan onLoad hinner sättas.
							ref={img => {
								if (!img) return
								images.current.set(entry.key, img)
								if (img.complete && img.naturalWidth) arrived(img, entry.key, false)
							}}
							src={src}
							alt={pending ? "" : "Sigge"}
							loading="eager"
							decoding="async"
							className={`absolute inset-0 size-full object-contain transition-opacity duration-500 ease-out motion-reduce:transition-none ${state !== "visad" ? "opacity-0" : pending ? "opacity-40" : "opacity-100"}`}
							// Ingen våg medan en inlagd bild väntar; den kommer när bilden är sparad.
							onLoad={event => arrived(event.currentTarget, entry.key, !pending)}
							onError={() => {
								// En förhandsbild webbläsaren inte kan visa (HEIC) ger plats åt miniatyren när
								// bilden är sparad; en miniatyr som inte går att hämta lämnar ramen tom.
								if (preview) {
									URL.revokeObjectURL(preview)
									setEntries(prev =>
										prev.map(item =>
											item.key === entry.key && item.file ? { ...item, file: { ...item.file, preview: null } } : item,
										),
									)
									setLoaded(prev => {
										const next = { ...prev }
										delete next[entry.key]
										return next
									})
								} else setLoaded(prev => ({ ...prev, [entry.key]: "saknas" }))
							}}
						/>
					)}
				</span>
				{error ? (
					<span role="alert" className={`block text-danger ${captionClass}`}>
						{error}
					</span>
				) : (
					<span className={`block ${captionClass}`}>{text}</span>
				)}
			</>
		)
	}

	return (
		<div className="relative [html:has(&)]:[scrollbar-gutter:stable]" style={{ height: end * scale + viewport.height }}>
			<div className="sticky top-0 h-dvh overflow-hidden">
				<div
					className={`absolute left-0 top-0 origin-top-left ${mobile ? "w-[390px]" : "w-[1920px]"}`}
					style={{ transform: `scale(${scale})`, height: viewport.height / scale }}>
					{lanes.map((lane, l) =>
						lane.blocks.map((block, i) => {
							const entry = block.entry
							return (
								<div
									key={block.key}
									ref={setNode(`${l}-${i}`)}
									className="absolute top-0"
									style={{
										left: lane.cx - block.size.w / 2,
										width: block.size.w,
										transform: `translateY(${lane.ceiling + lane.anchors[i]}px)`,
									}}>
									{entry?.photo ? (
										<button
											type="button"
											onClick={() => setOpen(entry.key)}
											onPointerEnter={event => {
												if (!ripple || event.pointerType === "touch" || reducedMotion()) return
												// The wave bends the image only, so where it pulls in from past the edge the
												// frame's own fill shows instead of the page.
												const img = images.current.get(entry.key)
												if (img) strike(img, WAVES, event.clientX, event.clientY)
											}}
											aria-label={`Visa bilden större${caption(entry) ? `, ${caption(entry)}` : ""}`}
											className="group relative block w-full cursor-zoom-in text-left focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-focus-ring">
											{frame(block, entry)}
										</button>
									) : entry ? (
										// En bild som läggs in, eller som inte gick att lägga in.
										<div aria-busy={!entry.file?.error} className="relative block w-full">
											{frame(block, entry)}
										</div>
									) : (
										// Platsen slås av samma våg som bilderna och sjunker som menyorden när en fil dras in.
										<span
											ref={placeRef}
											onPointerEnter={event => {
												if (!ripple || event.pointerType === "touch" || reducedMotion()) return
												strike(event.currentTarget, PLACE_WAVE, event.clientX, event.clientY)
											}}
											className={`relative block transition-[top] duration-150 ease-out motion-reduce:transition-none ${dragging ? "top-2" : "top-0"}`}>
											<UploadDrawer
												label={dragging ? "Släpp bilderna" : "Lägg in en bild"}
												onSelect={files => void upload(files)}
												triggerClassName={`block cursor-pointer border-2 text-accent ${mobile ? "h-[266px] w-[200px] text-[18px]" : "h-[360px] w-[270px] text-[22px]"} transition-colors duration-150 hover:bg-accent-wash focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-focus-ring motion-reduce:transition-none ${dragging ? "border-accent bg-accent-wash" : "border-field-border bg-transparent"}`}
											/>
										</span>
									)}
								</div>
							)
						}),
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
									{/* Medan bilder laddas upp hänger ordet nedsänkt som vid hovring och säger hur
									    många, så att uppladdningen syns även när rutorna inte gör det. */}
									<UploadDrawer
										label={
											uploading === 0
												? "Lägg in en bild"
												: uploading === 1
													? "Lägger in bilden"
													: `Lägger in ${uploading} bilder`
										}
										triggerClassName={`${HANG} ${sideways} cursor-pointer ${uploading > 0 ? "top-2!" : ""}`}
										onSelect={files => void upload(files)}
									/>
									<Drawer
										trigger="Notiser"
										triggerVariant="unstyled"
										triggerClassName={`${HANG} ${sideways} cursor-pointer`}
										title="Notiser">
										<div className="flex flex-wrap gap-x-6 gap-y-3 text-[18px]">
											<PushControls
												item="cursor-pointer text-accent transition-colors duration-150 hover:text-accent-hover disabled:opacity-50 motion-reduce:transition-none"
												note="w-full text-text"
											/>
										</div>
									</Drawer>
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
				{(notice || loadError) && (
					<div role="alert" className="absolute inset-x-0 bottom-4 px-4 text-center text-[16px] leading-[22px] text-danger">
						{notice && <p>{notice}</p>}
						{loadError && <p>{loadError}</p>}
					</div>
				)}
			</div>
			{/* One wave filter per photo: a neutral grey under the ring map, which bends the photo. */}
			{ripple && (
				<svg aria-hidden="true" width="0" height="0" className="absolute">
					{[...WAVES, ...PLACE_WAVE].map(id => (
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
					))}
				</svg>
			)}
			{open !== null && gallery.some(entry => entry.key === open) && (
				<Lightbox
					images={gallery.map(entry => entry.photo!.url)}
					captions={gallery.map(entry => caption(entry) ?? "")}
					index={gallery.findIndex(entry => entry.key === open)}
					onClose={() => setOpen(null)}
					onNavigate={index => setOpen(gallery[index]?.key ?? null)}
				/>
			)}
		</div>
	)
}

// Ett giltigt datum ur EXIF, eller null.
function validDate(value: unknown): Date | null {
	return value instanceof Date && !Number.isNaN(value.getTime()) ? value : null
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

// Lådan stängs så fort bilderna är valda, så att uppladdningen syns i rutorna på sidan.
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
