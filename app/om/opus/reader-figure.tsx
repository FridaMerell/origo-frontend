"use client"

import { TENANT_FONTS } from "@/app/lib/tenant-fonts"
import { highlightContent } from "@/app/opus/verk/[id]/_text/highlight"
import { annotationsIn, EDITIONS, glossesIn, ROWS } from "./erikskronikan"

const nothing = () => {}
const notEditable = () => false

/** Erikskrönikans början i två utgåvor, som Opus läsare ritar den, med kända ord och en anteckning. */
export default function ReaderFigure() {
	return (
		<figure className='flex flex-col gap-3'>
			<div
				data-theme='opus'
				data-mode='light'
				className={`${TENANT_FONTS.opus} rounded-2xl border border-border bg-bg p-3 font-body text-text sm:p-5`}>
				<div className='grid grid-cols-[44px_minmax(0,1fr)] border border-border'>
					<header className='col-span-full grid grid-cols-subgrid items-center rounded-tl-xl border-b border-border bg-secondary text-bg'>
						<div className='py-4 px-2 pl-4'>#</div>
						<div className='grid min-w-0 grid-flow-col auto-cols-fr'>
							{EDITIONS.map(edition => (
								<div key={edition.title} className='flex min-w-0 flex-col justify-center px-3 py-2.5'>
									<span className='truncate font-display font-sm'>{edition.title}</span>
									<span className='truncate font-display text-xs italic text-bg/70'>{edition.chapter}</span>
								</div>
							))}
						</div>
					</header>
					{ROWS.map((cells, row) => (
						<div key={row} className='col-span-full grid grid-cols-subgrid bg-surface'>
							<div className='flex h-full items-center border-r border-b border-border pl-4 font-mono text-sm text-text-muted'>
								{row + 1}
							</div>
							<div className='grid min-w-0 grid-flow-col auto-cols-fr'>
								{cells.map((content, column) => (
									<div
										key={column}
										className={`h-full min-h-16 border-r border-b border-border px-3 py-4 ${content === null ? "bg-text/[0.03]" : ""}`}>
										{content === null ? (
											<span className='select-none font-mono text-xs text-text-faint'>—</span>
										) : (
											<>
												<div className='mb-1'>
													<span className='font-mono text-xs text-text/50'>{row + 1}</span>
												</div>
												<div>
													{highlightContent(
														content,
														annotationsIn(content),
														glossesIn(content),
														null,
														nothing,
														nothing,
														notEditable,
													)}
												</div>
											</>
										)}
									</div>
								))}
							</div>
						</div>
					))}
				</div>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Erikskrönikans prolog i Rolf Pippings utgåva (efter Projekt Runeberg) och G. E. Klemmings från
				1865 (efter Internet Archives skanning), rad för rad. Pekar du på
				ett understruket ord visas ordlistan: grundform, böjning och översättning. Klemming saknar den
				latinska inledningsraden, så hans kolumn börjar med en tom cell.
			</figcaption>
		</figure>
	)
}
