import type { ReactNode } from "react"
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
/** Ett stycke under en egen rubrik (h3); utan rubrik bara stycken. */
export type AboutSection = { heading?: string; paragraphs: string[] }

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

function Sections({ sections }: { sections: AboutSection[] }) {
	return (
		<div className='flex flex-col gap-10'>
			{sections.map((section, index) => (
				<section key={section.heading ?? index} className='flex flex-col gap-3'>
					{section.heading && (
						<h3 className='text-xl font-medium leading-snug tracking-tight md:text-2xl'>{section.heading}</h3>
					)}
					{section.paragraphs.map(paragraph => (
						<p key={paragraph} className='text-[17px] leading-[1.65] text-[#3A464D]'>
							{paragraph}
						</p>
					))}
				</section>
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
						<Sections sections={features} />
					</Part>
				)}

				<Part title={`Tekniken bakom ${name}`}>
					<Sections sections={[...tech, baseSection(name)]} />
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
