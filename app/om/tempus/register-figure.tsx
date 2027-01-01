import { sharedOrigoJson } from "@/app/lib/api-client"
import { TEMPUS_ENDPOINTS } from "@/app/lib/config"
import type { TempusSeasonalOverview } from "@/app/lib/dal/tempus/species"
import { TENANT_FONTS } from "@/app/lib/tenant-fonts"
import { speciesName } from "@/app/tempus/home/season-helpers"
import { PhenoStrip } from "@/app/tempus/home/species-register"

// Statusen följer dagens datum, så listan delas bara en timme i taget.
const readShared = sharedOrigoJson({ revalidate: 60 * 60 })

const ROWS = 6

// Samma tredjedelar som raderna på Tempus startsida, men efter figurens egen
// bredd: i halva sidan blir tredjedelarna för smala och namnen klipps.
const COLUMNS = "grid grid-cols-1 gap-x-8 px-4 @xl:grid-cols-3 @xl:items-center"

/** De första raderna i startsidans artlista för hela Sverige, som de ser ut i Tempus. */
export default async function RegisterFigure() {
	const page = (await readShared(
		`${TEMPUS_ENDPOINTS.speciesSeasonalOverview}?${new URLSearchParams({ page_size: String(ROWS) })}`,
	)) as { results?: TempusSeasonalOverview[] } | null
	const rows = page?.results?.slice(0, ROWS) ?? []
	if (rows.length === 0) return null
	const currentMonth = new Date().getMonth()

	return (
		<figure className='flex flex-col gap-3'>
			<div
				data-theme='tempus'
				data-mode='light'
				className={`${TENANT_FONTS.tempus} rounded-2xl border border-border bg-bg p-3 font-body text-text sm:p-5`}>
				<ol className='@container border border-text [&>li:last-child>*]:border-b-0'>
					{rows.map(species => (
						<li key={species.id}>
							<div className={`min-w-0 gap-y-1.5 border-b border-border py-3 ${COLUMNS}`}>
								<span className='min-w-0 truncate font-display text-base text-text'>{speciesName(species)}</span>
								<span className='min-w-0 truncate font-mono text-[11px] italic text-text-muted'>
									{species.swedish_name ? species.scientific_name : null}
								</span>
								<PhenoStrip species={species} currentMonth={currentMonth} />
							</div>
						</li>
					))}
				</ol>
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Startsidans artlista för hela Sverige just nu, med riktiga data. Varje rad har årets tolv månader,
				och den aktiva perioden är ifylld i statusens färg.
			</figcaption>
		</figure>
	)
}
