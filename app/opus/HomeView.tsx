"use client"

import { LoginForm } from "../login/login-form"
import { useUser } from "../lib/user-context"
import Divider from "./ui/Divider"
import { useWorks } from "./_state/opus-context"
import type { ReadingProgressOverview, Work } from "../lib/dal/opus"
import opus from "./assets/opus.png"
import { APP_DESCRIPTION } from "../lib/app-descriptions"
import { siteAppUrl } from "../lib/config"
import { TENANTS, type TenantId } from "../lib/tenant"
import Image from "next/image"
import NewWorkForm from "./forms/NewWorkForm"
import { SelectField, TextField } from "./forms/Fields/Fields"
import React, { useMemo, useState } from "react"
import Link from "next/link"

/** Vad Opus gör, i den ordning man möter det: först boken, sedan det man gör med den. */
const PARTS: { name: string; body: string }[] = [
	{ name: "Utgåvor", body: "Ladda upp upphovsrättsfria böcker som .docx, EPUB, PDF, .txt, .md eller HTML. Ett verk kan ha flera utgåvor." },
	{ name: "Jämförelse", body: "Bläddra i utgåvorna samtidigt och jämför olika versioner av samma verk." },
	{ name: "Anteckningar", body: "Skriv anteckningar, hänvisningar och definitioner i alla verk." },
	{ name: "Ordlistor", body: "Samla ord och definitioner i egna ordlistor, och använd andras." },
	{ name: "Glosförhör", body: "Förhör dig på dina ord, ett språk i taget." },
	{ name: "Bokmärken", body: "Spara bokmärken i alla verk och utgåvor, och fortsätt läsa där du slutade." },
]

/** Markeringen för ord med definition, som i läsaren (_text/highlight.tsx, TERM_MARK_CLASS). */
const TERM_MARK = "bg-transparent text-primary underline decoration-dotted decoration-primary/60 underline-offset-4"

/**
 * Ett ord med definition. Ordlisterutan öppnas när man håller över ordet eller går till det med
 * tangentbordet, som i läsaren (highlight.tsx, Term och TermCard).
 */
/** Minsta avstånd mellan ordlisterutan och fönstrets kant, och rutans bredd (som i highlight.tsx). */
const TERM_EDGE = 12
const TERM_CARD_WIDTH = 240

function Term({ word, modern, explanation }: { word: string; modern: string; explanation: string }) {
	const [shift, setShift] = useState(0)
	const [above, setAbove] = useState(false)

	// Som läsarens Term: rutan flyttas i sidled så att den hålls innanför fönstret, och öppnas
	// uppåt när ordet ligger långt ned i fönstret.
	function place(event: React.SyntheticEvent<HTMLSpanElement>) {
		const rect = event.currentTarget.getBoundingClientRect()
		const viewport = document.documentElement.clientWidth
		const width = Math.min(TERM_CARD_WIDTH, viewport - 2 * TERM_EDGE)
		setShift(Math.max(TERM_EDGE - rect.left, Math.min(0, viewport - TERM_EDGE - width - rect.left)))
		setAbove(rect.top > window.innerHeight * 0.6)
	}

	return (
		<span
			tabIndex={0}
			onPointerEnter={place}
			onFocus={place}
			className={`group/term relative inline-block cursor-help indent-0 rounded-[2px] ${FOCUS}`}>
			<mark className={TERM_MARK}>{word}</mark>
			<span
				style={{ left: shift }}
				className={`pointer-events-none absolute z-30 hidden w-60 max-w-[calc(100vw-24px)] rounded-md bg-bg p-3 text-left text-[13px] font-normal text-text shadow-xl ring-1 ring-text/15 transition-opacity starting:opacity-0 group-hover/term:block group-focus-within/term:block ${
					above ? "bottom-full mb-2" : "top-full mt-2"
				}`}>
				<span className='block text-[10px] uppercase tracking-[0.2em] text-text-muted'>Ordlista</span>
				<span className='mt-1 block font-display text-lg font-bold text-text'>{word}</span>
				<span className='mt-1 block text-text'>
					Modernt: <span className='font-medium text-text'>{modern}</span>
				</span>
				<span className='mt-1 block text-text'>{explanation}</span>
			</span>
		</span>
	)
}

