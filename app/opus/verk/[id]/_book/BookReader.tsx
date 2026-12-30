"use client"

import {
	useCallback,
	useEffect,
	useEffectEvent,
	useMemo,
	useRef,
	useState,
	type MouseEvent,
	type ReactNode,
	type SyntheticEvent,
	type TouchEvent,
} from "react"
import { useRouter } from "next/navigation"
import { ArrowLeftIcon, ArrowRightIcon, BookmarkIcon, EllipsisIcon } from "lucide-react"
import type { AlignmentMatrix, Bookmark, Id } from "@/app/lib/dal/opus"
import { Button } from "@/app/components/ui/Button"
import { Drawer, useDrawerClose } from "@/app/components/ui/Drawer"
import { readStored, writeStored } from "@/app/lib/use-stored"
import {
	focusOnUnit,
	loadAlignmentRows,
	updateReadingPosition,
	updateReadingUnit,
} from "../../../_actions/alignment-actions"
import { deleteAnnotation, updateAnnotation } from "../../../_actions/annotation-actions"
import { useKeepPosition } from "../../../_state/opus-context"
import { requestUnitNavigation, useUnitNavigationListener } from "../../../_state/unit-navigation"
import type { EditionInfo } from "../_reader/ChapterSync"
import { visibleElement, type Column } from "../_reader/columns"
import ParallelReader from "../_reader/ParallelReader"
import RowNotes, { type RowNote } from "../_reader/RowNotes"
import { useBookmarks } from "../_reader/useBookmarks"
import { BOOK_CHUNK_SIZE, EDITION_COLORS, PAGE_SIZE } from "../_ui/editions"
import Menu from "../_ui/Menu"
import BookText from "./BookText"
import { usePages, type Landing, type Shown } from "./usePages"

/** Kortaste svep som bläddrar, i pixlar. */
const SWIPE = 45
/** Hur stor del av sidans bredd, från var kant, som bläddrar vid ett tryck på pekskärm. */
const TAP_EDGE = 0.2
/** Ett tryck: högst så långt rört (pixlar) och så länge nedtryckt (ms). Längre är att markera text. */
const TAP_MOVE = 10
const TAP_TIME = 300
/** Styrplatta: så lång paus (ms) mellan rörelserna betyder att ett nytt svep börjar. */
const WHEEL_PAUSE = 150
/** Efter så lång tid (ms) kan en rörelse som tar fart igen vara ett nytt svep, trots efterrullning. */
const WHEEL_AGAIN = 400

/** Styckena i en laddad text, i läsordning. Verket har en utgåva, alltså en cell per rad. */
const unitsOf = (matrix: AlignmentMatrix) => matrix.rows.flatMap(row => row.cells[0]?.units ?? [])

/** Öppna vid raden `row`; utan text där, från början. */
function atRow(matrix: AlignmentMatrix, row: number | undefined): Landing {
	const unit = matrix.rows.find(item => item.row === row)?.cells[0]?.units[0]
	return unit ? { unit: unit.id } : "start"
}

function Chapters({ chapters, current }: { chapters: EditionInfo["chapters"]; current: Id | undefined }) {
	const closeDrawer = useDrawerClose()
	return (
		<ol className='flex flex-col divide-y divide-border'>
			{chapters.map(chapter => (
				<li key={chapter.id}>
					<button
						type='button'
						aria-current={chapter.id === current ? "true" : undefined}
						onClick={() => {
							requestUnitNavigation(chapter.id)
							closeDrawer()
						}}
						className={`w-full py-3 text-left font-display hover:text-primary cursor-pointer ${
							chapter.id === current ? "font-semibold text-primary" : "text-text"
						}`}>
						{chapter.label}
					</button>
				</li>
			))}
		</ol>
	)
}

/**
 * Stycket man läste senast i en av flera utgåvor. Verkets läsposition räknas i den första utgåvans
 * numrering, så text som den utgåvan saknar går inte att peka ut där; webbläsaren minns därför
 * stycket, tillsammans med positionen det motsvarade.
 */
const placeKey = (editionId: Id) => `opus-book-place-${editionId}`

