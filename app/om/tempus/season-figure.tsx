import Image from "next/image"
import { sharedOrigoJson } from "@/app/lib/api-client"
import { TEMPUS_ENDPOINTS } from "@/app/lib/config"
import type { TempusPhenogram, TempusSpecies } from "@/app/lib/dal/tempus/species"
import { TENANT_FONTS } from "@/app/lib/tenant-fonts"
import { Phenogram } from "@/app/tempus/ui/Phenogram"
import photo from "./asknatfjaril.jpg"

// Kurvan byggs om sällan, så den delas av alla besökare ett dygn i taget.
const readShared = sharedOrigoJson({ revalidate: 60 * 60 * 24 })

const SWEDISH_NAME = "Asknätfjäril"

async function readCurve(): Promise<{ species: TempusSpecies; phenogram: TempusPhenogram } | null> {
	const page = (await readShared(
		`${TEMPUS_ENDPOINTS.species}?${new URLSearchParams({ search: SWEDISH_NAME })}`,
	)) as { results?: TempusSpecies[] } | null
	const species = page?.results?.find(row => row.swedish_name.toLowerCase() === SWEDISH_NAME.toLowerCase())
	if (!species) return null
	const phenogram = (await readShared(
		TEMPUS_ENDPOINTS.speciesPhenogram(String(species.dyntaxa_taxon_id)),
	)) as TempusPhenogram | null
	if (!phenogram?.weeks?.length) return null
	return { species, phenogram }
}

/** Asknätfjärilens säsongskurva som den ser ut i Tempus, ur lagrade fynd. */
export default async function SeasonFigure() {
	const curve = await readCurve()
	if (!curve) return null
	const { species, phenogram } = curve

	return (
		<figure className='flex flex-col gap-3'>
			<div
				data-theme='tempus'
				data-mode='light'
				className={`${TENANT_FONTS.tempus} flex flex-col gap-5 rounded-2xl border border-border bg-bg p-5 font-body text-text sm:p-6`}>
				<div className='flex items-center gap-4'>
					<Image
						src={photo}
						alt={`${SWEDISH_NAME} på ett ormbunksblad`}
						sizes='96px'
						className='size-20 shrink-0 rounded-xl object-cover sm:size-24'
					/>
					<div className='flex min-w-0 flex-col gap-1'>
						<span className='font-display text-2xl font-normal capitalize leading-tight sm:text-3xl'>
							{species.swedish_name}
						</span>
						<span className='text-sm italic text-text-muted'>{species.scientific_name}</span>
						<span className='text-sm text-text-muted'>Säsongsaktivitet · hela Sverige</span>
					</div>
				</div>
				<Phenogram phenogram={phenogram} />
			</div>
			<figcaption className='text-[15px] leading-normal text-[#3A464D]'>
				Artsidans säsongskurva i Tempus, med riktiga data: {phenogram.years_present} år av fynd ur
				Artportalen, vecka för vecka.
			</figcaption>
		</figure>
	)
}