/** Sätter vilken rad vars anteckning är markerad; ParallelExample ger den. */
const NoteHover = React.createContext<(row: number | null) => void>(() => {})

/** Ett ord med en anteckning: samma markering, och anteckningen bredvid raden markeras när man håller över ordet. */
function Noted({ row, children }: { row: number; children: string }) {
	const setHovered = React.useContext(NoteHover)
	return (
		<mark
			tabIndex={0}
			onPointerEnter={() => setHovered(row)}
			onPointerLeave={() => setHovered(null)}
			onFocus={() => setHovered(row)}
			onBlur={() => setHovered(null)}
			className={`cursor-pointer rounded-[2px] ${TERM_MARK} ${FOCUS}`}>
			{children}
		</mark>
	)
}

/**
 * Första Moseboken 1:1–3 i tre utgåvor, byggd som läsarens parallelltabell (_reader/ParallelTable.tsx):
 * samma kolumnhuvud, färgstreck och radnummer, ord med definition och en anteckning i spalten bredvid
 * (_reader/AnnotationColumn.tsx, AnnotationCard.tsx). Latinet och King James Version som BibleGateway
 * återger dem; Karl XII:s bibel som Wikipedia återger den. Bara att titta på.
 */
/** Utgåvornas färger i läsarens ordning (_ui/editions.ts, EDITION_COLORS och BAR_CLASS). */
const PARALLEL: {
	columns: { title: string; sub: string; color: string; bar: string; border: string }[]
	rows: { cells: React.ReactNode[]; note?: { column: number; target: string; body: string } }[]
} = {
	columns: [
		{
			title: "Vulgata",
			sub: "Latin",
			color: "primary",
			bar: "bg-primary",
			border: "border-l-primary/50 group-hover/row:border-l-primary",
		},
		{
			title: "Karl XII:s bibel",
			sub: "Svenska, 1703",
			color: "secondary",
			bar: "bg-secondary",
			border: "border-l-secondary/50 group-hover/row:border-l-secondary",
		},
		{
			title: "King James Version",
			sub: "Engelska",
			color: "accent",
			bar: "bg-accent",
			border: "border-l-accent/50 group-hover/row:border-l-accent",
		},
	],
	rows: [
		{
			cells: [
				"In principio creavit Deus caelum et terram.",
				"I Begynnelsen skapade Gudh Himmel och Jord.",
				"In the beginning God created the heaven and the earth.",
			],
		},
		{
			cells: [
				<>
					Terra autem erat inanis et vacua, et tenebrae erant super faciem <Noted row={1}>abyssi</Noted>: et spiritus Dei
					ferebatur super aquas.
				</>,
				<>
					Och jorden war öde och <Term word='toom' modern='tom' explanation='Äldre stavning av tom.' />, och mörker
					war på <Term word='diupet' modern='djupet' explanation='Äldre stavning av djupet.' />, och Gudz Ande{" "}
					<Term word='swäfde' modern='svävade' explanation='Preteritum av sväva.' /> öfwer watnet.
				</>,
				"And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters.",
			],
			note: {
				column: 0,
				target: "abyssi",
				body: "Avgrundens. Karl XII:s bibel har diupet, King James Version the deep.",
			},
		},
		{
			cells: [
				"Dixitque Deus: Fiat lux. Et facta est lux.",
				<>
					Och Gudh sade: Warde Lius, och thet{" "}
					<Term word='wardt' modern='vart' explanation='Preteritum av varda, som betyder bli. I dag heter det oftast blev.' /> lius.
				</>,
				"And God said, Let there be light: and there was light.",
			],
		},
	],
}

/** Samma spaltmall som läsarens tabell, med anteckningsspalten till höger. Överraden använder den också. */
const READER_COLUMNS = "lg:grid-cols-[44px_repeat(3,minmax(0,1fr))_16rem]"

