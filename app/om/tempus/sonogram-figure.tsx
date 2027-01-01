"use client"

import Image from "next/image"
import { TENANT_FONTS } from "@/app/lib/tenant-fonts"
import { heightShare, labelledKhz } from "@/app/tempus/ui/sound-plate"
import sonogram from "./sonogram-taltrast-xc1094876.png"

// Sonogrammet räknades fram en gång ur inspelningen med samma steg som Tempus
// sonogrammotor och sparades som bild; frekvensområdet är det motorn valde.
const RECORDING = {
	id: 1094876,
	recordist: "Tobias Larsson",
	place: "Hagestads Mosse",
	quality: "A",
	length: "0:54",
	minHz: 1184.3,
	maxHz: 8075,
	licence: "CC BY-NC-SA 4.0",
	licenceUrl: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
}

const LINK = "underline decoration-border underline-offset-4 transition-colors duration-150 hover:text-accent"

/** En taltrasts sång som den ritas på en artsida i Tempus. */
export default function SonogramFigure() {
	const { id, minHz, maxHz } = RECORDING
	return (
		<figure className='flex flex-col gap-3'>
			<div
				data-theme='tempus'
				data-mode='light'
				className={`${TENANT_FONTS.tempus} rounded-2xl border border-border bg-bg p-4 font-body text-text sm:p-6`}>
				<div className='mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1'>
					<div>
						<h4 className='text-base font-medium'>Taltrast, sång</h4>
						<p className='text-xs text-text-muted'>
							{RECORDING.place} · {RECORDING.recordist} · Kvalitet {RECORDING.quality}
						</p>
					</div>
					<span className='font-mono text-[10px] text-text-muted'>XC{id}</span>
				</div>
				<div className='relative h-40 overflow-hidden border-y border-border bg-surface sm:h-48'>
					<Image
						src={sonogram}
						alt={`Sonogram för XC${id}, taltrastsång mellan 1 och 8 kHz`}
						sizes='(min-width: 768px) 50vw, 100vw'
						className='block size-full'
					/>
					<span aria-hidden='true' className='pointer-events-none absolute inset-y-0 left-1 text-[9px] leading-none text-text-muted'>
						{labelledKhz(minHz, maxHz).map(khz => (
							<span
								key={khz}
								className='absolute left-0 whitespace-nowrap pb-px'
								style={{ bottom: `${heightShare(khz, minHz, maxHz) * 100}%` }}>
								{khz} kHz
							</span>
						))}
					</span>
				</div>
				<div className='mt-2 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 text-[10px] tabular-nums text-text-muted'>
					<span>0:00</span>
					<span aria-hidden='true' className='h-px bg-border' />
					<span>{RECORDING.length}</span>
				</div>
				<p className='mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs italic text-text-muted'>
					<a href={`https://xeno-canto.org/${id}`} target='_blank' rel='noreferrer' className={LINK}>
						Inspelning XC{id} ↗
					</a>
					<a href={RECORDING.licenceUrl} target='_blank' rel='noreferrer' className={LINK}>
						Licens {RECORDING.licence}
					</a>
				</p>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Tempus sonogram av en riktig inspelning från xeno-canto, {RECORDING.recordist}, {RECORDING.licence}.
				Hela inspelningen på 54 sekunder, med frekvensområdet som motorn valde.
			</figcaption>
		</figure>
	)
}
