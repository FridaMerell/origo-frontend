"use client"

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Drawer } from "@/app/components/ui/Drawer"
import { fileProxyUrl } from "@/app/lib/files"
import { uploadFiles } from "@/app/lib/upload-file"
import type { SiggePhoto } from "@/app/lib/dal/sigishund"
import { Lightbox } from "@/app/components/ui/Gallery"
import { takenCaption } from "./age"
import { rippleMap, strike } from "./ripple"
import { PhotoUpload, saveSiggePhoto } from "./photo-upload"
import { loadSiggePhotos } from "./_actions"
import {
	DateForm,
	HANG,
	LoadingRing,
	MOBILE_BELOW,
	SIDEWAYS,
	SiggeNav,
	WaveFilters,
	readTakenDate,
	serverDay,
	validDate,
} from "./parts"

// The page is drawn in a fixed-width design space and scaled to the window's width: 1920 px wide
// with three queues, and below MOBILE_BELOW a 390 px wide one with a single queue.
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
	// Dagens bild hänger ensam på första skärmen: högst så bred, minst så långt från skärmens över-
	// och nederkant, och med mitten här.
	todayMaxW: number
	todayMargin: number
	todayCx: number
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
	todayMaxW: 1200,
	todayMargin: 80,
	todayCx: 1000,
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
	// Från en liggande bilds vänsterkant, så att den sidledes texten får plats före menyn.
	todayMaxW: 230,
	todayMargin: 24,
	todayCx: 186,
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

// Dagens bild: så stor som första skärmen rymmer, med bildtexten under, men högst todayMaxW bred.
function todaySize(layout: Layout, aspect: number, screen: number): Size {
	const room = screen - 2 * layout.todayMargin - layout.caption
	const w = Math.round(Math.max(layout.portrait, Math.min(layout.todayMaxW, room * aspect)))
	return { w, h: Math.round(w / aspect) }
}

// Hur långt under skärmkanten de andra bilderna börjar när dagens bild står ensam.
const BELOW_FOLD = 40

// Dagens bild först i mittenfilen; första sidan fördelas med fyra i varje fil.
function firstEntries(today: SiggePhoto | null, photos: SiggePhoto[]): Entry[] {
	const rest = photos.map((photo, i) => ({
		key: `p${photo.id}`,
		lane: i < PER_LANE ? 0 : i < 2 * PER_LANE ? 1 : 2,
		photo,
	}))
	return today ? [{ key: `p${today.id}`, lane: 1, photo: today }, ...rest] : rest
}

