import { TENANT_FONTS } from "@/app/lib/tenant-fonts"

/**
 * Arkivet i den ordning valet av dagens bild läser det: de som aldrig har visats först,
 * sedan efter dagen de senast visades. Dagens bild slumpas bland de första, här bland de
 * tre som aldrig har visats; utan sådana bland dem som visades längst tillbaka.
 */

const DAY = new Intl.DateTimeFormat("sv-SE", { day: "numeric", month: "short" })

// Senast visad, eller null för aldrig; dagarna före den 3 januari 2027.
const ARCHIVE: (Date | null)[] = [
	new Date(2027, 0, 2),
	null,
	new Date(2026, 11, 29),
	new Date(2027, 0, 1),
	null,
	new Date(2026, 11, 30),
	new Date(2026, 11, 31),
	null,
	new Date(2026, 11, 28),
]

// Samma ordning som servern: aldrig visade först, sedan äldst visad.
const ORDERED = [...ARCHIVE].sort((a, b) => (a?.getTime() ?? -Infinity) - (b?.getTime() ?? -Infinity))
const oldest = ORDERED[0]?.getTime() ?? null
const candidates = ORDERED.filter(shown => (shown?.getTime() ?? null) === oldest).length
// Slumpens utfall i figuren.
const PICKED = 1

export default function PickFigure() {
	return (
		<figure className='flex flex-col gap-3'>
			<div
				data-theme='sigishund'
				data-mode='light'
				className={`${TENANT_FONTS.sigishund} rounded-2xl border border-border bg-bg p-5 font-body text-text sm:p-7`}>
				<ol className='grid gap-2' style={{ gridTemplateColumns: `repeat(${ORDERED.length}, minmax(0, 1fr))` }}>
					{ORDERED.map((shown, index) => {
						const candidate = index < candidates
						const picked = index === PICKED
						return (
							<li key={index} className='flex flex-col items-center gap-2'>
								<span
									aria-hidden
									className={`block aspect-square w-full ${
										picked ? "bg-accent" : candidate ? "border border-accent bg-surface-2" : "bg-surface-2"
									}`}
								/>
								<span
									className={`whitespace-nowrap text-[14px] leading-[1.6] [writing-mode:vertical-rl] ${
										picked ? "text-accent" : candidate ? "text-text" : "text-text-muted"
									}`}>
									{picked ? "Dagens bild" : shown ? DAY.format(shown) : "aldrig"}
								</span>
							</li>
						)
					})}
				</ol>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Arkivet ordnat efter när bilderna senast visades. Dagens bild slumpas bland de tre som aldrig har
				visats; när de är slut, bland dem som visades längst tillbaka.
			</figcaption>
		</figure>
	)
}
