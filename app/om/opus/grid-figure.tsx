import { TENANT_FONTS } from "@/app/lib/tenant-fonts"
import { EDITIONS, ROWS } from "./erikskronikan"

/** Läsarens rader för Erikskrönikans prolog som rutnät, med det enda som sparas för dem. */
export default function GridFigure() {
	const saved = ["Ingen ändring", "En tom cell ovanför stycke 1"]
	return (
		<figure className='flex flex-col gap-3'>
			<div
				data-theme='opus'
				data-mode='light'
				className={`${TENANT_FONTS.opus} rounded-2xl border border-border bg-bg p-3 font-body text-text sm:p-5`}>
				<div className='grid grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)] border border-border bg-surface'>
					<div className='col-span-full grid grid-cols-subgrid rounded-tl-xl border-b border-border bg-secondary text-bg'>
						<div className='py-3 pl-4'>#</div>
						{EDITIONS.map(edition => (
							<div key={edition.title} className='truncate px-3 py-3 font-display font-sm'>
								{edition.editor}
							</div>
						))}
					</div>
					{ROWS.map((cells, row) => (
						<div key={row} className='col-span-full grid grid-cols-subgrid'>
							<div className='border-r border-b border-border py-2 pl-4 font-mono text-sm text-text-muted'>{row + 1}</div>
							{cells.map((content, column) => {
								// Stycket i utgåvan: Klemming räknar från sin första rad, en rad längre ned.
								const unit = ROWS.slice(0, row + 1).filter(cellsAbove => cellsAbove[column] !== null).length
								return (
									<div
										key={column}
										className={`border-r border-b border-border px-3 py-2 font-mono text-xs ${
											content === null ? "bg-text/[0.03] text-text-faint" : "text-text-muted"
										}`}>
										{content === null ? "tom cell" : `stycke ${unit}`}
									</div>
								)
							})}
						</div>
					))}
					<div className='col-span-full grid grid-cols-subgrid bg-bg'>
						<div className='border-r border-border' />
						{saved.map(text => (
							<div key={text} className='border-r border-border px-3 py-3 text-sm text-text'>
								<span className='text-text-muted'>Sparat: </span>
								{text}
							</div>
						))}
					</div>
				</div>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Samma sex rader som rutnät. Klemmings stycke 1 står på rad 2, och det enda som sparas för att
				det ska hamna där är den tomma cellen ovanför.
			</figcaption>
		</figure>
	)
}