const TODAY_DATE = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "long" })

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
	nickname,
	opening,
	photos,
	seed,
	more: moreAtStart,
	signedIn,
}: {
	today: SiggePhoto | null
	// Dagens smeknamn, bara till inloggade, och bilden som ska öppnas stor när sidan laddas.
	nickname: string | null
	opening: number | null
	photos: SiggePhoto[]
	// Besökets ordning genom arkivet, och om det finns fler sidor än den första.
	seed: number
	more: boolean
	signedIn: boolean
}) {
	const [entries, setEntries] = useState<Entry[]>(() => firstEntries(today, photos))
	// Dagens bilds post, som hänger ensam på första skärmen.
	const todayKey = today ? `p${today.id}` : null
	// Dagen bilden blev dagens bild; före åtta är det fortfarande gårdagens.
	const featured = today?.last_featured_on ? serverDay(today.last_featured_on) : null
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
	// Från början den bild som adressen pekar på (notisen om dagens bild), om den finns på sidan.
	const [open, setOpen] = useState<string | null>(() =>
		opening !== null && (today?.id === opening || photos.some(photo => photo.id === opening)) ? `p${opening}` : null,
	)
	const [viewport, setViewport] = useState({ width: DESKTOP.width, height: 1080 })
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
		const fresh = entries.filter(entry => entry.photo && !dated.current.has(entry.key))
		if (fresh.length === 0) return
		fresh.forEach(entry => dated.current.add(entry.key))
		// Servern har datumet för de flesta; bara bilder utan det läses ur filen.
		const known = fresh.filter(entry => entry.photo!.taken_on)
		if (known.length > 0) {
			setTaken(prev => {
				const next = { ...prev }
				known.forEach(entry => (next[entry.key] = serverDay(entry.photo!.taken_on!)))
				return next
			})
		}
		const unread = fresh.filter(entry => !entry.photo!.taken_on)
		if (unread.length === 0) return
		unread.forEach(entry => {
			void readTakenDate(entry.photo!.url).then(date => setTaken(prev => ({ ...prev, [entry.key]: date })))
		})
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
		// Dagens bild börjar med dagens smeknamn.
		const day = entry.key === todayKey ? nickname : null
		const text = [day, date ? takenCaption(date) : null, name].filter(Boolean).join(" – ")
		return text || null
	}

	/**
	 * Varje fils rutor och, per ruta: rullningen där den hänger (anchor), var den hänger (top, filens
	 * tak), hur länge (hang) och hur långt under taket den rör vid rutan före (ahead). Dagens bild
	 * hänger mitt på första skärmen med nästa bild under skärmkanten, så att den första bild som
	 * stiger upp i filen knuffar ut den; de andra filerna börjar då också under skärmkanten.
	 */
	const lanes = useMemo(() => {
		const screen = (viewport.height * layout.width) / viewport.width
		const { caption: CAPTION, gap: GAP, recoil: RECOIL } = layout
		const lists: Entry[][] = layout.lanes.map(() => [])
		for (const entry of entries) lists[layout.lanes.length === 1 ? 0 : entry.lane].push(entry)
		const alone = entries.some(entry => entry.key === todayKey)
		return layout.lanes.map((lane, l) => {
			const blocks: Block[] = lists[l].map(entry => {
				const aspect = aspects[entry.key] ?? 3 / 2
				return {
					key: entry.key,
					entry,
					size: entry.key === todayKey ? todaySize(layout, aspect, screen) : sizeFor(layout, aspect),
				}
			})
			// Sist den tomma platsen som är uppladdningen, för inloggade.
			if (signedIn && l === layout.uploadLane) blocks.push({ key: "plats", entry: null, size: layout.place })
			const tops = blocks.map(block =>
				block.key === todayKey ? Math.max(0, Math.round((screen - block.size.h - CAPTION) / 2)) : lane.ceiling,
			)
			const hangs = blocks.map((block, i) =>
				block.key === todayKey
					? Math.max(lane.hang, Math.round(screen + BELOW_FOLD - (tops[i] + block.size.h + CAPTION + GAP)))
					: lane.hang,
			)
			const lead = alone && blocks.length > 0 && blocks[0].key !== todayKey
				? Math.max(0, Math.round(screen + BELOW_FOLD - lane.ceiling + RECOIL))
				: 0
			const anchors = [lead]
			const aheads = [0]
			for (let i = 1; i < blocks.length; i++) {
				const ahead = tops[i - 1] - lane.ceiling + blocks[i - 1].size.h + CAPTION + GAP
				aheads.push(ahead)
				anchors.push(anchors[i - 1] + hangs[i - 1] + ahead + RECOIL)
			}
			return { ...lane, blocks, anchors, tops, hangs, aheads }
		})
	}, [entries, aspects, signedIn, layout, todayKey, viewport])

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
		// Samma datum sparas med bilden, för tidslinjen.
		fresh.forEach(({ entry }) => dated.current.add(entry.key))
		const exifr = import("exifr").then(module => module.default)
		const days = fresh.map(({ file, entry }) =>
			exifr
				.then(reader => reader.parse(file, ["DateTimeOriginal"]))
				.catch(() => undefined)
				.then(tags => {
					const date = validDate(tags?.DateTimeOriginal)
					setTaken(prev => ({ ...prev, [entry.key]: date }))
					return date
				}),
		)

		// Varje bild laddas upp och sparas för sig, så att var och en blir klar när den är klar.
		await Promise.all(
			fresh.map(async ({ file, entry }, n) => {
				try {
					const [[uploaded], date] = await Promise.all([
						uploadFiles([file], "sigishund", { thumbnailOptions: {} }),
						days[n],
					])
					const photo = await saveSiggePhoto(uploaded, date)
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
		const { recoil: RECOIL, knockGrow: KNOCK_GROW } = layout
		lanes.forEach((lane, l) => {
			lane.blocks.forEach((block, i) => {
				const node = nodes.current.get(`${l}-${i}`)
				if (!node) return
				const a = lane.anchors[i]
				const top = lane.tops[i]
				const b = a + lane.hangs[i]
				const last = i === lane.blocks.length - 1
				// Where the block ahead ends, below the ceiling: this block touches it at scroll `contact`,
				// then stands still for RECOIL while the hit one leaves, then rises the rest of the way.
				const ahead = lane.aheads[i]
				const contact = a - RECOIL - ahead
				let y: number
				let grow = 1
				if (reduce || s < contact) y = top + a - (reduce ? 0 : RECOIL) - s
				else if (s < contact + RECOIL) y = lane.ceiling + ahead
				else if (s < a) y = top + a - s
				else if (s <= b || last) y = top
				else {
					// Knocked: out at three times the scroll speed, growing towards the viewer on top.
					y = top - 3 * (s - b)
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
		// Miniatyrerna är högst 480 punkter; dagens bild är större än så och visar originalet.
		const src =
			preview ??
			(entry.photo ? fileProxyUrl(entry.key === todayKey ? entry.photo.url : entry.photo.thumbnailUrl) : null)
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
								// Bara en gång: referensen anropas vid varje ritning, och ett anrop till setState
								// här ritar om komponenten, även när värdet är detsamma.
								if (img.complete && img.naturalWidth && state !== "visad") arrived(img, entry.key, false)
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
										left: (block.key === todayKey ? layout.todayCx : lane.cx) - block.size.w / 2,
										width: block.size.w,
										transform: `translateY(${lane.tops[i] + lane.anchors[i]}px)`,
									}}>
									{/* Dagens bild säger det i sidled längs sin högra kant, som menyorden. */}
									{block.key === todayKey && featured && (
										<span
											className={`absolute left-full top-0 whitespace-nowrap leading-[1.6] text-accent [writing-mode:vertical-rl] ${mobile ? "ml-1 text-[16px]" : "ml-4 text-[24px]"}`}>
											Dagens bild, {TODAY_DATE.format(featured)}
										</span>
									)}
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

					<SiggeNav
						mobile={mobile}
						signedIn={signedIn}
						current="start"
						upload={
							// Medan bilder laddas upp hänger ordet nedsänkt som vid hovring och säger hur
							// många, så att uppladdningen syns även när rutorna inte gör det.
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
						}
					/>
				</div>
				{(notice || loadError) && (
					<div role="alert" className="absolute inset-x-0 bottom-4 px-4 text-center text-[16px] leading-[22px] text-danger">
						{notice && <p>{notice}</p>}
						{loadError && <p>{loadError}</p>}
					</div>
				)}
			</div>
			{ripple && <WaveFilters ids={[...WAVES, ...PLACE_WAVE]} ripple={ripple} />}
			{open !== null && gallery.some(entry => entry.key === open) && (
				<Lightbox
					images={gallery.map(entry => entry.photo!.url)}
					captions={gallery.map(entry => (
						<>
							{caption(entry)}
							{/* En inloggad sätter dagen när filen inte sa den; null betyder läst utan datum. */}
							{signedIn && taken[entry.key] === null && (
								<DateForm
									key={entry.key}
									id={entry.photo!.id}
									onSaved={photo => {
										setEntries(prev => prev.map(item => (item.key === entry.key ? { ...item, photo } : item)))
										setTaken(prev => ({ ...prev, [entry.key]: photo.taken_on ? serverDay(photo.taken_on) : null }))
									}}
								/>
							)}
						</>
					))}
					index={gallery.findIndex(entry => entry.key === open)}
					onClose={() => {
						setOpen(null)
						// Utan ?bild i adressen, så att en omladdning inte öppnar bilden igen.
						if (window.location.search) window.history.replaceState(null, "", window.location.pathname)
					}}
					onNavigate={index => setOpen(gallery[index]?.key ?? null)}
				/>
			)}
		</div>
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
