import type { CSSProperties, ReactElement } from "react"

export type SplashTenant =
	| "origo"
	| "verso"
	| "flux"
	| "apsis"
	| "tempus"
	| "opus"
	| "caelus"
	| "sigishund"

type TenantConfig = {
	// Origo is the root, so it has no tenant theme tokens to inherit; it paints
	// the same fixed ink-on-paper colours as the root landing page instead.
	surfaceClass?: string
	wordmark: string
	caption: string
	sizeClass: string
	weightClass: string
	trackingClass: string
	captionClass: string
	uppercase?: boolean
	wordmarkAnimation?: string
}

const EASE = "var(--ease-standard, cubic-bezier(.4,0,.2,1))"
// WebKit can hold back streamed loading UI until it has received 1 KB of HTML.
// Keep the fallback large enough to be painted immediately on mobile Safari.
const STREAM_BUFFER = "\u00a0".repeat(1024)

const CONFIG: Record<SplashTenant, TenantConfig> = {
	origo: {
		surfaceClass: "bg-[#E7E5DE] text-[#1B252B]",
		wordmark: "Origo",
		caption: "Letar upp nollpunkten …",
		sizeClass: "text-[2.5rem]",
		weightClass: "font-medium",
		trackingClass: "tracking-[-0.06em]",
		captionClass: "text-[#58636A]",
		wordmarkAnimation: `splash-wordmark-pulse 2.2s ${EASE} infinite`,
	},
	verso: {
		wordmark: "Verso",
		caption: "Läser in …",
		sizeClass: "text-[2.5rem]",
		weightClass: "font-semibold",
		trackingClass: "tracking-tight",
		captionClass: "text-text-faint",
		wordmarkAnimation: `splash-wordmark-pulse 2.2s ${EASE} infinite`,
	},
	flux: {
		wordmark: "Flux",
		caption: "Laddar in data …",
		sizeClass: "text-[2.25rem]",
		weightClass: "font-bold",
		trackingClass: "tracking-wide",
		captionClass: "text-text-faint",
		uppercase: true,
		wordmarkAnimation: `splash-wordmark-bob 1.1s ${EASE} infinite`,
	},
	apsis: {
		wordmark: "Apsis",
		caption: "En absid är halvcirkelformad[…]",
		sizeClass: "text-[2.25rem]",
		weightClass: "font-semibold",
		trackingClass: "tracking-normal",
		captionClass: "text-text-faint",
	},
	tempus: {
		wordmark: "Tempus",
		caption: "Jagar fjärilar …",
		sizeClass: "text-[2.5rem]",
		weightClass: "font-medium",
		trackingClass: "tracking-normal",
		captionClass: "text-text-muted",
	},
	opus: {
		wordmark: "Opus",
		caption: "Översätter från knittel …",
		sizeClass: "text-[2.5rem]",
		weightClass: "font-medium",
		trackingClass: "tracking-normal",
		captionClass: "text-text-muted",
	},
	caelus: {
		// Caelus visar inget namn eller märke.
		wordmark: "",
		caption: "Väntar på mörkret …",
		sizeClass: "text-[2.5rem]",
		weightClass: "font-medium",
		trackingClass: "tracking-normal",
		captionClass: "text-text-muted",
	},
	sigishund: {
		wordmark: "Sigishund",
		caption: "Läser in …",
		sizeClass: "text-[2.5rem]",
		weightClass: "font-medium",
		trackingClass: "tracking-normal",
		captionClass: "text-text-muted",
	},
}

// A crosshair with a point circling the origin, echoing the root page's
// coordinate lines.
function OrigoSpinner() {
	return (
		<svg width='64' height='64' viewBox='0 0 64 64' aria-hidden>
			<line x1='32' x2='32' y1='2' y2='62' stroke='#1B252B' strokeOpacity='.2' />
			<line x1='2' x2='62' y1='32' y2='32' stroke='#1B252B' strokeOpacity='.2' />
			<circle
				cx='32'
				cy='32'
				r='24'
				fill='none'
				stroke='#1B252B'
				strokeOpacity='.35'
				strokeWidth='1'
			/>
			<circle cx='32' cy='32' r='2' fill='#1B252B' />
			<g
				style={{
					transformOrigin: "32px 32px",
					animation: "splash-spin 2s linear infinite",
				}}>
				<circle cx='32' cy='8' r='3.5' fill='#1B252B' />
			</g>
		</svg>
	)
}

/** Versos spinner; storleken i pixlar (64 på startskärmen). */
export function VersoSpinner({ size = 64 }: { size?: number }) {
	return (
		<svg
			width={size}
			height={size}
			viewBox='0 0 64 64'
			aria-hidden
			style={{
				animation: "splash-spin 1.6s cubic-bezier(.4,0,.2,1) infinite",
			}}>
			<circle
				cx='32'
				cy='32'
				r='26'
				fill='none'
				stroke='var(--accent-wash)'
				strokeWidth='5'
			/>
			<circle
				cx='32'
				cy='32'
				r='26'
				fill='none'
				stroke='var(--accent)'
				strokeWidth='5'
				strokeLinecap='round'
				strokeDasharray='18 82'
				pathLength={100}
				style={{
					transformOrigin: "32px 32px",
					animation:
						"splash-verso-breathe 1.6s cubic-bezier(.4,0,.2,1) infinite",
				}}
			/>
		</svg>
	)
}

function FluxSpinner() {
	const dots = 8
	return (
		<div aria-hidden className='relative size-16'>
			{Array.from({ length: dots }).map((_, index) => (
				<span
					key={index}
					className='absolute left-1/2 top-1/2'
					style={{
						marginLeft: -4,
						marginTop: -4,
						transformOrigin: "4px 4px",
						transform: `rotate(${(360 / dots) * index}deg) translate(28px)`,
					}}>
					<span
						className='block size-2 rounded-sm bg-accent'
						style={{
							animation: "splash-flux-dot .9s linear infinite",
							animationDelay: `${(index * (0.9 / dots)).toFixed(3)}s`,
						}}
					/>
				</span>
			))}
		</div>
	)
}

