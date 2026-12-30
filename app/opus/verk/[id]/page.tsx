import { Metadata } from "next"
import { alignmentSetApi, glossaryApi, readingProgressApi, sourceFileApi, workApi } from "../../_actions/actions"
import { listBookmarks, listWorkBookmarks } from "../../_actions/bookmark-actions"
import "./page.css"
import { Work } from "@/app/lib/dal/opus"
import React from "react"
import AlignmentBootstrap from "./_work/AlignmentBootstrap"
import ParallelReader from "./_reader/ParallelReader"
import { OpusReadingProvider } from "../../_state/opus-context"
import Indexes from "./_work/Indexes"
import BookmarksList from "./_work/BookmarksList"
import AddEdition from "./_work/AddEdition"
import DeleteWork from "./_work/DeleteWork"
import KeepPositionToggle from "./_work/KeepPositionToggle"
import BookReader from "./_book/BookReader"
import { BOOK_CHUNK_SIZE, EDITION_COLORS, PAGE_SIZE } from "./_ui/editions"
import { getCurrentUser } from "@/app/lib/dal"
import { notFound } from "next/navigation"
import { revalidatePath } from "next/cache"

export async function generateMetadata({
	params,
}: {
	params: Promise<{ id: number }>
}): Promise<Metadata> {
	const { id } = await params

	const work = id ? await workApi.retrieve(id).catch(() => null) : null

	return {
		title: `${work?.title ?? "Verket finns inte"} | Origo Opus`,
		description: work ? work.title : "Läs copyrightfria böcker i Opus",
	}
}