/** Utgåvans namn med dess färg (_reader/EditionLabel.tsx). */
function EditionName({ column }: { column: number }) {
	const { title, bar } = PARALLEL.columns[column]
	return (
		<span className='inline-flex min-w-0 items-center gap-2 font-display text-sm italic text-text-muted'>
			<span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${bar}`} />
			<span className='truncate'>{title}</span>
		</span>
	)
}

/** Anteckningen i spalten bredvid raden; den markeras när man håller över raden (_reader/AnnotationCard.tsx). */
function NoteCard({ row, column, body, active }: { row: number; column: number; body: string; active: boolean }) {
	return (
		<div
			className={`rounded-sm px-4 py-3 text-sm transition-colors ${
				active ? "bg-foreground text-bg" : "border border-border bg-surface text-text"
			}`}>
			<p className={`mb-1 font-mono text-xs uppercase tracking-widest ${active ? "text-bg/60" : "text-text/60"}`}>
				Rad {row} · {PARALLEL.columns[column].title}
			</p>
			<p className='line-clamp-3'>{body}</p>
		</div>
	)
}

/** Läsarens parallellvy med tre utgåvor: tabellen på breda skärmar, ett kort per rad på smala. */
function ParallelExample() {
	const [hovered, setHovered] = useState<number | null>(null)

	return (
		<NoteHover.Provider value={setHovered}>
		<div>
			{/* Bred skärm: som _reader/ParallelTable.tsx och AnnotationColumn.tsx. */}
			<div className={`hidden lg:grid ${READER_COLUMNS}`}>
				<div className='col-span-4 grid grid-cols-subgrid items-stretch rounded-tl-xl border border-border bg-secondary text-bg'>
					<div className='flex items-center py-4 pl-4 font-display oldstyle-nums'>#</div>
					{PARALLEL.columns.map(column => (
						<div key={column.title} className='flex min-w-0 gap-2'>
							<div className={`w-1.5 shrink-0 border-l border-surface ${column.bar}`} />
							<div className='flex min-w-0 flex-col justify-center px-2 py-2.5'>
								<span className='font-display text-base leading-snug'>{column.title}</span>
								<span className='font-display text-xs italic text-bg/70'>{column.sub}</span>
							</div>
						</div>
					))}
				</div>
				<div className='px-4 py-4 font-mono text-xs tracking-widest uppercase'>Marginalnotiser</div>
				{PARALLEL.rows.map((row, index) => (
					<React.Fragment key={index}>
						<div
							onMouseEnter={() => setHovered(index)}
							onMouseLeave={() => setHovered(current => (current === index ? null : current))}
							className='group/row col-span-4 grid grid-cols-subgrid bg-surface duration-200 hover:bg-primary/5'>
							<div className='flex items-center border-x border-b border-border pl-4 font-display text-sm text-text-muted oldstyle-nums'>
								{index + 1}
							</div>
							{/* Cellerna som i _reader/Cell.tsx: utgåvans färg i vänsterkanten, starkare när man håller över raden. */}
							{row.cells.map((cell, column) => (
								<p
									key={column}
									className={`border-r border-b border-l-5 border-border px-3 py-4 font-display text-base leading-relaxed text-text duration-200 ${PARALLEL.columns[column].border}`}>
									{cell}
								</p>
							))}
						</div>
						<div className='relative py-2 pr-2 pl-5'>
							{row.note && (
								<>
									<div className='absolute top-6 left-0 h-px w-5 bg-border' />
									<NoteCard row={index + 1} column={row.note.column} body={row.note.body} active={hovered === index} />
								</>
							)}
						</div>
					</React.Fragment>
				))}
			</div>

			{/* Smal skärm: ett kort per rad med utgåvorna under varandra, som _reader/MobileRows.tsx. */}
			<div className='flex flex-col gap-5 lg:hidden'>
				{PARALLEL.rows.map((row, index) => (
					<section key={index} className='rounded-xl border border-border bg-surface shadow-md'>
						<div className='border-b border-border px-5 py-1.5'>
							<span className='font-display text-sm italic text-text-muted oldstyle-nums'>Rad {index + 1}</span>
						</div>
						{row.cells.map((cell, column) => (
							<div key={column} className='border-b border-dashed border-border px-5 py-4 last:border-b-0'>
								<EditionName column={column} />
								<p className='mt-1 font-display text-base leading-relaxed text-text'>{cell}</p>
							</div>
						))}
						{row.note && (
							<div className='rounded-b-xl border-t border-border bg-bg/60 px-5 py-4'>
								<div className='flex items-baseline justify-between gap-3'>
									<EditionName column={row.note.column} />
									<span className='shrink-0 font-body text-xs uppercase tracking-widest text-text-muted'>Anteckning</span>
								</div>
								<p className='mt-1 font-display italic text-text-muted'>»{row.note.target}»</p>
								<p className='mt-1 font-display text-sm leading-relaxed text-text'>{row.note.body}</p>
							</div>
						)}
					</section>
				))}
			</div>
		</div>
		</NoteHover.Provider>
	)
}

function SignedOut() {
	return (
		<div className='flex flex-col'>
			{/* Överst: rubriken och vad Opus gör i den breda spalten, inloggningen i ett kort som läsarens i den smala. */}
			<section className='grid items-start gap-12 pt-4 lg:grid-cols-12 lg:gap-x-16 lg:gap-y-14 lg:pt-8'>
				<div className='min-w-0 lg:col-span-8'>
					<h1 className='font-display text-5xl font-bold tracking-tight text-text sm:text-7xl'>Läsverktyg<br/> för historiska verk</h1>
					<p className='mt-4 font-display text-md leading-snug text-text-muted sm:text-xl'>Läs böcker, jämför olika utgåvor, och plugga in glosor.</p>
				</div>
				<div className='rounded-xl border border-border bg-surface px-5 py-6 shadow-md sm:px-8 sm:py-8 lg:col-span-4 lg:row-span-2 lg:mt-3'>
					<h2 className='font-display text-2xl font-semibold text-text'>Logga in</h2>
					<p className='mt-2 text-sm leading-6 text-text-muted'>Använd dina Origo-uppgifter.</p>
					<div className='mt-6'>
						<LoginForm
							variant='tenant'
							buttonClass='border border-text !bg-transparent !text-text hover:!bg-text hover:!text-bg'
						/>
					</div>
				</div>
				<div className='min-w-0 lg:col-span-8'>
					<h2 className='font-display text-2xl font-semibold text-text'>I Opus</h2>
					<ul className='mt-4 grid sm:grid-cols-2 sm:gap-x-12'>
						{PARTS.map(part => (
							<li key={part.name} className='border-t border-border py-4'>
								<h3 className='font-display text-lg font-semibold text-text'>{part.name}</h3>
								<p className='mt-1 text-sm leading-6 text-text-muted'>{part.body}</p>
							</li>
						))}
					</ul>
				</div>
			</section>

			<div className='mt-16 min-w-0 lg:mt-24'>
				<ParallelExample />
			</div>

			<section className='mt-16 border-t border-border-strong pt-8'>
				<h2 className='font-display text-xl font-semibold text-text'>Fler appar i Origo</h2>
				<ul className='mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3'>
					{OTHER_APPS.map(app => (
						<li key={app.id}>
							<a
								href={siteAppUrl(app.id)}
								className='font-display text-base font-semibold text-text no-underline hover:text-primary hover:underline'>
								{app.name}
							</a>
							<p className='mt-1 text-sm leading-6 text-text-muted'>{APP_DESCRIPTION[app.id]}</p>
						</li>
					))}
				</ul>
			</section>
		</div>
	)
}

/** De andra Origo-apparna, med namn och beskrivningarna från Origos startsida. */
const OTHER_APPS = (Object.keys(TENANTS) as TenantId[])
	.filter(id => id !== "opus")
	.map(id => ({ id, name: TENANTS[id].name }))

/** Synlig fokusmarkering för tangentbordsnavigering, samma som Opus formulärfält. */
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"

/** Ryggens färg per verk (temats bordeaux, svart och ockra); samma verk får alltid samma rygg. */
const SPINES = ["bg-primary", "bg-secondary", "bg-accent"]

/** Var man senast var i boken, eller att den inte är påbörjad. */
function lastPlace(progress: ReadingProgressOverview | undefined) {
	if (!progress) return "Inte påbörjad"
	if (!progress.unit) return progress.percent === 100 ? "Utläst" : "Påbörjad"
	// "0 %" säger inget om en nyss öppnad bok; då räcker kapitlet.
	const percent = progress.percent > 0 ? `${progress.percent} %` : null
	const where = [progress.unit.chapter?.label, percent].filter(Boolean).join(" · ") || "början"
	return `Senast: ${where}`
}

/** Liten rad i versaler (författare, år, fakta), som i förlagan. */
const SMALL_CAPS = "font-body text-xs uppercase tracking-widest text-text-muted"

/** Ett verk som en bok: färgad rygg, titeln med stor anfang och utgåvorna som en förteckning. */
function Book({ work, progress }: { work: Work; progress?: ReadingProgressOverview }) {
	const authors = work.contributors
		.filter(c => c.role === "author")
		.map(c => c.author.name)
		.join(", ")
	const byline = [authors, work.year].filter(Boolean).join(" · ")
	const editionCount = `${work.editions.length} ${work.editions.length === 1 ? "utgåva" : "utgåvor"}`

	return (
		<li>
			<Link
				href={`/verk/${work.id}`}
				className={`group flex h-full overflow-hidden rounded-xl border border-border bg-surface shadow-md transition-shadow duration-300 hover:shadow-lg ${FOCUS}`}>
				<span aria-hidden className={`w-4 shrink-0 ${SPINES[work.id % SPINES.length]}`} />
				<div className='flex min-w-0 flex-1 flex-col px-6 pt-5 pb-4'>
					<p className={`truncate ${SMALL_CAPS}`}>{byline || " "}</p>
					<h2 className='mt-2 line-clamp-2 font-display text-2xl font-semibold leading-tight tracking-tight text-text first-letter:mr-0.5 first-letter:text-5xl first-letter:font-bold first-letter:leading-none first-letter:text-primary'>
						{work.title}
					</h2>
					<ol className='mt-3 flex flex-col gap-1'>
						{work.editions.map((edition, index) => (
							<li key={edition.id} className='flex items-center gap-3'>
								<span aria-hidden className='w-3 shrink-0 text-right font-body text-xs text-text-faint'>
									{index + 1}
								</span>
								<span aria-hidden className='h-px w-3 shrink-0 bg-text-faint/50' />
								<span className='truncate font-display text-base text-text'>{edition.title}</span>
							</li>
						))}
					</ol>
					<div className='mt-auto pt-4'>
						<div className='flex items-baseline justify-between gap-4 border-t border-dashed border-border pt-3'>
							<p className={SMALL_CAPS}>{[editionCount, ...work.shelf_names].join(" · ")}</p>
							<span className='shrink-0 font-body text-xs uppercase tracking-widest text-primary'>
								Öppna <span aria-hidden className='inline-block transition-transform duration-300 group-hover:translate-x-1'>→</span>
							</span>
						</div>
						<p className='mt-1 truncate font-body text-xs text-text-muted'>{lastPlace(progress)}</p>
					</div>
				</div>
			</Link>
		</li>
	)
}

function matchesQuery(work: Work, query: string) {
	const haystack = [work.title, work.year, ...work.contributors.map(c => c.author.name), ...work.editions.map(e => e.title)]
		.join(" ")
		.toLocaleLowerCase("sv")
	return haystack.includes(query.toLocaleLowerCase("sv"))
}

export default function HomeView({ progress = [] }: { progress?: ReadingProgressOverview[] }) {
	const user = useUser()
	const { works, selectedWork } = useWorks()
	const [newFormOpen, setFormOpen] = useState<boolean>(false)
	const [shelf, setShelf] = useState<string | null>(null)
	const [query, setQuery] = useState("")

	const shelves = useMemo(
		() => [...new Set(works.flatMap(work => work.shelf_names))].sort((a, b) => a.localeCompare(b, "sv")),
		[works],
	)
	const progressByWork = useMemo(() => new Map(progress.map(entry => [entry.work, entry])), [progress])
	const shown = useMemo(
		() =>
			works.filter(
				work => (!shelf || work.shelf_names.includes(shelf)) && (!query.trim() || matchesQuery(work, query.trim())),
			),
		[works, shelf, query],
	)

	if (!user) return <SignedOut />

	const editionCount = shown.reduce((sum, work) => sum + work.editions.length, 0)
	const filtered = shelf !== null || query.trim() !== ""

	return (
		<div className='flex flex-col gap-5'>
			<section className='flex flex-col gap-4 md:flex-row md:items-end md:justify-between'>
				<div className='flex items-end gap-5'>
					<div className='flex max-w-md flex-col'>
						<span className='font-body text-xs uppercase tracking-widest text-primary'>Bibliotek</span>
						<h1 className='mt-1 font-display text-4xl font-bold text-text'>Bokhylla</h1>
						<p className='mt-2 text-text-muted'>
							Väl eller ladda upp ett verk. Varje verk kan ha egna utgåvor, översättningar, eller tolkningar.
						</p>
					</div>
					{selectedWork && <Image height='120' src={opus.src} alt='' />}
				</div>
				{works.length > 0 && (
					<div className='grid gap-3 sm:grid-cols-2 md:w-xl'>
						<SelectField
							label='Hylla'
							hideLabel
							value={shelf ?? ""}
							onChange={event => setShelf(event.target.value || null)}>
							<option value=''>Alla hyllor</option>
							{shelves.map(name => (
								<option key={name} value={name}>
									{name}
								</option>
							))}
						</SelectField>
						<TextField
							label='Sök i bokhyllan'
							hideLabel
							type='search'
							value={query}
							onChange={event => setQuery(event.target.value)}
							placeholder='Sök på titel, författare eller utgåva'
						/>
					</div>
				)}
			</section>
			<Divider>
				<span className='font-display italic oldstyle-nums'>
					{works.length === 0
						? "Inga böcker ännu"
						: `${shown.length} ${shown.length === 1 ? "bok" : "böcker"} · ${editionCount} ${
								editionCount === 1 ? "utgåva" : "utgåvor"
							}${filtered ? ` av ${works.length}` : ""}`}
				</span>
			</Divider>
			{/* Lika höga rader (auto-rows-fr), så att böckerna står i jämn höjd i hyllan. */}
			{/* Alla kort lika höga (auto-rows-fr), oavsett rad. */}
			<ul className='grid auto-rows-fr gap-5 sm:grid-cols-2 lg:grid-cols-3'>
				{shown.map(work => (
					<Book work={work} progress={progressByWork.get(work.id)} key={work.id} />
				))}
				{!filtered && (
					<li>
						<button
							type='button'
							onClick={() => setFormOpen(true)}
							className={`flex h-full w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border px-6 py-5 text-center text-text-muted transition-colors duration-300 hover:border-text-muted cursor-pointer ${FOCUS}`}>
							<span aria-hidden className='font-display text-2xl text-primary'>+</span>
							<span className='font-display text-xl text-text'>Ladda upp en ny bok</span>
							<span className='max-w-xs text-sm'>
								Börja med en originalutgåva, lägg sedan till översättningar och tolkningar.
							</span>
						</button>
					</li>
				)}
			</ul>
			{filtered && shown.length === 0 && (
				<p className='text-center font-display text-lg italic text-text-muted'>Inga böcker matchar.</p>
			)}
			<NewWorkForm open={newFormOpen} onOpenChange={setFormOpen} />
		</div>
	)
}
