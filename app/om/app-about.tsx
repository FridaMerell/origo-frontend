import { Fragment, type ReactNode } from "react"
import Image, { type StaticImageData } from "next/image"
import Link from "next/link"
import { JsonLd, webApplication, webPage } from "@/app/components/ui/JsonLd"
import type { TenantId } from "@/app/lib/tenant"
import { APP_LINKS } from "@/app/lib/tenant-links"
import apsisIcon from "../apsis/icon.png"
import caelusIcon from "../caelus/icon.png"
import fluxIcon from "../flux/icon.png"
import opusIcon from "../opus/icon.png"
import sigishundIcon from "../sigishund/icon.png"
import tempusIcon from "../tempus/icon.png"
import versoIcon from "../verso/icon.png"

const APP_ICONS: Record<string, StaticImageData> = {
	verso: versoIcon,
	flux: fluxIcon,
	tempus: tempusIcon,
	opus: opusIcon,
	apsis: apsisIcon,
	caelus: caelusIcon,
	sigishund: sigishundIcon,
}

export type AboutSource = { name: string; href: string; note: string }
/** Ett stycke under en egen rubrik (h3); utan rubrik bara stycken. En figur
 *  visas under styckena. */
export type AboutSection = { heading?: string; paragraphs: string[]; figure?: ReactNode }

// Grunden som alla apparna står på, sist i varje apps teknikdel.
const baseSection = (name: string): AboutSection => ({
	heading: "Samma grund som de andra apparna",
	paragraphs: [
		`${name} är skrivet i TypeScript med Next.js, React och Tailwind, och API:et är byggt i Django och Django REST Framework med PostgreSQL som databas.`,
	],
})

type Props = {
	id: TenantId
	name: string
	icon: StaticImageData
	/** Vad sidan är för en sida; första stycket i presentationen. */
	intro: string
	/** Kort text bredvid namnet överst. */
	presentation: string[]
	/** Appens funktioner, i stycken med rubriker. */
	features?: AboutSection[]
	/** Tekniken i stycken med rubriker; grunden läggs till sist. */
	tech: AboutSection[]
	sources: AboutSource[]
}

// Samma ram som ikonerna på /om.
const FRAME =
	"relative shrink-0 overflow-hidden rounded-[18%] border border-[#1B252B]/25"

const LINK =
	"underline decoration-[#1B252B]/40 underline-offset-4 transition-[text-decoration-color,text-underline-offset] duration-300 ease-out hover:decoration-[#1B252B] hover:underline-offset-[6px] motion-reduce:transition-none"

function Part({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className='flex flex-col gap-5 border-t border-[#1B252B]/35 py-10 md:flex-row md:py-16'>
			<h2 className='text-3xl font-medium leading-none tracking-[-0.03em] md:w-1/2 md:pr-24 md:text-5xl'>
				{title}
			</h2>
			<div className='flex flex-col gap-4 md:w-1/2'>{children}</div>
		</section>
	)
}

// Delens rubrik en gång till, osynlig: den håller plats ovanför en figur som börjar
// på första raden, så att figuren står direkt under den riktiga rubriken.
function TitleSpace({ title }: { title: string }) {
	return (
		<div aria-hidden className='invisible mb-10 hidden text-3xl font-medium leading-none tracking-[-0.03em] md:text-5xl xl:block'>
			{title}
		</div>
	)
}

function Sections({ sections, title }: { sections: AboutSection[]; title: string }) {
	// Från xl står en figur i vänstra halvan, bredvid sitt stycke. Listan blir då
	// ett rutnät över båda halvorna (den sträcker sig ut förbi mellanrummet gap-5):
	// texten i högra kolumnen, rad för rad, och figuren i vänstra från sitt stycke
	// och över resten av raderna, så att texten inte får luckor. En figur på första
	// raden står under delens rubrik.
	const hasFigure = sections.some(section => section.figure)
	// En figur (eller grupp) står från sitt styckes rad fram till nästa grupps rad,
	// så att två figurer aldrig delar rader. Den sista går till rutnätets slut: en sista rad (1fr) tar emot det figuren
	// är längre än texten bredvid, så att styckena står tätt och luften hamnar under dem.
	// Figurer med högst ett stycke emellan hinner inte få egna rader; de bildar en grupp
	// som från xl står staplad i en kolumn från den första figurens rad. I smalare fönster
	// står varje figur kvar under sitt eget stycke.
	const figures = sections.flatMap((section, index) => (section.figure ? [index] : []))
	const groups: number[][] = []
	for (const index of figures) {
		const last = groups.at(-1)
		if (last && index - last[last.length - 1] < 3) last.push(index)
		else groups.push([index])
	}
	const groupOf = (index: number) => groups.find(group => group.includes(index)) ?? [index]
	const rowsFor = (group: number[]) => {
		const next = groups[groups.indexOf(group) + 1]
		return `${group[0] + 1} / ${next ? next[0] + 1 : -1}`
	}
	const space = (group: number[]) => group[0] === 0 && <TitleSpace title={title} />
	return (
		<div
			className={
				"flex flex-col gap-10" +
				(hasFigure
					? " xl:-ml-[calc(100%+1.25rem)] xl:grid xl:w-[calc(200%+1.25rem)] xl:grid-cols-2 xl:gap-x-5"
					: "")
			}
			style={hasFigure ? { gridTemplateRows: `repeat(${sections.length}, auto) 1fr` } : undefined}>
			{sections.map((section, index) => (
				<Fragment key={section.heading ?? index}>
					<section className='flex flex-col gap-3 xl:col-start-2' style={hasFigure ? { gridRow: index + 1 } : undefined}>
						{section.heading && (
							<h3 className='text-xl font-medium leading-snug tracking-tight md:text-2xl'>{section.heading}</h3>
						)}
						{section.paragraphs.map(paragraph => (
							<p key={paragraph} className='text-[17px] leading-[1.65] text-[#3A464D]'>
								{paragraph}
							</p>
						))}
					</section>
					{section.figure && groupOf(index).length === 1 && (
						// Samma högermarginal (pr-24) som delens rubrik ovanför.
						<div
							className='-mt-4 xl:col-start-1 xl:mt-0 xl:self-start xl:pr-24'
							style={{ gridRow: rowsFor(groupOf(index)) }}>
							{space(groupOf(index))}
							{section.figure}
						</div>
					)}
					{section.figure && groupOf(index).length > 1 && (
						<div className='-mt-4 xl:hidden'>{section.figure}</div>
					)}
					{groupOf(index).length > 1 && groupOf(index).at(-1) === index && (
						<div
							className='hidden flex-col gap-10 xl:col-start-1 xl:flex xl:self-start xl:pr-24'
							style={{ gridRow: rowsFor(groupOf(index)) }}>
							{space(groupOf(index))}
							{groupOf(index).map(member => (
								<Fragment key={member}>{sections[member].figure}</Fragment>
							))}
						</div>
					)}
				</Fragment>
			))}
		</div>
	)
}