export default async function WorkPage({
	params,
	searchParams,
}: {
	params: Promise<{ id: number }>
	/**
	 * `enhet`: öppna vid den textenheten (t.ex. från bokmärkessidan) i stället för läspositionen.
	 * `utgava`: läs bara den utgåvan, som en bok.
	 */
	searchParams: Promise<{ enhet?: string; utgava?: string }>
}) {
	const { id } = await params
	const { enhet, utgava } = await searchParams
	const focusUnit = enhet && /^\d+$/.test(enhet) ? Number(enhet) : undefined
	// Ett verk som inte finns (eller inte är synligt) ger 404 från API:t: visa not-found, inte en kraschsida.
	const user = await getCurrentUser()
	const [work, reading, alignmentSets, ownGlossaries] = await Promise.all([
		workApi.retrieve(id),
		readingProgressApi.retrieve(id),
		alignmentSetApi.list({ work: String(id) }),
		// Ordpanelen i texten väljer bland dem; läsvyn fungerar även om de inte går att hämta.
		user ? glossaryApi.list({ owner: String(user.id) }).catch(() => []) : [],
	]).catch(error => {
		if (error instanceof Error && error.message.startsWith("404")) notFound()
		throw error
	})

	// Raderna i tabellen styrs av alignment-rutnätet (en cell eller lucka per edition och rad),
	// inte av textenheternas position — annars hamnar editions med olika indelning fel mot varandra.
	const alignmentSet = alignmentSets[0] ?? null
	// Med en enda utgåva finns inget att jämföra: den läses som en bok, ett kapitel åt gången.
	const isBook = reading.editions.length === 1
	const focus = focusUnit ? undefined : "reading"
	// En vald utgåva av flera läses också som en bok. Har den ingen text (eller ingen kolumn i
	// setet än) visas alla utgåvor som vanligt.
	const chosenEdition = isBook ? undefined : reading.editions.find(edition => String(edition.id) === utgava)
	const chosenMatrix =
		alignmentSet && chosenEdition
			? await alignmentSetApi.matrix(alignmentSet.id, 0, BOOK_CHUNK_SIZE, focus, focusUnit, chosenEdition.id)
			: null
	const chosen = chosenEdition && chosenMatrix && chosenMatrix.rows.length > 0 ? chosenEdition : undefined
	const matrix = chosen
		? chosenMatrix
		: alignmentSet
			? await alignmentSetApi.matrix(alignmentSet.id, 0, isBook ? BOOK_CHUNK_SIZE : PAGE_SIZE, focus, focusUnit)
			: null
	// Bokmärken hör till en edition (den första kolumnen, samma referens som läspositionen).
	const referenceEditionId = matrix?.versions[0]?.text_version
	const bookmarks = referenceEditionId ? await listBookmarks(referenceEditionId) : []
	// Alla bokmärken i verket (alla editions), för listan i "Bokmärken"-chippen.
	const workBookmarks = await listWorkBookmarks(reading.editions.map(edition => ({ id: edition.id, title: edition.title })))
	// En utgåva utan källfil och utan kapitel/stycken har ingen text än; dess index erbjuder import.
	// Servern avgör ändå (en utgåva med text avvisar en ny import).
	const sourceFiles = await Promise.all(
		reading.editions.map(edition => sourceFileApi.list({ version: String(edition.id) })),
	)
	const hasText = (index: number) =>
		sourceFiles[index].length > 0 ||
		reading.editions[index].chapters.length > 0 ||
		reading.editions[index].units.length > 0
	// Setet ska ha en kolumn per utgåva: saknas setet, eller en utgåva som lagts till senare
	// (t.ex. av någon annan i ett offentligt verk), kompletteras det.
	const needsBootstrap =
		reading.editions.length > 0 &&
		(!matrix || reading.editions.some(edition => !matrix.versions.some(version => version.text_version === edition.id)))

	const meta = []

	if (work.contributors.length > 0) {
		meta.push(
			work.contributors
				.filter(c => c.role === "author")
				.map(c => c.author.name)
				.join(", "),
		)
	}

	if (work.year) {
		meta.push(work.year)
	}

	async function removeWork(work: Work) {
		"use server"

		await workApi.remove(work.id)
		// Startsidans verklista (tenantens interna rutt) ska inte visa det raderade verket.
		revalidatePath("/opus")
	}

	const editions = reading.editions.map(edition => ({
		id: edition.id,
		title: edition.title,
		language: edition.language,
		chapters: edition.chapters.map(chapter => ({ id: chapter.id, label: chapter.label })),
	}))

	// Verkets titelblad: författare och år, titeln med anfang, utgåvorna, och inställningar längst ned.
	const titlePage = (
			<section className={"mb-8 rounded-xl border border-border bg-surface px-5 pt-6 pb-4 shadow-md sm:px-8 sm:pt-8"}>
				<p className={"font-body text-xs uppercase tracking-widest text-text-muted"}>{meta.join(" · ") || " "}</p>
				<h1
					className={
						"mt-2 break-words font-display text-4xl font-semibold leading-tight tracking-tight text-text first-letter:mr-1 first-letter:text-6xl first-letter:font-bold first-letter:leading-none first-letter:text-primary sm:text-6xl sm:first-letter:text-8xl"
					}>
					{work.title}
				</h1>
				<div className={"mt-6 flex flex-wrap items-center gap-2"}>
					{reading.editions.map((edition, i) => {
						const canChoose = !isBook && hasText(i) && edition.id !== chosen?.id
						return (
							<Indexes
								workId={work.id}
								edition={edition}
								key={i}
								color={EDITION_COLORS[i]}
								hasText={hasText(i)}
								bookHref={canChoose ? `/verk/${work.id}?utgava=${edition.id}` : undefined}
							/>
						)
					})}
					<BookmarksList bookmarks={workBookmarks} />
					<AddEdition workId={work.id} />
				</div>
				<div className={"mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-border pt-4"}>
					<KeepPositionToggle />
					<div className={"ml-auto"}>
						<DeleteWork onDelete={removeWork.bind(null, work)} />
					</div>
				</div>
			</section>
	)

	const chosenInfo = editions.find(edition => edition.id === chosen?.id)
	if (chosenInfo && matrix) {
		return (
			<OpusReadingProvider readingProgress={reading} ownGlossaries={ownGlossaries}>
				<BookReader
					// En annan utgåva är en annan bok: börja om med dess text.
					key={chosenInfo.id}
					workId={work.id}
					title={`${work.title} · ${chosenInfo.title}`}
					initial={matrix}
					initialBookmarks={bookmarks}
					edition={chosenInfo}
					titlePage={titlePage}
					oneOfMany={{ position: focusUnit ? null : reading.position }}
				/>
			</OpusReadingProvider>
		)
	}

	// En utgåva utan text (eller vars läsvy inte är förberedd) visar titelbladet, där man importerar.
	if (isBook && matrix && matrix.rows.length > 0 && !needsBootstrap) {
		return (
			<OpusReadingProvider readingProgress={reading} ownGlossaries={ownGlossaries}>
				<BookReader
					workId={work.id}
					title={work.title}
					initial={matrix}
					initialBookmarks={bookmarks}
					edition={editions[0]}
					titlePage={titlePage}
				/>
			</OpusReadingProvider>
		)
	}

	return (
		<OpusReadingProvider readingProgress={reading} ownGlossaries={ownGlossaries}>
			<AlignmentBootstrap workId={id} needsBootstrap={needsBootstrap} />
			{titlePage}

			{matrix ? (
				<ParallelReader workId={work.id} initial={matrix} initialBookmarks={bookmarks} editions={editions} />
			) : reading.editions.length === 0 ? (
				<p className={"py-10 text-text-muted"}>Verket har inga utgåvor än. Lägg till en utgåva för att börja läsa.</p>
			) : (
				<p className={"py-10 text-text-muted"}>Förbereder läsvyn…</p>
			)}
		</OpusReadingProvider>
	)
}