function ApsisSpinner() {
	const ticks = 12
	return (
		<div aria-hidden className='relative size-16'>
			{Array.from({ length: ticks }).map((_, index) => (
				<span
					key={index}
					className='absolute left-1/2 top-1/2 bg-accent'
					style={{
						width: 3,
						height: 12,
						marginLeft: -1.5,
						borderRadius: "var(--radius-sm)",
						transformOrigin: "1.5px 32px",
						transform: `rotate(${30 * index}deg) translateY(-32px)`,
						animation: "splash-apsis-tick 1.2s steps(1) infinite",
						animationDelay: `${(index * (1.2 / ticks)).toFixed(3)}s`,
					}}
				/>
			))}
		</div>
	)
}

function TempusSpinner() {
	return (
		<div
			aria-hidden
			className='relative flex size-16 items-center justify-center rounded-full'
			style={{ border: "2px dashed var(--contour, var(--border-strong))" }}>
			<div
				style={{
					width: 3,
					height: 26,
					background: "var(--accent)",
					borderRadius: 2,
					transformOrigin: "bottom center",
					position: "absolute",
					bottom: 32,
					animation:
						"splash-tempus-needle 2.4s cubic-bezier(.3,.6,.3,1) infinite",
				}}
			/>
			<div className='size-1.5 rounded-full bg-accent' />
		</div>
	)
}

// Right-hand page of an open book, drawn outwards from the spine at x = 40.
// The left-hand page is the same shape mirrored, so a page flipped over the
// spine lands exactly on top of it.
const OPUS_PAGE = "M40 14C47 10 61 9 74 12V47C61 44 47 45 40 49Z"
const OPUS_LINES = [
	{ y: 22, x2: 58, heading: true },
	{ y: 28, x2: 67, heading: false },
	{ y: 34, x2: 67, heading: false },
	{ y: 40, x2: 60, heading: false },
]

function OpusPage({ mirrored = false }: { mirrored?: boolean }) {
	return (
		<g transform={mirrored ? "translate(80 0) scale(-1 1)" : undefined}>
			<path
				d={OPUS_PAGE}
				fill='var(--surface)'
				stroke='var(--text)'
				strokeWidth='2'
				strokeLinejoin='round'
				vectorEffect='non-scaling-stroke'
			/>
			{OPUS_LINES.map(line => (
				<line
					key={line.y}
					x1='47'
					x2={line.x2}
					y1={line.y}
					y2={line.y}
					stroke={line.heading ? "var(--accent)" : "var(--text-muted)"}
					strokeWidth={line.heading ? 2 : 1.5}
					strokeLinecap='round'
				/>
			))}
		</g>
	)
}

function OpusSpinner() {
	return (
		<svg width='80' height='60' viewBox='0 0 80 60' aria-hidden>
			<path d='M37 44V57L40 54L43 57V44Z' fill='var(--primary)' />
			<OpusPage mirrored />
			<OpusPage />
			<g
				style={{
					transformOrigin: "40px 30px",
					animation: `splash-opus-flip 1.8s ${EASE} infinite`,
				}}>
				<OpusPage />
			</g>
		</svg>
	)
}

// A point circling the pole.
function CaelusSpinner() {
	return (
		<svg width='64' height='64' viewBox='0 0 64 64' aria-hidden>
			<circle
				cx='32'
				cy='32'
				r='24'
				fill='none'
				stroke='var(--border)'
				strokeWidth='1'
			/>
			<circle cx='32' cy='32' r='1.5' fill='var(--text)' />
			<g
				style={{
					transformOrigin: "32px 32px",
					animation: "splash-spin 2.4s linear infinite",
				}}>
				<circle cx='32' cy='8' r='2.5' fill='var(--text)' />
			</g>
		</svg>
	)
}

const SPINNERS: Record<SplashTenant, (props: { size?: number }) => ReactElement> = {
	origo: OrigoSpinner,
	verso: VersoSpinner,
	flux: FluxSpinner,
	apsis: ApsisSpinner,
	tempus: TempusSpinner,
	opus: OpusSpinner,
	caelus: CaelusSpinner,
	// Samma lugna punkt runt en cirkel som Caelus, i Sigishunds färger.
	sigishund: CaelusSpinner,
}

export function Splash({ tenant }: { tenant: SplashTenant }) {
	const config = CONFIG[tenant]
	const Spinner = SPINNERS[tenant]

	const wordmarkStyle: CSSProperties = {
		fontFamily: "var(--font-display)",
		...(config.wordmarkAnimation
			? { animation: config.wordmarkAnimation }
			: {}),
	}

	return (
		<div
			data-splash
			role='status'
			aria-live='polite'
			className={`relative flex min-h-screen min-h-dvh w-full flex-col items-center justify-center gap-6 font-body ${
				config.surfaceClass ?? "bg-bg"
			}`}>
			<div
				className={`${config.surfaceClass ? "" : "text-text"} ${config.sizeClass} ${config.weightClass} ${config.trackingClass} ${
					config.uppercase ? "uppercase" : ""
				}`}
				style={wordmarkStyle}>
				{config.wordmark}
			</div>
			<Spinner />
			<span hidden aria-hidden>
				{STREAM_BUFFER}
			</span>
			<p
				className={`absolute inset-x-0 bottom-14 text-center text-sm ${config.captionClass}`}>
				{config.caption}
			</p>
		</div>
	)
}