/** Om-sida för en app: presentation, funktioner, teknik och datakällor. */
export default function AppAbout({ id, name, icon, intro, presentation, features, tech, sources }: Props) {
	return (
		<main className='min-h-screen overflow-x-clip bg-[#E7E5DE] py-6 text-[#1B252B] sm:py-10'>
			<JsonLd
				data={webPage({
					type: "AboutPage",
					path: `/om/${id}`,
					name: `Om ${name}`,
					description: intro,
					about: webApplication(id),
				})}
			/>
			<div className='container mx-auto'>
				<header className='flex flex-wrap items-center justify-between gap-3'>
					<span className='font-mono text-[11px] font-medium uppercase tracking-[0.18em]'>
						ORIGO / OM / {name.toUpperCase()}
					</span>
					<Link
						href='/om'
						className='font-mono text-[11px] uppercase tracking-[0.12em] underline underline-offset-4'>
						Till Om
					</Link>
				</header>

				{/* Namnet och texten står bredvid varandra först i xl, och då med ikonen
				    ovanför namnet: annars blir ett långt namn som Sigishund bredare än
				    sin halva och går in i texten. */}
				<section className='flex flex-col gap-8 py-10 md:py-[72px] xl:flex-row'>
					<div className='flex min-w-0 items-center gap-4 md:gap-6 xl:w-1/2 xl:flex-col xl:items-start xl:pr-24'>
						<span className={FRAME + " size-16 md:size-28"}>
							<Image src={icon} alt='' width={112} height={112} className='size-full object-cover' />
						</span>
						<h1 className='min-w-0 break-words text-5xl font-medium leading-none tracking-[-0.04em] sm:text-6xl md:text-[clamp(72px,7.5vw,120px)]'>
							{name}
						</h1>
					</div>
					<div className='flex flex-col gap-4 xl:w-1/2 xl:justify-end'>
						<p className='text-xl leading-relaxed md:text-[22px]'>{intro}</p>
						{presentation.map(paragraph => (
							<p key={paragraph} className='text-[17px] leading-[1.65] text-[#3A464D]'>
								{paragraph}
							</p>
						))}
					</div>
				</section>

				{features && features.length > 0 && (
					<Part title={`Funktioner i ${name}`}>
						<Sections sections={features} title={`Funktioner i ${name}`} />
					</Part>
				)}

				<Part title={`Tekniken bakom ${name}`}>
					<Sections sections={[...tech, baseSection(name)]} title={`Tekniken bakom ${name}`} />
				</Part>

				<Part title={`Datakällor i ${name}`}>
					{sources.length === 0 ? (
						<p className='text-[17px] leading-[1.65] text-[#3A464D]'>
							{name} hämtar inga data från externa källor.
						</p>
					) : (
						<ul className='border-t border-[#1B252B]/20'>
							{sources.map(source => (
								<li key={source.name} className='border-b border-[#1B252B]/20 py-4'>
									<a href={source.href} target='_blank' rel='noreferrer' className={"text-lg " + LINK}>
										{source.name}
									</a>
									<p className='mt-1 text-[15px] leading-normal text-[#3A464D]'>{source.note}</p>
								</li>
							))}
						</ul>
					)}
				</Part>

				<Part title='Fler appar'>
					<ul className='border-t border-[#1B252B]/20'>
						{APP_LINKS.filter(app => app.id !== "origo" && app.id !== id).map(app => (
							<li key={app.id} className='border-b border-[#1B252B]/20'>
								<Link href={`/om/${app.id}`} className='group flex items-center gap-4 py-3'>
									<span className={FRAME + " size-10"}>
										<Image
											src={APP_ICONS[app.id]}
											alt=''
											width={40}
											height={40}
											className='size-full object-cover'
										/>
									</span>
									<span className='text-xl font-medium tracking-tight underline decoration-transparent underline-offset-4 transition-[text-decoration-color,text-underline-offset] duration-300 ease-out group-hover:decoration-[#1B252B] group-hover:underline-offset-[6px] motion-reduce:transition-none'>
										Om {app.name}
									</span>
								</Link>
							</li>
						))}
					</ul>
				</Part>

				<footer className='border-t border-[#1B252B]/35 pt-8 font-mono text-[10px] uppercase leading-[1.8] tracking-[0.16em] text-[#58636A]'>
					Byggs och underhålls sporadiskt av Frida Merell
				</footer>
			</div>
		</main>
	)
}