/** Det sparade stycket, om läspositionen inte har flyttats sedan dess (i en annan vy eller enhet). */
function storedPlace(editionId: Id, position: number): Id | null {
	try {
		const value = JSON.parse(readStored(placeKey(editionId)) ?? "")
		return value?.position === position && typeof value.unit === "number" ? value.unit : null
	} catch {
		return null
	}
}

/**
 * Läsvyn för en utgåva: löpande text i skärmstora sidor, som i en bok. Titelbladet (utgåvan,
 * bokmärken, inställningar) ligger bakom ett val. Texten hämtas ett kapitel i taget.
 *
 * I ett verk med en enda utgåva ligger redigeringen (jämförelsevyns rader) i menyn. Är boken en av
 * flera utgåvor (`oneOfMany`) leder menyn i stället till jämförelsevyn med alla.
 */
export default function BookReader({
	workId,
	title,
	initial,
	initialBookmarks,
	edition,
	titlePage,
	oneOfMany,
}: {
	workId: Id
	title: string
	initial: AlignmentMatrix
	initialBookmarks: Bookmark[]
	edition: EditionInfo
	titlePage: ReactNode
	/** `position`: läspositionen boken öppnades vid; null när ett visst stycke efterfrågades. */
	oneOfMany?: { position: number | null }
}) {
	const router = useRouter()
	/** Med flera utgåvor hämtas bara den här utgåvans text. */
	const onlyEdition = oneOfMany ? edition.id : undefined
	const [shown, setShown] = useState<Shown>(() => ({ matrix: initial, landing: atRow(initial, initial.focus_row) }))
	const [view, setView] = useState<"text" | "title">("text")
	/** Raderna som redigeras; null när man läser. */
	const [editing, setEditing] = useState<AlignmentMatrix | null>(null)
	const [notesOpen, setNotesOpen] = useState(false)
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [keepPosition] = useKeepPosition()

	// Ny data från servern (t.ex. ett kapitel som lagts till) ersätter den visade texten.
	const [shownInitial, setShownInitial] = useState(initial)
	if (shownInitial !== initial) {
		setShownInitial(initial)
		setShown({ matrix: initial, landing: atRow(initial, initial.focus_row) })
	}

	const { matrix } = shown
	const setId = matrix.set.id
	const units = useMemo(() => unitsOf(matrix), [matrix])
	const { textRef, pages, turnTo, pageOf } = usePages(shown)
	const bookmarks = useBookmarks(initialBookmarks, edition.id, setError)

	const topUnitId = pages?.units[0]
	const topUnit = units.find(unit => unit.id === topUnitId)
	const bookmarkedUnit = pages?.units.find(bookmarks.isBookmarked)
	const isFirst = !pages || (pages.page === 0 && matrix.offset === 0)
	const isLast = !pages || (pages.page === pages.count - 1 && !matrix.has_more)

	const load = useCallback(
		async (fetchRows: () => Promise<AlignmentMatrix>, landing: (matrix: AlignmentMatrix) => Landing, failure: string) => {
			setBusy(true)
			setError(null)
			try {
				const next = await fetchRows()
				setShown({ matrix: next, landing: landing(next) })
				return true
			} catch (cause) {
				console.error("Opus: texten kunde inte hämtas", cause)
				setError(failure)
				return false
			} finally {
				setBusy(false)
			}
		},
		[],
	)

	function turn(direction: 1 | -1) {
		if (!pages || busy || (direction === 1 ? isLast : isFirst)) return
		const target = pages.page + direction
		if (target >= 0 && target < pages.count) {
			turnTo(target)
			return
		}
		// Servern svarar med hela det textavsnitt som raden ligger i.
		const row = direction === 1 ? matrix.offset + matrix.rows.length : matrix.offset - 1
		void load(
			() => loadAlignmentRows(setId, row, BOOK_CHUNK_SIZE, onlyEdition),
			() => (direction === 1 ? "start" : "end"),
			"Kunde inte hämta nästa del av texten. Försök bläddra igen.",
		)
	}

	// Texten ändrades (ett ord eller en not sparades): hämta om den och stanna på samma sida.
	const topUnitRef = useRef<Id | undefined>(undefined)
	useEffect(() => {
		topUnitRef.current = topUnitId
	}, [topUnitId])
	const { offset } = matrix
	const samePlace = useCallback(
		(): Landing => (topUnitRef.current === undefined ? "start" : { unit: topUnitRef.current }),
		[],
	)
	const reload = useCallback(async () => {
		await load(
			() => loadAlignmentRows(setId, offset, BOOK_CHUNK_SIZE, onlyEdition),
			samePlace,
			"Ändringen är sparad, men texten kunde inte hämtas om. Ladda om sidan.",
		)
	}, [load, setId, offset, onlyEdition, samePlace])

	/** Jämförelsevyn med alla utgåvor, vid stycket. */
	const showAllEditions = (unitId: Id) => router.push(`/verk/${workId}?enhet=${unitId}`)

	// Ett kapitel eller bokmärke valt i en lista. När man redigerar tar jämförelsevyn emot det.
	useUnitNavigationListener(async unitId => {
		if (editing) return
		let elsewhere = false
		await load(
			async () => {
				const next = await focusOnUnit(setId, unitId, BOOK_CHUNK_SIZE, onlyEdition)
				if (next.focus_row == null) {
					// Titelbladets listor har även de andra utgåvornas kapitel och bokmärken.
					elsewhere = oneOfMany !== undefined && !edition.chapters.some(chapter => chapter.id === unitId)
					if (elsewhere) return matrix
					throw new Error("Stycket har ingen text i utgåvan.")
				}
				return next
			},
			next => (elsewhere ? samePlace() :atRow(next, next.focus_row)),
			"Kunde inte öppna kapitlet. Det kan sakna text i utgåvan.",
		)
		if (elsewhere) showAllEditions(unitId)
		else setView("text")
	})

	// En av flera utgåvor: tillbaka till exakt det stycke man läste, om webbläsaren minns det.
	const returnToPlace = useEffectEvent(() => {
		if (!oneOfMany || oneOfMany.position === null) return
		const unit = storedPlace(edition.id, oneOfMany.position)
		if (unit === null || unit === topUnitId) return
		if (units.some(item => item.id === unit)) {
			setShown({ matrix, landing: { unit } })
			return
		}
		void load(
			async () => {
				const next = await focusOnUnit(setId, unit, BOOK_CHUNK_SIZE, onlyEdition)
				// Stycket kan ha tagits bort: stanna vid serverns läsposition.
				return next.focus_row == null ? matrix : next
			},
			next => (next === matrix ? samePlace() : atRow(next, next.focus_row)),
			"Kunde inte öppna boken där du var senast.",
		)
	})
	useEffect(() => {
		// Efter första mätningen av sidorna, så att sidan man står på är känd.
		const frame = window.requestAnimationFrame(() => returnToPlace())
		return () => window.cancelAnimationFrame(frame)
	}, [])

	// Sparar läspositionen när man har bläddrat; att bara öppna boken flyttar den inte.
	const savedUnit = useRef<Id | undefined>(undefined)
	const topPosition = topUnit?.position
	const savePlace = useEffectEvent(async (unitId: Id, position: number) => {
		if (!oneOfMany) return updateReadingPosition(workId, position)
		const saved = await updateReadingUnit(workId, setId, unitId)
		writeStored(placeKey(edition.id), JSON.stringify({ unit: unitId, position: saved }))
	})
	useEffect(() => {
		if (topUnitId === undefined || topPosition === undefined || editing) return
		if (savedUnit.current === undefined || keepPosition) {
			savedUnit.current = topUnitId
			return
		}
		if (savedUnit.current === topUnitId) return
		const timer = window.setTimeout(() => {
			savedUnit.current = topUnitId
			savePlace(topUnitId, topPosition).catch(cause => {
				console.error("Opus: läspositionen kunde inte sparas", cause)
				setError("Läspositionen kunde inte sparas.")
			})
		}, 500)
		return () => window.clearTimeout(timer)
	}, [topUnitId, topPosition, keepPosition, editing])

	const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
		if (view !== "text" || editing || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
		const target = event.target instanceof Element ? event.target : null
		if (target?.closest("input, textarea, select, [contenteditable], [role=menu], [role=dialog]")) return
		if (document.querySelector("[data-word-panel]")) return
		if (event.key === "ArrowRight" || event.key === "PageDown") turn(1)
		else if (event.key === "ArrowLeft" || event.key === "PageUp") turn(-1)
		else return
		event.preventDefault()
	})
	useEffect(() => {
		const listener = (event: KeyboardEvent) => onKeyDown(event)
		window.addEventListener("keydown", listener)
		return () => window.removeEventListener("keydown", listener)
	}, [])

	// Styrplatta: ett svep i sidled bläddrar en sida. Efterrullningen från samma svep räknas inte.
	const surfaceRef = useRef<HTMLDivElement>(null)
	const wheel = useRef({ sum: 0, last: 0, time: 0, turnedAt: null as number | null })
	const onWheel = useEffectEvent((event: WheelEvent) => {
		if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return
		// Annars scrollar webbläsaren i sidled eller går bakåt i historiken.
		event.preventDefault()
		const state = wheel.current
		const size = Math.abs(event.deltaX)
		const paused = event.timeStamp - state.time > WHEEL_PAUSE
		const again = state.turnedAt !== null && event.timeStamp - state.turnedAt > WHEEL_AGAIN && size > state.last + 4
		if (paused || again) {
			state.sum = 0
			state.turnedAt = null
		}
		state.time = event.timeStamp
		state.last = size
		if (state.turnedAt !== null) return
		state.sum += event.deltaX
		if (Math.abs(state.sum) < SWIPE) return
		state.turnedAt = event.timeStamp
		if (!document.querySelector("[data-word-panel]")) turn(state.sum > 0 ? 1 : -1)
	})
	const isEditing = editing !== null
	useEffect(() => {
		const surface = surfaceRef.current
		if (!surface) return
		const listener = (event: WheelEvent) => onWheel(event)
		// React lyssnar passivt på wheel, och då går scrollen inte att stoppa.
		surface.addEventListener("wheel", listener, { passive: false })
		return () => surface.removeEventListener("wheel", listener)
	}, [isEditing])

	const touchStart = useRef<{ x: number; y: number; time: number } | null>(null)
	const pageRef = useRef<HTMLDivElement>(null)
	/** Ett tryck som stänger ordpanelen ska inte också bläddra. */
	const panelWasOpen = useRef(false)

	const hasSelection = () => window.getSelection()?.isCollapsed === false

	/** Bläddrar om `x` ligger utanför sidan, eller högst `edge` pixlar innanför dess kant. */
	function turnAt(x: number, edge: number) {
		const page = pageRef.current?.getBoundingClientRect()
		if (!page) return
		if (x < page.left + edge) turn(-1)
		else if (x > page.right - edge) turn(1)
	}

	/** Händelser från ordpanelen når ytan genom React, men den ligger inte i sidan. */
	const inPage = (event: SyntheticEvent<HTMLDivElement>): event is typeof event & { target: Element } =>
		event.target instanceof Element && event.currentTarget.contains(event.target)

	/**
	 * Pekskärm: svep, eller ett kort tryck nära sidans kant. Trycket läses här och inte som ett
	 * klick, eftersom webbläsaren kan utelämna klicket när trycket kommer tätt efter ett svep.
	 */
	function onTouchEnd(event: TouchEvent<HTMLDivElement>) {
		const start = touchStart.current
		touchStart.current = null
		if (!start || !inPage(event) || hasSelection() || panelWasOpen.current) return
		const { clientX, clientY } = event.changedTouches[0]
		const dx = clientX - start.x
		const dy = clientY - start.y
		if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) turn(dx < 0 ? 1 : -1)
		else if (
			Math.hypot(dx, dy) < TAP_MOVE &&
			event.timeStamp - start.time < TAP_TIME &&
			!event.target.closest("mark, button, a")
		)
			turnAt(clientX, (pageRef.current?.clientWidth ?? 0) * TAP_EDGE)
	}

	/** Mus: klick i marginalen bläddrar; i texten inte, så att ord vid kanten går att markera. */
	function onClick(event: MouseEvent<HTMLDivElement>) {
		if ((event.nativeEvent as PointerEvent).pointerType === "touch") return
		if (inPage(event) && !panelWasOpen.current && !hasSelection()) turnAt(event.clientX, 0)
	}

	async function startEditing() {
		if (topUnitId === undefined) return
		setBusy(true)
		setError(null)
		try {
			setEditing(await focusOnUnit(setId, topUnitId, PAGE_SIZE))
		} catch (cause) {
			console.error("Opus: redigeringen kunde inte öppnas", cause)
			setError("Texten kunde inte öppnas för redigering.")
		} finally {
			setBusy(false)
		}
	}

	/** Tillbaka till boken: där man läste om den raden fortfarande syns, annars vid raden överst. */
	async function stopEditing() {
		const first = visibleElement("[data-position]")
		const rows = [...(first?.parentElement?.querySelectorAll<HTMLElement>("[data-position]") ?? [])]
		const inView = rows.filter(element => {
			const box = element.getBoundingClientRect()
			return box.bottom > window.innerHeight * 0.2 && box.top < window.innerHeight
		})
		const readRow = matrix.rows.find(item => item.cells[0]?.units.some(unit => unit.id === topUnitId))?.row
		const target = inView.find(element => Number(element.dataset.position) === readRow) ?? inView[0] ?? first
		const row = Number(target?.dataset.position ?? 0)
		const loaded = await load(
			() => loadAlignmentRows(setId, row, BOOK_CHUNK_SIZE),
			next => atRow(next, row),
			"Boken kunde inte öppnas igen. Försök en gång till.",
		)
		if (loaded) {
			setEditing(null)
			window.scrollTo({ top: 0 })
		}
	}

	async function deleteNote(annotationId: Id) {
		try {
			await deleteAnnotation(annotationId)
		} catch {
			setError("Noten kunde inte tas bort.")
			return
		}
		await reload()
	}

	async function editNote(annotationId: Id, body: string) {
		try {
			await updateAnnotation(annotationId, { body })
		} catch {
			setError("Noten kunde inte sparas.")
			return
		}
		await reload()
	}

	const errorLine = error && (
		<p role='alert' className='py-2 text-sm text-danger'>
			{error}
		</p>
	)

	if (editing) {
		return (
			<>
				<ParallelReader workId={workId} initial={editing} initialBookmarks={initialBookmarks} editions={[edition]} />
				{/* Fast nedtill: raderna öppnas nedrullade till stället man läste. */}
				<div className='sticky bottom-0 z-30 -mx-4 flex items-center justify-between gap-4 border-t border-border bg-bg px-4 py-3 min-[769px]:-mx-20 min-[769px]:px-20'>
					{errorLine || <p className='font-display text-lg text-text'>Redigera texten</p>}
					<Button size='sm' disabled={busy} onClick={stopEditing}>
						Tillbaka till boken
					</Button>
				</div>
			</>
		)
	}

	const column: Column = {
		versionId: matrix.versions[0].id,
		editionId: edition.id,
		title: edition.title,
		color: EDITION_COLORS[0],
		language: edition.language,
	}
	const notes: RowNote[] = units.flatMap(unit =>
		unit.annotations
			.filter(annotation => annotation.kind !== "definition")
			.map(annotation => ({ annotation, unit, column })),
	)

	return (
		// Boken fyller fönstret under toppmenyn (61 px); -my-10 tar tillbaka skalets luft ovanför och under.
		<div className={`-my-10 flex flex-col ${view === "text" ? "h-[calc(100dvh-61px)]" : "pb-10"}`}>
			<div className='flex items-center gap-1 py-2'>
				<Button
					variant='ghost'
					size='sm'
					className='-ml-3'
					onClick={() => setView(current => (current === "text" ? "title" : "text"))}>
					{view === "text" ? "Titelblad" : "Till texten"}
				</Button>
				<Drawer trigger='Kapitel' triggerVariant='ghost' triggerSize='sm' title='Kapitel' side='left'>
					<Chapters chapters={edition.chapters} current={topUnit?.chapter?.id} />
				</Drawer>
				<p className='hidden min-w-0 flex-1 truncate text-center font-display italic text-text-muted sm:block'>{title}</p>
				{view === "text" && (
					<div className='-mr-3 ml-auto flex items-center'>
						<Button
							variant='ghost'
							size='sm'
							title={bookmarkedUnit ? "Ta bort bokmärke" : "Lägg till bokmärke"}
							aria-label={bookmarkedUnit ? "Ta bort bokmärke" : "Lägg till bokmärke"}
							aria-pressed={bookmarkedUnit !== undefined}
							disabled={topUnitId === undefined || bookmarks.busyUnit !== null}
							className={bookmarkedUnit ? "text-primary" : ""}
							onClick={() => topUnitId !== undefined && bookmarks.toggle(bookmarkedUnit ?? topUnitId)}>
							<BookmarkIcon size={20} fill={bookmarkedUnit ? "currentColor" : "none"} />
						</Button>
						<Menu
							ariaLabel='Fler val för boken'
							disabled={busy}
							triggerClassName='flex px-3 py-1.5 text-text cursor-pointer'
							trigger={<EllipsisIcon size={20} aria-hidden />}
							items={[
								{
									label: `Anteckningar i kapitlet (${notes.length})`,
									disabled: notes.length === 0,
									onSelect: () => setNotesOpen(true),
								},
								oneOfMany
									? {
											label: "Visa alla utgåvor",
											disabled: topUnitId === undefined,
											onSelect: () => topUnitId !== undefined && showAllEditions(topUnitId),
										}
									: { label: "Redigera texten", onSelect: startEditing },
							]}
						/>
					</div>
				)}
			</div>
			{errorLine}
			<Drawer open={notesOpen && notes.length > 0} onOpenChange={setNotesOpen} title='Anteckningar i kapitlet'>
				<RowNotes notes={notes} onDelete={deleteNote} onEdit={editNote} />
			</Drawer>

			{view === "title" && <div className='pt-2'>{titlePage}</div>}

			{/* Ytan går ut i sidans marginaler, som också går att klicka i. Marginalen byter vid samma
			    bredd som `container` (över 768 px), annars blir sidan bredare än skärmen. touch-none:
			    webbläsaren ska inte ta över svepet för att scrolla. */}
			<div
				ref={surfaceRef}
				className={`-mx-4 min-h-0 flex-1 touch-none px-4 min-[769px]:-mx-20 min-[769px]:px-20 ${view === "text" ? "" : "hidden"}`}
				onPointerDownCapture={() => {
					panelWasOpen.current = document.querySelector("[data-word-panel]") !== null
				}}
				onTouchStart={event => {
					const touch = event.touches[0]
					touchStart.current =
						event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY, time: event.timeStamp } : null
				}}
				onTouchEnd={onTouchEnd}
				onClick={onClick}>
				<div ref={pageRef} data-book-page className='h-full overflow-clip'>
					<div
						ref={textRef}
						lang={edition.language}
						// Tabb till ett ord på en annan sida bläddrar dit.
						onFocus={event => {
							const page = event.currentTarget.contains(event.target) ? pageOf(event.target) : pages?.page
							if (page !== undefined && page !== pages?.page) turnTo(page)
						}}
						className={`h-full columns-1 gap-x-16 font-display text-lg leading-relaxed sm:text-xl text-text hyphens-auto [column-fill:auto] lg:columns-2 ${
							pages?.animate ? "transition-transform duration-300 motion-reduce:transition-none" : ""
						} ${pages ? "" : "invisible"}`}
						style={{ transform: `translateX(${pages ? -pages.page * pages.step : 0}px)` }}>
						<BookText units={units} language={edition.language} onChanged={reload} />
					</div>
				</div>
			</div>

			{view === "text" && (
				<nav aria-label='Sidor' className='flex items-center justify-between gap-3 py-2'>
					<Button variant='ghost' size='sm' className='group -ml-3' disabled={isFirst || busy} onClick={() => turn(-1)}>
						<ArrowLeftIcon
							aria-hidden
							size={24}
							strokeWidth={1.5}
							className='text-primary transition-transform duration-300 group-enabled:group-hover:-translate-x-1'
						/>
						<span className='sr-only sm:not-sr-only'>Föregående</span>
					</Button>
					<p className='min-w-0 text-center text-sm text-text-muted'>
						<span className='block truncate'>{topUnit?.chapter?.label}</span>
						{pages && (
							<span className='block'>
								Sida {pages.page + 1} av {pages.count}
							</span>
						)}
					</p>
					<Button variant='ghost' size='sm' className='group -mr-3' disabled={isLast || busy} onClick={() => turn(1)}>
						<span className='sr-only sm:not-sr-only'>Nästa</span>
						<ArrowRightIcon
							aria-hidden
							size={24}
							strokeWidth={1.5}
							className='text-primary transition-transform duration-300 group-enabled:group-hover:translate-x-1'
						/>
					</Button>
				</nav>
			)}
		</div>
	)
}
